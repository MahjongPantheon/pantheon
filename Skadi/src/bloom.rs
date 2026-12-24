/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

//! The original declaration effects share a half-resolution, 24-pixel bloom.
use crate::render::{program, texture};
use wasm_bindgen::JsValue;
use web_sys::{WebGl2RenderingContext as Gl, WebGlFramebuffer, WebGlRenderbuffer, WebGlTexture};
struct Target {
  texture: WebGlTexture,
  frame: WebGlFramebuffer,
  depth: Option<WebGlRenderbuffer>,
}
impl Target {
  fn new(g: &Gl, w: i32, h: i32, depth: bool) -> Result<Self, JsValue> {
    let texture = texture(g)?;
    g.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      w,
      h,
      0,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      None,
    )?;
    let frame = g.create_framebuffer().ok_or("Bloom framebuffer")?;
    g.bind_framebuffer(Gl::FRAMEBUFFER, Some(&frame));
    g.framebuffer_texture_2d(
      Gl::FRAMEBUFFER,
      Gl::COLOR_ATTACHMENT0,
      Gl::TEXTURE_2D,
      Some(&texture),
      0,
    );
    let depth = if depth {
      let buffer = g.create_renderbuffer().ok_or("Bloom depth")?;
      g.bind_renderbuffer(Gl::RENDERBUFFER, Some(&buffer));
      g.renderbuffer_storage(Gl::RENDERBUFFER, Gl::DEPTH_COMPONENT16, w, h);
      g.framebuffer_renderbuffer(
        Gl::FRAMEBUFFER,
        Gl::DEPTH_ATTACHMENT,
        Gl::RENDERBUFFER,
        Some(&buffer),
      );
      Some(buffer)
    } else {
      None
    };
    if g.check_framebuffer_status(Gl::FRAMEBUFFER) != Gl::FRAMEBUFFER_COMPLETE {
      return Err("Bloom framebuffer incomplete".into());
    }
    g.bind_framebuffer(Gl::FRAMEBUFFER, None);
    Ok(Self {
      texture,
      frame,
      depth,
    })
  }
  fn dispose(self, g: &Gl) {
    g.delete_framebuffer(Some(&self.frame));
    g.delete_renderbuffer(self.depth.as_ref());
    g.delete_texture(Some(&self.texture));
  }
}
pub struct Bloom {
  program: crate::render::Program,
  targets: Option<(Target, Target)>,
  size: [i32; 2],
  pub passes: usize,
  viewport: [i32; 4],
}
impl Bloom {
  pub fn new(g: &Gl) -> Result<Self, JsValue> {
    Ok(Self {
      program: program(g, include_str!("bloom.vert"), include_str!("bloom.frag"))?,
      targets: None,
      size: [0; 2],
      passes: 0,
      viewport: [0; 4],
    })
  }
  pub fn begin(&mut self, g: &Gl, active: bool, viewport: [i32; 4]) -> Result<(), JsValue> {
    self.passes = 0;
    self.viewport = viewport;
    if !active {
      return Ok(());
    }
    let size = [
      (g.drawing_buffer_width() / 2).max(1),
      (g.drawing_buffer_height() / 2).max(1),
    ];
    if self.size != size {
      if let Some((a, b)) = self.targets.take() {
        a.dispose(g);
        b.dispose(g);
      }
      self.targets = Some((
        Target::new(g, size[0], size[1], true)?,
        Target::new(g, size[0], size[1], false)?,
      ));
      self.size = size;
    }
    self.bind(g);
    g.depth_mask(true);
    g.clear_color(0., 0., 0., 0.);
    g.clear(Gl::COLOR_BUFFER_BIT | Gl::DEPTH_BUFFER_BIT);
    self.unbind(g);
    Ok(())
  }
  pub fn bind(&self, g: &Gl) {
    if let Some((target, _)) = &self.targets {
      g.bind_framebuffer(Gl::FRAMEBUFFER, Some(&target.frame));
      let [x, y, width, height] = scaled_viewport(
        self.viewport,
        [g.drawing_buffer_width(), g.drawing_buffer_height()],
        self.size,
      );
      g.viewport(x, y, width, height);
    }
  }
  pub fn unbind(&self, g: &Gl) {
    g.bind_framebuffer(Gl::FRAMEBUFFER, None);
    let [x, y, width, height] = self.viewport;
    g.viewport(x, y, width, height);
  }
  fn pass(&self, g: &Gl, texture: &WebGlTexture, direction: [f32; 2], strength: f32) {
    g.use_program(Some(&self.program));
    g.bind_vertex_array(None);
    g.bind_texture(Gl::TEXTURE_2D, Some(texture));
    g.uniform2fv_with_f32_array(self.program.location(g, "direction").as_ref(), &direction);
    g.uniform1f(self.program.location(g, "strength").as_ref(), strength);
    g.draw_arrays(Gl::TRIANGLE_STRIP, 0, 4);
  }
  pub fn finish(&mut self, g: &Gl) {
    let Some((a, b)) = &self.targets else {
      return;
    };
    g.disable(Gl::DEPTH_TEST);
    g.depth_mask(false);
    g.disable(Gl::BLEND);
    g.viewport(0, 0, self.size[0], self.size[1]);
    g.bind_framebuffer(Gl::FRAMEBUFFER, Some(&b.frame));
    self.pass(g, &a.texture, [1. / self.size[0] as f32, 0.], 1.);
    g.bind_framebuffer(Gl::FRAMEBUFFER, Some(&a.frame));
    self.pass(g, &b.texture, [0., 1. / self.size[1] as f32], 1.);
    self.unbind(g);
    // The blurred texture occupies the full framebuffer, with transparent
    // margins outside the table viewport. Composite once in that full space.
    g.viewport(0, 0, g.drawing_buffer_width(), g.drawing_buffer_height());
    g.enable(Gl::BLEND);
    g.blend_func(Gl::ONE, Gl::ONE);
    self.pass(g, &a.texture, [0.; 2], 0.32);
    g.blend_func_separate(
      Gl::SRC_ALPHA,
      Gl::ONE_MINUS_SRC_ALPHA,
      Gl::ONE,
      Gl::ONE_MINUS_SRC_ALPHA,
    );
    g.depth_mask(true);
    let [x, y, width, height] = self.viewport;
    g.viewport(x, y, width, height);
    self.passes = 3;
  }
}

fn scaled_viewport(viewport: [i32; 4], source: [i32; 2], target: [i32; 2]) -> [i32; 4] {
  std::array::from_fn(|i| viewport[i] * target[i % 2] / source[i % 2].max(1))
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn bloom_keeps_the_camera_rectangle_in_its_half_resolution_target() {
    assert_eq!(
      scaled_viewport([50, 0, 860, 516], [960, 576], [480, 288]),
      [25, 0, 430, 258]
    );
    assert_eq!(
      scaled_viewport([37, 91, 600, 450], [1000, 750], [500, 375]),
      [18, 45, 300, 225]
    );
  }
}

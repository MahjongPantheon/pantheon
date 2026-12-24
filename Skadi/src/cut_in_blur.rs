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

//! One framebuffer copy shared by the visible declaration backdrops.
use crate::{
  declarations,
  render::{program, texture},
  Cut,
};
use serde_json::{json, Value as V};
use wasm_bindgen::JsValue;
use web_sys::{WebGl2RenderingContext as Gl, WebGlTexture};
pub struct Blur {
  gl: Gl,
  program: crate::render::Program,
  source: WebGlTexture,
  size: [i32; 2],
  captures: u32,
  draws: u32,
  pub enabled: bool,
  pub panels: Vec<V>,
}
impl Blur {
  pub fn new(gl: &Gl) -> Result<Self, JsValue> {
    Ok(Self {
      gl: gl.clone(),
      program: program(
        gl,
        include_str!("quad.vert"),
        include_str!("cut_in_blur.frag"),
      )?,
      source: texture(gl)?,
      size: [0; 2],
      captures: 0,
      draws: 0,
      enabled: true,
      panels: vec![],
    })
  }
  pub fn resize(&mut self, width: i32, height: i32) -> Result<(), JsValue> {
    let size = [width, height];
    let g = &self.gl;
    g.bind_texture(Gl::TEXTURE_2D, Some(&self.source));
    if self.size != size {
      g.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
        Gl::TEXTURE_2D,
        0,
        Gl::RGBA as i32,
        size[0],
        size[1],
        0,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        None,
      )?;
      self.size = size;
    }
    Ok(())
  }
  pub fn resize_if_prepared(&mut self, width: i32, height: i32) {
    if self.size[0] > 0 {
      let _ = self.resize(width, height);
    }
  }
  pub fn draw(&mut self, cuts: &[Cut], now: f64) -> Result<(), JsValue> {
    self.panels.clear();
    for cut in cuts {
      let elapsed = (now - cut.start).max(0.) as f32;
      let alpha = (elapsed / 200.).min((1200. - elapsed) / 300.).clamp(0., 1.);
      if alpha <= 0. {
        continue;
      }
      let [x, y, dx, dy] = declarations::LAYOUT[cut.side];
      let shift = 100. * (1. - alpha);
      let points = declarations::corners(cut.side, x + dx * shift, y + dy * shift);
      self
        .panels
        .push(json!({"actor":cut.side,"points":points,"alpha":alpha}));
    }
    if !self.enabled || self.panels.is_empty() {
      return Ok(());
    }
    let g = self.gl.clone();
    let size = [g.drawing_buffer_width(), g.drawing_buffer_height()];
    g.active_texture(Gl::TEXTURE0);
    g.bind_texture(Gl::TEXTURE_2D, Some(&self.source));
    self.resize(size[0], size[1])?;
    g.copy_tex_sub_image_2d(Gl::TEXTURE_2D, 0, 0, 0, 0, 0, size[0], size[1]);
    self.captures += 1;
    g.bind_vertex_array(None);
    g.disable(Gl::DEPTH_TEST);
    g.depth_mask(false);
    g.enable(Gl::BLEND);
    g.use_program(Some(&self.program));
    g.uniform4fv_with_f32_array(
      self.program.location(&g, "rect").as_ref(),
      &[0., 0., 1280., 768.],
    );
    for panel in &self.panels {
      let points = panel["points"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|point| {
          point
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_f64().unwrap() as f32)
        })
        .collect::<Vec<_>>();
      let left = (points
        .iter()
        .step_by(2)
        .copied()
        .fold(f32::INFINITY, f32::min)
        - 1.)
        .max(0.);
      let right = (points
        .iter()
        .step_by(2)
        .copied()
        .fold(f32::NEG_INFINITY, f32::max)
        + 1.)
        .min(1280.);
      let top = (points
        .iter()
        .skip(1)
        .step_by(2)
        .copied()
        .fold(f32::INFINITY, f32::min)
        - 1.)
        .max(0.);
      let bottom = (points
        .iter()
        .skip(1)
        .step_by(2)
        .copied()
        .fold(f32::NEG_INFINITY, f32::max)
        + 1.)
        .min(768.);
      if right <= left || bottom <= top {
        continue;
      }
      g.uniform4fv_with_f32_array(
        self.program.location(&g, "rect").as_ref(),
        &[left, top, right - left, bottom - top],
      );
      g.uniform2fv_with_f32_array(self.program.location(&g, "corners[0]").as_ref(), &points);
      g.uniform1f(
        self.program.location(&g, "opacity").as_ref(),
        panel["alpha"].as_f64().unwrap() as f32,
      );
      g.draw_arrays(Gl::TRIANGLE_STRIP, 0, 4);
      self.draws += 1;
    }
    Ok(())
  }
  pub fn inspect(&self) -> V {
    json!({"ready":true,"captures":self.captures,"draws":self.draws,"panels":4,"size":if self.size[0]>0{json!({"width":self.size[0],"height":self.size[1]})}else{V::Null}})
  }
}
impl Drop for Blur {
  fn drop(&mut self) {
    self.gl.delete_texture(Some(&self.source));
    self.gl.delete_program(Some(&self.program));
  }
}

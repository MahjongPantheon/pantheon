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

//! One cached 1-sou tile, rendered with the live table's mesh and tile shader.
use crate::{
  assets::{surface, Assets},
  render::texture,
  tile,
  world::World,
};
use serde_json::Value as V;
use wasm_bindgen::{Clamped, JsValue};
use web_sys::{WebGl2RenderingContext as Gl, WebGlFramebuffer, WebGlRenderbuffer, WebGlTexture};

const WIDTH: i32 = 480;
const HEIGHT: i32 = 496;
pub const ASPECT_RATIO: f32 = WIDTH as f32 / HEIGHT as f32;
struct Target {
  gl: Gl,
  color: Option<WebGlTexture>,
  back: Option<WebGlTexture>,
  frame: Option<WebGlFramebuffer>,
  depth: Option<WebGlRenderbuffer>,
}
impl Target {
  fn new(g: &Gl) -> Result<Self, JsValue> {
    let mut target = Self {
      gl: g.clone(),
      color: None,
      back: None,
      frame: None,
      depth: None,
    };
    target.color = Some(texture(g)?);
    g.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      WIDTH,
      HEIGHT,
      0,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      None,
    )?;
    target.frame = Some(g.create_framebuffer().ok_or("Tile preview framebuffer")?);
    g.bind_framebuffer(Gl::FRAMEBUFFER, target.frame.as_ref());
    g.framebuffer_texture_2d(
      Gl::FRAMEBUFFER,
      Gl::COLOR_ATTACHMENT0,
      Gl::TEXTURE_2D,
      target.color.as_ref(),
      0,
    );
    target.depth = Some(g.create_renderbuffer().ok_or("Tile preview depth")?);
    g.bind_renderbuffer(Gl::RENDERBUFFER, target.depth.as_ref());
    g.renderbuffer_storage(Gl::RENDERBUFFER, Gl::DEPTH_COMPONENT16, WIDTH, HEIGHT);
    g.framebuffer_renderbuffer(
      Gl::FRAMEBUFFER,
      Gl::DEPTH_ATTACHMENT,
      Gl::RENDERBUFFER,
      target.depth.as_ref(),
    );
    if g.check_framebuffer_status(Gl::FRAMEBUFFER) != Gl::FRAMEBUFFER_COMPLETE {
      return Err("Tile preview framebuffer incomplete".into());
    }
    target.back = Some(texture(g)?);
    g.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      1,
      1,
      0,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      Some(&[195, 149, 89, 255]),
    )?;
    Ok(target)
  }
}
impl Drop for Target {
  fn drop(&mut self) {
    let g = &self.gl;
    g.bind_framebuffer(Gl::FRAMEBUFFER, None);
    g.bind_renderbuffer(Gl::RENDERBUFFER, None);
    g.viewport(0, 0, g.drawing_buffer_width(), g.drawing_buffer_height());
    g.disable(Gl::DEPTH_TEST);
    g.depth_mask(false);
    g.disable(Gl::CULL_FACE);
    g.front_face(Gl::CCW);
    g.enable(Gl::BLEND);
    g.active_texture(Gl::TEXTURE0);
    g.delete_framebuffer(self.frame.as_ref());
    g.delete_renderbuffer(self.depth.as_ref());
    g.delete_texture(self.color.as_ref());
    g.delete_texture(self.back.as_ref());
  }
}
pub fn prepare(g: &Gl, world: &World, a: &mut Assets, state: &V) -> Result<(), JsValue> {
  let style = tile::model(state);
  let key = format!("{}:{style}:{}", a.value_key, tile::sloppy(state));
  if a.tile_preview_key == key
    || world.tile_style != style
    || a.value_style != tile::artwork(state)
    || a.tile_labels != (state["tileLabels"] == true)
    || a.prepared_values().is_none()
  {
    return Ok(());
  }
  g.active_texture(Gl::TEXTURE0);
  let target = Target::new(g)?;
  g.viewport(0, 0, WIDTH, HEIGHT);
  g.disable(Gl::SCISSOR_TEST);
  g.enable(Gl::DEPTH_TEST);
  g.depth_mask(true);
  g.clear_color(0., 0., 0., 0.);
  g.clear(Gl::COLOR_BUFFER_BIT | Gl::DEPTH_BUFFER_BIT);
  world.draw_tile_preview(g, a, state, target.back.as_ref().unwrap())?;
  let mut pixels = vec![0; (WIDTH * HEIGHT * 4) as usize];
  g.read_pixels_with_opt_u8_array(
    0,
    0,
    WIDTH,
    HEIGHT,
    Gl::RGBA,
    Gl::UNSIGNED_BYTE,
    Some(&mut pixels),
  )?;
  // WebGL reads bottom-first; Canvas ImageData uses the top-left origin.
  let stride = WIDTH as usize * 4;
  let mut upright = vec![0; pixels.len()];
  for y in 0..HEIGHT as usize {
    upright[y * stride..(y + 1) * stride]
      .copy_from_slice(&pixels[(HEIGHT as usize - 1 - y) * stride..(HEIGHT as usize - y) * stride]);
  }
  let canvas = surface(WIDTH as u32, HEIGHT as u32);
  let data = web_sys::ImageData::new_with_u8_clamped_array_and_sh(
    Clamped(&upright),
    WIDTH as u32,
    HEIGHT as u32,
  )?;
  canvas.put_image_data(&data, 0., 0.)?;
  a.tile_preview = canvas.canvas();
  a.tile_preview_key = key;
  Ok(())
}

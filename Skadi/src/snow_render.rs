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

//! One procedural point batch; never rasterizes or uploads the UI backdrop.
use crate::{
  render::{program, Program},
  seasonal_settings::Kind,
  snow::CAPACITY,
};
use wasm_bindgen::JsValue;
use web_sys::{WebGl2RenderingContext as Gl, WebGlBuffer, WebGlVertexArrayObject};

pub struct Painter {
  gl: Gl,
  program: Program,
  buffer: WebGlBuffer,
  vao: WebGlVertexArrayObject,
  pub draws: u64,
  pub points: usize,
}
impl Painter {
  pub fn new(gl: &Gl) -> Result<Self, JsValue> {
    let program = program(gl, include_str!("snow.vert"), include_str!("snow.frag"))?;
    let buffer = gl.create_buffer().ok_or("Snow buffer")?;
    let vao = gl.create_vertex_array().ok_or("Snow vertex array")?;
    gl.bind_vertex_array(Some(&vao));
    gl.bind_buffer(Gl::ARRAY_BUFFER, Some(&buffer));
    gl.buffer_data_with_i32(Gl::ARRAY_BUFFER, (CAPACITY * 20) as i32, Gl::DYNAMIC_DRAW);
    gl.enable_vertex_attrib_array(0);
    gl.vertex_attrib_pointer_with_i32(0, 4, Gl::FLOAT, false, 20, 0);
    gl.enable_vertex_attrib_array(1);
    gl.vertex_attrib_pointer_with_i32(1, 1, Gl::FLOAT, false, 20, 16);
    gl.bind_vertex_array(None);
    Ok(Self {
      gl: gl.clone(),
      program,
      buffer,
      vao,
      draws: 0,
      points: 0,
    })
  }
  pub fn draw(&mut self, vertices: &[f32], kind: Kind, now: f64) {
    self.points = vertices.len() / 5;
    if self.points == 0 {
      return;
    }
    let g = &self.gl;
    g.bind_vertex_array(Some(&self.vao));
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&self.buffer));
    // This view is consumed synchronously, before any Wasm allocation can grow
    // memory. It never transfers the Wasm memory buffer to another owner.
    let view = unsafe { js_sys::Float32Array::view(vertices) };
    g.buffer_sub_data_with_i32_and_array_buffer_view(Gl::ARRAY_BUFFER, 0, &view);
    g.disable(Gl::DEPTH_TEST);
    g.depth_mask(false);
    g.enable(Gl::BLEND);
    g.blend_func_separate(
      Gl::SRC_ALPHA,
      Gl::ONE_MINUS_SRC_ALPHA,
      Gl::ONE,
      Gl::ONE_MINUS_SRC_ALPHA,
    );
    g.use_program(Some(&self.program));
    g.uniform1f(
      self.program.location(g, "density").as_ref(),
      g.drawing_buffer_width() as f32 / 1280.,
    );
    g.uniform1i(self.program.location(g, "kind").as_ref(), kind as i32);
    g.uniform1f(
      self.program.location(g, "time").as_ref(),
      (now / 1000.) as f32,
    );
    g.draw_arrays(Gl::POINTS, 0, self.points as i32);
    g.bind_vertex_array(None);
    self.draws += 1;
  }
}
impl Drop for Painter {
  fn drop(&mut self) {
    self.gl.delete_buffer(Some(&self.buffer));
    self.gl.delete_vertex_array(Some(&self.vao));
    self.gl.delete_program(Some(&self.program));
  }
}

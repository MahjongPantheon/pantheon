/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
//! One four-cell atlas serves all placement badges; reveals only change opacity.
use crate::{
  assets::surface,
  render::texture,
  ui::{Rect, Ui, GOLD},
};
use wasm_bindgen::JsValue;
use web_sys::{WebGl2RenderingContext as Gl, WebGlTexture};

pub struct Badge {
  pub name: String,
  pub rect: Rect,
  pub place: usize,
}
pub struct Art {
  gl: Gl,
  pub texture: WebGlTexture,
  pub width: u32,
}
impl Art {
  pub fn prepare(gl: &Gl, ui: &mut Ui) -> Result<Self, JsValue> {
    let width = ui.c.canvas().unwrap().width();
    let density = width as f64 / 1280.;
    let cell_width = (64. * density).ceil() as u32;
    let cell_height = (48. * density).ceil() as u32;
    let scratch = surface(width, cell_height);
    let _ = scratch.scale(density, density);
    let backdrop = std::mem::replace(&mut ui.c, scratch);
    let records = std::mem::take(&mut *ui.controls.borrow_mut());
    let inspect = std::mem::replace(&mut ui.inspect, false);
    for place in 1..=4 {
      ui.right(
        &format!("#{place}"),
        [
          (place - 1) as f64 * cell_width as f64 / density,
          0.,
          cell_width as f64 / density,
          cell_height as f64 / density,
        ],
        44.,
        GOLD,
      );
    }
    let atlas = surface(cell_width * 4, cell_height);
    let _ = atlas.draw_image_with_html_canvas_element(&ui.c.canvas().unwrap(), 0., 0.);
    ui.c = backdrop;
    ui.inspect = inspect;
    *ui.controls.borrow_mut() = records;
    let texture = texture(gl)?;
    gl.active_texture(Gl::TEXTURE0);
    gl.bind_texture(Gl::TEXTURE_2D, Some(&texture));
    if let Err(error) = gl.tex_image_2d_with_u32_and_u32_and_html_canvas_element(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      &atlas.canvas().unwrap(),
    ) {
      gl.delete_texture(Some(&texture));
      return Err(error);
    }
    Ok(Self {
      gl: gl.clone(),
      texture,
      width,
    })
  }
}
impl Drop for Art {
  fn drop(&mut self) {
    self.gl.delete_texture(Some(&self.texture));
  }
}

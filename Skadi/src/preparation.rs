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

//! Pure preparation entry points used by the dedicated worker and legacy fallback.
//! The worker supplies ImageBitmaps with natural dimensions and source metadata.
//! These shared painters use only structural drawImage/2D-context bindings, not
//! element or document methods; their canvases can therefore be OffscreenCanvases.
use crate::mesh::PreparedMesh;
use wasm_bindgen::{prelude::*, JsCast};
#[wasm_bindgen]
pub fn prepare_geometry(bytes: &[u8], name: &str) -> Result<Vec<f32>, JsValue> {
  if bytes.len() < 28 || &bytes[..4] != b"glTF" {
    return Err("Invalid Skadi geometry".into());
  }
  let prepared = PreparedMesh::from_glb(bytes, name);
  let mut packed = Vec::with_capacity(16 + prepared.vertices.len());
  packed.extend(prepared.transform);
  packed.extend(prepared.vertices);
  Ok(packed)
}
#[wasm_bindgen]
pub fn prepare_title(image: JsValue, density: f64) -> web_sys::HtmlCanvasElement {
  let image: web_sys::HtmlImageElement = image.unchecked_into();
  crate::declarations::prepare_title(&image, density)
}

pub fn paint_image(
  image: &web_sys::HtmlImageElement,
  settings: &serde_json::Value,
) -> web_sys::HtmlCanvasElement {
  let width = settings["width"]
    .as_u64()
    .unwrap_or(image.natural_width() as u64) as u32;
  let height = settings["height"]
    .as_u64()
    .unwrap_or(image.natural_height() as u64) as u32;
  let context = crate::assets::surface(width, height);
  let scale = settings["scale"].as_f64().unwrap_or(1.);
  let _ = context.scale(scale, scale);
  if let Ok(paths) = serde_json::from_value::<Vec<Vec<[f64; 2]>>>(settings["clipPaths"].clone()) {
    context.begin_path();
    for path in paths {
      if let Some([x, y]) = path.first() {
        context.move_to(*x, *y);
        for [x, y] in path.iter().skip(1) {
          context.line_to(*x, *y);
        }
        context.close_path();
      }
    }
    context.clip();
  }
  if let Some(filter) = settings["filter"].as_str() {
    context.set_filter(filter);
  }
  if let Some(color) = settings["shadow"]["color"].as_str() {
    context.set_shadow_color(color);
    context.set_shadow_blur(settings["shadow"]["blur"].as_f64().unwrap_or(0.));
    context.set_shadow_offset_x(settings["shadow"]["x"].as_f64().unwrap_or(0.));
    context.set_shadow_offset_y(settings["shadow"]["y"].as_f64().unwrap_or(0.));
  }
  let rect: [f64; 4] = serde_json::from_value(settings["rect"].clone()).unwrap_or([
    0.,
    0.,
    image.natural_width() as f64,
    image.natural_height() as f64,
  ]);
  let _ = context
    .draw_image_with_html_image_element_and_dw_and_dh(image, rect[0], rect[1], rect[2], rect[3]);
  context.canvas().unwrap()
}
#[wasm_bindgen]
pub fn prepare_raster(
  image: JsValue,
  options: &str,
) -> Result<web_sys::HtmlCanvasElement, JsValue> {
  let settings: serde_json::Value =
    serde_json::from_str(options).map_err(|e| JsValue::from_str(&e.to_string()))?;
  let image: web_sys::HtmlImageElement = image.unchecked_into();
  Ok(paint_image(&image, &settings))
}

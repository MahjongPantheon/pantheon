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

//! Background previews prepare pixels once; only GPU opacity/spinner changes per frame.
use crate::{assets::Assets, model::Data, render::texture};
use serde_json::{json, Value as V};
use wasm_bindgen::JsValue;
use web_sys::{WebGl2RenderingContext as Gl, WebGlTexture};

pub const VIEWPORT: [f64; 4] = [
  32. + 547. * 0.7 + 24.,
  168.,
  1248. - (32. + 547. * 0.7 + 24.),
  504.,
];
const DURATION: f64 = 200.;
const RASTER: &str = "shop-background-preview";

fn progress(now: f64, since: f64, reduced: bool) -> f32 {
  if reduced {
    1.
  } else {
    ((now - since) / DURATION).clamp(0., 1.) as f32
  }
}
fn fitted([x, y, w, h]: [f32; 4], [iw, ih]: [u32; 2]) -> [f32; 4] {
  let scale = (w / iw as f32).min(h / ih as f32);
  let (width, height) = (iw as f32 * scale, ih as f32 * scale);
  [x + (w - width) / 2., y + h - height, width, height]
}

pub struct Art {
  pub texture: WebGlTexture,
  id: String,
  source: String,
  natural: [u32; 2],
}
pub struct Draw {
  pub texture: WebGlTexture,
  pub rect: [f32; 4],
  pub crop: [f32; 4],
  pub layer: i32,
  pub alpha: f32,
}
pub struct Preview {
  gl: Gl,
  panel: WebGlTexture,
  current: Option<Art>,
  outgoing: Option<WebGlTexture>,
  wanted: String,
  viewport: [f32; 4],
  prepared_viewport: [f32; 4],
  since: f64,
  reduced: bool,
  failed: bool,
  uploads: usize,
}
impl Preview {
  pub fn new(gl: &Gl) -> Result<Self, JsValue> {
    let panel = texture(gl)?;
    gl.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      1,
      1,
      0,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      Some(&[36, 29, 46, 255]),
    )?;
    Ok(Self {
      gl: gl.clone(),
      panel,
      current: None,
      outgoing: None,
      wanted: String::new(),
      viewport: [0.; 4],
      prepared_viewport: [0.; 4],
      since: 0.,
      reduced: false,
      failed: false,
      uploads: 0,
    })
  }
  pub fn clear(&mut self, a: &mut Assets) {
    a.release_raster(RASTER);
    if let Some(art) = self.current.take() {
      self.gl.delete_texture(Some(&art.texture));
      if art.id != self.wanted {
        a.release_background(&art.id);
      }
    }
    if let Some(texture) = self.outgoing.take() {
      self.gl.delete_texture(Some(&texture));
    }
    if !self.wanted.is_empty() {
      a.release_background(&self.wanted);
    }
    self.wanted.clear();
    self.failed = false;
  }
  pub fn prepare(
    &mut self,
    a: &mut Assets,
    s: &V,
    selected: &str,
    viewport: [f64; 4],
    now: f64,
    reduced: bool,
  ) -> Option<Art> {
    self.reduced = reduced;
    if progress(now, self.since, reduced) == 1. {
      if let Some(texture) = self.outgoing.take() {
        self.gl.delete_texture(Some(&texture));
      }
    }
    let items = s["shop"]["items"].list();
    let item = items
      .iter()
      .filter(|item| item["kind"] == "background")
      .find(|item| item["id"] == selected)
      .or_else(|| items.iter().find(|item| item["kind"] == "background"));
    let id = item
      .filter(|_| s["screen"] == "shop" && s["shopKind"] == "background")
      .map(|item| {
        item["id"]
          .s()
          .split_once(':')
          .map_or(item["id"].s(), |(_, id)| id)
      })
      .unwrap_or("");
    if id.is_empty() {
      if !self.wanted.is_empty() {
        self.clear(a);
      }
      return None;
    }
    self.viewport = viewport.map(|v| v as f32);
    if self.wanted != id {
      a.release_raster(RASTER);
      if !self.wanted.is_empty()
        && self
          .current
          .as_ref()
          .is_none_or(|art| art.id != self.wanted)
      {
        a.release_background(&self.wanted);
      }
      self.wanted = id.into();
      self.failed = false;
    }
    if self.current.as_ref().is_some_and(|art| art.id == id)
      && self.prepared_viewport == self.viewport
    {
      return None;
    }
    if self.failed {
      return None;
    }
    let source = format!("backgrounds/{id}.avif");
    let Some(image) = a.optional_image(&source).cloned() else {
      self.failed = a.image_failed(&source);
      return None;
    };
    let natural = [image.natural_width(), image.natural_height()];
    let [x, y, w, h] = self.viewport;
    let [left, top, width, height] = fitted(self.viewport, natural);
    let scale = self.gl.drawing_buffer_width() as f64 / 1280.;
    let pixels = a.pixels(
      RASTER,
      &image,
      json!({
        "width":(w as f64 * scale).round() as u32,
        "height":(h as f64 * scale).round() as u32,
        "scale":scale, "rect":[left-x, top-y, width, height]
      }),
    )?;
    let Ok(texture) = texture(&self.gl) else {
      self.failed = true;
      return None;
    };
    if pixels.upload(&self.gl, &texture).is_err() {
      self.gl.delete_texture(Some(&texture));
      self.failed = true;
      return None;
    }
    Some(Art {
      texture,
      id: id.into(),
      source: image.src(),
      natural,
    })
  }
  fn pending(&self) -> bool {
    !self.wanted.is_empty()
      && !self.failed
      && (self
        .current
        .as_ref()
        .is_none_or(|art| art.id != self.wanted)
        || self.viewport != self.prepared_viewport)
  }
  pub fn active(&self, now: f64) -> bool {
    (!self.reduced && self.pending())
      || (self.current.is_some() && progress(now, self.since, self.reduced) < 1.)
  }
  pub fn panel(&self) -> Draw {
    Draw {
      texture: self.panel.clone(),
      rect: self.viewport,
      crop: [0., 0., 1., 1.],
      layer: 0,
      alpha: 1.,
    }
  }
  pub fn incoming(&self, art: &Art) -> Draw {
    Draw {
      texture: art.texture.clone(),
      rect: self.viewport,
      crop: [0., 0., 1., 1.],
      layer: 0,
      alpha: 1.,
    }
  }
  pub fn draws(&self, now: f64, spinner: bool) -> Vec<Draw> {
    if self.wanted.is_empty() {
      return vec![];
    }
    let mut draws = vec![self.panel()];
    let mut add = |texture: &WebGlTexture, alpha| {
      draws.push(Draw {
        texture: texture.clone(),
        rect: self.viewport,
        crop: [0., 1., 1., -1.],
        layer: 0,
        alpha,
      })
    };
    if let Some(texture) = &self.outgoing {
      add(texture, 1.);
    }
    if let Some(art) = &self.current {
      add(&art.texture, progress(now, self.since, self.reduced));
    }
    if spinner && self.pending() {
      draws.push(Draw {
        texture: self.panel.clone(),
        rect: self.spinner_rect(),
        crop: [0., 0., 1., 1.],
        layer: 4,
        alpha: if self.reduced { 0. } else { now as f32 },
      });
    }
    draws
  }
  // The renderer freshly draws the composite before copying. Never read a previous
  // frame: browsers discard the default framebuffer between presentations.
  pub fn capture(&self) -> Result<WebGlTexture, JsValue> {
    let texture = texture(&self.gl)?;
    let ratio = self.gl.drawing_buffer_width() as f32 / 1280.;
    let [x, y, w, h] = self.viewport.map(|v| (v * ratio).round() as i32);
    self.gl.copy_tex_image_2d(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA,
      x,
      self.gl.drawing_buffer_height() - y - h,
      w,
      h,
      0,
    );
    Ok(texture)
  }
  pub fn replace(
    &mut self,
    a: &mut Assets,
    mut art: Art,
    outgoing: Option<WebGlTexture>,
    prepared: WebGlTexture,
    now: f64,
  ) {
    self.gl.delete_texture(Some(&art.texture));
    a.release_raster(RASTER);
    art.texture = prepared;
    if let Some(old) = self.current.replace(art) {
      self.gl.delete_texture(Some(&old.texture));
      if old.id != self.wanted {
        a.release_background(&old.id);
      }
    }
    if let Some(old) = self.outgoing.take() {
      self.gl.delete_texture(Some(&old));
    }
    self.outgoing = outgoing;
    self.prepared_viewport = self.viewport;
    self.since = now;
    self.uploads += 1;
  }
  pub fn has_image(&self) -> bool {
    self.current.is_some()
  }
  fn spinner_rect(&self) -> [f32; 4] {
    let [x, y, w, h] = self.viewport;
    [x + w / 2. - 24., y + h / 2. - 24., 48., 48.]
  }
  pub fn inspect(&self, now: f64, label: &str) -> Vec<V> {
    if self.wanted.is_empty() {
      return vec![];
    }
    let mut controls = vec![
      json!({"name":"shop-background-loading", "role":"progressbar", "label":label,
      "rect":self.spinner_rect(), "alpha":if self.pending() {1} else {0}, "enabled":false}),
    ];
    if let Some(art) = &self.current {
      controls.push(
        json!({"name":"shop-background-preview", "role":"img", "label":"", "enabled":false,
        "rect":fitted(self.viewport, art.natural), "alpha":progress(now, self.since, self.reduced),
        "source":art.source, "naturalWidth":art.natural[0], "naturalHeight":art.natural[1],
        "crop":[0,0,art.natural[0],art.natural[1]],
        "metadata":{"viewport":self.viewport, "duration":DURATION, "artworkUploads":self.uploads,
          "outgoing":self.outgoing.is_some(), "wanted":self.wanted}}),
      );
    }
    controls
  }
}
impl Drop for Preview {
  fn drop(&mut self) {
    self.gl.delete_texture(Some(&self.panel));
    if let Some(art) = &self.current {
      self.gl.delete_texture(Some(&art.texture));
    }
    if let Some(texture) = &self.outgoing {
      self.gl.delete_texture(Some(texture));
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn reveal_takes_two_hundred_milliseconds_and_respects_reduced_motion() {
    assert_eq!(progress(50., 50., false), 0.);
    assert_eq!(progress(150., 50., false), 0.5);
    assert_eq!(progress(250., 50., false), 1.);
    assert_eq!(progress(400., 50., false), 1.);
    assert_eq!(progress(50., 50., true), 1.);
  }
  #[test]
  fn wide_and_tall_backgrounds_remain_whole_and_next_to_the_caption() {
    assert_eq!(
      fitted([10., 20., 200., 100.], [400, 100]),
      [10., 70., 200., 50.]
    );
    assert_eq!(
      fitted([10., 20., 200., 100.], [100, 400]),
      [97.5, 20., 25., 100.]
    );
  }
}

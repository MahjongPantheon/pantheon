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

//! The loader owns at most its current, outgoing and single prepared successor.
use crate::{assets::Assets, menu_art::Quad, model::Data, render::texture};
use serde_json::{json, Value as V};
use std::collections::BTreeMap;
use wasm_bindgen::{JsCast, JsValue};
use web_sys::{HtmlImageElement, ImageBitmap, WebGl2RenderingContext as Gl, WebGlTexture};
struct Slide {
  texture: WebGlTexture,
  bitmap: ImageBitmap,
  image: HtmlImageElement,
}
pub struct LoadingArt {
  gl: Gl,
  slides: BTreeMap<String, Slide>,
  current: String,
  outgoing: String,
  index: usize,
  started: Option<f64>,
  selected: Vec<String>,
  now: f64,
  reduced: bool,
}
impl LoadingArt {
  pub fn new(gl: &Gl) -> Self {
    Self {
      gl: gl.clone(),
      slides: BTreeMap::new(),
      current: String::new(),
      outgoing: String::new(),
      index: 0,
      started: None,
      selected: vec![],
      now: 0.,
      reduced: false,
    }
  }
  fn prepare(&mut self, a: &mut Assets, id: &str) -> bool {
    if self.slides.contains_key(id) {
      return true;
    }
    let name = if id == "cafe" {
      "mahjong-cafe-anime.avif".into()
    } else {
      format!("backgrounds/{id}.avif")
    };
    let Some(image) = a.optional_image(&name).cloned() else {
      return false;
    };
    let Some(bitmap) = a.avatar(&name).filter(|b| b.width() > 0) else {
      return false;
    };
    let Ok(texture) = texture(&self.gl) else {
      return false;
    };
    self.gl.bind_texture(Gl::TEXTURE_2D, Some(&texture));
    if self
      .gl
      .tex_image_2d_with_u32_and_u32_and_image_bitmap(
        Gl::TEXTURE_2D,
        0,
        Gl::RGBA as i32,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        &bitmap,
      )
      .is_err()
    {
      self.gl.delete_texture(Some(&texture));
      return false;
    }
    self.slides.insert(
      id.into(),
      Slide {
        texture,
        bitmap,
        image,
      },
    );
    true
  }
  pub fn advance(&mut self, a: &mut Assets, s: &V, now: f64, reduced: bool) {
    self.reduced = reduced;
    self.now = now;
    if self.selected.is_empty() {
      self.selected = s["backgrounds"]
        .list()
        .iter()
        .map(|id| id.s().to_string())
        .collect();
    }
    if self.selected.is_empty() {
      self.selected.push("cafe".into());
    }
    if self.current.is_empty() {
      let first = self.selected[0].clone();
      if self.prepare(a, &first) {
        self.current = first;
        self.started = Some(now);
      } else {
        return;
      }
    }
    let elapsed = now - self.started.unwrap_or(now);
    let next = self.selected[(self.index + 1) % self.selected.len()].clone();
    let prepared = self.prepare(a, &next);
    if elapsed >= 10000. && prepared {
      self.outgoing = if !self.reduced && self.current != next {
        self.current.clone()
      } else {
        String::new()
      };
      self.current = next;
      self.index = (self.index + 1) % self.selected.len();
      self.started = Some(now);
    }
    if now - self.started.unwrap_or(now) >= 500. {
      self.outgoing.clear();
    }
    let next = &self.selected[(self.index + 1) % self.selected.len()];
    let stale: Vec<_> = self
      .slides
      .keys()
      .filter(|id| **id != self.current && **id != self.outgoing && *id != next)
      .cloned()
      .collect();
    for id in stale {
      if let Some(slide) = self.slides.remove(&id) {
        self.gl.delete_texture(Some(&slide.texture));
        slide.bitmap.close();
        a.release_background(&id);
      }
    }
  }
  fn crop(slide: &Slide, progress: f64) -> [f32; 4] {
    let w = slide.image.natural_width() as f64;
    let h = slide.image.natural_height() as f64;
    let cover = w.min(h * 1280. / 768.);
    let crop = cover / 1.1;
    [
      ((w - cover) / 2. + (cover - crop) * (1. - progress.clamp(0., 1.))) as f32,
      ((h - crop * 768. / 1280.) / 2.) as f32,
      crop as f32,
      (crop * 768. / 1280.) as f32,
    ]
  }
  pub fn draws(&self) -> Vec<(Quad, [f32; 4])> {
    let mut draws = vec![];
    let elapsed = self.now - self.started.unwrap_or(self.now);
    for (id, previous) in [(&self.outgoing, true), (&self.current, false)] {
      let Some(slide) = self.slides.get(id) else {
        continue;
      };
      let crop = Self::crop(
        slide,
        if self.reduced {
          0.5
        } else if previous {
          1.
        } else {
          elapsed / 10000.
        },
      );
      let t = (elapsed / 500.).clamp(0., 1.) as f32;
      let alpha = if previous || self.outgoing.is_empty() {
        1.
      } else {
        t * t * (3. - 2. * t)
      };
      draws.push((
        Quad {
          texture: slide.texture.clone(),
          rect: [0., 0., 1280., 768.],
          layer: 2,
          alpha,
        },
        [
          crop[0] / slide.image.natural_width() as f32,
          crop[1] / slide.image.natural_height() as f32,
          crop[2] / slide.image.natural_width() as f32,
          crop[3] / slide.image.natural_height() as f32,
        ],
      ));
    }
    draws
  }
  pub fn inspect(&self) -> Vec<V> {
    let elapsed = self.now - self.started.unwrap_or(self.now);
    [(&self.current,"loading-background",false),(&self.outgoing,"loading-background-previous",true)].into_iter().map(|(id,name,previous)|{
   if let Some(slide)=self.slides.get(id){let crop=Self::crop(slide,if self.reduced{0.5}else if previous{1.}else{elapsed/10000.});let t=(elapsed/500.).clamp(0.,1.);let alpha=if previous||self.outgoing.is_empty(){1.}else{t*t*(3.-2.*t)};
    json!({"name":name,"role":"img","label":"","text":"","rect":[0.,0.,1280.,768.],"enabled":true,"alpha":alpha,"visible":true,"source":slide.image.src(),"asset":if id=="cafe"{"mahjong-cafe-anime.avif".to_string()}else{format!("backgrounds/{id}.avif")},"naturalWidth":slide.image.natural_width(),"naturalHeight":slide.image.natural_height(),"crop":crop})
   }else{json!({"name":name,"role":"img","label":"","text":"","rect":[0.,0.,1280.,768.],"enabled":true,"alpha":0.,"visible":false,"source":"","crop":[0.,0.,0.,0.]})}
  }).collect()
  }
  pub fn resources(&self) -> js_sys::Array {
    self
      .slides
      .values()
      .map(|slide| {
        let data = js_sys::Object::new();
        let _ = js_sys::Reflect::set(&data, &"source".into(), &slide.image.src().into());
        let _ = js_sys::Reflect::set(&data, &"bitmap".into(), slide.bitmap.as_ref());
        data.unchecked_into::<JsValue>()
      })
      .collect()
  }
  pub fn clear(&mut self) {
    for (id, slide) in std::mem::take(&mut self.slides) {
      self.gl.delete_texture(Some(&slide.texture));
      // The shared café bitmap remains owned by Assets across menu/table loads.
      if id != "cafe" {
        slide.bitmap.close();
      }
    }
    self.current.clear();
    self.outgoing.clear();
    self.selected.clear();
    self.started = None;
    self.index = 0;
  }
}
impl Drop for LoadingArt {
  fn drop(&mut self) {
    self.clear();
  }
}

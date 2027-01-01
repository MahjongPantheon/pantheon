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

use crate::model::Data;
use serde_json::Value as V;
use std::{
  cell::{Cell, RefCell},
  collections::HashMap,
  rc::Rc,
};
use wasm_bindgen::{closure::Closure, JsCast, JsValue};
use wasm_bindgen_futures::{spawn_local, JsFuture};
use web_sys::{
  CanvasRenderingContext2d as C, HtmlCanvasElement, HtmlImageElement as Image, ImageBitmap,
};

#[wasm_bindgen::prelude::wasm_bindgen(
  inline_js = "export function preparationSurface(w,h) { const c = typeof document === 'undefined' ? new OffscreenCanvas(w,h) : document.createElement('canvas'); c.width=w; c.height=h; return c.getContext('2d'); }"
)]
extern "C" {
  #[wasm_bindgen::prelude::wasm_bindgen(js_name=preparationSurface)]
  fn preparation_surface(w: u32, h: u32) -> JsValue;
}
pub fn surface(w: u32, h: u32) -> C {
  preparation_surface(w, h).unchecked_into()
}
fn image_ready(image: &Image) -> bool {
  image.get_attribute("data-skadi-pending").is_none()
    && image.get_attribute("data-skadi-failed").is_none()
    && image.complete()
    && image.natural_width() > 0
}
async fn browser_task() {
  let task = js_sys::Promise::new(&mut |resolve, _| {
    let callback = Closure::once_into_js(move || {
      let _ = resolve.call0(&JsValue::NULL);
    });
    let _ = web_sys::window()
      .unwrap()
      .set_timeout_with_callback_and_timeout_and_arguments_0(callback.unchecked_ref(), 0);
  });
  let _ = JsFuture::from(task).await;
}
async fn decode_image(image: &Image) -> Result<(), JsValue> {
  if JsFuture::from(image.decode()).await.is_err() {
    // Retry a transient decoder failure once, after the browser can progress.
    // Keep the resource pending throughout; never cache undecoded pixels.
    browser_task().await;
    JsFuture::from(image.decode()).await?;
  }
  Ok(())
}
pub struct Assets {
  pub data: V,
  pub preparer: Option<js_sys::Function>,
  rasters: Rc<RefCell<HashMap<String, RasterSlot>>>,
  raster_sequence: u64,
  optional_images: std::collections::HashSet<String>,
  images: HashMap<String, Image>,
  avatars: Rc<RefCell<HashMap<String, ImageBitmap>>>,
  generations: Rc<RefCell<HashMap<String, u64>>>,
  changed: Rc<Cell<bool>>,
  pending: Rc<Cell<usize>>,
  models: Rc<RefCell<HashMap<String, Option<crate::mesh::PreparedMesh>>>>,
  errors: Rc<RefCell<Vec<String>>>,
  pub atlas_key: String,
  pub value_style: String,
  pub value_key: String,
  pub tile_labels: bool,
  pub tile_model: String,
  pub tile_preview: Option<HtmlCanvasElement>,
  pub tile_preview_key: String,
  value_requested: String,
  labels_requested: bool,
  red_atlas: Option<HtmlCanvasElement>,
}
impl Assets {
  pub fn new(data: V) -> Self {
    Self {
      data,
      preparer: None,
      rasters: Rc::default(),
      raster_sequence: 0,
      optional_images: Default::default(),
      images: HashMap::new(),
      avatars: Rc::default(),
      generations: Rc::default(),
      changed: Rc::default(),
      pending: Rc::default(),
      models: Rc::default(),
      errors: Rc::default(),
      atlas_key: String::new(),
      value_style: "original".into(),
      value_key: String::new(),
      tile_labels: false,
      tile_model: "rounded".into(),
      tile_preview: None,
      tile_preview_key: String::new(),
      value_requested: "original".into(),
      labels_requested: false,
      red_atlas: None,
    }
  }
  pub fn model(&self, name: &str) -> Option<crate::mesh::PreparedMesh> {
    self
      .models
      .borrow()
      .get(name)
      .and_then(|bytes| bytes.clone())
  }
  fn prepare_model(&mut self, name: &str) {
    if self.models.borrow().contains_key(name) {
      return;
    }
    let Some(url) = self.data["urls"][format!("models/{name}.glb")]
      .as_str()
      .map(str::to_string)
    else {
      return;
    };
    self.models.borrow_mut().insert(name.into(), None);
    let models = self.models.clone();
    let pending = self.pending.clone();
    let changed = self.changed.clone();
    let errors = self.errors.clone();
    let id = name.to_string();
    let preparer = self.preparer.clone();
    pending.set(pending.get() + 1);
    spawn_local(async move {
      let result: Result<crate::mesh::PreparedMesh, wasm_bindgen::JsValue> = async {
        if let Some(preparer) = preparer {
          let prepared: Result<crate::mesh::PreparedMesh, JsValue> = async {
            let result = preparer.call3(
              &JsValue::NULL,
              &"model".into(),
              &url.clone().into(),
              &id.clone().into(),
            )?;
            let result = JsFuture::from(js_sys::Promise::resolve(&result)).await?;
            let mut packed = result.dyn_into::<js_sys::Float32Array>()?.to_vec();
            if packed.len() < 16
              || !(packed.len() - 16).is_multiple_of(13)
              || !packed.iter().all(|v| v.is_finite())
            {
              return Err("Invalid prepared table geometry".into());
            }
            let transform = packed[..16].try_into().unwrap();
            packed.drain(..16);
            Ok(crate::mesh::PreparedMesh {
              transform,
              vertices: packed,
            })
          }
          .await;
          if let Ok(prepared) = prepared {
            return Ok(prepared);
          }
        }
        let response: web_sys::Response =
          JsFuture::from(web_sys::window().unwrap().fetch_with_str(&url))
            .await?
            .unchecked_into();
        if !response.ok() {
          return Err("Unable to load table geometry".into());
        }
        let buffer = JsFuture::from(response.array_buffer()?).await?;
        let bytes = js_sys::Uint8Array::new(&buffer).to_vec();
        if bytes.len() < 28 || &bytes[..4] != b"glTF" {
          return Err("Invalid table geometry".into());
        }
        Ok(crate::mesh::PreparedMesh::from_glb(&bytes, &id))
      }
      .await;
      match result {
        Ok(bytes) => {
          models.borrow_mut().insert(id, Some(bytes));
        }
        Err(_) => {
          errors.borrow_mut().push(url);
        }
      }
      pending.set(pending.get() - 1);
      changed.set(true);
    });
  }

  pub fn poll(&self) -> bool {
    self.changed.replace(false)
  }
  pub fn pending(&self) -> usize {
    self.pending.get()
  }
  pub fn loaded_urls(&self) -> Vec<String> {
    self
      .images
      .values()
      .filter(|img| image_ready(img))
      .map(Image::src)
      .collect()
  }
  pub fn startup_resources(&self) -> Vec<String> {
    let mut urls = self.loaded_urls();
    urls.extend(self.models.borrow().iter().filter_map(|(name, prepared)| {
      prepared.as_ref()?;
      self.data["urls"][format!("models/{name}.glb")]
        .as_str()
        .map(str::to_string)
    }));
    urls
  }
  pub fn ready(&self) -> bool {
    self.pending.get() == 0
  }
  pub fn image_failed(&self, name: &str) -> bool {
    self.images.get(name).is_some_and(|image| {
      image.get_attribute("data-skadi-pending").is_none()
        && (image.get_attribute("data-skadi-failed").is_some()
          || image.complete() && image.natural_width() == 0)
    })
  }
  pub fn image_info(&self, name: &str) -> Option<(String, u32, u32)> {
    self
      .images
      .get(name)
      .map(|image| (image.src(), image.natural_width(), image.natural_height()))
  }
  pub fn optional_image(&mut self, name: &str) -> Option<&Image> {
    self.optional_images.insert(name.into());
    self.image(name)
  }
  pub fn image(&mut self, name: &str) -> Option<&Image> {
    if !self.images.contains_key(name)
      && self.preparer.is_some()
      && (name.starts_with("backgrounds/") || name == "mahjong-cafe-anime.avif")
    {
      self.worker_image(name);
    }
    if !self.images.contains_key(name) {
      let url = self.data["urls"][name].as_str()?;
      let img = Image::new().ok()?;
      let _ = img.set_attribute("data-skadi-pending", "true");
      img.set_src(url);
      let changed = self.changed.clone();
      let pending = self.pending.clone();
      // Optional loading slides must never extend the table's critical path.
      let critical = !name.starts_with("backgrounds/") && !self.optional_images.contains(name);
      if critical {
        pending.set(pending.get() + 1);
      }
      let avatar = name.ends_with("Avatar.avif")
        || name == "action_draw.svg"
        || name == "draw_announcement.svg"
        || name == "last_hand_announcement.svg"
        || name.starts_with("backgrounds/")
        || name == "mahjong-cafe-anime.avif";
      let generations = self.generations.clone();
      let generation = *generations.borrow_mut().entry(name.into()).or_default();
      let source = img.clone();
      let key = name.to_string();
      let rasters = self.avatars.clone();
      let errors = self.errors.clone();
      spawn_local(async move {
        let decoded = decode_image(&source).await;
        if let Err(error) = decoded {
          let _ = source.set_attribute("data-skadi-failed", "true");
          errors.borrow_mut().push(source.src());
          web_sys::console::warn_2(
            &format!("Unable to decode Skadi resource: {}", source.src()).into(),
            &error,
          );
        } else if avatar {
          // Pin decoded pixels during startup, after yielding to the browser.
          // Playback and selector paints share the same small raster.
          browser_task().await;
          let c = surface(source.natural_width(), source.natural_height());
          let _ = c.draw_image_with_html_image_element(&source, 0., 0.);
          if let Ok(promise) = web_sys::window()
            .unwrap()
            .create_image_bitmap_with_html_canvas_element(&c.canvas().unwrap())
          {
            if let Ok(bitmap) = JsFuture::from(promise).await {
              let bitmap: ImageBitmap = bitmap.unchecked_into();
              let _ = js_sys::Reflect::set(bitmap.as_ref(), &"src".into(), &source.src().into());
              if generations.borrow().get(&key).copied() == Some(generation) {
                rasters.borrow_mut().insert(key, bitmap);
              } else {
                bitmap.close();
              }
            }
          }
        }
        let _ = source.remove_attribute("data-skadi-pending");
        if critical {
          pending.set(pending.get() - 1);
        }
        // Optional artwork does not hold up the loader, but its completion
        // must still repaint controls such as the shop's background preview.
        changed.set(true);
      });
      self.images.insert(name.into(), img);
    }
    self.images.get(name).filter(|image| image_ready(image))
  }
  fn worker_image(&mut self, name: &str) {
    let Some(url) = self.data["urls"][name].as_str().map(str::to_string) else {
      return;
    };
    let Ok(image) = Image::new() else {
      return;
    };
    let _ = image.set_attribute("data-skadi-pending", "true");
    image.set_src(&url);
    let key = name.to_string();
    let generations = self.generations.clone();
    let generation = *generations.borrow_mut().entry(key.clone()).or_default();
    let preparer = self.preparer.clone().unwrap();
    let critical = !name.starts_with("backgrounds/") && !self.optional_images.contains(name);
    let pending = self.pending.clone();
    let changed = self.changed.clone();
    let errors = self.errors.clone();
    let rasters = self.avatars.clone();
    if critical {
      pending.set(pending.get() + 1);
    }
    self.images.insert(key.clone(), image.clone());
    spawn_local(async move {
      let result: Result<ImageBitmap, JsValue> = async {
        decode_image(&image).await?;
        if generations.borrow().get(&key).copied() != Some(generation) {
          return Err("Artwork preparation canceled".into());
        }
        // Chromium's HTML-image-to-bitmap conversion shifts opaque AVIF
        // colors by up to two levels. Decode large loading images directly
        // from their encoded HTTP-cache response inside the worker instead.
        let promise = preparer.call3(
          &JsValue::NULL,
          &"image".into(),
          &url.clone().into(),
          &"".into(),
        )?;
        let value = JsFuture::from(js_sys::Promise::resolve(&promise)).await?;
        let bitmap = js_sys::Reflect::get(&value, &"bitmap".into())?.dyn_into::<ImageBitmap>()?;
        Ok(bitmap)
      }
      .await;
      let current = generations.borrow().get(&key).copied() == Some(generation);
      // A worker can stop after its feature probe. The browser image remains
      // valid, so retain the established preparation path for that failure.
      let result = if current && result.is_err() && image.complete() && image.natural_width() > 0 {
        async {
          let context = surface(image.natural_width(), image.natural_height());
          context.draw_image_with_html_image_element(&image, 0., 0.)?;
          JsFuture::from(
            web_sys::window()
              .unwrap()
              .create_image_bitmap_with_html_canvas_element(&context.canvas().unwrap())?,
          )
          .await?
          .dyn_into::<ImageBitmap>()
        }
        .await
      } else {
        result
      };
      match result {
        Ok(bitmap) => {
          if current
            && (key.ends_with("Avatar.avif")
              || key.starts_with("backgrounds/")
              || key == "mahjong-cafe-anime.avif")
          {
            let _ = js_sys::Reflect::set(bitmap.as_ref(), &"src".into(), &image.src().into());
            rasters.borrow_mut().insert(key, bitmap);
          } else {
            bitmap.close();
          }
        }
        Err(_) => {
          if current {
            errors.borrow_mut().push(url);
          }
        }
      }
      let _ = image.remove_attribute("data-skadi-pending");
      if critical {
        pending.set(pending.get() - 1);
      }
      changed.set(true);
    });
  }
  pub fn avatar(&self, name: &str) -> Option<ImageBitmap> {
    self.avatars.borrow().get(name).cloned()
  }
  pub fn prepared_face(&self, id: i32, red: bool) -> JsValue {
    if self.tile_labels || red && matches!(id, 19 | 55 | 91) {
      self
        .red_atlas
        .as_ref()
        .map_or(JsValue::NULL, |canvas| canvas.clone().into())
    } else {
      self
        .value_image()
        .map_or(JsValue::NULL, |image| image.clone().into())
    }
  }
  pub fn loaded_image(&self, name: &str) -> JsValue {
    self
      .images
      .get(name)
      .map_or(JsValue::NULL, |image| image.clone().into())
  }
  pub fn release_background(&mut self, id: &str) {
    let name = format!("backgrounds/{id}.avif");
    *self
      .generations
      .borrow_mut()
      .entry(name.clone())
      .or_default() += 1;
    if let Some(image) = self.images.remove(&name) {
      if let Some(preparer) = &self.preparer {
        let _ = preparer.call3(
          &JsValue::NULL,
          &"release".into(),
          &image.src().into(),
          &"".into(),
        );
      }
    }
    if let Some(bitmap) = self.avatars.borrow_mut().remove(&name) {
      bitmap.close();
    }
  }
  pub fn release_backgrounds(&mut self) {
    let ids: Vec<_> = self
      .images
      .keys()
      .filter_map(|name| {
        name
          .strip_prefix("backgrounds/")
          .and_then(|n| n.strip_suffix(".avif"))
          .map(str::to_string)
      })
      .collect();
    for id in ids {
      self.release_background(&id);
    }
  }
  pub fn release_stage(&mut self) {
    self.rasters.borrow_mut().clear();
    self.release_backgrounds();
    // Character cutouts and sticker sheets are large. Drop the old set at
    // table boundaries, retaining the shared small portraits and tile faces.
    let names: Vec<_> = self
      .images
      .keys()
      .filter(|name| {
        name.starts_with("stickers/")
          || name.starts_with("backgrounds/")
          || (name.starts_with("characters/") && !name.ends_with("Avatar.avif"))
      })
      .cloned()
      .collect();
    for name in names {
      *self
        .generations
        .borrow_mut()
        .entry(name.clone())
        .or_default() += 1;
      if let Some(image) = self.images.remove(&name) {
        if let Some(preparer) = &self.preparer {
          let _ = preparer.call3(
            &JsValue::NULL,
            &"release".into(),
            &image.src().into(),
            &"".into(),
          );
        }
      }
      if let Some(bitmap) = self.avatars.borrow_mut().remove(&name) {
        bitmap.close();
      }
    }
  }
  pub fn prepare(&mut self, s: &V) {
    self.tile_model = crate::tile::model(s).into();
    self.image("tile-perch.png");
    if !s["zen"].yes() {
      if s["currentMatchId"].is_null() {
        self.image("mahjong-cafe-anime.avif");
      }
      if !self.images.contains_key("characters/female1Avatar.avif") {
        let names: Vec<_> = self.data["urls"]
          .as_object()
          .unwrap()
          .keys()
          .filter(|n| n.ends_with("Avatar.avif"))
          .cloned()
          .collect();
        for n in names {
          self.image(&n);
        }
      }
    }
    if s["currentMatchId"].is_null() {
      if s["screen"] == "friendly" {
        self.image("practice.svg");
        self.image("close.svg");
      }
      if s["screen"] == "friendly" && !s["zen"].yes() && crate::friendly::available(s) {
        for player in s["friendlyRoom"]["players"].list() {
          if player.is_object() {
            let id = player["characterId"]
              .as_str()
              .filter(|id| !id.is_empty())
              .unwrap_or("female1");
            self.image(&format!("characters/{id}.avif"));
          }
        }
      }
      if s["screen"] == "welcome" && !s["zen"].yes() {
        self.image("coin.svg");
        self.image("ticket-silver.svg");
      }
      if s["screen"] == "welcome" && s["welcome"]["page"].n() > 0 && !s["zen"].yes() {
        self.image("characters/female1.avif");
      }
      if s["screen"] == "profile" {
        self.prepare_values(crate::tile::artwork(s), s["tileLabels"].yes());
      }
      if !s["zen"].yes()
        && s["collectionReady"].yes()
        && matches!(
          s["screen"].s(),
          "home" | "lobby" | "events" | "watch" | "characters"
        )
      {
        let id = if s["screen"] == "characters" {
          s["collection"]["characters"]
            .list()
            .iter()
            .find(|c| c["id"] == s["viewed"])
            .map(|c| c["artwork"].s())
            .unwrap_or(s["character"].s())
        } else {
          s["character"].s()
        };
        self.image(&format!("characters/{id}.avif"));
      }
      return;
    }
    for name in [
      "tableBorder",
      "center",
      crate::tile::model_name(&self.tile_model),
      "riichiStick",
    ] {
      self.prepare_model(name);
    }
    for icon in [
      "controls/sort.svg",
      "controls/win.svg",
      "controls/repeat.svg",
      "controls/wall.svg",
      "replay/eye.svg",
      "replay/next.svg",
    ] {
      self.image(icon);
    }
    self.prepare_values(crate::tile::artwork(s), s["tileLabels"].yes());
    self.image(&format!("cosmetics/back-{}.avif", s["back"].s()));
    for title in crate::declarations::TITLES {
      let ext = if title == "draw" { "svg" } else { "avif" };
      self.image(&format!("action_{title}.{ext}"));
    }
    self.image("draw_announcement.svg");
    self.image("last_hand_announcement.svg");
    if s["canExportReplay"].yes() {
      self.image("replay/export.svg");
    }
    self.image("table-font/glyphs.png");
    self.image("floor.avif");
    self.image("indicator_riichi.avif");
    self.image("indicator_honba.avif");
    self.image(&format!("surface/{}.avif", s["surface"].s()));
    for id in 1..=6 {
      self.image(&format!("ranks/rating-stars-{id}.svg"));
    }
    if !s["zen"].yes() && !s["profilesLoading"].yes() {
      if s["players"].list().iter().any(|p| p["bot"].yes()) {
        self.image("practice.svg");
      }
      for p in s["players"].list() {
        let stick = s["cosmetics"][p["id"].to_string()]["riichiStick"].s();
        if !matches!(stick, "" | "classic") {
          self.prepare_model(&format!("cosmetic-{stick}"));
        }
        let character = p["character"].s();
        self.image(&format!(
          "stickers/{}/atlas.avif",
          character.trim_end_matches("_bond")
        ));
        self.image(&format!("characters/{}.avif", p["character"].s()));
      }
    }
  }
  fn prepare_values(&mut self, style: &str, labels: bool) {
    self.value_requested = style.into();
    self.labels_requested = labels;
    let name = crate::tile::atlas_name(style);
    if self.value_image().is_some() {
      self.optional_image(name);
    } else {
      self.image(name);
    }
    self.prepare_red_faces();
  }
  pub fn prepare_tile_settings(&mut self, s: &V) {
    self.tile_model = crate::tile::model(s).into();
    self.prepare_model(crate::tile::model_name(&self.tile_model));
    self.prepare_values(crate::tile::artwork(s), s["tileLabels"].yes());
  }
  pub fn value_image(&self) -> Option<&Image> {
    self
      .images
      .get(crate::tile::atlas_name(&self.value_style))
      .filter(|image| image_ready(image))
  }
  pub fn prepared_values(&self) -> Option<&HtmlCanvasElement> {
    self.red_atlas.as_ref()
  }
  pub fn prepare_red_faces(&mut self) {
    let key = if self.labels_requested {
      format!("{}:labels", self.value_requested)
    } else {
      self.value_requested.clone()
    };
    if self.value_key == key && self.red_atlas.is_some() {
      return;
    }
    let Some(image) = self
      .images
      .get(crate::tile::atlas_name(&self.value_requested))
      .filter(|image| image_ready(image))
      .cloned()
    else {
      return;
    };
    let c = surface(crate::tile::ATLAS_WIDTH, crate::tile::ATLAS_HEIGHT);
    if c
      .draw_image_with_html_image_element(&image, 0., 0.)
      .is_err()
    {
      return;
    }
    // Prepare only the three red-five cells once per selected atlas. White
    // details in vector artwork must survive the tint, just as on the GPU.
    for kind in [4, 13, 22] {
      let [x, y, w, h] = crate::tile::frame(kind);
      let Ok(data) = c.get_image_data(x, y, w, h) else {
        return;
      };
      let mut pixels = data.data().0;
      for pixel in pixels.as_chunks_mut::<4>().0 {
        *pixel = crate::tile::red_ink(*pixel);
      }
      let Ok(data) = web_sys::ImageData::new_with_u8_clamped_array_and_sh(
        wasm_bindgen::Clamped(pixels.as_slice()),
        w as u32,
        h as u32,
      ) else {
        return;
      };
      let [rx, ry, _, _] = crate::tile::value_frame(kind * 4 + 3, true);
      if c.put_image_data(&data, rx, ry).is_err() {
        return;
      }
    }
    if self.labels_requested {
      // Overlay annotations on the original cell; the main glyph never moves.
      c.set_font("bold 60px sans-serif");
      c.set_text_align("left");
      c.set_text_baseline("top");
      c.set_fill_style_str("#171021");
      c.set_stroke_style_str("#ffffff");
      // Filling covers the inner half, leaving an outline as wide as the stem.
      c.set_line_width(16.);
      c.set_line_join("round");
      for kind in 0..37 {
        let [x, y, _, _] = crate::tile::frame(kind);
        let label = crate::tile::label(kind);
        let _ = c.stroke_text(label, x + 12., y + 4.);
        let _ = c.fill_text(label, x + 12., y + 4.);
      }
    }
    // Keep a red dot in the open space between the five's glyphs. A pale
    // outline separates it from every artwork style, with or without labels.
    let [r, g, b] = crate::tile::RED_INK;
    c.set_fill_style_str(&format!("rgb({r},{g},{b})"));
    c.set_stroke_style_str("#fff8ec");
    c.set_line_width(4.);
    for id in [19, 55, 91] {
      let [x, y, _, _] = crate::tile::value_frame(id, true);
      let [dx, dy] = if id == 91 { [100., 22.] } else { [18., 150.] };
      c.begin_path();
      let _ = c.arc(x + dx, y + dy, 10., 0., std::f64::consts::TAU);
      c.stroke();
      c.fill();
    }
    self.value_style.clone_from(&self.value_requested);
    self.value_key = key;
    self.tile_labels = self.labels_requested;
    self.red_atlas = c.canvas();
    self.changed.set(true);
  }
  pub fn draw_value(&self, c: &C, id: i32, red: bool, [x, y, w, h]: [f64; 4]) -> bool {
    if !(0..136).contains(&id) {
      return false;
    }
    let [sx, sy, sw, sh] = crate::tile::value_frame(id, red);
    if self.tile_labels || red && matches!(id, 19 | 55 | 91) {
      self.red_atlas.as_ref().is_some_and(|image| {
        c.draw_image_with_html_canvas_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
          image, sx, sy, sw, sh, x, y, w, h,
        )
        .is_ok()
      })
    } else {
      self.value_image().is_some_and(|image| {
        c.draw_image_with_html_image_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
          image, sx, sy, sw, sh, x, y, w, h,
        )
        .is_ok()
      })
    }
  }
}

impl Drop for Assets {
  fn drop(&mut self) {
    self.generations.borrow_mut().clear();
    self.rasters.borrow_mut().clear();
    for bitmap in self.avatars.borrow_mut().drain().map(|(_, b)| b) {
      bitmap.close();
    }
  }
}

pub struct Raster {
  pub bitmap: ImageBitmap,
}
impl Drop for Raster {
  fn drop(&mut self) {
    self.bitmap.close();
  }
}
struct RasterSlot {
  key: String,
  generation: u64,
  value: Option<Rc<Raster>>,
  failed: bool,
}
impl Assets {
  pub fn release_raster(&mut self, slot: &str) {
    self.rasters.borrow_mut().remove(slot);
  }
  pub fn raster(
    &mut self,
    slot: &str,
    kind: &str,
    image: &Image,
    options: V,
  ) -> Option<Rc<Raster>> {
    let preparer = self.preparer.clone()?;
    let url = image.src();
    let options = options.to_string();
    let key = format!("{kind}:{url}:{options}");
    if let Some(entry) = self
      .rasters
      .borrow()
      .get(slot)
      .filter(|entry| entry.key == key)
    {
      return entry.value.clone();
    }
    self.raster_sequence += 1;
    let generation = self.raster_sequence;
    self.rasters.borrow_mut().insert(
      slot.into(),
      RasterSlot {
        key,
        generation,
        value: None,
        failed: false,
      },
    );
    let slot = slot.to_string();
    let kind = kind.to_string();
    let rasters = self.rasters.clone();
    let pending = self.pending.clone();
    let changed = self.changed.clone();
    pending.set(pending.get() + 1);
    spawn_local(async move {
      let result: Result<Raster, JsValue> = async {
        let promise = preparer.call3(&JsValue::NULL, &kind.into(), &url.into(), &options.into())?;
        let result = JsFuture::from(js_sys::Promise::resolve(&promise)).await?;
        let bitmap: ImageBitmap = js_sys::Reflect::get(&result, &"bitmap".into())?.dyn_into()?;
        Ok(Raster { bitmap })
      }
      .await;
      if let Some(entry) = rasters
        .borrow_mut()
        .get_mut(&slot)
        .filter(|entry| entry.generation == generation)
      {
        match result {
          Ok(value) => entry.value = Some(Rc::new(value)),
          Err(error) => {
            entry.failed = true;
            web_sys::console::warn_1(&error);
          }
        }
      } // Dropping a canceled Raster closes its transferred bitmap.
      pending.set(pending.get() - 1);
      changed.set(true);
    });
    None
  }
  pub fn raster_failed(&self, slot: &str) -> bool {
    self
      .rasters
      .borrow()
      .get(slot)
      .is_some_and(|entry| entry.failed)
  }
}

pub enum Pixels {
  Canvas(HtmlCanvasElement),
  Bitmap(Rc<Raster>),
}
impl Pixels {
  pub fn upload(
    &self,
    gl: &web_sys::WebGl2RenderingContext,
    texture: &web_sys::WebGlTexture,
  ) -> Result<(), JsValue> {
    use web_sys::WebGl2RenderingContext as Gl;
    gl.bind_texture(Gl::TEXTURE_2D, Some(texture));
    gl.pixel_storei(Gl::UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    match self {
      Self::Canvas(canvas) => gl.tex_image_2d_with_u32_and_u32_and_html_canvas_element(
        Gl::TEXTURE_2D,
        0,
        Gl::RGBA as i32,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        canvas,
      ),
      Self::Bitmap(raster) => gl.tex_image_2d_with_u32_and_u32_and_image_bitmap(
        Gl::TEXTURE_2D,
        0,
        Gl::RGBA as i32,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        &raster.bitmap,
      ),
    }
  }
}
impl Assets {
  pub fn pixels(&mut self, slot: &str, image: &Image, options: V) -> Option<Pixels> {
    if self.preparer.is_some() {
      if let Some(raster) = self.raster(slot, "raster", image, options.clone()) {
        return Some(Pixels::Bitmap(raster));
      }
      if !self.raster_failed(slot) {
        return None;
      }
    }
    Some(Pixels::Canvas(crate::preparation::paint_image(
      image, &options,
    )))
  }
}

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

//! Prepared menu artwork. Animation only changes quad position and opacity.
use crate::{assets::Assets, model::Data, render::texture};
use serde_json::{json, Value as V};
use std::collections::{BTreeMap, HashMap};
use wasm_bindgen::JsValue;
use web_sys::{WebGl2RenderingContext as Gl, WebGlTexture};

pub struct Quad {
  pub texture: WebGlTexture,
  pub rect: [f32; 4],
  pub layer: i32,
  pub alpha: f32,
}
struct Art {
  texture: WebGlTexture,
  quad: [f32; 4],
  bounds: [f32; 4],
  source: String,
  natural: [u32; 2],
  metadata: V,
  uploads: usize,
  used: u64,
}
pub struct MenuArt {
  gl: Gl,
  cache: BTreeMap<String, Art>,
  uploads: HashMap<String, usize>,
  background: Option<Art>,
  background_key: String,
  current: String,
  outgoing: String,
  wanted: String,
  requested: f64,
  since: f64,
  sequence: u64,
  visible: bool,
  failed: bool,
  zen: bool,
  reduced: bool,
  mirrored: bool,
  challenge_key: String,
  friendly: Vec<(usize, String)>,
  friendly_visible: bool,
  friendly_background: Option<WebGlTexture>,
}
impl MenuArt {
  pub fn new(gl: &Gl) -> Self {
    Self {
      gl: gl.clone(),
      cache: BTreeMap::new(),
      uploads: HashMap::new(),
      background: None,
      background_key: String::new(),
      current: String::new(),
      outgoing: String::new(),
      wanted: String::new(),
      requested: 0.,
      since: 0.,
      sequence: 0,
      visible: false,
      failed: false,
      zen: false,
      reduced: false,
      mirrored: false,
      challenge_key: String::new(),
      friendly: vec![],
      friendly_visible: false,
      friendly_background: None,
    }
  }
  fn upload_pixels(&self, pixels: &crate::assets::Pixels) -> Result<WebGlTexture, JsValue> {
    let texture = texture(&self.gl)?;
    if let Err(error) = pixels.upload(&self.gl, &texture) {
      self.gl.delete_texture(Some(&texture));
      return Err(error);
    }
    Ok(texture)
  }
  fn desired(s: &V) -> Option<String> {
    if s["screen"] == "draw-result" && s["draw"]["challenge"].is_object() && !s["zen"].yes() {
      let id = s["draw"]["challenge"]["characterId"].s();
      return (!id.is_empty()).then(|| id.into());
    }
    if s["screen"] == "welcome" && !s["zen"].yes() {
      return (s["welcome"]["page"].n() > 0 && !s["welcome"]["checking"].yes())
        .then(|| "female1".into());
    }
    if s["zen"].yes()
      || s["onlinePlayersOpen"].yes()
      || !s["collectionReady"].yes()
      || !matches!(
        s["screen"].s(),
        "home" | "lobby" | "events" | "watch" | "characters"
      )
    {
      return None;
    }
    let id = match s["screen"].s() {
      "characters" => s["viewed"].s(),
      _ => "",
    };
    Some(
      s["collection"]["characters"]
        .list()
        .iter()
        .find(|c| c["id"] == id)
        .map(|c| c["artwork"].s())
        .unwrap_or(s["character"].s())
        .into(),
    )
  }
  pub fn prepare(&mut self, a: &mut Assets, s: &V, now: f64, width: u32, reduced: bool) {
    self.zen = s["zen"].yes();
    self.reduced = reduced;
    let effect = match s["screen"].s() {
      "draw-result" => "brightness(0.18) blur(8px)",
      "SILVER" | "GOLD" => "brightness(0.55) blur(3px)",
      _ => "brightness(0.55)",
    };
    if !self.zen && (self.background.is_none() || self.background_key != effect) {
      if let Some(img) = a.image("mahjong-cafe-anime.avif").cloned() {
        let pixels = a.pixels("menu-background", &img, json!({"filter":effect}));
        let prepared = pixels.and_then(|pixels| self.upload_pixels(&pixels).ok());
        if let Some(texture) = prepared {
          if let Some(old) = self.background.take() {
            self.gl.delete_texture(Some(&old.texture));
          }
          self.background_key = effect.into();
          let width = 1672. * 768. / 941.;
          let rect = [(1280. - width) / 2., 0., width, 768.];
          self.background = Some(Art {
            texture,
            quad: rect,
            bounds: rect,
            source: img.src(),
            natural: [img.natural_width(), img.natural_height()],
            metadata: V::Null,
            uploads: 1,
            used: 0,
          });
        }
      }
    }
    self.prepare_friendly(a, s, width);
    let wanted = Self::desired(s).unwrap_or_default();
    let mirrored = s["screen"] == "draw-result" && s["draw"]["challenge"].is_object();
    let challenge_key = if mirrored {
      format!(
        "{}:{}",
        s["draw"]["challenge"]["id"].s(),
        s["draw"]["challenge"]["status"].s()
      )
    } else {
      String::new()
    };
    if mirrored != self.mirrored || challenge_key != self.challenge_key {
      // Reuse the prepared pixels, but start a new entrance on the other side.
      self.current.clear();
      self.outgoing.clear();
      self.mirrored = mirrored;
      self.challenge_key = challenge_key;
    }
    self.visible = !wanted.is_empty();
    if wanted != self.wanted {
      self.wanted = wanted;
      self.requested = now;
    }
    if !self.visible {
      return;
    }
    self.failed = a.image_failed(&format!("characters/{}.avif", self.wanted));
    self.sequence += 1;
    let key = format!("{}:{width}", self.wanted);
    if !self.cache.contains_key(&key) {
      let id = self.wanted.clone();
      if let Some(img) = a.image(&format!("characters/{id}.avif")).cloned() {
        let f = a.data["frames"][&id].clone();
        let head = f["headSize"].as_f64().unwrap_or(1.).max(1.) as f32;
        let scale = 182.4 / head;
        let w = img.natural_width() as f32 * scale;
        let h = img.natural_height() as f32 * scale;
        let x = 960. - scale * f["headCenter"].n() as f32;
        let y = 76.8 - scale * f["headTop"].n() as f32;
        let pad = 48.;
        let density = width as f64 / 1280.;
        let pixels = a.pixels(
          "menu-portrait",
          &img,
          json!({
            "width":((w+pad*2.) as f64*density).ceil() as u32,
            "height":((h+pad*2.) as f64*density).ceil() as u32,
            "scale":density,"rect":[pad as f64,pad as f64,w as f64,h as f64],
            "shadow":{"color":"rgba(0,0,0,0.6)","blur":14.*density,"x":8.*density,"y":12.*density}
          }),
        );
        let prepared = pixels.and_then(|pixels| self.upload_pixels(&pixels).ok());
        if let Some(texture) = prepared {
          let uploads = self.uploads.entry(id.clone()).or_default();
          *uploads += 1;
          self.cache.insert(key.clone(),Art{texture,quad:[x-pad,y-pad,w+pad*2.,h+pad*2.],bounds:[x,y,w,h],source:img.src(),natural:[img.natural_width(),img.natural_height()],metadata:json!({"characterId":id,"headSize":head,"widthPerHead":img.natural_width() as f32/head,"headCenter":f["headCenter"].n() as f32/head,"baseLeft":x,"duration":400}),uploads:*uploads,used:self.sequence});
        }
      }
    }
    if self.cache.contains_key(&key) {
      if self.current != key {
        self.outgoing = self.current.clone();
        self.current = key.clone();
        self.since = if reduced { now - 400. } else { now };
      }
      self.cache.get_mut(&key).unwrap().used = self.sequence;
    }
    while self.cache.len() > 3 {
      let stale = self
        .cache
        .iter()
        .filter(|(k, _)| **k != self.current && **k != self.outgoing)
        .min_by_key(|(_, art)| art.used)
        .map(|(key, _)| key.clone());
      let Some(stale) = stale else { break };
      if let Some(art) = self.cache.remove(&stale) {
        self.gl.delete_texture(Some(&art.texture));
      }
    }
  }
  fn progress(&self, now: f64) -> f32 {
    if self.reduced {
      1.
    } else {
      let t = ((now - self.since) / 400.).clamp(0., 1.) as f32;
      t * t * (3. - 2. * t)
    }
  }
  fn prepare_friendly(&mut self, a: &mut Assets, s: &V, width: u32) {
    self.friendly.clear();
    self.friendly_visible =
      s["screen"] == "friendly" && !s["zen"].yes() && crate::friendly::available(s);
    if !self.friendly_visible {
      return;
    }
    // Prepare the four frosted windows once; Ready updates only repaint the small GUI labels.
    if self.friendly_background.is_none() {
      if let Some(img) = a.image("mahjong-cafe-anime.avif").cloned() {
        let w = 1672. * 768. / 941.;
        let clips = (0..4)
          .map(|slot| crate::friendly::portrait_clip(crate::friendly::column(slot)))
          .collect::<Vec<_>>();
        let pixels = a.pixels(
          "friendly-background",
          &img,
          json!({
            "width":1280, "height":768, "rect":[(1280.-w)/2.,0.,w,768.],
            "filter":"brightness(0.55) blur(8px)", "clipPaths":clips,
          }),
        );
        self.friendly_background = pixels.and_then(|pixels| self.upload_pixels(&pixels).ok());
      }
    }
    self.sequence += 1;
    for (slot, player) in s["friendlyRoom"]["players"]
      .list()
      .iter()
      .take(4)
      .enumerate()
    {
      if !player.is_object() {
        continue;
      }
      let id = player["characterId"]
        .as_str()
        .filter(|id| !id.is_empty())
        .unwrap_or("female1");
      let key = format!("friendly:{id}:{width}");
      if !self.cache.contains_key(&key) {
        if let Some(img) = a.image(&format!("characters/{id}.avif")).cloned() {
          let frame = a.data["frames"][id].clone();
          let head = frame["headSize"].as_f64().unwrap_or(1.).max(1.);
          let scale = 182.4 / head;
          let density = width as f64 / 1280.;
          let pixels = a.pixels(&format!("friendly-portrait-{slot}"), &img, json!({
            "width": (300.*density).ceil() as u32,
            "height": (crate::friendly::ART_HEIGHT*density).ceil() as u32,
            "scale": density,
            "clipPaths": [crate::friendly::portrait_clip([0.,0.,300.,crate::friendly::ART_HEIGHT])],
            "rect": [150.-scale*frame["headCenter"].n() as f64, 16.-scale*frame["headTop"].n() as f64, img.natural_width() as f64*scale, img.natural_height() as f64*scale],
          }));
          if let Some(texture) = pixels.and_then(|pixels| self.upload_pixels(&pixels).ok()) {
            let uploads = self.uploads.entry(format!("friendly:{id}")).or_default();
            *uploads += 1;
            self.cache.insert(key.clone(), Art { texture, quad:[0.,0.,300.,crate::friendly::ART_HEIGHT as f32],
              bounds:[0.,0.,300.,crate::friendly::ART_HEIGHT as f32], source:img.src(), natural:[img.natural_width(),img.natural_height()],
              metadata:json!({"characterId":id,"headSize":head,"faceHeight":182.4,"artworkUploads":*uploads,"clipPoints":crate::friendly::portrait_clip([0.,0.,300.,crate::friendly::ART_HEIGHT])}), uploads:*uploads, used:self.sequence });
          }
        }
      }
      if let Some(art) = self.cache.get_mut(&key) {
        art.used = self.sequence;
        self.friendly.push((slot, key));
      }
    }
    while self.cache.len() > 7 {
      let stale = self
        .cache
        .iter()
        .filter(|(key, _)| {
          **key != self.current
            && **key != self.outgoing
            && !self.friendly.iter().any(|(_, active)| active == *key)
        })
        .min_by_key(|(_, art)| art.used)
        .map(|(key, _)| key.clone());
      let Some(stale) = stale else { break };
      if let Some(art) = self.cache.remove(&stale) {
        self.gl.delete_texture(Some(&art.texture));
      }
    }
  }
  fn pending(&self) -> bool {
    self.visible && !self.failed && !self.current.starts_with(&format!("{}:", self.wanted))
  }
  pub fn ready(&self) -> bool {
    (self.zen || self.background.is_some()) && !self.pending()
  }
  pub fn active(&self, now: f64) -> bool {
    self.visible && (self.pending() || self.progress(now) < 1.)
  }
  fn portrait_rect(&self, mut rect: [f32; 4], offset: f32) -> [f32; 4] {
    if self.mirrored {
      rect[0] = 1280. - rect[0] - rect[2] - offset;
    } else {
      rect[0] += offset;
    }
    rect
  }
  fn portrait_quad(&self, art: &Art, offset: f32, alpha: f32) -> Quad {
    let mut rect = self.portrait_rect(art.quad, offset);
    if self.mirrored {
      // Reverse the GPU quad so its existing texture is reflected horizontally.
      rect[0] += rect[2];
      rect[2] = -rect[2];
    }
    Quad {
      texture: art.texture.clone(),
      rect,
      layer: 0,
      alpha,
    }
  }
  fn spinner_rect(&self) -> [f32; 4] {
    [if self.mirrored { 296. } else { 936. }, 360., 48., 48.]
  }
  pub fn quads(&self, now: f64) -> Vec<Quad> {
    let mut quads = vec![];
    if !self.zen {
      if let Some(art) = &self.background {
        quads.push(Quad {
          texture: art.texture.clone(),
          rect: art.quad,
          layer: 0,
          alpha: 1.,
        });
      }
    }
    if self.visible {
      let progress = self.progress(now);
      if progress < 1. {
        if let Some(art) = self.cache.get(&self.outgoing) {
          quads.push(self.portrait_quad(art, 0., 1. - progress));
        }
      }
      if let Some(art) = self.cache.get(&self.current) {
        quads.push(self.portrait_quad(art, 120. * (1. - progress), progress));
      }
      if self.pending() && now - self.requested >= 1000. {
        if let Some(art) = &self.background {
          quads.push(Quad {
            texture: art.texture.clone(),
            rect: self.spinner_rect(),
            layer: 4,
            alpha: if self.reduced { 0. } else { now as f32 },
          });
        }
      }
    }
    if self.friendly_visible {
      if let Some(texture) = &self.friendly_background {
        quads.push(Quad {
          texture: texture.clone(),
          rect: [0., 0., 1280., 768.],
          layer: 0,
          alpha: 1.,
        });
      }
    }
    for (slot, key) in &self.friendly {
      if let Some(art) = self.cache.get(key) {
        let rect = crate::friendly::column(*slot);
        quads.push(Quad {
          texture: art.texture.clone(),
          rect: [
            rect[0] as f32,
            rect[1] as f32,
            300.,
            crate::friendly::ART_HEIGHT as f32,
          ],
          layer: 0,
          alpha: 1.,
        });
      }
    }
    quads
  }
  pub fn inspect(&self, now: f64) -> Vec<V> {
    let mut nodes = vec![];
    if !self.zen {
      if let Some(art) = &self.background {
        nodes.push(json!({"name":"menu-background","role":"img","label":"","text":"","rect":art.bounds,"source":art.source,"naturalWidth":art.natural[0],"naturalHeight":art.natural[1],"enabled":true,"alpha":1.}));
      }
    }
    if self.visible {
      let alpha = self.progress(now);
      if let Some(art) = self.cache.get(&self.current) {
        let offset = 120. * (1. - alpha);
        let rect = self.portrait_rect(art.bounds, offset);
        let mut metadata = art.metadata.clone();
        metadata["artworkUploads"] = art.uploads.into();
        metadata["mirrored"] = self.mirrored.into();
        metadata["visualOffsetX"] = (if self.mirrored { -offset } else { offset }).into();
        metadata["baseLeft"] = self.portrait_rect(art.bounds, 0.)[0].into();
        if self.mirrored {
          metadata["headCenter"] = (metadata["widthPerHead"].as_f64().unwrap_or_default()
            - metadata["headCenter"].as_f64().unwrap_or_default())
          .into();
        }
        nodes.push(json!({"name":"menu-portrait","role":"img","label":"","text":"","rect":rect,"source":art.source,"naturalWidth":art.natural[0],"naturalHeight":art.natural[1],"metadata":metadata,"enabled":true,"alpha":alpha}));
      }
      nodes.push(json!({"name":"portrait-loading","role":"progressbar","label":"","text":"","rect":self.spinner_rect(),"enabled":true,"alpha":if self.pending()&&now-self.requested>=1000.{1}else{0}}));
    }
    if self.friendly_visible && self.friendly_background.is_some() {
      nodes.push(json!({"name":"friendly-background","role":"img","label":"","text":"","rect":[0.,0.,1280.,768.],"metadata":{"blur":8,"artworkUploads":1},"enabled":true,"alpha":1.}));
    }
    for (slot, key) in &self.friendly {
      if let Some(art) = self.cache.get(key) {
        let rect = crate::friendly::column(*slot);
        nodes.push(json!({"name":format!("friendly-portrait-{slot}"),"role":"img","label":"","text":"",
          "rect":[rect[0],rect[1],300.,crate::friendly::ART_HEIGHT],"source":art.source,"naturalWidth":art.natural[0],"naturalHeight":art.natural[1],"metadata":art.metadata,"enabled":true,"alpha":1.}));
      }
    }
    nodes
  }
}
impl Drop for MenuArt {
  fn drop(&mut self) {
    for art in self.cache.values() {
      self.gl.delete_texture(Some(&art.texture));
    }
    if let Some(art) = &self.background {
      self.gl.delete_texture(Some(&art.texture));
    }
    if let Some(texture) = &self.friendly_background {
      self.gl.delete_texture(Some(texture));
    }
  }
}

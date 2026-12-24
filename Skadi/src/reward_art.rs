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

//! The two GPU quads used by Skadi's invitation reward reveal.
use crate::{
  assets::{surface, Assets},
  model::Data,
  render::{program, texture},
};
use serde_json::{json, Value as V};
use wasm_bindgen::JsValue;
use web_sys::{WebGl2RenderingContext as Gl, WebGlTexture};

pub(crate) const ICON_RECT: [f32; 4] = [520., 234., 240., 240.];

struct Art {
  texture: WebGlTexture,
  rect: [f32; 4],
  source: String,
  natural: [u32; 2],
}
pub struct RewardArt {
  gl: Gl,
  reveal: crate::render::Program,
  light: crate::render::Program,
  art: Option<Art>,
  glow: Option<Art>,
  key: String,
  source: String,
  rect: [f32; 4],
  glow_rect: [f32; 4],
  started: f64,
  prepared: f64,
  reduced: bool,
  visible: bool,
}
impl RewardArt {
  pub fn new(gl: &Gl) -> Result<Self, JsValue> {
    Ok(Self {
      gl: gl.clone(),
      reveal: program(
        gl,
        include_str!("quad.vert"),
        include_str!("reward_reveal.frag"),
      )?,
      light: program(
        gl,
        include_str!("quad.vert"),
        include_str!("reward_light.frag"),
      )?,
      art: None,
      glow: None,
      key: String::new(),
      source: String::new(),
      rect: [0.; 4],
      glow_rect: [0.; 4],
      started: 0.,
      prepared: 0.,
      reduced: false,
      visible: false,
    })
  }
  fn prepare_art(&self, a: &mut Assets, source: &str, rect: [f32; 4], width: u32) -> Option<Art> {
    let img = a.image(source)?.clone();
    let density = width as f64 / 1280.;
    let c = surface(
      (rect[2] as f64 * density).ceil() as u32,
      (rect[3] as f64 * density).ceil() as u32,
    );
    let scale = (c.canvas()?.width() as f64 / img.natural_width() as f64)
      .min(c.canvas()?.height() as f64 / img.natural_height() as f64);
    let w = img.natural_width() as f64 * scale;
    let h = img.natural_height() as f64 * scale;
    c.draw_image_with_html_image_element_and_dw_and_dh(
      &img,
      (c.canvas()?.width() as f64 - w) / 2.,
      (c.canvas()?.height() as f64 - h) / 2.,
      w,
      h,
    )
    .ok()?;
    let tex = texture(&self.gl).ok()?;
    self.gl.bind_texture(Gl::TEXTURE_2D, Some(&tex));
    self
      .gl
      .tex_image_2d_with_u32_and_u32_and_html_canvas_element(
        Gl::TEXTURE_2D,
        0,
        Gl::RGBA as i32,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        &c.canvas()?,
      )
      .ok()?;
    Some(Art {
      texture: tex,
      rect,
      source: img.src(),
      natural: [img.natural_width(), img.natural_height()],
    })
  }
  fn clear(&mut self) {
    for art in [&mut self.art, &mut self.glow] {
      if let Some(art) = art.take() {
        self.gl.delete_texture(Some(&art.texture));
      }
    }
  }
  pub fn prepare(&mut self, a: &mut Assets, s: &V, now: f64, width: u32, reduced: bool) {
    let was_visible = self.visible;
    self.visible = s["screen"] == "draw-result" && !s["draw"]["challenge"].is_object();
    self.reduced = reduced;
    if !self.visible {
      return;
    }
    if !was_visible {
      self.started = now;
      self.prepared = now;
    }
    let key = format!("{}:{width}", s["draw"]);
    if key != self.key {
      self.clear();
      self.key = key;
      self.started = now;
      self.prepared = now;
      let character = s["draw"]["characterId"].s();
      let human = !character.is_empty();
      let center = 640.;
      self.rect = if human {
        [340., 98., 600., 528.]
      } else {
        ICON_RECT
      };
      let size = if human { 620. } else { 430. };
      let floor = self.rect[1] + self.rect[3] + if human { -18. } else { 6. };
      self.glow_rect = [center - size / 2., floor - 0.875 * size, size, size];
      self.source = if human {
        format!("characters/{character}.avif")
      } else if s["draw"]["gems"].n() > 0 {
        "gem.svg".into()
      } else if s["draw"]["ticketType"] == "SILVER" {
        "ticket-silver.svg".into()
      } else {
        "ticket-gold.svg".into()
      };
    }
    if self.art.is_none() {
      self.art = self.prepare_art(a, &self.source, self.rect, width);
      if self.art.is_some() {
        self.prepared = now;
      }
    }
    if self.glow.is_none() {
      self.glow = self.prepare_art(a, "reward-rays.svg", self.glow_rect, width);
    }
  }
  fn ease(t: f64) -> f32 {
    let t = t.clamp(0., 1.) as f32;
    t * t * (3. - 2. * t)
  }
  fn progress(&self, now: f64) -> (f32, f32) {
    if self.reduced {
      (1., 1.)
    } else {
      (
        Self::ease((now - self.started) / 440.),
        Self::ease((now - self.prepared - 180.) / 1380.),
      )
    }
  }
  pub fn active(&self) -> bool {
    self.visible && !self.reduced
  }
  pub fn render(&self, now: f64) {
    if !self.visible {
      return;
    }
    let (glow, reveal) = self.progress(now);
    for (art, program, animation, opacity) in [
      (
        &self.glow,
        &self.light,
        if self.reduced {
          0.
        } else {
          (now - self.started) as f32
        },
        glow,
      ),
      (&self.art, &self.reveal, reveal, 1. - (1. - reveal).powi(3)),
    ] {
      let Some(art) = art else {
        continue;
      };
      let g = &self.gl;
      g.bind_vertex_array(None);
      g.disable(Gl::DEPTH_TEST);
      g.depth_mask(false);
      g.enable(Gl::BLEND);
      g.use_program(Some(program));
      g.bind_texture(Gl::TEXTURE_2D, Some(&art.texture));
      g.uniform4fv_with_f32_array(program.location(g, "rect").as_ref(), &art.rect);
      g.uniform2f(
        program.location(g, "artSize").as_ref(),
        art.rect[2],
        art.rect[3],
      );
      g.uniform1f(program.location(g, "animation").as_ref(), animation);
      g.uniform1f(program.location(g, "opacity").as_ref(), opacity);
      let sparks = [
        204., -61., 305., 390., 68., 402., 262., -68., 433., 428., 68., 250., 193., -45., 202.,
        374., 38., 335., 236., -73., 264., 412., 63., 186., 285., -43., 348., 352., 69., 469.,
        228., -28., 153., 403., 54., 300.,
      ];
      g.uniform3fv_with_f32_array(program.location(g, "sparks[0]").as_ref(), &sparks);
      g.draw_arrays(Gl::TRIANGLE_STRIP, 0, 4);
    }
  }
  pub fn inspect(&self, now: f64) -> Vec<V> {
    if !self.visible {
      return vec![];
    }
    let (glow, reveal) = self.progress(now);
    [(&self.glow,"reward-glow",glow),(&self.art,"reward-art",1.-(1.-reveal).powi(3))].into_iter().filter_map(|(art,name,alpha)|art.as_ref().map(|art|json!({"name":name,"role":"img","label":"","text":"","rect":art.rect,"source":art.source,"naturalWidth":art.natural[0],"naturalHeight":art.natural[1],"metadata":{"artworkUploads":1},"enabled":true,"alpha":alpha}))).collect()
  }
}
impl Drop for RewardArt {
  fn drop(&mut self) {
    self.clear();
  }
}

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

//! Prepared welcome panels. Exit playback only moves four cached GPU quads.
use crate::{
  assets::{surface, Assets},
  model::{self, Data},
  render::texture,
};
use serde_json::{json, Value as V};
use web_sys::{WebGl2RenderingContext as Gl, WebGlTexture};
const COLORS: [&str; 4] = ["#572B34", "#57491F", "#234A3A", "#273D5C"];
const HEADS: [[f64; 2]; 4] = [[780., 430.], [1040., 110.], [530., 16.], [200., 240.]];
const DIRECTIONS: [[f32; 2]; 4] = [[0., 1.], [1., 0.], [0., -1.], [-1., 0.]];
pub fn outlines() -> [[[f64; 2]; 4]; 4] {
  let upper = [[0., 0.], [0.65, 0.], [0.56, 0.4], [0.44, 0.6]];
  let left = [[0., 0.], [0.44, 0.6], [0.35, 1.], [0., 1.]];
  [
    upper.map(|[x, y]| [1. - x, 1. - y]),
    left.map(|[x, y]| [1. - x, 1. - y]),
    upper,
    left,
  ]
}
struct Panel {
  texture: WebGlTexture,
  key: String,
  background: String,
  portrait: V,
}
pub struct Greeting {
  gl: Gl,
  panels: [Option<Panel>; 4],
  shade: WebGlTexture,
  shown: bool,
  dismissed: bool,
  exiting: Option<f64>,
  match_id: V,
  reduced: bool,
}
impl Greeting {
  pub fn new(gl: &Gl) -> Result<Self, wasm_bindgen::JsValue> {
    let c = surface(1, 1);
    c.set_fill_style_str("#080b16");
    c.fill_rect(0., 0., 1., 1.);
    let shade = texture(gl)?;
    gl.bind_texture(Gl::TEXTURE_2D, Some(&shade));
    gl.tex_image_2d_with_u32_and_u32_and_html_canvas_element(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      &c.canvas().unwrap(),
    )?;
    Ok(Self {
      gl: gl.clone(),
      panels: Default::default(),
      shade,
      shown: false,
      dismissed: false,
      exiting: None,
      match_id: V::Null,
      reduced: false,
    })
  }
  pub fn set_state(&mut self, s: &V, now: f64, reduced: bool) {
    self.reduced = reduced;
    if s["currentMatchId"] != self.match_id {
      self.shown = false;
      self.dismissed = false;
      self.exiting = None;
      self.match_id = s["currentMatchId"].clone();
    }
    let shown = s["currentGame"]["greeting"].is_object();
    if shown && !self.shown {
      self.dismissed = false;
      self.exiting = None;
    }
    if !shown && self.shown {
      self.dismiss(now);
    }
    self.shown = shown;
    if shown
      && s["currentGame"]["greeting"]["readyPlayers"]
        .list()
        .contains(&s["playerId"])
    {
      self.dismiss(now);
    }
  }
  pub fn set_reduced(&mut self, reduced: bool) {
    self.reduced = reduced;
    if reduced {
      self.exiting = None;
    }
  }
  pub fn dismiss(&mut self, now: f64) {
    if self.dismissed {
      return;
    }
    self.dismissed = true;
    self.exiting = if self.reduced { None } else { Some(now) };
  }
  pub fn visible(&self, now: f64) -> bool {
    (self.shown && !self.dismissed) || self.exiting.is_some_and(|at| now < at + 650.)
  }
  fn progress(&self, now: f64) -> f32 {
    self
      .exiting
      .map_or(0., |at| ((now - at) / 650.).clamp(0., 1.) as f32)
  }
  pub fn prepare(&mut self, a: &mut Assets, s: &V, width: u32) {
    if !self.shown || self.dismissed {
      return;
    }
    let density = width as f64 / 1280.;
    let seat = model::local(&s["currentRound"]);
    for (side, outline) in outlines().iter().enumerate() {
      let j = (seat + side) % 4;
      let id = s["players"][j]["character"].s();
      let key = format!("{id}:{j}:{width}:{}", s["zen"]);
      if self.panels[side].as_ref().is_some_and(|p| p.key == key) {
        continue;
      }
      let source = if s["zen"].yes() {
        None
      } else {
        a.image(&format!("characters/{id}.avif")).cloned()
      };
      if !s["zen"].yes() && source.is_none() {
        continue;
      }
      let c = surface(width, width * 3 / 5);
      let _ = c.scale(density, density);
      c.begin_path();
      for [x, y] in outline {
        c.line_to(0.5 + x * 1279., 0.5 + y * 767.);
      }
      c.close_path();
      c.set_fill_style_str(COLORS[j]);
      c.fill();
      c.set_stroke_style_str("#D7CBD8");
      c.set_line_width(1.);
      c.stroke();
      c.begin_path();
      let border = 1. / density;
      for [x, y] in outline {
        c.line_to(
          border + x * (1280. - 2. * border),
          border + y * (768. - 2. * border),
        );
      }
      c.close_path();
      c.clip();
      let mut portrait = V::Null;
      if let Some(img) = source {
        let f = &a.data["frames"][id];
        let head = f["headSize"].as_f64().unwrap_or(1.).max(1.);
        let scale = 182.4 / head;
        let w = img.natural_width() as f64 * scale;
        let h = img.natural_height() as f64 * scale;
        let unit = |v: f64| (v * density).ceil() / density;
        let x = border + unit(HEADS[side][0] - f["headCenter"].as_f64().unwrap_or(0.) * scale);
        let y = border + unit(HEADS[side][1] - f["headTop"].as_f64().unwrap_or(0.) * scale);
        let w = unit(w);
        let h = unit(h);
        c.save();
        c.set_shadow_color("rgba(0,0,0,1)");
        c.set_shadow_blur(30. * density);
        c.set_shadow_offset_x(5. * density);
        c.set_shadow_offset_y(5. * density);
        let _ = c.draw_image_with_html_image_element_and_dw_and_dh(&img, x, y, w, h);
        c.restore();
        portrait = json!({"source":img.src(),"loaded":true,"height":h,"headSize":head*scale,"shadow":{"color":"rgba(0, 0, 0, 1)","blur":30,"x":5,"y":5}});
      }
      if let Ok(texture) = texture(&self.gl) {
        self.gl.bind_texture(Gl::TEXTURE_2D, Some(&texture));
        self.gl.pixel_storei(Gl::UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        let _ = self
          .gl
          .tex_image_2d_with_u32_and_u32_and_html_canvas_element(
            Gl::TEXTURE_2D,
            0,
            Gl::RGBA as i32,
            Gl::RGBA,
            Gl::UNSIGNED_BYTE,
            &c.canvas().unwrap(),
          );
        if let Some(old) = self.panels[side].take() {
          self.gl.delete_texture(Some(&old.texture));
        }
        self.panels[side] = Some(Panel {
          texture,
          key,
          background: COLORS[j].into(),
          portrait,
        });
      }
    }
  }
  pub fn quads(&self, now: f64) -> Vec<crate::menu_art::Quad> {
    if !self.visible(now) {
      return vec![];
    }
    let progress = self.progress(now);
    let distance = progress * progress * (3. - 2. * progress);
    let mut quads = vec![crate::menu_art::Quad {
      texture: self.shade.clone(),
      rect: [0., 0., 1280., 768.],
      layer: 0,
      alpha: 0.85 * (1. - progress),
    }];
    for (side, panel) in self.panels.iter().enumerate() {
      if let Some(panel) = panel {
        quads.push(crate::menu_art::Quad {
          texture: panel.texture.clone(),
          rect: [
            DIRECTIONS[side][0] * 1280. * distance,
            DIRECTIONS[side][1] * 768. * distance,
            1280.,
            768.,
          ],
          layer: 0,
          alpha: 1.,
        });
      }
    }
    quads
  }
  pub fn inspect(&self, now: f64) -> V {
    let progress = self.progress(now);
    let distance = progress * progress * (3. - 2. * progress);
    let shapes = outlines();
    let panels:Vec<_>=self.panels.iter().enumerate().filter_map(|(i,p)|p.as_ref().map(|p|json!({"x":DIRECTIONS[i][0]*1280.*distance,"y":DIRECTIONS[i][1]*768.*distance,"background":p.background,"outline":shapes[i],"portrait":p.portrait}))).collect();
    json!({"visible":self.visible(now),"picking":self.visible(now),"panels":panels})
  }
}
impl Drop for Greeting {
  fn drop(&mut self) {
    for p in self.panels.iter().flatten() {
      self.gl.delete_texture(Some(&p.texture));
    }
    self.gl.delete_texture(Some(&self.shade));
  }
}

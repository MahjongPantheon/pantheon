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

//! Short-lived sticker layers: prepare pixels once, animate GPU placement/alpha.
use crate::{
  assets::surface,
  menu_art::Quad,
  model::{self, Data},
  render::texture,
  ui::Ui,
};
use serde_json::{json, Value as V};
use std::collections::HashMap;
use web_sys::{HtmlCanvasElement, WebGl2RenderingContext as Gl, WebGlTexture};

struct Entry {
  sticker: V,
  start: Option<f64>,
  prepared: Option<(u32, WebGlTexture, HtmlCanvasElement)>,
}
#[derive(Default)]
pub struct Stickers {
  epoch: Option<u64>,
  seen: HashMap<i32, String>,
  entries: HashMap<i32, Entry>,
}
fn motion(elapsed: f64, reduced: bool) -> Option<(f64, f64)> {
  if elapsed >= 2200. {
    return None;
  }
  let progress = (elapsed / 100.).min((2200. - elapsed) / 100.).clamp(0., 1.);
  let alpha = 1. - (1. - progress).powi(3);
  Some((if reduced { 1. } else { alpha }, alpha))
}
impl Stickers {
  fn clear(&mut self, gl: &Gl) {
    for entry in self.entries.drain().map(|(_, entry)| entry) {
      if let Some((_, texture, _)) = entry.prepared {
        gl.delete_texture(Some(&texture));
      }
    }
  }
  pub fn quads(&mut self, gl: &Gl, ui: &mut Ui, state: &V, now: f64, reduced: bool) -> Vec<Quad> {
    ui.v.sticker_seats = 0;
    ui.controls
      .borrow_mut()
      .retain(|record| record["stickerLayer"] != true);
    if self.epoch != Some(ui.v.sticker_epoch) {
      self.clear(gl);
      self.seen = state["stickers"]
        .list()
        .iter()
        .map(|sticker| (sticker["player"].n(), sticker["id"].s().into()))
        .collect();
      self.epoch = Some(ui.v.sticker_epoch);
    }
    if state["zen"].yes() || ui.v.stickers.is_empty() {
      self.clear(gl);
      if state["stickers"].list().is_empty() {
        self.seen.clear();
      }
      return vec![];
    }
    for sticker in &ui.v.stickers {
      let player = sticker["player"].n();
      let id = sticker["id"].s();
      if self.seen.get(&player).is_some_and(|seen| seen == id) {
        continue;
      }
      self.seen.insert(player, id.into());
      if let Some(old) = self.entries.remove(&player) {
        if let Some((_, texture, _)) = old.prepared {
          gl.delete_texture(Some(&texture));
        }
      }
      if state["players"].list().iter().any(|p| p["id"] == player) && sticker["image"].is_object() {
        self.entries.insert(
          player,
          Entry {
            sticker: sticker.clone(),
            start: None,
            prepared: None,
          },
        );
      }
    }
    let width = ui.c.canvas().unwrap().width();
    let density = width as f64 / 1280.;
    let local = model::local(&state["currentRound"]);
    let [left, top, zoom] = crate::replay_wall::viewport(state);
    let mut quads = vec![];
    let mut expired = vec![];
    for side in 0..4 {
      let player = state["players"][(local + side) % 4]["id"].n();
      let Some(entry) = self.entries.get_mut(&player) else {
        continue;
      };
      let image = &entry.sticker["image"];
      let path = format!("stickers/{}/atlas.avif", image["characterId"].s());
      let Some(source) = ui.a.image(&path).cloned() else {
        continue;
      };
      if entry.prepared.as_ref().is_none_or(|(w, _, _)| *w != width) {
        // Include the complete original silhouette shadow in this small layer.
        let c = surface(
          (224. * density).ceil() as u32,
          (224. * density).ceil() as u32,
        );
        let _ = c.scale(density, density);
        c.set_shadow_color("rgba(0,0,0,0.8)");
        c.set_shadow_blur(16. * density);
        c.set_shadow_offset_x(3. * density);
        c.set_shadow_offset_y(5. * density);
        let _ = c.draw_image_with_html_image_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
          &source,
          image["x"].n() as f64,
          image["y"].n() as f64,
          256.,
          256.,
          32.,
          32.,
          160.,
          160.,
        );
        let Ok(tex) = texture(gl) else { continue };
        let canvas = c.canvas().unwrap();
        gl.bind_texture(Gl::TEXTURE_2D, Some(&tex));
        if gl
          .tex_image_2d_with_u32_and_u32_and_html_canvas_element(
            Gl::TEXTURE_2D,
            0,
            Gl::RGBA as i32,
            Gl::RGBA,
            Gl::UNSIGNED_BYTE,
            &canvas,
          )
          .is_err()
        {
          gl.delete_texture(Some(&tex));
          continue;
        }
        if let Some((_, previous, _)) = entry.prepared.replace((width, tex, canvas)) {
          gl.delete_texture(Some(&previous));
        }
      }
      let start = *entry.start.get_or_insert(now);
      let Some((movement, alpha)) = motion(now - start, reduced) else {
        expired.push(player);
        continue;
      };
      let scale = 0.25 + 0.75 * movement;
      let [anchor_x, anchor_y] = crate::player_art::origin(ui, side);
      // Replace the avatar at its center, with 30% more width and height.
      let size = 112. * 1.3 * scale;
      if alpha > 0. {
        ui.v.sticker_seats |= 1 << side;
      }
      let x = anchor_x - size / 2.;
      let y = anchor_y - size / 2.;
      let rect = [left + x * zoom, top + y * zoom, size * zoom, size * zoom];
      if ui.inspect {
        ui.controls.borrow_mut().push(json!({
          "name":format!("player-sticker-{player}"),"role":"img","label":image["label"],
          "text":"","rect":rect,"alpha":alpha,"enabled":false,"groups":["group:Game HUD"],
          "source":source.src(),"asset":path,"naturalWidth":source.natural_width(),
          "naturalHeight":source.natural_height(),"crop":[image["x"],image["y"],256,256],
          "metadata":{"shadowBlur":14.56 * scale},"stickerLayer":true,
        }));
      }
      let (_, texture, _) = entry.prepared.as_ref().unwrap();
      let padding = 29.12 * scale * zoom;
      quads.push(Quad {
        texture: texture.clone(),
        rect: [
          (rect[0] - padding) as f32,
          (rect[1] - padding) as f32,
          (rect[2] + padding * 2.) as f32,
          (rect[3] + padding * 2.) as f32,
        ],
        alpha: alpha as f32,
        layer: 0,
      });
    }
    for player in expired {
      if let Some(entry) = self.entries.remove(&player) {
        if let Some((_, texture, _)) = entry.prepared {
          gl.delete_texture(Some(&texture));
        }
      }
    }
    quads
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn matches_babylon_cubic_entrance_hold_exit_and_reduced_motion_fade() {
    assert_eq!(motion(0., false), Some((0., 0.)));
    assert_eq!(motion(50., false), Some((0.875, 0.875)));
    assert_eq!(motion(100., false), Some((1., 1.)));
    assert_eq!(motion(2100., false), Some((1., 1.)));
    assert_eq!(motion(2150., false), Some((0.875, 0.875)));
    assert_eq!(motion(2150., true), Some((1., 0.875)));
    assert_eq!(motion(2200., false), None);
  }
}

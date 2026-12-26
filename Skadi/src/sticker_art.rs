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
  avatar_from: [f64; 2],
  hide_ms: f64,
  prepared: Option<(u32, WebGlTexture, HtmlCanvasElement)>,
}
#[derive(Default)]
pub struct Stickers {
  epoch: Option<u64>,
  seen: HashMap<i32, String>,
  entries: HashMap<i32, Entry>,
}
pub const DURATION_MS: f64 = 2200.;
const AVATAR_HIDE_MS: f64 = 100.;
const AVATAR_SHOW_MS: f64 = 150.;
const STICKER_END_MS: f64 = DURATION_MS - AVATAR_SHOW_MS;
fn ease(progress: f64) -> f64 {
  1. - (1. - progress.clamp(0., 1.)).powi(3)
}
fn motion(elapsed: f64, hide_ms: f64, reduced: bool) -> Option<(f64, f64)> {
  if elapsed < hide_ms || elapsed >= STICKER_END_MS {
    return None;
  }
  let progress = ((elapsed - hide_ms) / 100.).min((STICKER_END_MS - elapsed) / 100.);
  let alpha = ease(progress);
  Some((if reduced { 1. } else { alpha }, alpha))
}
fn avatar_motion(elapsed: f64, hide_ms: f64, from: [f64; 2], reduced: bool) -> [f64; 2] {
  let alpha = if elapsed < hide_ms {
    from[1] * (1. - ease(elapsed / hide_ms))
  } else {
    ease((elapsed - STICKER_END_MS) / AVATAR_SHOW_MS)
  };
  let scale = if reduced || alpha <= 0. {
    1.
  } else if elapsed < hide_ms {
    from[0] * (1. - ease(elapsed / hide_ms))
  } else {
    alpha
  };
  [scale.max(0.001), alpha]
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
    ui.v.sticker_avatar_motion = [[1.; 2]; 4];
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
      let avatar_from = if let Some(old) = self.entries.remove(&player) {
        let pose = old
          .start
          .map(|at| avatar_motion(now - at, old.hide_ms, old.avatar_from, reduced))
          .unwrap_or(old.avatar_from);
        if let Some((_, texture, _)) = old.prepared {
          gl.delete_texture(Some(&texture));
        }
        pose
      } else {
        [1.; 2]
      };
      if state["players"].list().iter().any(|p| p["id"] == player) && sticker["image"].is_object() {
        self.entries.insert(
          player,
          Entry {
            sticker: sticker.clone(),
            start: None,
            avatar_from,
            hide_ms: if avatar_from[1] > 0. {
              AVATAR_HIDE_MS
            } else {
              0.
            },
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
      ui.v.sticker_avatar_motion[side] = entry.avatar_from;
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
      // An already hidden declaration/reaction avatar needs no second exit.
      if entry.start.is_none() && ui.v.avatar_motion[side][1] <= 0. {
        entry.avatar_from = [1., 0.];
        entry.hide_ms = 0.;
      }
      let start = *entry.start.get_or_insert(now);
      let elapsed = now - start;
      if elapsed >= DURATION_MS {
        expired.push(player);
        ui.v.sticker_avatar_motion[side] = [1.; 2];
        continue;
      }
      ui.v.sticker_avatar_motion[side] =
        avatar_motion(elapsed, entry.hide_ms, entry.avatar_from, reduced);
      let Some((movement, alpha)) = motion(elapsed, entry.hide_ms, reduced) else {
        continue;
      };
      let scale = 0.25 + 0.75 * movement;
      let [anchor_x, anchor_y] = crate::player_art::origin(ui, side);
      // Replace the avatar at its center, with 30% more width and height.
      let size = 112. * 1.3 * scale;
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
  fn consecutive_avatar_exit_sticker_and_avatar_return_share_exact_boundaries() {
    assert_eq!(avatar_motion(0., 100., [1., 1.], false), [1., 1.]);
    assert_eq!(avatar_motion(50., 100., [1., 1.], false), [0.125, 0.125]);
    assert_eq!(motion(99.999, 100., false), None);
    assert_eq!(motion(100., 100., false), Some((0., 0.)));
    assert_eq!(motion(150., 100., false), Some((0.875, 0.875)));
    assert_eq!(motion(200., 100., false), Some((1., 1.)));
    assert_eq!(motion(1950., 100., false), Some((1., 1.)));
    assert_eq!(motion(2000., 100., false), Some((0.875, 0.875)));
    assert_eq!(motion(2050., 100., false), None);
    assert_eq!(avatar_motion(2050., 100., [1., 1.], false), [1., 0.]);
    assert!(avatar_motion(2050.001, 100., [1., 1.], false)[1] > 0.);
    assert_eq!(avatar_motion(2125., 100., [1., 1.], false), [0.875, 0.875]);
    assert_eq!(avatar_motion(2200., 100., [1., 1.], false), [1., 1.]);
  }
  #[test]
  fn stages_never_overlap_or_insert_a_pause_and_reduced_motion_only_fades() {
    for reduced in [false, true] {
      for elapsed in 0..2200 {
        let avatar = avatar_motion(elapsed as f64, 100., [1., 1.], reduced);
        let sticker = motion(elapsed as f64, 100., reduced)
          .map(|p| p.1)
          .unwrap_or(0.);
        assert!(avatar[1] == 0. || sticker == 0.);
        if ![100, 2050].contains(&elapsed) {
          assert!(avatar[1] > 0. || sticker > 0.);
        }
        if reduced {
          assert_eq!(avatar[0], 1.);
        }
      }
    }
    assert_eq!(motion(150., 100., true), Some((1., 0.875)));
  }
  #[test]
  fn replacing_a_visible_sticker_keeps_the_avatar_hidden_and_starts_the_next_entrance() {
    assert_eq!(avatar_motion(0., 0., [1., 0.], false), [1., 0.]);
    assert_eq!(motion(0., 0., false), Some((0., 0.)));
    assert!(motion(0.001, 0., false).unwrap().1 > 0.);
    assert_eq!(avatar_motion(0., 100., [0.5, 0.4], false), [0.5, 0.4]);
  }
}

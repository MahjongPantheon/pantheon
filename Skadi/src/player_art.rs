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

//! Native-density player groups. Content paints once; cut-ins move cached pixels.
use crate::{
  assets::surface,
  declarations,
  model::{self, Data},
  ui::{Hit, Rect, Ui},
};
use serde_json::{json, Value as V};
use web_sys::HtmlCanvasElement;
pub const POSITIONS: [[f64; 2]; 4] = [[358., 500.], [1136., 182.], [800., 61.], [32., 150.]];
pub fn origin(ui: &Ui, side: usize) -> [f64; 2] {
  POSITIONS[side].map(|v| ui.unit(v) + 56.)
}
pub struct Group {
  key: V,
  pub canvas: HtmlCanvasElement,
  pub rect: Rect,
  records: Vec<V>,
  hits: Vec<Hit>,
  pub version: u64,
}
#[derive(Default)]
pub struct Players {
  pub groups: [Option<Group>; 4],
  pub visible: bool,
  sequence: u64,
  applied: Option<([[f64; 2]; 4], [f64; 3])>,
}
impl Ui {
  pub(crate) fn players(&mut self, state: &V) {
    self.player_art.visible = true;
    self.player_art.applied = None;
    let local = model::local(&state["currentRound"]);
    let width = self.c.canvas().unwrap().width();
    let density = width as f64 / 1280.;
    for side in 0..4 {
      let player = &state["players"][(local + side) % 4];
      let avatar = format!("characters/{}Avatar.avif", player["character"].s());
      let images: Vec<_> = (1..=6)
        .map(|rank| self.a.image_info(&format!("ranks/rating-stars-{rank}.svg")))
        .collect();
      let seat_command = format!("seat:{}", (local + side) % 4);
      let key = json!([
        player,
        declarations::mirrored(&self.a, player["character"].s(), side),
        width,
        state["zen"],
        state["challenge"]["targetPlayer"],
        state["language"],
        state["replay"].is_object(),
        state["replay"]["roundsOpen"],
        !model::offers(&state["currentRound"]).is_empty(),
        self.a.image_info(&avatar),
        if player["bot"].yes() {
          self.a.image_info("practice.svg")
        } else {
          None
        },
        images,
        if state["replay"].is_object() {
          vec![
            self.v.focus == seat_command,
            self.v.pressed == seat_command,
            self.v.keyboard_focus == seat_command,
          ]
        } else {
          vec![]
        }
      ]);
      if self.player_art.groups[side]
        .as_ref()
        .is_none_or(|g| g.key != key)
      {
        let scratch = surface(width, width * 3 / 5);
        let _ = scratch.scale(density, density);
        let previous = std::mem::replace(&mut self.c, scratch);
        let record_start = self.controls.borrow().len();
        let hit_start = self.hits.len();
        let bounds = self.draw_player(state, side);
        let mut records = self.controls.borrow_mut().split_off(record_start);
        let mut hits = self.hits.split_off(hit_start);
        let mut low = [bounds[0], bounds[1]];
        let mut high = [bounds[0] + bounds[2], bounds[1] + bounds[3]];
        for record in &mut records {
          if let Ok([x, y, w, h]) = serde_json::from_value::<Rect>(record["rect"].clone()) {
            low[0] = low[0].min(x);
            low[1] = low[1].min(y);
            high[0] = high[0].max(x + w);
            high[1] = high[1].max(y + h);
          }
          record["playerLayer"] = side.into();
        }
        for hit in &mut hits {
          hit.player = Some((side, None));
        }
        // Include the complete blurred silhouette, not just its layout bounds.
        let sx = ((low[0] - 64.) * density).floor().max(0.);
        let sy = ((low[1] - 64.) * density).floor().max(0.);
        let sw = ((high[0] + 64.) * density).ceil().min(width as f64) - sx;
        let sh = ((high[1] + 64.) * density)
          .ceil()
          .min((width * 3 / 5) as f64)
          - sy;
        let crop = surface(sw as u32, sh as u32);
        let _ = crop.draw_image_with_html_canvas_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
          &self.c.canvas().unwrap(),
          sx,
          sy,
          sw,
          sh,
          0.,
          0.,
          sw,
          sh,
        );
        self.c = previous;
        self.player_art.sequence += 1;
        self.player_art.groups[side] = Some(Group {
          key,
          canvas: crop.canvas().unwrap(),
          rect: [sx / density, sy / density, sw / density, sh / density],
          records,
          hits,
          version: self.player_art.sequence,
        });
      }
      let group = self.player_art.groups[side].as_ref().unwrap();
      self
        .controls
        .borrow_mut()
        .extend(group.records.iter().cloned());
      self.hits.extend(group.hits.iter().cloned());
      if self.avatar_pose(state, side) == [1., 1.] {
        self.hints.extend(
          group
            .hits
            .iter()
            .filter(|hit| hit.name == seat_command)
            .cloned(),
        );
      }
    }
  }
  pub(crate) fn player_motion(&mut self, state: &V) {
    let viewport = crate::replay_wall::viewport(state);
    let motion: [[f64; 2]; 4] = std::array::from_fn(|side| self.avatar_pose(state, side));
    if self.player_art.applied == Some((motion, viewport)) {
      return;
    }
    self.player_art.applied = Some((motion, viewport));
    let [left, top, zoom] = viewport;
    let origins = std::array::from_fn::<_, 4, _>(|side| {
      let [x, y] = origin(self, side);
      [left + x * zoom, top + y * zoom]
    });
    let transform = |rect: Rect, side: usize| {
      let [x, y] = origins[side];
      let scale = motion[side][0];
      [
        x + (rect[0] - x) * scale,
        y + (rect[1] - y) * scale,
        rect[2] * scale,
        rect[3] * scale,
      ]
    };
    for record in self.controls.borrow_mut().iter_mut() {
      let Some(side) = record["playerLayer"].as_u64().map(|s| s as usize) else {
        continue;
      };
      if record["restRect"].is_null() {
        record["restRect"] = record["rect"].clone();
        record["restAlpha"] = record["alpha"].clone();
      }
      if let Ok(rect) = serde_json::from_value::<Rect>(record["restRect"].clone()) {
        record["rect"] = json!(transform(rect, side));
      }
      record["alpha"] = (record["restAlpha"].as_f64().unwrap_or(1.) * motion[side][1]).into();
    }
    for hit in self.hits.iter_mut().chain(self.hints.iter_mut()) {
      if let Some((side, rest)) = &mut hit.player {
        let rect = *rest.get_or_insert(hit.rect);
        hit.rect = if motion[*side][1] <= 0. {
          [-1e9, 0., 0., 0.]
        } else {
          transform(rect, *side)
        };
      }
    }
  }
  pub(crate) fn avatar_pose(&self, state: &V, side: usize) -> [f64; 2] {
    if state["zen"].yes() {
      return [1.; 2];
    }
    std::array::from_fn(|axis| {
      self.v.avatar_motion[side][axis] * self.v.sticker_avatar_motion[side][axis]
    })
  }
}

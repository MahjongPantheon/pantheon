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

//! Wait cards share the same small layout for live discards and revealed draws.
use crate::{
  math,
  model::{self, Data},
  ui::*,
};
use serde_json::{json, Value as V};
use std::collections::HashSet;

fn dimensions(count: usize, faces_only: bool) -> [f64; 5] {
  let columns = if faces_only { count.min(3) } else { count };
  let tile = if faces_only {
    if count > 9 {
      28.
    } else {
      32.
    }
  } else {
    24.
  };
  let cell = if faces_only { tile + 12. } else { 80. };
  let row = if faces_only {
    (tile * crate::tile::ASPECT).ceil() + 9.
  } else {
    64.
  };
  [
    (columns as f64 * cell + 16.).max(if faces_only { 60. } else { 96. }),
    (if faces_only { 16. } else { 8. }) + count.div_ceil(columns.max(1)) as f64 * row,
    tile,
    cell,
    row,
  ]
}
impl Ui {
  fn wait_name(&self, tile: i32) -> String {
    if tile < 27 {
      format!(
        "{} {}",
        tile % 9 + 1,
        self.tr(["man", "pin", "sou"][(tile / 9) as usize])
      )
    } else {
      self.tr(
        [
          "East",
          "South",
          "West",
          "North",
          "White dragon",
          "Green dragon",
          "Red dragon",
        ][(tile - 27) as usize],
      )
    }
  }
  fn wait_panel(
    &mut self,
    s: &V,
    entries: &[V],
    name: &str,
    title: &str,
    origin: [f64; 2],
    faces_only: bool,
  ) {
    let [w, h, tile, cell, row] = dimensions(entries.len(), faces_only);
    let [x, y] = origin;
    self.panel([x, y, w, h], PANEL, LINE);
    self.region(name, title, "tooltip", [x, y, w, h]);
    self.groups.push(name.into());
    let r = &s["currentRound"];
    let mut visible: HashSet<i32> = r["hand"]
      .list()
      .iter()
      .chain(r["doraIndicators"].list())
      .map(Data::n)
      .collect();
    for river in r["discards"].list() {
      visible.extend(river.list().iter().map(Data::n));
    }
    for melds in r["melds"].list() {
      for meld in melds.list() {
        visible.extend(meld["tileIds"].list().iter().map(Data::n));
      }
    }
    let columns = if faces_only {
      entries.len().min(3)
    } else {
      entries.len()
    };
    for (index, wait) in entries.iter().enumerate() {
      let col = index % columns;
      let row_index = index / columns;
      let row_columns = columns.min(entries.len() - row_index * columns);
      let cx = x + (w - row_columns as f64 * cell) / 2. + col as f64 * cell;
      let cy = y + if faces_only { 8. } else { 4. } + row_index as f64 * row;
      let group = format!("{name}-wait-{index}");
      self.region(
        &group,
        &self.format("%1 wait", &[&self.wait_name(wait["tileType"].n())]),
        "group",
        [cx, cy, cell, row],
      );
      self.groups.push(group);
      if !faces_only {
        let value = if wait["yakuman"].n() > 1 {
          self.format("%1× Yakuman", &[&wait["yakuman"].to_string()])
        } else if wait["yakuman"].n() == 1 {
          self.tr("Yakuman")
        } else if wait["han"].n() > 0 {
          self.format("%1 han", &[&wait["han"].to_string()])
        } else if name == "hud-wait-preview" && r["riichiDeclaration"].yes() {
          // The selected declaration supplies a yaku once its discard commits.
          // Do not guess its full hand value from a damaten no-yaku result.
          self.tr("Riichi")
        } else {
          self.tr("No yaku")
        };
        self.text(&value, [cx, cy, cell, 14.], 14., "#fff");
        self.tag(&format!("{name}-value-{index}"));
        let remaining = 4
          - visible
            .iter()
            .filter(|&&id| id >= 0 && id / 4 == wait["tileType"].n())
            .count()
            .min(4);
        self.text(
          &self.format("%1 left", &[&remaining.to_string()]),
          [cx, cy + 50., cell, 14.],
          14.,
          "#fff",
        );
        self.tag(&format!("{name}-count-{index}"));
      }
      self.mini(
        wait["tileType"].n() * 4,
        cx + (cell - tile) / 2.,
        cy + if faces_only { 4. } else { 15. },
        tile,
      );
      self.groups.pop();
    }
    self.groups.pop();
  }
  pub fn hover_waits(&mut self, s: &V) {
    let r = &s["currentRound"];
    let id = self.v.hover;
    if id < 0 || r["waitPopups"] == false || !model::legal(r, id) || self.input_blocked {
      return;
    }
    let entries = r["discardWaits"][id.to_string()].list();
    if entries.is_empty() {
      return;
    }
    let [w, h, ..] = dimensions(entries.len(), false);
    let hand = model::hand(r, s["automation"]["sortHand"] != false);
    let Some(index) = hand.iter().position(|&tile| tile == id) else {
      return;
    };
    let point = math::screen(
      crate::scene::hand_matrix(index, model::separate_draw(r, id), s["replay"].is_object()),
      [0.; 3],
    );
    // Anchor the last wait near the selected tile; additional waits grow left.
    let right_limit = crate::kit::layout::DECISION_CLOCK[0] - 14.;
    let right = (point[0] as f64 + 40.).clamp(w + 12., right_limit);
    let x = (right - w).round();
    let hand_top = hand
      .iter()
      .enumerate()
      .map(|(i, &tile)| {
        let matrix =
          crate::scene::hand_matrix(i, model::separate_draw(r, tile), s["replay"].is_object());
        let matrix = if tile == id {
          math::mul(matrix, math::translation([-0.6, 0., 0.]))
        } else {
          matrix
        };
        math::bounds(matrix)[1]
      })
      .fold(f64::INFINITY, f64::min);
    let y = (hand_top - 4. - h).floor().max(12.);
    self.wait_panel(
      s,
      entries,
      "hud-wait-preview",
      &self.tr("Ron waits"),
      [x, y],
      false,
    );
  }
  pub fn revealed_waits(&mut self, s: &V) {
    if self.v.now < self.v.reveal_until - 3000. {
      return;
    }
    let result = &s["currentGame"]["roundConfirmationScreen"];
    let outcome = result["status"]["type"].s();
    if matches!(outcome, "draw" | "abortiveDraw") {
      self.draw_announcement();
    }
    let r = &s["currentRound"];
    if r["waitPopups"] == false || outcome != "draw" {
      return;
    }
    for (seat, p) in s["players"].list().iter().enumerate() {
      if !result["status"]["tenpaiIds"].list().contains(&p["id"]) {
        continue;
      }
      let entries = result["revealedHands"][p["id"].to_string()]["waits"].list();
      if entries.is_empty() {
        continue;
      }
      let side = (seat + 4 - model::local(r)) % 4;
      let Some(center) = self.v.revealed_centers[side] else {
        continue;
      };
      let hand = math::screen(math::ID, center);
      let anchor = math::screen(math::ID, [center[0] * 0.6, center[1], center[2] * 0.6]);
      let [w, h, ..] = dimensions(entries.len(), true);
      let x = (anchor[0] as f64 - w / 2.)
        .clamp(12., 1280. - w - 12.)
        .round();
      let mut y = anchor[1] as f64 - h / 2.;
      if side == 0 {
        y = y.min(hand[1] as f64 - 35. - h);
      }
      if side == 2 {
        y = y.max(hand[1] as f64 + 35.);
      }
      y = y.clamp(12., 768. - h - 12.).round();
      let name = format!("hud-draw-waits-{}", p["id"]);
      self.wait_panel(
        s,
        entries,
        &name,
        &self.format("%1 waits", &[p["title"].s()]),
        [x, y],
        true,
      );
    }
  }
  fn draw_announcement(&mut self) {
    let density = self.c.canvas().unwrap().width() as f64 / 1280.;
    self.c.save();
    self.c.set_shadow_color("rgba(0, 0, 0, 1)");
    self.c.set_shadow_blur(30. * density);
    self.c.set_shadow_offset_x(5. * density);
    self.c.set_shadow_offset_y(5. * density);
    let width = self.unit(360.);
    let height = self.unit(140.);
    let rect = [640. - width / 2., 384. - height / 2., width, height];
    self.uniform_image("draw_announcement.svg", "hud-draw-announcement-art", rect);
    self.region("hud-draw-announcement", &self.tr("Draw"), "img", rect);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["rect"] = json!(rect);
      record["metadata"] = json!({"shadow":{"color":self.c.shadow_color(),"blur":self.c.shadow_blur()/density,"x":self.c.shadow_offset_x()/density,"y":self.c.shadow_offset_y()/density,"clipped":false}});
    }
    self.c.restore();
  }
}

#[cfg(test)]
mod layout_tests {
  use super::*;
  #[test]
  fn live_waits_grow_horizontally_and_fit_between_calls_and_the_raised_hand() {
    let mut previous = 0.;
    for count in 1..=13 {
      let [w, h, ..] = dimensions(count, false);
      assert!(w > previous);
      previous = w;
      assert_eq!(h, 72.);
      assert!(w + 12. <= crate::kit::layout::DECISION_CLOCK[0] - 14.);
      for i in 0..14 {
        let matrix = math::mul(
          crate::scene::hand_matrix(i, i == 13, false),
          math::translation([-0.6, 0., 0.]),
        );
        let y = math::bounds(matrix)[1] - 4. - h;
        assert!(y > crate::kit::layout::ACTION_LOWER + crate::kit::layout::ACTION_SIZE[1]);
      }
    }
  }
}

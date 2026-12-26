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

use crate::{
  model::{self, Data},
  ui::*,
};
use serde_json::Value as V;

pub fn column(slot: usize) -> Rect {
  [16. + slot as f64 * 316., 112., 300., 544.]
}
pub const ART_HEIGHT: f64 = 450.;

impl Ui {
  pub fn friendly(&mut self, s: &V) {
    self.label("Friendly match", [112., 20., 600., 56.], 36., GOLD);
    let room = &s["friendlyRoom"];
    self.button(
      if room["id"].s().is_empty() {
        ""
      } else {
        "friendly-link"
      },
      if s["friendlyLinkCopied"].yes() {
        "Join link copied"
      } else {
        "Copy join link"
      },
      [838., 14., 334., 72.],
    );
    self.region(
      "friendly-room",
      "Friendly match",
      "region",
      [16., 112., 1248., 544.],
    );
    for slot in 0..4 {
      let rect = column(slot);
      self.panel(rect, "rgba(18,12,26,0.12)", LINE);
      self.region(&format!("friendly-slot-{slot}"), "", "group", rect);
      let player = &room["players"][slot];
      if !player.is_object() {
        self.label(
          "Waiting for player",
          [rect[0] + 8., 320., 284., 56.],
          25.,
          SUB,
        );
        continue;
      }
      if player["ready"].yes() {
        self.label("Ready", [rect[0] + 8., 552., 284., 32.], 26., GOLD);
        self.tag(&format!("friendly-ready-{slot}"));
      }
      self.panel([rect[0] + 8., 584., 284., 64.], PANEL, LINE);
      self.region(
        &format!("friendly-player-{slot}"),
        player["name"].s(),
        "group",
        [rect[0] + 8., 584., 284., 64.],
      );
      self.text(
        player["name"].s(),
        [rect[0] + 16., 588., 268., 30.],
        27.,
        TEXT,
      );
      let (stars, label) = model::rank(player["onlineRating"]["rank"].s());
      let source = format!("ranks/rating-stars-{stars}.svg");
      self.uniform_image(
        &source,
        &format!("friendly-rank-{slot}"),
        [rect[0] + 24., 623., 110., 20.],
      );
      self.label(label, [rect[0] + 140., 620., 136., 28.], 18., GOLD);
    }
    let own = room["players"]
      .list()
      .iter()
      .find(|player| player["id"] == s["playerId"]);
    let enabled = own.is_some()
      && room["status"] == "waiting"
      && !s["friendlyPending"].yes()
      && s["friendlyConnected"].yes();
    self.btn(
      if enabled { "friendly-ready" } else { "" },
      "Ready",
      [1032., 680., 232., 72.],
      own.is_some_and(|player| player["ready"].yes()),
    );
    self.tag("friendly-ready-button");
    let error = s["friendlyError"].s();
    if !error.is_empty() {
      self.button("friendly-retry", "Retry", [16., 680., 232., 72.]);
      self.text(error, [264., 680., 752., 72.], 22., BAD);
    } else {
      self.label(
        if room["status"] == "starting" || room["status"] == "started" {
          "Starting match…"
        } else {
          "Share the join link. The game starts when all four players are ready."
        },
        [24., 680., 984., 72.],
        22.,
        SUB,
      );
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn four_columns_fit_above_the_ready_button_without_overlapping() {
    for slot in 0..4 {
      let [x, y, w, h] = column(slot);
      assert!(x >= 16. && x + w <= 1264.);
      assert!(y + ART_HEIGHT <= 584. && y + h < 680.);
      if slot > 0 {
        let previous = column(slot - 1);
        assert!(previous[0] + previous[2] < x);
      }
    }
  }
}

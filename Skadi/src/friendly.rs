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
use serde_json::{json, Value as V};

pub fn column(slot: usize) -> Rect {
  [16. + slot as f64 * 316., 112., 300., 544.]
}
pub const ART_HEIGHT: f64 = 544.;
pub const BORDER: &str = "#c5afe3";

pub fn available(s: &V) -> bool {
  !s["friendlyRoom"]["id"].s().is_empty()
    && !matches!(s["friendlyFailure"].s(), "missing" | "full" | "busy")
}

/// Keep prepared artwork inside the two-pixel border, including its cut corners.
pub fn portrait_clip([x, y, w, h]: Rect) -> [[f64; 2]; 6] {
  [
    [x + 2., y + 2.],
    [x + w - 10., y + 2.],
    [x + w - 2., y + 10.],
    [x + w - 2., y + h - 2.],
    [x + 10., y + h - 2.],
    [x + 2., y + h - 10.],
  ]
}

impl Ui {
  pub fn friendly(&mut self, s: &V) {
    self.label("Friendly match", [112., 20., 600., 56.], 36., GOLD);
    let room = &s["friendlyRoom"];
    if !available(s) {
      let error = s["friendlyError"].s();
      let message = if error.is_empty() {
        self.tr("Loading…")
      } else {
        error.to_owned()
      };
      let rect = [112., 280., 1056., 120.];
      self.region(
        "friendly-status",
        &message,
        if error.is_empty() { "status" } else { "alert" },
        rect,
      );
      self.text(
        &message,
        rect,
        30.,
        if error.is_empty() { SUB } else { BAD },
      );
      if !s["friendlyPending"].yes() && matches!(s["friendlyFailure"].s(), "full" | "unavailable") {
        self.button("friendly-retry", "Retry", [524., 432., 232., 72.]);
      }
      return;
    }
    let waiting = room["status"] == "waiting";
    let owner = room["ownerId"] == s["playerId"];
    let editable = room["status"] == "waiting"
      && !s["friendlyPending"].yes()
      && s["friendlyConnected"].yes()
      && room["players"]
        .list()
        .iter()
        .any(|player| player["id"] == s["playerId"] && !player["bot"].yes());
    if waiting && !s["guest"].yes() && !s["zen"].yes() {
      self.icon(
        if editable && s["collectionReady"].yes() {
          "open:characters"
        } else {
          ""
        },
        "My team",
        "characters.svg",
        1030.,
        14.,
        72.,
      );
      self.tag_button("friendly-characters");
    }
    if waiting {
      let copied = s["friendlyLinkCopied"].yes();
      // Prepare feedback artwork before a clipboard response changes the state.
      let _ = self.a.image("ready.svg");
      self.icon(
        "friendly-link",
        if copied {
          "Join link copied"
        } else {
          "Copy join link"
        },
        if copied { "ready.svg" } else { "link.svg" },
        1110.,
        14.,
        72.,
      );
      self.tag("friendly-link-icon");
    }
    self.region(
      "friendly-room",
      "Friendly match",
      "region",
      [16., 112., 1248., 544.],
    );
    for slot in 0..4 {
      let rect = column(slot);
      self.c.save();
      self.c.set_line_width(2.);
      self.panel(rect, "rgba(18,12,26,0.12)", BORDER);
      self.c.restore();
      self.region(&format!("friendly-slot-{slot}"), "", "group", rect);
      let player = &room["players"][slot];
      if !player.is_object() {
        self.label(
          "Waiting for player",
          [rect[0] + 8., 320., 284., 56.],
          25.,
          SUB,
        );
        let command = if editable && owner {
          format!("friendly-add-bot:{slot}")
        } else {
          String::new()
        };
        if waiting {
          self.button(&command, "Add bot", [rect[0] + 32., 396., 236., 64.]);
          self.tag(&format!("friendly-add-bot-{slot}"));
        }
        continue;
      }
      if waiting && player["bot"].yes() {
        let command = if editable && owner {
          format!("friendly-remove-bot:{slot}")
        } else {
          String::new()
        };
        self.icon(
          &command,
          "Remove bot",
          "close.svg",
          rect[0] + 236.,
          124.,
          52.,
        );
        self.tag_button(&format!("friendly-remove-bot-{slot}"));
      }
      if player["ready"].yes() {
        self.draw_text_weight(
          "✓",
          [rect[0] + 244., 532., 48., 44.],
          40.,
          "#62ed91",
          "right",
          "sans-serif",
          "bold ",
          Some((INSET, 2.)),
        );
        self.tag(&format!("friendly-ready-{slot}"));
        if let Some(control) = self.controls.borrow_mut().last_mut() {
          control["label"] = self.tr("Ready").into();
          control["metadata"]["ready"] = json!(true);
        }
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
      if player["bot"].yes() {
        self.uniform_image(
          "practice.svg",
          &format!("friendly-bot-rank-{slot}"),
          [rect[0] + 132., 618., 36., 28.],
        );
        continue;
      }
      let (stars, _) = model::rank(player["onlineRating"]["rank"].s());
      let source = format!("ranks/rating-stars-{stars}.svg");
      self.uniform_image(
        &source,
        &format!("friendly-rank-{slot}"),
        [rect[0] + 24., 623., 110., 20.],
      );
      let rating = player["onlineRating"]["rating"]
        .as_f64()
        .unwrap_or_default();
      self.text(
        &format!("{} RP", self.tr(&format!("score:{rating}"))),
        [rect[0] + 140., 620., 136., 28.],
        20.,
        GOLD,
      );
      self.tag(&format!("friendly-rating-{slot}"));
    }
    let own = room["players"]
      .list()
      .iter()
      .find(|player| player["id"] == s["playerId"]);
    let enabled = own.is_some()
      && room["status"] == "waiting"
      && !s["friendlyPending"].yes()
      && s["friendlyConnected"].yes();
    if waiting {
      self.btn(
        if enabled { "friendly-ready" } else { "" },
        &self.tr("Ready"),
        [1032., 680., 232., 72.],
        own.is_some_and(|player| player["ready"].yes()),
      );
      self.tag("friendly-ready-button");
      if owner {
        let can_start = enabled
          && room["players"]
            .list()
            .iter()
            .all(|player| player["ready"].yes());
        self.button(
          if can_start { "friendly-start" } else { "" },
          "Start match",
          [760., 680., 248., 72.],
        );
        self.tag("friendly-start-button");
      }
    }
    let error = s["friendlyError"].s();
    if waiting && !error.is_empty() {
      self.button("friendly-retry", "Retry", [16., 680., 168., 72.]);
      self.text(
        error,
        [208., 680., if owner { 528. } else { 800. }, 72.],
        22.,
        BAD,
      );
    } else {
      self.label(
        if room["status"] == "starting" || room["status"] == "started" {
          "Starting match…"
        } else {
          "When everyone is ready, the room owner can start the match."
        },
        [
          24.,
          680.,
          if !waiting {
            1232.
          } else if owner {
            712.
          } else {
            984.
          },
          72.,
        ],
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
  fn terminal_join_failures_hide_stale_rooms_but_transient_failures_keep_a_valid_room() {
    let mut state = json!({"friendlyRoom":{"id":"room","status":"waiting"}});
    for reason in ["missing", "full", "busy"] {
      state["friendlyFailure"] = reason.into();
      assert!(!available(&state));
    }
    state["friendlyFailure"] = "unavailable".into();
    assert!(available(&state));
    state["friendlyRoom"] = V::Null;
    assert!(!available(&state));
  }
  #[test]
  fn four_columns_fit_above_the_ready_button_without_overlapping() {
    for slot in 0..4 {
      let [x, y, w, h] = column(slot);
      assert!(x >= 16. && x + w <= 1264.);
      assert_eq!(ART_HEIGHT, h);
      assert!(y + ART_HEIGHT > 648. && y + h < 680.);
      let clip = portrait_clip(column(slot));
      assert!(clip
        .iter()
        .all(|[a, b]| *a > x && *a < x + w && *b > y && *b < y + h));
      assert!(clip[1][0] < clip[2][0] && clip[4][0] > clip[5][0]);
      if slot > 0 {
        let previous = column(slot - 1);
        assert!(previous[0] + previous[2] < x);
      }
    }
  }
}

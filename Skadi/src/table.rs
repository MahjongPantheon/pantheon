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
  declarations,
  model::{self, Data},
  ui::*,
};
use serde_json::Value as V;
use std::f64::consts::FRAC_PI_2 as Q;

const WINDS: [&str; 4] = ["東", "南", "西", "北"];
fn player<'a>(s: &'a V, id: &V) -> &'a V {
  s["players"]
    .list()
    .iter()
    .chain(s["sessionPlayers"].list().iter())
    .find(|p| p["id"] == *id)
    .unwrap_or(&V::Null)
}

impl Ui {
  fn table_avatar(&mut self, player: &V, side: usize, name: &str, rect: Rect) {
    let id = player["character"].s();
    let mirrored = declarations::mirrored(&self.a, id, side);
    // Reflect only the face inside its existing clip. Frames and badges stay in place.
    if mirrored {
      let [x, _, w, _] = self.measure_rect(rect);
      self.c.save();
      let _ = self.c.translate(2. * x + w, 0.);
      let _ = self.c.scale(-1., 1.);
    }
    self.named_image(&format!("characters/{id}Avatar.avif"), name, rect);
    if mirrored {
      self.c.restore();
    }
  }

  fn sticker(&mut self, sticker: &V, x: f64, y: f64, size: f64) {
    let path = format!("stickers/{}/atlas.avif", sticker["characterId"].s());
    if let Some(img) = self.a.image(&path) {
      let _ = self
        .c
        .draw_image_with_html_image_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
          img,
          sticker["x"].n() as f64,
          sticker["y"].n() as f64,
          256.,
          256.,
          x,
          y,
          size,
          size,
        );
      let source = img.src();
      let width = img.natural_width();
      let height = img.natural_height();
      self.region(
        &format!("sticker-image-{}", sticker["id"].s()),
        sticker["label"].s(),
        "img",
        [x, y, size, size],
      );
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["source"] = source.into();
        record["asset"] = path.into();
        record["naturalWidth"] = width.into();
        record["naturalHeight"] = height.into();
        record["crop"] = serde_json::json!([sticker["x"], sticker["y"], 256, 256]);
      }
    }
  }
  pub(crate) fn draw_player(&mut self, s: &V, side: usize) -> Rect {
    let r = &s["currentRound"];
    let local = model::local(r);
    let density = self.c.canvas().unwrap().width() as f64 / 1280.;
    let [x, y] = crate::player_art::POSITIONS[side];
    let x = self.unit(x);
    let y = self.unit(y);
    self.c.save();
    let seat = (local + side) % 4;
    let replay = s["replay"].is_object();
    let command = format!("seat:{seat}");
    let highlighted = replay && (side == 0 || self.v.focus == command || self.v.pressed == command);
    let p = &s["players"][seat];
    let title = p["title"].s();
    let text_width = self.text_width(title, 14.);
    let right_space = if s["replay"].is_object() {
      40.
    } else if side == 0 && !model::offers(r).is_empty() {
      602.
    } else {
      0.
    };
    let width = (text_width.ceil() + 20.).max(108.).min(1248. - right_space);
    let left = (16. - x).max(((112. - width) / 2.).min(1264. - right_space - x - width));
    let plate_left = self.unit(left);
    let plate_width = self.unit(width);
    let shadow_left = plate_left.min(0.);
    let shadow_width = 112.0_f64.max(plate_left + plate_width) - shadow_left;
    let outline = [
      [0.06, 0.06],
      [0.82, 0.06],
      [0.9, 0.14],
      [0.9, 0.9],
      [0.14, 0.9],
      [0.06, 0.82],
    ];
    self.region(
      &format!("hud-player-{side}"),
      "",
      "group",
      [x, y, 112., 112.],
    );
    if !s["zen"].yes() {
      let shape = [
        [x + 6.72, y + 6.72],
        [x + 91.84, y + 6.72],
        [x + 100.8, y + 15.68],
        [x + 100.8, y + 89.],
        [x + plate_left + plate_width - 6., y + 89.],
        [x + plate_left + plate_width, y + 95.],
        [x + plate_left + plate_width, y + 110.],
        [x + plate_left + 6., y + 110.],
        [x + plate_left, y + 104.],
        [x + plate_left, y + 89.],
        [x + 6.72, y + 89.],
      ];
      self.c.save();
      self.c.set_shadow_color("rgba(0,0,0,0.8)");
      self.c.set_shadow_blur(16. * density);
      self.c.set_shadow_offset_x(3. * density);
      self.c.set_shadow_offset_y(5. * density);
      let shadow_color = self.c.shadow_color();
      self.poly(&shape, "#171328", "");
      self.c.restore();
      self.region(
        &format!("hud-player-shadow-{side}"),
        "",
        "presentation",
        [x + shadow_left, y, shadow_width, 112.],
      );
      if let Some(c) = self.controls.borrow_mut().last_mut() {
        c["metadata"] = serde_json::json!({"color":shadow_color,"blur":16,"offsetX":3,"offsetY":5,"clipped":false});
      }
      let points = outline.map(|[u, v]| [x + 112. * u, y + 112. * v]);
      self.poly(&points, PANEL, "");
      self.c.save();
      self.c.begin_path();
      for [u, v] in points {
        self.c.line_to(u, v);
      }
      self.c.close_path();
      self.c.clip();
      self.table_avatar(p, side, &format!("hud-avatar-{side}"), [x, y, 112., 112.]);
      self.c.restore();
      self.c.set_line_width(2.);
      let frame = outline.map(|[u, v]| [x + 1. + 110. * u, y + 1. + 110. * v]);
      self.poly(
        &frame,
        "rgba(0,0,0,0)",
        if highlighted { GOLD } else { TEXT },
      );
      self.c.set_line_width(1.);
      self.region(
        &format!("hud-avatar-frame-{side}"),
        "",
        "presentation",
        [x, y, 112., 112.],
      );
    }
    let py = y + self.unit(89.);
    let pw = self.unit(width);
    let ph = self.unit(21.);
    let plate_outline = [
      [0., 0.],
      [1. - 6. / width, 0.],
      [1., 6. / 21.],
      [1., 1.],
      [6. / width, 1.],
      [0., 1. - 6. / 21.],
    ];
    let plate = plate_outline.map(|[u, v]| {
      [
        x + self.unit(left) + 0.5 + (pw - 1.) * u,
        py + 0.5 + (ph - 1.) * v,
      ]
    });
    self.poly(&plate, PANEL, if highlighted { GOLD } else { TEXT });
    self.region(
      &format!("hud-player-nameplate-{side}"),
      "",
      "presentation",
      [x + self.unit(left), py, pw, ph],
    );
    if let Some(c) = self.controls.borrow_mut().last_mut() {
      c["metadata"] = serde_json::json!({"textWidth":text_width,"shadowLeft":x+shadow_left,"shadowRight":x+shadow_left+shadow_width});
    }
    let font = if text_width > width - 20. {
      (self.unit(14.) * density * (width - 20.) / text_width)
        .floor()
        .max(1.)
        / density
    } else {
      self.unit(14.)
    };
    self.text(
      title,
      [
        x + self.unit(left + 10.),
        y + self.unit(90.),
        width - 20.,
        20.,
      ],
      font,
      TEXT,
    );
    self.tag(&format!("hud-player-name-{side}"));
    let challenge_target = s["challenge"].is_object() && s["challenge"]["targetPlayer"] == p["id"];
    if !s["zen"].yes() && !challenge_target {
      if p["bot"].yes() {
        self.c.save();
        self.c.set_shadow_color("rgba(0,0,0,0.8)");
        self.c.set_shadow_blur(16. * density);
        self.c.set_shadow_offset_x(3. * density);
        self.c.set_shadow_offset_y(5. * density);
        self.uniform_image(
          "practice.svg",
          &format!("hud-bot-icon-{side}"),
          [x + 88., y - 4., 28., 21.],
        );
        let label = self.tr("Bot");
        if let Some(record) = self.controls.borrow_mut().last_mut() {
          record["label"] = label.into();
          record["metadata"] = serde_json::json!({"shadow":{"color":self.c.shadow_color(),"blur":self.c.shadow_blur()/density,"offsetX":self.c.shadow_offset_x()/density,"offsetY":self.c.shadow_offset_y()/density,"clipped":false}});
        }
        self.c.restore();
      } else {
        let (stars, rank) = model::rank(p["rating"]["rank"].s());
        let path = format!("ranks/rating-stars-{stars}.svg");
        let w = self
          .a
          .image(&path)
          .map(|i| i.natural_width() as f64 / i.natural_height() as f64 * 21.)
          .unwrap_or(21.);
        self.named_image(
          &path,
          &format!("hud-rank-stars-{side}"),
          [
            x + self.unit(44.) + self.unit(72.) - self.unit(w),
            y + self.unit(-4.),
            w,
            21.,
          ],
        );
        if let Some(record) = self.controls.borrow_mut().last_mut() {
          record["text"] = self.tr(rank).into();
          record["label"] = self.tr(rank).into();
          record["metadata"] = serde_json::json!({"stars":stars});
        }
      }
    }
    if replay {
      self.c.save();
      if side == 0 {
        self.c.set_global_alpha(0.);
      }
      let eye = [x + left + width + 4., py + (ph - 24.) / 2., 24., 24.];
      self.panel(eye, PANEL, if highlighted { GOLD } else { LINE });
      self.named_image(
        "replay/eye.svg",
        &format!("replay-view-{side}-icon"),
        [eye[0] + 7., eye[1] + 7., 10., 10.],
      );
      self.c.restore();
      let rect = [
        x + shadow_left,
        y + if s["zen"].yes() { 56. } else { 0. },
        shadow_width.max(left + width + 28. - shadow_left),
        if s["zen"].yes() { 88. } else { 112. },
      ];
      let label = self.format("View as %1", &[title]);
      self.input_blocked = s["replay"]["roundsOpen"].yes();
      self.control(&command, "button", &label, rect, !self.input_blocked);
      self.hit(&command, &label, rect);
      self.tag(&format!("replay-view-{side}"));
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["pressed"] = (side == 0).into();
      }
      self.input_blocked = false;
    }
    self.c.restore();
    // Pixel ownership also exists in production, where inspection is disabled.
    let mut bounds = [
      x + shadow_left,
      y - 4.,
      x + shadow_left + shadow_width,
      y + 112.,
    ];
    if s["replay"].is_object() {
      bounds[2] = bounds[2].max(x + left + width + 28.);
    }
    [
      bounds[0],
      bounds[1],
      bounds[2] - bounds[0],
      bounds[3] - bounds[1],
    ]
  }
  pub fn table_ui(&mut self, s: &V) {
    let g = &s["currentGame"];
    self.region("game-hud", "Game HUD", "group", [0., 0., 1280., 768.]);
    self.hit(
      "differences",
      if s["differences"].yes() {
        "Show scores"
      } else {
        "Show score differences"
      },
      [510., 200., 260., 230.],
    );
    if g["sessionResult"].is_object() {
      self.session(s);
    } else if self.v.reveal_until > 0. {
      self.players(s);
      self.dora_indicators(s);
      self.clear_input();
      if self.v.hidden_seats == 0 {
        self.revealed_waits(s);
      }
    } else if g["roundConfirmationScreen"].is_object() {
      if self.v.hidden_seats == 0 {
        self.results(s);
      }
    } else {
      self.active_table(s);
    }
    let greeting = &g["greeting"];
    if self.v.ready && !self.v.greeting_visible && greeting.is_object() {
      let players = s["currentRound"]["tableState"]["players"].list();
      let count = players
        .iter()
        .filter(|id| greeting["readyPlayers"].list().contains(id))
        .count();
      let message = self.format(
        "Waiting for players… (%1/%2 ready)",
        &[&count.to_string(), &players.len().to_string()],
      );
      self.role_text(
        "table-waiting",
        &message,
        "status",
        [280., 320., 720., 80.],
        28.,
        TEXT,
      );
    } else if s["replay"]["waitingForNextRound"].yes() {
      let message = self.tr("Waiting for next round…");
      self.role_text(
        "table-waiting",
        &message,
        "status",
        [280., 320., 720., 80.],
        28.,
        TEXT,
      );
    }
    if self.v.reconnecting {
      self.shade();
      self.label("Reconnecting…", [300., 306., 680., 100.], 38., TEXT);
    }
    self.game_status(s);
  }
  fn dora_indicators(&mut self, s: &V) {
    let r = &s["currentRound"];
    let replay = &s["replay"];
    if !replay["wallOpen"].yes() {
      self.panel([18., 18., 244., 82.], PANEL, LINE);
      self.region("hud-dora", "", "group", [18., 18., 244., 82.]);
      for i in 0..5 {
        let x = self.unit(18.)
          + self.unit(12. + i as f64 * 44.)
          + 1280. / self.c.canvas().unwrap().width() as f64;
        let y = self.unit(18.) + self.unit(10.) + 1280. / self.c.canvas().unwrap().width() as f64;
        if let Some(id) = r["doraIndicators"][i].as_i64() {
          let matched = self.v.hover >= 0 && self.v.hover / 4 == id as i32 / 4;
          self.mini_colored(
            id as i32,
            x,
            y,
            40.,
            if matched { Some("#a5ceff") } else { None },
          );
          if matched {
            self.c.save();
            self.c.set_line_width(3.);
            self.c.set_stroke_style_str("#a5ceff");
            self.c.begin_path();
            let [bx, by, bw, bh] = self.measure_rect([x, y, 40., 40. * crate::tile::ASPECT]);
            let _ = self
              .c
              .round_rect_with_f64(bx + 1.5, by + 1.5, bw - 3., bh - 3., 4.);
            self.c.stroke();
            self.c.restore();
          }
          let content = crate::tile::fit(
            id as i32 / 4,
            crate::tile::model_face_rect(
              &self.a.tile_model,
              self.measure_rect([x, y, 40., 40. * crate::tile::ASPECT]),
            ),
          );
          self.region(
            &format!("hud-dora-{i}"),
            "",
            "img",
            [x, y, 40., 40. * crate::tile::ASPECT],
          );
          if let Some(record) = self.controls.borrow_mut().last_mut() {
            record["metadata"] = serde_json::json!({"border":if matched{3}else{0},"background":if matched{"#a5ceff"}else{"#eee9e0"},"content":content});
          }
        } else {
          self.c.save();
          self.c.begin_path();
          let [bx, by, bw, bh] = self.measure_rect([x, y, 40., 40. * crate::tile::ASPECT]);
          let _ = self.c.round_rect_with_f64(bx, by, bw, bh, 4.);
          self.c.clip();
          self.image(
            &format!("cosmetics/back-{}.avif", s["back"].s()),
            [x, y, 40., 40. * crate::tile::ASPECT],
          );
          self.c.restore();
          self.region(
            &format!("hud-dora-{i}"),
            "",
            "img",
            [x, y, 40., 40. * crate::tile::ASPECT],
          );
          if let Some(record) = self.controls.borrow_mut().last_mut() {
            record["metadata"] = serde_json::json!({"border":0,"background":"#c39559"});
          }
        }
      }
    }
  }
  fn active_table(&mut self, s: &V) {
    let r = &s["currentRound"];
    let replay = &s["replay"];
    self.players(s);
    self.dora_indicators(s);
    if replay.is_null() || replay["watching"].yes() {
      let hand = model::hand(r, s["automation"]["sortHand"] != false);
      for (i, &id) in hand.iter().enumerate() {
        let drawn = model::separate_draw(r, id);
        let mut rect = crate::math::bounds(crate::scene::hand_matrix(i, drawn, !replay.is_null()));
        if id == self.v.hover {
          rect[1] -= 18.;
        }
        self.hit(&format!("tile:{id}"), &format!("Tile {id}"), rect);
      }
      self.hover_waits(s);
    }
    if replay.is_null() {
      if !s["challenge"].is_null() {
        self.icon(
          "forfeit",
          "Forfeit challenge · +5 crystals",
          "replay/exit.svg",
          1110.,
          14.,
          72.,
        );
        self.tag("challenge-forfeit-icon");
      } else if !s["isAiMatch"].yes() && !s["currentMatchId"].s().is_empty() {
        self.icon(
          &format!(
            "copy:/watch/{}?lobby={}",
            s["currentMatchId"].s(),
            s["lobby"].n()
          ),
          "Copy watch link",
          match s["watchCopyStatus"].s() {
            "Watch link copied" => "ready.svg",
            "Copy unavailable" => "close.svg",
            _ => "watch-link.svg",
          },
          1110.,
          14.,
          72.,
        );
        self.tag("copy-watch-icon");
        self.tag_button("copy-watch-link");
        if !s["watchCopyStatus"].s().is_empty() {
          self.role_text(
            "watch-link-caption",
            &self.tr(s["watchCopyStatus"].s()),
            "status",
            [994., 92., 270., 36.],
            18.,
            TEXT,
          );
        }
      }
      if !s["forced"].yes() {
        let rows: Vec<_> = [
          ("sortHand", "Automatic sorting", "controls/sort.svg"),
          ("win", "Automatic winning", "controls/win.svg"),
          ("passMelds", "Automatic pass of melds", "replay/next.svg"),
          (
            "drawDiscard",
            "Automatic draw and discard",
            "controls/repeat.svg",
          ),
        ]
        .into_iter()
        .map(|(key, label, icon)| {
          (
            format!("auto:{key}"),
            self.tr(label),
            icon.into(),
            s["automation"][key].yes(),
          )
        })
        .collect();
        self.side_popup(
          &rows,
          &self.tr(if self.v.expanded {
            "Collapse automatic play controls"
          } else {
            "Expand automatic play controls"
          }),
        );
      }
      if !self.available.is_empty() && !s["zen"].yes() {
        self.stickers();
      }
      if s["forced"].yes() {
        self.label("Automatic play", [428., 28., 424., 50.], 24., BAD);
      }
      if self.v.controls_ready && !s["forced"].yes() && !s["automation"]["drawDiscard"].yes() {
        self.actions(r, s["automation"]["passMelds"].yes());
      }
    }
  }
  fn game_status(&mut self, s: &V) {
    if s["currentRound"]["isFuriten"].yes()
      && s["replay"].is_null()
      && s["currentGame"]["roundConfirmationScreen"].is_null()
      && s["currentGame"]["sessionResult"].is_null()
    {
      let rect = [18., 720., 290., 32.];
      self.panel(rect, "#803b47", "#e3a0a5");
      self.region("hud-furiten-panel", &self.tr("Furiten"), "status", rect);
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["metadata"] = serde_json::json!({"background":"#803b47"});
      }
      self.c.save();
      self.c.set_shadow_color("#101322");
      self.c.set_shadow_blur(5.);
      self.text(&self.tr("Furiten"), rect, 22., "#fff0f0");
      self.tag("hud-furiten");
      self.c.restore();
    }
    let clock = &self.v.clock;
    let passing_melds = s["clock"]["kind"] == "decision"
      && s["automation"]["passMelds"].yes()
      && !s["currentRound"]["canDiscard"].yes()
      && !s["currentRound"]["actions"]["canDoRon"].yes();
    if clock.is_object()
      && !passing_melds
      && s["currentGame"]["roundConfirmationScreen"].is_null()
      && s["currentGame"]["sessionResult"].is_null()
    {
      let results = clock["results"].yes();
      let rect = if results {
        [490., 716., 300., 44.]
      } else {
        crate::kit::layout::DECISION_CLOCK
      };
      let color = match clock["phase"].s() {
        "urgent" => "#ff858f",
        "reserve" => "#ffc477",
        _ => "#fff0c4",
      };
      let text = if results {
        self.format("Next round in %1s", &[&clock["turn"].to_string()])
      } else {
        format!("{}+{}", clock["reserve"], clock["turn"])
      };
      self.region("hud-clock-panel", "", "presentation", rect);
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["metadata"] =
          serde_json::json!({"background":"transparent","border":0,"shadowBlur":8,"color":color});
      }
      self.c.save();
      self.c.set_shadow_color("#101322");
      self.c.set_shadow_blur(8.);
      self.c.set_shadow_offset_y(2.);
      self.text(&text, rect, if results { 24. } else { 44. }, color);
      self.tag("hud-decision-clock");
      self.region("decision-timer", "Decision time", "timer", rect);
      self.c.restore();
    }
    let signal = &self.v.connection;
    if signal.is_object() && s["replay"].is_null() {
      self.region(
        "hud-connection",
        &self.format("Connection: %1", &[signal["text"].s()]),
        "img",
        [1168., 698., 100., 60.],
      );
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["metadata"] = signal.clone();
      }
      for i in 0..4 {
        let height = 8. + i as f64 * 7.;
        let rect = [1196. + i as f64 * 12., 735. - height, 8., height];
        let color = if i < signal["bars"].n() {
          signal["color"].s()
        } else {
          "#444c62"
        };
        self.fill(rect, color);
        self.region(&format!("hud-signal-bar-{i}"), "", "presentation", rect);
        if let Some(record) = self.controls.borrow_mut().last_mut() {
          record["metadata"] = serde_json::json!({"color":color});
        }
      }
      let text = signal["text"].s();
      self.text(
        if text.len() > 12 { "…" } else { text },
        [1168., 737., 100., 21.],
        14.,
        signal["color"].s(),
      );
      self.tag("hud-connection-latency");
    }
  }
  fn actions(&mut self, r: &V, pass_melds: bool) {
    let offers = model::offers(r);
    let mut keys: Vec<&str> = vec![];
    for key in ["pon", "chi", "riichi", "ron", "tsumo", "kan", "abort"] {
      if offers.iter().any(|(cmd, _)| {
        !(pass_melds && model::passable_meld(cmd))
          && (*cmd == key || key == "kan" && matches!(*cmd, "ankan" | "shominkan" | "daiminkan"))
      }) {
        keys.push(key);
      }
    }
    if keys.is_empty() {
      self.v.choosing.clear();
      return;
    }
    keys.push("pass");
    let top = crate::kit::layout::action_cell(keys.len(), 0)[1];
    for (i, key) in keys.iter().enumerate() {
      let rect = crate::kit::layout::action_cell(keys.len(), i);
      let (title, color) = match *key {
        "pon" => ("Pon", "#24582e"),
        "chi" => ("Chi", "#21427c"),
        "riichi" => ("Riichi", "#8a303c"),
        "ron" => ("Ron", "#8d361e"),
        "tsumo" => ("Tsumo", "#756116"),
        "kan" => ("Kan", "#73632b"),
        "abort" => ("Draw", "#48454d"),
        _ => ("Pass", "#514b59"),
      };
      let id = if *key == "pass" && r["canDiscard"].yes() {
        "clear"
      } else {
        key
      };
      self.action_button(
        id,
        &self.tr(title),
        rect,
        color,
        "#ffffff",
        *key == "riichi" && r["riichiDeclaration"].yes(),
      );
      if id == "clear" {
        self.tag("pass");
      }
    }
    if !keys.contains(&self.v.choosing.as_str()) {
      self.v.choosing.clear();
    }
    if self.v.choosing.is_empty() {
      return;
    }
    let choices: Vec<_> = offers
      .iter()
      .enumerate()
      .filter(|(_, (key, _))| {
        !(pass_melds && model::passable_meld(key))
          && (*key == self.v.choosing
            || self.v.choosing == "kan" && matches!(*key, "ankan" | "shominkan" | "daiminkan"))
      })
      .collect();
    if choices.len() < 2 {
      return;
    }
    let height = (choices.len() as f64 * 82. + 12.).min(410.).min(top - 28.);
    let y = top - 12. - height;
    self.panel([792., y, 252., height], PANEL, LINE);
    self.v.limit = (choices.len() as f64 * 82. - 6. - (height - 16.)).max(0.) as usize;
    self.v.scroll = self.v.scroll.min(self.v.limit);
    let area = [800., y + 8., 228., height - 16.];
    self.c.save();
    self.c.begin_path();
    self.c.rect(area[0], area[1], area[2], area[3]);
    self.c.clip();
    self.clip = Some(area);
    for (i, (index, (_, meld))) in choices.iter().enumerate() {
      let mut ids: Vec<_> = meld["tileIds"].list().iter().map(Data::n).collect();
      ids.sort_unstable();
      let text = self.format(
        "Declare %1",
        &[&ids
          .iter()
          .map(|id| {
            {
              let v = id / 4;
              if v < 27 {
                v % 9 + 1
              } else {
                v + 1
              }
            }
            .to_string()
          })
          .collect::<String>()],
      );
      let rect = [
        800.,
        y + 8. + i as f64 * 82. - self.v.scroll as f64,
        228.,
        76.,
      ];
      self.action_button(
        &format!("offer:{index}"),
        "",
        rect,
        "#343544",
        "#ffffff",
        false,
      );
      if let Some(record) = self
        .controls
        .borrow_mut()
        .iter_mut()
        .rev()
        .find(|c| c["role"] == "button")
      {
        record["semanticName"] = format!("choice-{i}").into();
        record["label"] = text.clone().into();
      }
      if let Some(hit) = self.hits.last_mut() {
        hit.label = text;
      }
      // Each choice paints the actual tile faces rather than a textual shorthand.
      for (j, id) in ids.iter().enumerate() {
        self.mini(*id, rect[0] + 10. + j as f64 * 52., rect[1] + 4., 46.);
      }
    }
    self.clip = None;
    self.c.restore();
    self.vertical_scrollbar(
      "meld-choices-scrollbar",
      &self.tr(match self.v.choosing.as_str() {
        "chi" => "Chi",
        "pon" => "Pon",
        _ => "Kan",
      }),
      [1028., y + 8., 16., height - 16.],
      area,
      crate::kit::scroll::Target::Page,
    );
  }
  fn action_button(
    &mut self,
    id: &str,
    label: &str,
    rect: Rect,
    color: &str,
    ink: &str,
    checked: bool,
  ) {
    self.hit(id, label, rect);
    let thickness = if checked { 6. } else { 2. };
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["border"] = thickness.into();
      record["pressed"] = checked.into();
      record["metadata"] = serde_json::json!({"hudId":id,"actionAppearance":{"id":if id=="abort"{"draw"}else{id},"background":color,"ink":ink,"fontSize":28.}});
    }
    self.c.save();
    self.c.set_shadow_color("transparent");
    self.c.set_shadow_blur(0.);
    self.c.set_line_width(thickness);
    self.panel(rect, color, TEXT);
    self.c.restore();
    self.text(
      label,
      [rect[0] + 8., rect[1], rect[2] - 16., rect[3]],
      28.,
      ink,
    );
  }
  pub fn stickers(&mut self) {
    let slide = self.v.sticker_slide();
    let layout = crate::sticker_picker::layout(self.available.len());
    let cell = crate::sticker_picker::CELL as f64;
    let left = 1280. - layout.width * slide;
    let toggle = [left - 48., 354., 48., 60.];
    self.btn("stickers", "", toggle, false);
    self.accessible_label(&self.tr("Stickers"));
    if let Some(record) = self
      .controls
      .borrow_mut()
      .iter_mut()
      .rev()
      .find(|c| c["name"] == "stickers")
    {
      record["expanded"] = self.v.stickers_open.into();
    }
    self.named_image(
      "stickers.svg",
      "sticker-toggle-icon",
      [left - 36., 372., 24., 24.],
    );
    let r = [left, layout.top, layout.width, layout.height];
    self.v.sticker_limit = layout.scroll_limit;
    self.v.sticker_scroll = self.v.sticker_scroll.min(self.v.sticker_limit);
    self.region("sticker-picker-list", "", "group", r);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] = serde_json::json!({"itemSize":cell,"columns":layout.columns,"scroll":self.v.sticker_scroll as f64/self.v.sticker_limit.max(1) as f64});
      if slide <= 0. {
        record["alpha"] = 0.into();
      }
    }
    if slide <= 0. {
      return;
    }
    self.fill(r, PANEL);
    self.region("sticker-panel", "Stickers", "group", r);
    self.hit("sticker-panel", "", r);
    self.groups.push("sticker-panel".into());
    self.clip = Some(r);
    self.c.save();
    self.c.begin_path();
    self.c.rect(r[0], r[1], r[2], r[3]);
    self.c.clip();
    let items = std::mem::take(&mut self.available);
    for (i, item) in items.iter().enumerate() {
      let x = left + (i % layout.columns) as f64 * cell;
      let y = layout.top + (i / layout.columns) as f64 * cell - self.v.sticker_scroll as f64;
      let cooling = self.v.now < self.v.sticker_ready_at;
      if cooling {
        self.c.set_global_alpha(0.35);
      }
      self.sticker(item, x, y, cell);
      self.c.set_global_alpha(1.);
      self.input_blocked = !self.v.stickers_open || cooling;
      let command = format!("sticker:{}", item["id"].s());
      let label = format!(
        "{}: {}",
        self.tr("Send sticker"),
        self.tr(item["label"].s())
      );
      let rect = [x, y, cell, cell];
      self.control(
        &command,
        "button",
        &label,
        rect,
        !self.input_blocked && self.v.busy_action.is_empty(),
      );
      self.hit(&command, &label, rect);
      self.input_blocked = false;
    }
    self.available = items;
    self.c.restore();
    self.clip = None;
    self.groups.pop();
    self.input_blocked = !self.v.stickers_open;
    self.vertical_scrollbar(
      "stickers-scrollbar",
      &self.tr("Stickers"),
      [
        left + layout.width - 8.,
        layout.top + 8.,
        8.,
        layout.height - 16.,
      ],
      r,
      crate::kit::scroll::Target::Stickers,
    );
    self.input_blocked = false;
  }
  pub fn greeting(&mut self, s: &V) {
    self.clear_input();
    self.ai_exit(s);
    self.region(
      "greeting",
      "Welcome to the table",
      "dialog",
      [0., 0., 1280., 768.],
    );
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["explicitChildren"] = true.into();
    }
    self.groups.push("greeting".into());
    if !self.v.ready && s["currentGame"]["greeting"].is_object() {
      self.btn_sized("ready", "", [970., 690., 286., 60.], false, 24.);
      self.accessible_label(&self.tr("Ready to play"));
      if let Some(record) = self
        .controls
        .borrow_mut()
        .iter_mut()
        .rev()
        .find(|c| c["name"] == "ready")
      {
        record["metadata"] = serde_json::json!({"hudId":"ready"});
      }
      let border = 1280. / self.c.canvas().unwrap().width() as f64;
      let x = self.unit(970.) + border;
      let y = self.unit(690.) + border;
      self.outlined_text(
        &self.tr("Ready to play"),
        [x + self.unit(16.), y + self.unit(8.), 254., 44.],
        24.,
        TEXT,
      );
      self.tag("greeting-ready-label");
      let text = self.v.remaining.max(0).to_string();
      self.outlined_text(
        &text,
        [x + self.unit(254.), y + self.unit(2.), 26., 22.],
        16.,
        TEXT,
      );
      self.tag("greeting-countdown");
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["role"] = "timer".into();
        record["label"] = self.tr("Welcome countdown").into();
      }
    }
    self.groups.pop();
  }
  pub fn playback(&mut self, s: &V) {
    let r = &s["replay"];
    let watch = r["watching"].yes();
    let phase = r["phase"].s();
    let table = phase == "table";
    self.input_blocked = r["roundsOpen"].yes();
    self.icon(
      "exit",
      if watch { "Exit watch" } else { "Exit replay" },
      "replay/exit.svg",
      1190.,
      14.,
      72.,
    );
    self.tag("replay-exit-icon");
    self.tag_button("replay-exit");
    if !watch && s["canExportReplay"].yes() {
      self.icon(
        "exportReplay",
        "Tenhou6 JSON",
        "replay/export.svg",
        1110.,
        94.,
        72.,
      );
      self.tag("replay-export-icon");
      self.tag_button("replay-export");
    }
    if table {
      let mut rows = vec![(
        "hands".into(),
        self.tr("Show all hands"),
        "replay/eye.svg".into(),
        r["showAll"].yes(),
      )];
      if !watch {
        rows.push((
          "wall".into(),
          self.tr(if r["wallOpen"].yes() {
            "Hide wall"
          } else {
            "Show wall"
          }),
          "controls/wall.svg".into(),
          r["wallOpen"].yes(),
        ));
        rows.push((
          if r["waitHighlightsAllowed"].yes() {
            "waitHighlights".into()
          } else {
            String::new()
          },
          self.tr("Highlight waits"),
          "controls/win.svg".into(),
          r["showWaits"].yes(),
        ));
        rows.push((
          "tsumogiriHighlights".into(),
          self.tr("Highlight tsumogiri"),
          "replay/next.svg".into(),
          r["showTsumogiri"].yes(),
        ));
      }
      let label = self.tr(match (watch, self.v.expanded) {
        (true, false) => "Expand watch controls",
        (true, true) => "Collapse watch controls",
        (false, false) => "Expand replay controls",
        (false, true) => "Collapse replay controls",
      });
      self.side_popup(&rows, &label);
      self.tag(if watch {
        "watch-expand-icon"
      } else {
        "replay-expand-icon"
      });
    }
    if !watch {
      let strip = crate::replay::transport_strip_rect(phase);
      self.region("replay-transport", "", "group", strip);
      self.groups.push("replay-transport".into());
      self.panel(
        [strip[0] + 2., strip[1] + 4., strip[2], strip[3]],
        "#00000061",
        "",
      );
      self.panel_content(strip, "#3c294a", "#89729f", |ui| {
        for (i, (id, title, source)) in [
          ("prevRound", "Previous round", "previous-round"),
          (
            "prevOwn",
            "Previous action by viewed player",
            "previous-player",
          ),
          ("prev", "Previous turn", "previous"),
          (
            "play",
            if r["playing"].yes() { "Pause" } else { "Play" },
            if r["playing"].yes() { "pause" } else { "play" },
          ),
          ("next", "Next turn", "next"),
          ("nextOwn", "Next action by viewed player", "next-player"),
          ("nextRound", "Next round", "next-round"),
        ]
        .iter()
        .enumerate()
        {
          let enabled = !r["roundsOpen"].yes()
            && match *id {
              "prevRound" => r["round"].n() > 0,
              "prevOwn" => r["canPrevOwn"].yes(),
              "nextOwn" => r["canNextOwn"].yes(),
              "prev" => {
                !table || r["round"].n() > 0 || r["cursor"].n() > i32::from(r["firstDraw"].yes())
              }
              _ => phase != "sessionResults",
            };
          ui.input_blocked = !enabled;
          let target @ [x, _, size, _] = crate::replay::transport_rect(phase, i);
          let title = ui.tr(title);
          ui.button_target(id, &title, target);
          ui.hint(id, &title, target);
          let left = if i == 0 { x } else { x - 4. };
          let width = size + if i == 0 || i == 6 { 4. } else { 8. };
          if enabled && (ui.v.focus == *id || ui.v.pressed == *id) {
            ui.fill(
              [left, strip[1], width, strip[3]],
              if ui.v.pressed == *id {
                "#261c32"
              } else {
                "#50375f"
              },
            );
          }
          let icon_size = size * 5. / 12.;
          ui.c.save();
          if !enabled {
            ui.c.set_global_alpha(ui.c.global_alpha() * 0.45);
          }
          ui.image(
            &format!("replay/{source}.svg"),
            [
              x + (size - icon_size) / 2.,
              strip[1] + (strip[3] - icon_size) / 2.,
              icon_size,
              icon_size,
            ],
          );
          ui.tag(&format!("replay-{id}-icon"));
          ui.c.restore();
        }
        let pixel = 1280. / ui.c.canvas().unwrap().width() as f64;
        for i in 0..6 {
          let [x, _, width, _] = crate::replay::transport_rect(phase, i);
          ui.fill(
            [
              ui.unit(x + width + 4.),
              strip[1] + 6.,
              pixel,
              strip[3] - 12.,
            ],
            "#89729f",
          );
        }
      });
      self.groups.pop();
      self.input_blocked = r["roundsOpen"].yes();
      self.icon(
        "rounds",
        "Played rounds",
        "replay/rounds.svg",
        1190.,
        94.,
        72.,
      );
      self.tag("replay-rounds-icon");
    }
    self.input_blocked = false;
    if r["roundsOpen"].yes() {
      self.shade();
      self.panel([104., 64., 1072., 640.], PANEL, LINE);
      self.region(
        "replay-rounds",
        "Played rounds",
        "dialog",
        [104., 64., 1072., 640.],
      );
      self.groups.push("replay-rounds".into());
      self.left(&self.tr("Played rounds"), [128., 82., 760., 42.], 30., GOLD);
      self.left(
        &self.tr("Select a round to return to its opening deal."),
        [128., 130., 596., 30.],
        20.,
        SUB,
      );
      self.right(
        &self.format(
          "Point change: %1",
          &[player(s, &r["trackedPlayer"])["title"].s()],
        ),
        [740., 130., 346., 30.],
        20.,
        GOLD,
      );
      self.tag("replay-rounds-tracked-player");
      self.icon("rounds", "Close round list", "close.svg", 1086., 82., 72.);
      self.tag("replay-rounds-close-icon");
      self.tag_button("replay-rounds-close");
      for (title, x, width) in [
        ("Round", 134., 150.),
        ("Outcome / players", 298., 300.),
        ("Yaku", 614., 510.),
      ] {
        self.left(&self.tr(title), [x, 172., width, 28.], 19., SUB);
      }
      let rows = r["rounds"].list();
      let mut prepared = vec![];
      let mut total = 0.;
      for row in rows {
        let status = &row["result"]["status"];
        let wins = if status["type"] == "tsumo" {
          vec![status]
        } else {
          status["wins"].list().iter().collect()
        };
        let outcome = self.tr(match status["type"].s() {
          "ron" => "Ron",
          "tsumo" => "Tsumo",
          "abortiveDraw" => "Abortive draw",
          _ => "Exhaustive draw",
        });
        let viewer = &r["viewerId"];
        let is_user = |id: &V| !viewer.is_null() && id == viewer;
        let mut has_user = false;
        let mut names = vec![(outcome.clone(), false)];
        let mut yaku = vec![];
        for win in &wins {
          let name = player(s, &win["winnerId"])["title"].s();
          let own = is_user(&win["winnerId"]);
          has_user |= own;
          names.push((self.format("Winner: %1", &[name]), own));
          let mut types = vec![];
          if let Some(values) = win["yaku"].as_object() {
            for (id, value) in values {
              let val = if win["han"] == 0 {
                format!("{} × {}", value.n() / 13, self.tr("yakuman"))
              } else {
                self.format("%1 han", &[&value.to_string()])
              };
              types.push(format!("{} ({val})", self.tr(&format!("yaku:{id}"))));
            }
          }
          yaku.push(format!(
            "{}{}",
            if wins.len() > 1 {
              format!("{name}: ")
            } else {
              String::new()
            },
            types.join(", ")
          ));
        }
        if status["type"] == "ron" {
          let own = is_user(&status["loserId"]);
          has_user |= own;
          names.push((
            self.format("Loser: %1", &[player(s, &status["loserId"])["title"].s()]),
            own,
          ));
        }
        if wins.is_empty() {
          names.push((self.tr("No winner"), false));
        }
        if status["type"] == "draw" {
          let tenpai = status["tenpaiIds"].list();
          if tenpai.is_empty() {
            names.push((self.tr("No tenpai players"), false));
          }
          for id in tenpai {
            let own = is_user(id);
            has_user |= own;
            names.push((
              self.format("Tenpai: %1", &[player(s, id)["title"].s()]),
              own,
            ));
          }
        }
        if !viewer.is_null() && !has_user {
          names.push((player(s, viewer)["title"].s().into(), true));
        }
        let yaku = if yaku.is_empty() {
          "—".into()
        } else {
          yaku.join("\n")
        };
        let height = (names
          .iter()
          .map(|(name, _)| self.wrapped(name, 292., 20.).len())
          .sum::<usize>()
          .max(self.wrapped(&yaku, 504., 20.).len()) as f64
          * 34.)
          .max(98.)
          + 24.;
        prepared.push((total, height, names, yaku, outcome));
        total += height + 8.;
      }
      self.v.limit = (total - 478.).max(0.) as usize;
      self.v.scroll = self.v.scroll.min(self.v.limit);
      self.region(
        "replay-rounds-scroll",
        "",
        "region",
        [122., 206., 1036., 478.],
      );
      self.c.save();
      self.c.begin_path();
      self.c.rect(122., 206., 1036., 478.);
      self.c.clip();
      self.clip = Some([122., 206., 1036., 478.]);
      for (i, (top, height, names, yaku, outcome)) in prepared.into_iter().enumerate() {
        let row = &rows[i];
        let y = 206. + top - self.v.scroll as f64;
        let n = row["index"].n() as usize;
        let title = format!(
          "{} {}",
          self.tr(["East", "South", "West", "North"][n / 4 % 4]),
          n % 4 + 1
        );
        let honba = self.format("%1 honba", &[&row["honba"].to_string()]);
        self.btn(
          &format!("seek:{i}"),
          "",
          [122., y, 1018., height],
          i == r["round"],
        );
        self.accessible_label(&format!("{title} · {honba} · {outcome}"));
        self.tag(&format!("replay-round-{i}"));
        self.left(&title, [134., y + 12., 150., 32.], 24., TEXT);
        self.tag(&format!("replay-round-{i}-title"));
        self.left(&honba, [134., y + 48., 150., 30.], 20., SUB);
        self.tag(&format!("replay-round-{i}-honba"));
        let change = &row["change"];
        let label = if change.is_number() {
          format!(
            "{}{}",
            if change.n() > 0 { "+" } else { "" },
            self.tr(&format!("score:{}", change.n()))
          )
        } else {
          "—".into()
        };
        self.left(
          &label,
          [134., y + 82., 150., 28.],
          20.,
          if change.n() > 0 {
            GOOD
          } else if change.n() < 0 {
            BAD
          } else {
            SUB
          },
        );
        self.tag(&format!("replay-round-{i}-change"));
        let mut name_y = y + 12.;
        for (index, (name, own)) in names.into_iter().enumerate() {
          let name_height = self.wrapped(&name, 292., 20.).len() as f64 * 34.;
          self.paragraph(
            &name,
            [298., name_y, 292., name_height],
            20.,
            if own { GOLD } else { TEXT },
            34.,
          );
          self.tag(&format!("replay-round-{i}-player-{index}"));
          if let Some(record) = self.controls.borrow_mut().last_mut() {
            record["metadata"] = serde_json::json!({"currentUser":own});
          }
          name_y += name_height;
        }
        self.paragraph(&yaku, [614., y + 12., 504., height - 24.], 20., TEXT, 34.);
        self.tag(&format!("replay-round-{i}-yaku"));
      }
      self.clip = None;
      self.c.restore();
      self.vertical_scrollbar(
        "replay-rounds-scrollbar",
        &self.tr("Played rounds"),
        [1140., 206., 16., 478.],
        [122., 206., 1036., 478.],
        crate::kit::scroll::Target::Page,
      );
      self.groups.pop();
    }
  }
  fn session(&mut self, s: &V) {
    let result = &s["currentGame"]["sessionResult"];
    let elapsed = (self.v.now - self.v.session_since).max(0.);
    let fade = if self.v.reduced {
      1.
    } else {
      1. - (1. - (elapsed / 200.).clamp(0., 1.)).powi(3)
    };
    self.clear_input();
    self.c.save();
    self.c.set_global_alpha(fade);
    self.fill([0., 0., 1280., 768.], "rgba(8,11,22,0.85)");
    self.panel([180., 50., 920., 660.], PANEL, LINE);
    self.region(
      "session-results-panel",
      "",
      "presentation",
      [180., 50., 920., 660.],
    );
    let pixel = 1280. / self.c.canvas().unwrap().width() as f64;
    let panel_x = self.unit(180.) + pixel;
    let panel_y = self.unit(50.) + pixel;
    let row_x = panel_x + self.unit(30.);
    let row_top = panel_y + self.unit(108.);
    self.region(
      "session-results",
      "Game results",
      "dialog",
      [0., 0., 1280., 768.],
    );
    self.groups.push("session-results".into());
    self.text(
      &self.tr("Game results"),
      [
        row_x,
        panel_y + self.unit(24.),
        self.unit(860.),
        self.unit(60.),
      ],
      32.,
      GOLD,
    );
    // The result lists players in seat order. Keep the original seat when ranking them.
    let local = model::local(&s["currentRound"]);
    let mut players: Vec<_> = result["players"].list().iter().enumerate().collect();
    players.sort_by_key(|(_, id)| std::cmp::Reverse(result["scores"][id.to_string()].n()));
    for (index, (seat, id)) in players.into_iter().enumerate() {
      let p = player(s, id);
      let y = row_top + self.unit(index as f64 * 108.);
      let content_x = row_x + pixel;
      let content_y = y + pixel;
      let alpha = if self.v.reduced {
        1.
      } else {
        ((elapsed - index as f64 * 500.) / 500.).clamp(0., 1.)
      };
      self.c.save();
      self.c.set_global_alpha(fade * alpha);
      let row_name = format!("session-result-{id}");
      self.region(
        &row_name,
        p["title"].s(),
        "row",
        [row_x, y, self.unit(860.), self.unit(100.)],
      );
      self.groups.push(row_name);
      self.panel(
        [row_x, y, self.unit(860.), self.unit(100.)],
        INSET,
        if *id == s["playerId"] { GOLD } else { TEXT },
      );
      self.text(
        &(index + 1).to_string(),
        [
          content_x + self.unit(8.),
          content_y,
          self.unit(70.),
          self.unit(100.),
        ],
        32.,
        GOLD,
      );
      if !s["zen"].yes() {
        self.table_avatar(
          p,
          (seat + 4 - local) % 4,
          &format!("session-avatar-{id}"),
          [
            content_x + self.unit(84.),
            content_y + self.unit(7.),
            self.unit(86.),
            self.unit(86.),
          ],
        );
      }
      self.left(
        p["title"].s(),
        [
          content_x + self.unit(196.),
          content_y + self.unit(2.),
          self.unit(410.),
          self.unit(42.),
        ],
        24.,
        GOLD,
      );
      self.tag(&format!("session-title-{id}"));
      // Settlement is authoritative, including general-lobby filler bots.
      let change = result["ratingChanges"]
        .list()
        .iter()
        .find(|c| c["personId"] == *id);
      let delta = change.map_or(0., |c| {
        c["after"].as_f64().unwrap_or(0.) - c["before"].as_f64().unwrap_or(0.)
      });
      let coins = change.map_or(0, |c| {
        if c["coinsBefore"].is_number() && c["coinsAfter"].is_number() {
          c["coinsAfter"].n() - c["coinsBefore"].n()
        } else {
          0
        }
      });
      let format_delta = |v: f64| {
        format!(
          "{}{}",
          if v >= 0. { "+" } else { "" },
          self.tr(&format!("score:{}", v.round() as i32))
        )
      };
      let rank = change
        .map(|c| c["rankAfter"].s())
        .filter(|v| !v.is_empty())
        .unwrap_or(p["rating"]["rank"].s());
      let rank = self.tr(model::rank(rank).1);
      let after = change.map_or_else(
        || p["rating"]["rating"].as_f64().unwrap_or(0.),
        |c| c["after"].as_f64().unwrap_or(0.),
      );
      let rating = if change.is_some() || p["rating"].is_object() {
        format!(
          "{rank} · {} ({})",
          self.tr(&format!("score:{}", after.round() as i32)),
          format_delta(delta)
        )
      } else {
        format_delta(delta)
      };
      if s["challenge"].is_null() {
        self.left(
          &self.format("Rating: %1", &[&rating]),
          [
            content_x + self.unit(196.),
            content_y + self.unit(44.),
            self.unit(410.),
            self.unit(25.),
          ],
          20.,
          if delta > 0. {
            GOOD
          } else if delta < 0. {
            BAD
          } else {
            TEXT
          },
        );
        self.tag(&format!("session-rating-{id}"));
        if !s["zen"].yes() {
          self.left(
            &self.format("Coins: %1", &[&format_delta(coins as f64)]),
            [
              content_x + self.unit(196.),
              content_y + self.unit(71.),
              self.unit(410.),
              self.unit(25.),
            ],
            20.,
            if coins > 0 {
              GOOD
            } else if coins < 0 {
              BAD
            } else {
              TEXT
            },
          );
          self.tag(&format!("session-coins-{id}"));
        }
      }
      self.text(
        &self.result_score(result["scores"][id.to_string()].n()),
        [
          content_x + self.unit(620.),
          content_y,
          self.unit(220.),
          self.unit(100.),
        ],
        32.,
        GOLD,
      );
      self.tag(&format!("session-score-{id}"));
      self.groups.pop();
      self.c.restore();
    }
    let replay = &s["replay"];
    if let Some(url) = result["replayLink"].as_str().filter(|v| !v.is_empty()) {
      self.panel([210., 598., 600., 38.], INSET, LINE);
      self.left(url, [222., 598., 576., 38.], 16., TEXT);
      self.region(
        "session-replay-link",
        "Replay link",
        "textbox",
        [210., 598., 600., 38.],
      );
      if let Some(c) = self.controls.borrow_mut().last_mut() {
        c["readOnly"] = true.into();
        c["value"] = url.into();
      }
      self.button(
        &if s["sessionReplayAvailable"].yes() || replay.is_object() {
          format!("link:{url}")
        } else {
          String::new()
        },
        "Open replay",
        [822., 598., 116., 38.],
      );
      self.tag_button("session-replay-open");
      let label = s["sessionCopyLabel"]
        .as_str()
        .filter(|v| !v.is_empty())
        .unwrap_or("Copy link");
      self.button(&format!("copy:{url}"), label, [946., 598., 116., 38.]);
      self.tag_button("session-replay-copy");
    }
    self.hud_button_at(
      if replay.is_null() { "dismiss" } else { "exit" },
      "Return to lobby",
      [
        panel_x + self.unit(290.),
        panel_y
          + self.unit(if result["replayLink"].is_string() {
            602.
          } else {
            574.
          })
          + if result["replayLink"].is_string() {
            0.
          } else {
            (self.unit(58.) - self.unit(48.)) / 2.
          },
        self.unit(340.),
        self.unit(48.),
      ],
      20.,
    );
    self.groups.pop();
    self.c.restore();
  }
  fn result_score(&self, value: i32) -> String {
    self.tr(&format!("score:{value}"))
  }
  fn payment_score(&self, before: i32, after: i32) -> i32 {
    before + ((after - before) as f64 * self.v.results.progress()).round() as i32
  }
  fn payments(&mut self, s: &V, result: &V) {
    let status = &result["status"];
    let n = status["roundIndex"].n() as usize;
    let positions = [(470., 480.), (880., 275.), (470., 70.), (60., 275.)];
    let players = s["players"].list();
    let seat = model::local(&s["currentRound"]);
    let index = |id: &V| {
      players
        .iter()
        .position(|v| v["id"] == *id)
        .map(|p| (p + 4 - seat) % 4)
    };
    let moves = status["points"].list().iter().chain(
      status["wins"]
        .list()
        .iter()
        .flat_map(|w| w["points"].list()),
    );
    let mut recipients: std::collections::BTreeMap<usize, Vec<usize>> = Default::default();
    for transfer in moves {
      if let (Some(from), Some(to)) = (index(&transfer["from"]), index(&transfer["to"])) {
        recipients.entry(to).or_default().push(from);
      }
    }
    let cards = crate::payments::cards();
    for (to, from) in recipients {
      let geometry = crate::payments::arrows(
        &from.iter().map(|&i| cards[i]).collect::<Vec<_>>(),
        cards[to],
      );
      crate::payments::draw(&self.c, &geometry);
      self.region(
        &format!("round-payment-{}-line", players[(seat + to) % 4]["id"]),
        "",
        "presentation",
        [0., 0., 1280., 768.],
      );
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["metadata"] = serde_json::json!({"paymentCount":geometry.bodies.len()});
      }
    }
    self.panel([20., 20., 380., 140.], PANEL, LINE);
    let title = match status["type"].s() {
      "ron" => "Ron",
      "tsumo" => "Tsumo",
      "abortiveDraw" => "Abortive draw",
      _ => "Exhaustive draw",
    };
    self.region(
      "round-results-summary",
      "",
      "presentation",
      [20., 20., 380., 140.],
    );
    self.left(&self.tr(title), [38., 30., 214., 48.], 36., GOLD);
    self.tag("round-results-title");
    self.right(
      &format!("{}{}局", WINDS[n / 4 % 4], n % 4 + 1),
      [268., 30., 114., 48.],
      36.,
      SUB,
    );
    self.tag("round-results-subtitle");
    self.uniform_image(
      "indicator_riichi.avif",
      "round-results-pool-icon",
      [
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(24.),
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(86.),
        20.,
        34.,
      ],
    );
    let pool = &result["settlement"]["riichiPool"];
    self.left(
      &self
        .result_score(self.payment_score(crate::results::riichi_points(result), pool["after"].n())),
      [
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(57.),
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(77.),
        146.,
        44.,
      ],
      32.,
      TEXT,
    );
    self.tag("round-results-pool-score");
    self.uniform_image(
      "indicator_honba.avif",
      "round-results-honba-icon",
      [
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(220.),
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(86.),
        20.,
        34.,
      ],
    );
    self.left(
      &status["honbaCount"].to_string(),
      [
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(252.),
        self.unit(20.) + 1280. / self.c.canvas().unwrap().width() as f64 + self.unit(77.),
        104.,
        44.,
      ],
      32.,
      TEXT,
    );
    self.tag("round-results-honba");
    for (i, (x, y)) in positions.into_iter().enumerate() {
      let j = (seat + i) % 4;
      let p = &s["players"][j];
      let entry = &result["settlement"]["scores"][p["id"].to_string()];
      let after = entry["after"].n();
      let delta = after - entry["before"].n()
        + if status["riichi"].list().contains(&p["id"]) {
          1000
        } else {
          0
        };
      let accent = match delta.cmp(&0) {
        std::cmp::Ordering::Less => BAD,
        std::cmp::Ordering::Greater => GOOD,
        _ => LINE,
      };
      self.panel([x, y, 340., 190.], PANEL, accent);
      let border = 1280. / self.c.canvas().unwrap().width() as f64;
      let x = self.unit(x) + border;
      let y = self.unit(y) + border;
      if !s["zen"].yes() {
        self.table_avatar(
          p,
          i,
          &format!("round-result-avatar-{}", p["id"]),
          [x + self.unit(16.), y + self.unit(30.), 96., 96.],
        );
      }
      self.text(
        WINDS[(j + 4 - n % 4) % 4],
        [x + self.unit(16.), y + self.unit(134.), 48., 48.],
        36.,
        GOLD,
      );
      self.tag(&format!("round-result-wind-{}", p["id"]));
      if let Some(place) = crate::results::placement(result, players, j) {
        let name = format!("round-result-place-{}", p["id"]);
        let rect = self.measure_rect([x + self.unit(264.), y + self.unit(134.), 64., 48.]);
        let label = self.format("Place: %1", &[&place.to_string()]);
        self.control(&name, "text", &label, rect, true);
        if let Some(record) = self.controls.borrow_mut().last_mut() {
          record["text"] = format!("#{place}").into();
          record["fontSize"] = 44.into();
          record["textAlign"] = "right".into();
          record["color"] = GOLD.into();
          record["metadata"] = serde_json::json!({"place":place,"score":after});
        }
        self
          .placements
          .push(crate::placement_art::Badge { name, rect, place });
      }
      self.left(
        p["title"].s(),
        [x + self.unit(128.), y + self.unit(14.), 198., 36.],
        24.,
        GOLD,
      );
      self.tag(&format!("round-result-name-{}", p["id"]));
      let rank = p["rating"]["rank"].s();
      let name = if rank.is_empty() && p["id"].n() < 0 {
        "Unranked"
      } else {
        model::rank(rank).1
      };
      self.left(
        &self.tr(name),
        [x + self.unit(130.), y + self.unit(49.), 196., 28.],
        16.,
        SUB,
      );
      self.tag(&format!("round-result-rank-{}", p["id"]));
      let score = self.result_score(self.payment_score(after - delta, after));
      self.left(
        &score,
        [x + self.unit(126.), y + self.unit(81.), 130., 44.],
        32.,
        GOLD,
      );
      self.tag(&format!("round-result-score-{}", p["id"]));
      let change = if delta > 0 {
        format!("+{}", self.result_score(delta))
      } else {
        self.result_score(delta)
      };
      self.right(
        &change,
        [
          x + self.unit(80.),
          y + self.unit(126.),
          46. + self.text_width(&score, 32.).min(130.),
          34.,
        ],
        24.,
        accent,
      );
      self.tag(&format!("round-result-{}-2", p["id"]));
    }
  }
  #[allow(clippy::too_many_arguments)]
  pub(crate) fn result_tile(
    &mut self,
    name: &str,
    id: Option<i32>,
    x: f64,
    y: f64,
    width: f64,
    sideways: bool,
    s: &V,
  ) {
    let height = width * crate::tile::ASPECT;
    let bounds = if sideways {
      [x, y, height - 1., width - 1.]
    } else {
      [x, y, width - 1., height - 1.]
    };
    self.c.save();
    let [bx, by, bw, bh] = self.measure_rect([
      x + if sideways { (height - width) / 2. } else { 0. },
      y + if sideways { (width - height) / 2. } else { 0. },
      width - 1.,
      height - 1.,
    ]);
    // Rotate around the measured physical-pixel center. Translating an already
    // scaled logical canvas can put a shared stacked-kan edge below a half pixel.
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    let _ = self.c.scale(1. / ratio, 1. / ratio);
    let _ = self.c.translate(
      (bx * ratio).round() + (bw * ratio).round() / 2.,
      (by * ratio).round() + (bh * ratio).round() / 2.,
    );
    if sideways {
      let _ = self.c.rotate(-Q);
    }
    let _ = self.c.scale(ratio, ratio);
    // Each tile owns a rectangular content clip before its rounded background
    // is painted, just as its child artwork owns the rounded clip below.
    self.c.begin_path();
    self.c.rect(-bw / 2., -bh / 2., bw, bh);
    self.c.clip();
    self.c.begin_path();
    let _ = self.c.round_rect_with_f64(
      -bw / 2.,
      -bh / 2.,
      bw,
      bh,
      bw * (crate::tile::model_radius(&self.a.tile_model) / crate::tile::WIDTH) as f64,
    );
    let full_dora = s["fullDoraHighlight"].yes()
      && s["currentRound"]["doraHighlights"] != false
      && id.is_some_and(|id| model::dora(id, &s["currentRound"]));
    self.c.set_fill_style_str(if full_dora {
      "#fbc874"
    } else if id.is_some() {
      "#eee9e0"
    } else {
      "#c39559"
    });
    self.c.fill();
    self.c.clip();
    if let Some(id) = id {
      let [fx, fy, fw, fh] = crate::tile::fit(
        id / 4,
        crate::tile::model_face_rect(&self.a.tile_model, [-bw / 2., -bh / 2., bw, bh]),
      );
      if self.a.draw_value(&self.c, id, self.v.red, [fx, fy, fw, fh]) {
        let source = self
          .a
          .value_image()
          .map(|image| image.src())
          .unwrap_or_default();
        self.region(
          &format!("{name}-face"),
          "",
          "img",
          [bx + bw / 2. + fx, by + bh / 2. + fy, fw, fh],
        );
        if let Some(record) = self.controls.borrow_mut().last_mut() {
          record["source"] = source.into();
          record["naturalWidth"] = crate::tile::ATLAS_WIDTH.into();
          record["naturalHeight"] = crate::tile::ATLAS_HEIGHT.into();
          record["sourceRect"] = serde_json::json!(crate::tile::frame(id / 4));
        }
      }
    } else if let Some(back) = self
      .a
      .image(&format!("cosmetics/back-{}.avif", s["back"].s()))
    {
      let _ =
        self
          .c
          .draw_image_with_html_image_element_and_dw_and_dh(back, -bw / 2., -bh / 2., bw, bh);
    }
    self.c.restore();
    self.region(name, "", "presentation", bounds);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] =
        serde_json::json!({"tileId":id,"sideways":sideways,"left":x,"top":y,"fullDora":full_dora});
    }
  }
  fn result_hand(&mut self, s: &V, result: &V, win: &V, offset: f64) {
    let reveal = &result["revealedHands"][win["winnerId"].to_string()];
    let winning = reveal["winningTile"]
      .as_i64()
      .or_else(|| reveal["drawnTile"].as_i64());
    let mut hand: Vec<_> = reveal["hand"]
      .list()
      .iter()
      .filter(|id| id.as_i64() != winning)
      .map(Data::n)
      .collect();
    hand.sort_unstable();
    let seat = s["players"]
      .list()
      .iter()
      .position(|p| p["id"] == win["winnerId"])
      .unwrap_or(0);
    let melds: Vec<_> = s["currentRound"]["melds"][seat]
      .list()
      .iter()
      .map(|m| crate::results::meld(s["currentRound"]["tableState"]["players"].list(), seat, m))
      .collect();
    let units = hand.len() as f64
      + melds.iter().map(|(_, width)| *width + 0.4).sum::<f64>()
      + if winning.is_some() { 1.5 } else { 0. };
    let width = 46f64.min(748. / units.max(1.));
    let mut x = 42. + (748. - units * width) / 2.;
    for (i, id) in hand.iter().enumerate() {
      self.result_tile(
        &format!("round-hand-{i}"),
        Some(*id),
        x,
        174. + offset,
        width,
        false,
        s,
      );
      x += width;
    }
    if let Some(id) = winning {
      x += width * 0.5;
      self.result_tile(
        "round-winning-tile",
        Some(id as i32),
        x,
        174. + offset,
        width,
        false,
        s,
      );
      x += width;
    }
    for (index, (items, mw)) in melds.iter().enumerate() {
      x += width * 0.4;
      for (i, tile) in items.iter().enumerate() {
        self.result_tile(
          &format!("round-meld-{index}-{i}"),
          tile.id,
          x + tile.x * width,
          174. + offset + tile.y * width,
          width,
          tile.sideways,
          s,
        );
      }
      x += *mw * width;
    }
  }
  fn result_yaku(&mut self, win: &V, layout: &crate::results::WinnerLayout) {
    let top = 292. + layout.offset();
    let bounds = [40., top, 754., layout.yaku_height];
    self.panel(bounds, "rgba(0,0,0,0)", LINE);
    self.region("round-results-yaku", "", "group", bounds);
    let Some(yaku) = win["yaku"].as_object() else {
      return;
    };
    let mut rows: Vec<_> = yaku.iter().collect();
    rows.sort_by_key(|(id, _)| {
      let id = id.parse::<usize>().unwrap_or(99);
      (
        match id {
          29 | 36 => 0,
          37 => 1,
          35 => 2,
          32 => 3,
          33 => 4,
          34 => 5,
          42..=52 => 6,
          53..=55 => 8,
          _ => 7,
        },
        id,
      )
    });
    let rows_per_column = layout.rows;
    let height = if layout.columns == 1 {
      38.
    } else {
      38f64.min((232. / (rows_per_column as f64 + 25. / 76.)).floor())
    };
    let scale = height / 38.;
    let column = 356.;
    let border = 1280. / self.c.canvas().unwrap().width() as f64;
    let content_x = self.unit(40. + (754. - column * layout.columns as f64) / 2.) + border;
    let content_y = self.unit(top) + border + self.unit(16.);
    self.v.limit = 0;
    self.groups.push("round-results-yaku".into());
    for (i, (id, han)) in rows.into_iter().enumerate() {
      let second = i >= rows_per_column;
      let x = if second { column } else { 0. };
      let y = content_y
        + self.unit(
          2. + (i % rows_per_column) as f64 * height + if second { 25. * scale / 2. } else { 0. },
        );
      self
        .c
        .set_global_alpha(((self.v.results.elapsed - i as f64 * 500.) / 300.).clamp(0., 1.));
      let font = if 25. * scale >= 24. {
        24.
      } else if 25. * scale <= 18. {
        16.
      } else {
        20.
      };
      let value_font = if 23. * scale <= 18. { 16. } else { 20. };
      self.left(
        &self.tr(&format!("yaku:{id}")),
        [content_x + self.unit(x + 4.), y, column - 124., 36. * scale],
        font,
        TEXT,
      );
      self.tag(&format!("round-yaku-{}-{id}-name", win["winnerId"]));
      let value = if win["han"] == 0 && han.n() >= 13 {
        if han.n() == 13 {
          self.tr("Yakuman")
        } else {
          self.format("%1 × yakuman", &[&(han.n() / 13).to_string()])
        }
      } else {
        self.format("%1 han", &[&han.to_string()])
      };
      self.right(
        &value,
        [
          content_x + self.unit(x + column - 116.),
          y,
          112.,
          36. * scale,
        ],
        value_font,
        SUB,
      );
      self.tag(&format!("round-yaku-{}-{id}-value", win["winnerId"]));
    }
    self.groups.pop();
    self.c.set_global_alpha(1.);
  }
  fn results(&mut self, s: &V) {
    let result = &s["currentGame"]["roundConfirmationScreen"];
    let status = &result["status"];
    let kind = status["type"].s();
    let replay = s["replay"].is_object() && !s["replay"]["watching"].yes();
    let page = self.v.results.page;
    let winner = if kind == "tsumo" && page == 0 {
      Some(status)
    } else {
      status["wins"].list().get(page)
    };
    self.clear_input();
    self.fill([0., 0., 1280., 768.], "#080b16e0");
    self.region(
      "round-results",
      "Round results",
      "dialog",
      [0., 0., 1280., 768.],
    );
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] = serde_json::json!({"page":page,"payments":winner.is_none(),"alpha":1.});
      record["explicitChildren"] = true.into();
    }
    self.groups.push("round-results".into());
    let outcome = self.tr(match kind {
      "ron" => "Ron",
      "tsumo" => "Tsumo",
      "abortiveDraw" => "Abortive draw",
      _ => "Exhaustive draw",
    });
    if let Some(win) = winner {
      let id = &win["winnerId"];
      let person = player(s, id);
      let layout =
        crate::results::WinnerLayout::new(win["yaku"].as_object().map_or(0, |o| o.len()));
      let offset = layout.offset();
      if !s["zen"].yes() {
        let framing = self.a.data["frames"][person["character"].s()].clone();
        let scale = 182.4 / framing["headSize"].n().max(1) as f64;
        let width = framing["width"].n() as f64 * scale;
        let height = framing["height"].n() as f64 * scale;
        self.named_image(
          &format!("characters/{}.avif", person["character"].s()),
          "round-results-character",
          [
            1047. - width / 2.,
            76.8 - framing["headTop"].n() as f64 * scale,
            width,
            height,
          ],
        );
      }
      self.c.set_global_alpha(0.82);
      self.panel([20., layout.top, 794., layout.height], PANEL, LINE);
      self.c.set_global_alpha(1.);
      self.region(
        "round-results-score-background",
        "",
        "presentation",
        [20., layout.top, 794., layout.height],
      );
      self.left(&outcome, [40., 28. + offset, 410., 70.], 36., GOLD);
      self.tag("round-results-title");
      let subtitle = format!(
        "{} · {}{}局 · {}",
        outcome,
        WINDS[(status["roundIndex"].n() as usize / 4) % 4],
        status["roundIndex"].n() % 4 + 1,
        self.format("%1 honba", &[&status["honbaCount"].to_string()])
      );
      self.left(&subtitle, [42., 100. + offset, 750., 32.], 20., SUB);
      self.tag("round-results-subtitle");
      self
        .c
        .set_font(&format!("{}px 'Alice Regular',sans-serif", self.unit(32.)));
      let text_width = self.text_width(person["title"].s(), 32.);
      let width = (text_width.ceil() + 40.).clamp(180., 410.);
      self.panel([1047. - width / 2., 596., width, 56.], PANEL, LINE);
      self.region(
        "round-results-winner-nameplate",
        "",
        "presentation",
        [1047. - width / 2., 596., width, 56.],
      );
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["metadata"] = serde_json::json!({"textWidth":text_width});
      }
      self.text(
        person["title"].s(),
        [
          self.unit(1047. - width / 2.)
            + self.unit(20.)
            + 1280. / self.c.canvas().unwrap().width() as f64,
          self.unit(596.) + self.unit(4.) + 1280. / self.c.canvas().unwrap().width() as f64,
          width - 40.,
          48.,
        ],
        32.,
        GOLD,
      );
      self.tag("round-results-winner");
      self.result_hand(s, result, win, offset);
      for (j, group) in ["dora", "ura"].iter().enumerate() {
        if j == 1 && !status["riichi"].list().contains(id) {
          continue;
        }
        let mut tiles = &result["deadWall"][*group];
        if j == 0 && tiles.is_null() {
          tiles = &s["currentRound"]["doraIndicators"];
        }
        let y = 28. + offset + j as f64 * 60.;
        self.left(
          &self.tr(if j == 0 { "Dora" } else { "Ura dora" }),
          [462., y + 8., 92., 28.],
          16.,
          SUB,
        );
        self.tag(&format!("round-{group}-caption"));
        for i in 0..5 {
          self.result_tile(
            &format!("round-{group}-indicator-{i}"),
            tiles[i].as_i64().map(|n| n as i32),
            560. + i as f64 * 36.,
            y,
            32.,
            false,
            s,
          );
        }
      }
      let score = if win["han"] == 0 {
        let sum: i32 = win["yaku"]
          .as_object()
          .into_iter()
          .flat_map(|o| o.values())
          .map(Data::n)
          .sum();
        self.format("%1 × yakuman", &[&(sum / 13).to_string()])
      } else {
        self.format(
          "%1 han · %2 fu",
          &[&win["han"].to_string(), &win["fu"].to_string()],
        )
      };
      self.text(&score, [42., 250. + offset, 750., 38.], 24., SUB);
      self.tag(&format!("round-yaku-{}-winner", id));
      self.result_yaku(win, &layout);
      let payment: i32 = win["points"]
        .list()
        .iter()
        .filter(|v| v["to"] == *id)
        .map(|v| v["amount"].n())
        .sum();
      self.text(
        &self.tr("Hand payment"),
        [112., layout.footer(), 280., 30.],
        20.,
        SUB,
      );
      self.tag("round-results-payment-caption");
      self.text(
        &self.result_score(payment),
        [110., layout.footer() + 27., 300., 62.],
        32.,
        GOLD,
      );
      self.tag("round-results-payment");
      let pool = crate::results::riichi_points(result);
      for (name, file, x, value) in [
        ("riichi", "indicator_riichi.avif", 432., pool),
        (
          "honba",
          "indicator_honba.avif",
          572.,
          status["honbaCount"].n(),
        ),
      ] {
        self.uniform_image(
          file,
          &format!("round-results-{name}-icon"),
          [x, layout.footer() + 28., 24., 40.],
        );
        self.left(
          &self.result_score(value),
          [x + 38., layout.footer() + 30., 100., 40.],
          24.,
          TEXT,
        );
        self.tag(&format!("round-results-{name}"));
      }
    } else {
      self.payments(s, result);
    }
    let waiting = self.v.results.submitted;
    let settling = winner.is_none() && self.v.results.progress() < 1.;
    let count = if kind == "tsumo" {
      1
    } else {
      status["wins"].list().len()
    };
    let winner_notice = self.format(
      "Winning hand %1 of %2",
      &[&(page + 1).to_string(), &count.to_string()],
    );
    let notice = if waiting {
      self.tr("Waiting for other players…")
    } else if settling {
      self.tr("Settling payments…")
    } else if winner.is_none() {
      self.tr("Confirm when you are ready to continue")
    } else {
      winner_notice.clone()
    };
    let status_rect = if winner.is_some() {
      [58., 710., 400., 30.]
    } else {
      [850., 620., 370., 28.]
    };
    if !replay && !(winner.is_some() && self.v.results.seconds >= 0 && !waiting) {
      self.role_text(
        "round-results-status",
        &notice,
        "status",
        status_rect,
        if winner.is_some() { 20. } else { 16. },
        TEXT,
      );
    }
    if !replay && self.v.results.seconds >= 0 && !waiting {
      let suffix = if winner.is_some() {
        format!(" · {winner_notice}")
      } else {
        String::new()
      };
      let text = self.format(
        "Confirm in %1s%2",
        &[&self.v.results.seconds.to_string(), &suffix],
      );
      let rect = if winner.is_some() {
        [58., 710., 400., 30.]
      } else {
        [850., 654., 370., 30.]
      };
      if winner.is_some() {
        self.left(&text, rect, 20., TEXT);
      } else {
        self.text(&text, rect, 20., TEXT);
      }
      self.tag("round-results-countdown");
      self.region(
        "round-results-timer",
        "Results confirmation time",
        "timer",
        rect,
      );
    }
    if !replay {
      let action = if waiting
        || settling
        || s["connection"]["connected"] == false
        || s["connection"]["resynchronizing"].yes()
      {
        ""
      } else if winner.is_some() {
        "winnerNext"
      } else {
        "continue"
      };
      let focus = if action.is_empty() {
        None
      } else {
        Some((page, action.to_owned()))
      };
      if focus != self.v.result_focus {
        if let Some((_, name)) = &focus {
          self.v.focus = name.clone();
          self.v.keyboard_focus = name.clone();
        }
        self.v.result_focus = focus;
      }
      self.hud_button(
        action,
        if winner.is_some() {
          "Continue"
        } else if result["sessionEnded"].yes() {
          "Continue to results"
        } else {
          "Continue to next round"
        },
        [470., 694., 340., 56.],
        24.,
      );
      self.tag_button("hud-confirm");
    }
    self.groups.pop();
  }
}

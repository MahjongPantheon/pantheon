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
  model::Data,
  ui::{Rect, Ui, BAD, GOLD, INSET, LINE, PANEL, SUB, TEXT},
};
use serde_json::Value as V;

impl Ui {
  #[allow(clippy::too_many_arguments)]
  fn lobby_action(
    &mut self,
    cmd: &str,
    name: &str,
    label: &str,
    file: &str,
    rect: Rect,
    enabled: bool,
    checked: bool,
  ) {
    self.c.save();
    if !enabled {
      self.c.set_global_alpha(0.5);
    }
    self.input_blocked = !enabled;
    let [x, y, width, height] = rect;
    if width > 72. {
      self.btn_content(cmd, "", rect, checked, |ui| {
        ui.accessible_label(label);
        ui.uniform_image(
          file,
          &format!("{name}-icon"),
          [x + 20., y + (height - 32.) / 2., 32., 32.],
        );
        ui.left(label, [x + 72., y, width - 88., height], 22., TEXT);
        ui.tag(&format!("{name}-label"));
      });
    } else {
      self.icon(cmd, label, file, x, y, 72.);
      self.tag(&format!("{name}-icon"));
    }
    self.tag_button(name);
    if let Some(record) = self
      .controls
      .borrow_mut()
      .iter_mut()
      .rev()
      .find(|c| c["semanticName"] == name)
    {
      record["pressed"] = checked.into();
    }
    self.input_blocked = false;
    self.c.restore();
  }
  pub fn lobby(&mut self, s: &V) {
    if s["lobbyBlocked"].yes() || !s["lobbyError"].s().is_empty() {
      if s["lobbyError"].s().is_empty() {
        return;
      }
      let lines = self.wrapped(s["lobbyError"].s(), 574., 20.);
      let height = self.unit(lines.len() as f64 * 28. + 34.);
      self.panel([16., 102., 608., height], PANEL, LINE);
      self.region("lobby-error-panel", "", "region", [16., 102., 608., height]);
      let rect = [33., 119., 574., height - 34.];
      self.region("lobby-error", s["lobbyError"].s(), "alert", rect);
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["text"] = s["lobbyError"].clone();
      }
      self.groups.push("lobby-error".into());
      self.paragraph(s["lobbyError"].s(), rect, 20., BAD, 28.);
      self.groups.pop();
      return;
    }
    let id = s["lobby"].n();
    if id == 0 {
      self.cafe_actions(s);
      return;
    }
    let t = &s["tournament"];
    let title = s["events"]
      .list()
      .iter()
      .find(|e| e["id"] == id)
      .map(|e| e["title"].s().to_owned())
      .unwrap_or_else(|| self.tr("Event lobby"));
    let matchmaking_margin = if s["waiting"].yes() { 64. } else { 0. };
    let panel = [16., 102., 608., 650. - matchmaking_margin];
    self.panel(panel, PANEL, LINE);
    self.region("lobby-panel", &title, "region", panel);
    let pixel = 1280. / self.c.canvas().unwrap().width() as f64;
    let x = self.unit(16.) + pixel + self.unit(16.);
    let y = self.unit(102.) + pixel + self.unit(48.) + self.unit(16.);
    self.fill([16. + pixel, 102. + pixel, 608. - 2. * pixel, 48.], INSET);
    let mut caption = title.clone();
    if self.text_width(&caption, 24.) > 574. {
      while self.text_width(&format!("{caption}…"), 24.) > 574. {
        if caption.pop().is_none() {
          break;
        }
      }
      caption.push('…');
    }
    self.left(&caption, [x, 102. + pixel, 574., 48.], 24., GOLD);
    self.tag("lobby-title");
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["text"] = title.clone().into();
      record["label"] = title.into();
    }
    let chat_width = 486.;
    let chat_height = if s["mobile"].yes() { 568. } else { 512. } - matchmaking_margin;
    let chat = [x, y, chat_width, chat_height];
    self.fill(chat, INSET);
    self.region("lobby-chat", "Lobby chat", "log", chat);
    self.groups.push("lobby-chat".into());
    self.clip = Some(chat);
    self.c.save();
    self.c.begin_path();
    self.c.rect(chat[0], chat[1], chat[2], chat[3]);
    self.c.clip();
    let messages = s["chat"].list();
    let mut laid_out = vec![];
    let mut total = 8.;
    for line in messages {
      let service = line["from"] == 0;
      let username = if line["title"].s().is_empty() {
        if service {
          self.tr("Service message")
        } else {
          "NoName".to_owned()
        }
      } else {
        line["title"].s().to_owned()
      };
      let mut runs: Vec<(String, bool, f64, usize)> = vec![];
      if service {
        for (text, bold) in [(username.as_str(), true), (line["message"].s(), false)] {
          for text in self.wrapped(text, chat_width - 36., 18.) {
            let width = self.chat_width(&text, bold);
            runs.push((
              text,
              bold,
              ((chat_width - 36. - width) / 2.).max(0.),
              runs.len(),
            ));
          }
        }
      } else {
        let mut left = 0.;
        let mut row = 0;
        for (text, bold) in [
          (format!("{username}: "), true),
          (line["message"].s().to_owned(), false),
        ] {
          let mut tokens = Vec::<String>::new();
          for ch in text.chars() {
            let newline = ch == '\n';
            let whitespace = ch.is_whitespace();
            if !newline
              && tokens
                .last()
                .is_some_and(|s| s != "\n" && s.chars().all(char::is_whitespace) == whitespace)
            {
              tokens.last_mut().unwrap().push(ch);
            } else {
              tokens.push(ch.to_string());
            }
          }
          for token in tokens {
            if token == "\n" {
              left = 0.;
              row += 1;
              continue;
            }
            let width = self.chat_width(&token, bold);
            if token.chars().all(char::is_whitespace)
              && (left == 0. || left + width > chat_width - 36.)
            {
              if left > 0. {
                left = 0.;
                row += 1;
              }
              continue;
            }
            if left > 0. && left + width > chat_width - 36. {
              left = 0.;
              row += 1;
            }
            let segments = if width <= chat_width - 36. {
              vec![token]
            } else {
              token.chars().map(|c| c.to_string()).collect()
            };
            for text in segments {
              let width = self.chat_width(&text, bold);
              if left > 0. && left + width > chat_width - 36. {
                left = 0.;
                row += 1;
              }
              if let Some(last) = runs.last_mut().filter(|r| r.1 == bold && r.3 == row) {
                last.0.push_str(&text);
                left = last.2 + self.chat_width(&last.0, bold);
              } else {
                runs.push((text, bold, left, row));
                left += width;
              }
            }
          }
        }
      }
      let rows = runs.iter().map(|r| r.3 + 1).max().unwrap_or(1);
      laid_out.push((username, service, runs, total));
      total += rows as f64 * 27. + 10.;
    }
    let limit = (total - chat_height).max(0.);
    self.v.limit = limit.ceil() as usize;
    self.v.scroll = self.v.scroll.min(self.v.limit);
    let offset = (limit - self.v.scroll as f64).max(0.);
    for (i, (username, service, runs, top)) in laid_out.iter().enumerate() {
      let hash = username.chars().fold(0x811c9dc5u32, |h, c| {
        (h ^ c as u32).wrapping_mul(0x01000193)
      });
      let color = if *service {
        GOLD
      } else {
        [
          "#ffb3ba", "#ffd0a6", "#ffe1a6", "#e6ed9e", "#b8e6a3", "#9de2c5", "#93dfdf", "#a9d0ff",
          "#beb8ff", "#d9b3ff", "#f0b5df", "#edc5b4",
        ][hash as usize % 12]
      };
      for (j, (text, bold, left, row)) in runs.iter().enumerate() {
        let r = [
          x + 12. + left,
          y + top + *row as f64 * 27. - offset,
          chat_width - 36. - left,
          27.,
        ];
        if *bold {
          self.bold_left(text, r, 18., color);
        } else {
          self.left(text, r, 18., TEXT);
        }
        self.tag(&format!("chat-message-{i}-part-{j}"));
        if *bold {
          if let Some(c) = self.controls.borrow_mut().last_mut() {
            c["color"] = color.into();
          }
        }
      }
    }
    self.c.restore();
    self.clip = None;
    self.vertical_scrollbar(
      "chat-scrollbar",
      &self.tr("Lobby chat"),
      [chat[0] + chat[2] - 16., chat[1] + 8., 16., chat[3] - 16.],
      chat,
      crate::kit::scroll::Target::Chat,
    );
    self.groups.pop();
    if !s["mobile"].yes() {
      self.lobby_input(x, y + chat_height + 8., chat_width, !s["chatMuted"].yes());
    }
    let own = t["players"]
      .list()
      .iter()
      .find(|p| p["id"] == s["playerId"]);
    let seated = own.is_some_and(|p| !p["bot"].yes());
    let ready_phase = matches!(t["phase"].s(), "seated" | "waiting");
    let ready_active = seated
      && ready_phase
      && (s["readyPending"].yes() || t["ready"].yes() || t["phase"] == "waiting");
    let action_x = x + chat_width + 16.;
    self.lobby_action(
      "lobby-rules",
      "lobby-rules",
      &self.tr("Lobby rules"),
      "replay/rounds.svg",
      [action_x, y, 72., 72.],
      s["lobbyRules"].is_object(),
      false,
    );
    let watch = self.format(
      "Ongoing games · %1 tables playing",
      &[&s["count"].to_string()],
    );
    self.lobby_action(
      "watch",
      "watch-games",
      &watch,
      "replay/eye.svg",
      [action_x, y + 88., 72., 72.],
      !ready_active,
      false,
    );
    self.right(
      &s["count"].to_string(),
      [action_x + 38., y + 130., 32., 28.],
      20.,
      GOLD,
    );
    self.tag("playing-tables");
    if t.is_object() {
      let label = self.tr(if own.is_some_and(|p| p["bot"].yes()) {
        "Replaced by bot"
      } else if t["ready"].yes() {
        "Ready ✓"
      } else {
        "Ready"
      });
      self.lobby_action(
        "tour",
        "tournament-ready",
        &label,
        "ready.svg",
        [action_x, y + 176., 72., 72.],
        seated && ready_phase && !s["readyPending"].yes(),
        ready_phase && t["ready"].yes(),
      );
      if t["phase"] == "waiting" && seated {
        self.right(
          &self.v.remaining.max(0).to_string(),
          [
            self.unit(action_x) + self.unit(72.) - self.unit(2.) - self.unit(32.),
            self.unit(y + 176.) + self.unit(72.) - self.unit(2.) - self.unit(28.),
            self.unit(32.),
            self.unit(28.),
          ],
          20.,
          GOLD,
        );
        self.tag("tournament-ready-seconds");
      }
      if own.is_some()
        && !t["seatingId"].s().is_empty()
        && t["tableIndex"].n() > 0
        && matches!(t["phase"].s(), "seated" | "waiting" | "running")
      {
        self.lobby_table(t);
      }
    } else {
      let waiting = s["waiting"].yes();
      self.lobby_action(
        if waiting { "cancel" } else { "join" },
        "join-match",
        &self.tr(if waiting { "Cancel" } else { "Join match" }),
        if waiting {
          "close.svg"
        } else {
          "join-match.svg"
        },
        [action_x, y + 176., 72., 72.],
        s["canJoin"].yes(),
        false,
      );
    }
    if s["canModerateLobby"].yes() {
      self.lobby_action(
        "lobby-players",
        "lobby-online-players-open",
        &self.tr("Online players"),
        "players.svg",
        [action_x, y + 264., 72., 72.],
        true,
        s["onlinePlayersOpen"].yes(),
      );
      if s["onlinePlayersOpen"].yes() {
        self.lobby_players(s);
      }
    }
  }
  fn lobby_players(&mut self, s: &V) {
    self.panel([640., 102., 624., 650.], PANEL, LINE);
    self.region(
      "lobby-online-players",
      "Online players",
      "region",
      [640., 102., 624., 650.],
    );
    self.groups.push("lobby-online-players".into());
    self.left(
      &self.tr("Online players"),
      [656., 110., 480., 48.],
      26.,
      GOLD,
    );
    self.tag("lobby-online-players-title");
    self.icon("lobby-players", "Close", "close.svg", 1200., 110., 48.);
    self.tag_button("lobby-online-players-close");
    let rows = s["onlinePlayers"].list();
    let area = [656., 174., 592., 560.];
    self.v.lobby_players_limit = (rows.len() as f64 * 64. - area[3]).max(0.) as usize;
    self.v.lobby_players_scroll = self.v.lobby_players_scroll.min(self.v.lobby_players_limit);
    self.c.save();
    self.c.begin_path();
    self.c.rect(area[0], area[1], area[2], area[3]);
    self.c.clip();
    self.clip = Some(area);
    for (index, player) in rows.iter().enumerate() {
      let id = player["id"].n();
      let top = area[1] + index as f64 * 64. - self.v.lobby_players_scroll as f64;
      if top + 56. < area[1] || top > area[1] + area[3] {
        continue;
      }
      self.panel([area[0], top, area[2] - 24., 56.], INSET, "");
      self.left(
        player["name"].s(),
        [area[0] + 12., top, 398., 56.],
        22.,
        TEXT,
      );
      self.tag(&format!("lobby-player-{id}-name"));
      let busy = s["lobbyMutePending"] == id;
      let label = if player["muted"].yes() {
        "Unmute"
      } else {
        "Mute"
      };
      let rect = [area[0] + 420., top + 6., 136., 44.];
      self.btn_content(
        &if s["lobbyMutePending"].n() == 0 {
          format!("lobby-mute:{id}")
        } else {
          String::new()
        },
        if busy { String::new() } else { self.tr(label) }.as_str(),
        rect,
        player["muted"].yes(),
        |ui| {
          if busy {
            ui.loading_indicator(
              &format!("lobby-player-{id}-loading"),
              [rect[0] + 58., rect[1] + 12., 20., 20.],
            );
          }
        },
      );
      self.accessible_label(&self.format(
        if player["muted"].yes() {
          "Unmute %1"
        } else {
          "Mute %1"
        },
        &[player["name"].s()],
      ));
      self.tag_button(&format!("lobby-player-{id}-mute"));
    }
    if rows.is_empty() {
      if s["onlinePlayersLoading"].yes() {
        self.loading_indicator(
          "lobby-online-players-loading",
          [area[0] + 280., area[1] + 180., 32., 32.],
        );
      } else {
        self.text(
          &self.tr("No players online."),
          [area[0], area[1] + 180., area[2], 48.],
          22.,
          TEXT,
        );
        self.button(
          "lobby-players-refresh",
          "Retry",
          [area[0] + 196., area[1] + 244., 200., 48.],
        );
      }
    }
    self.clip = None;
    self.c.restore();
    self.vertical_scrollbar(
      "lobby-online-players-scrollbar",
      &self.tr("Online players"),
      [area[0] + area[2] - 16., area[1], 16., area[3]],
      area,
      crate::kit::scroll::Target::LobbyPlayers,
    );
    self.groups.pop();
  }
  fn cafe_actions(&mut self, s: &V) {
    self.region("lobby-choices", "", "group", [112., 232., 416., 296.]);
    if s["lobbyRules"].is_object() {
      self.lobby_action(
        "lobby-rules",
        "lobby-rules",
        &self.tr("Common lobby rules"),
        "replay/rounds.svg",
        [120., 448., 400., 72.],
        true,
        false,
      );
    }
    let waiting = s["waiting"].yes();
    for (index, (cmd, name, label, file, enabled)) in [
      (
        if waiting { "cancel" } else { "join" },
        "join-match",
        self.tr(if waiting { "Cancel" } else { "Join match" }),
        if waiting {
          "close.svg"
        } else {
          "join-match.svg"
        },
        s["canJoin"].yes(),
      ),
      (
        "ai",
        "practice",
        self.tr("Play with AI"),
        "practice.svg",
        !waiting,
      ),
    ]
    .into_iter()
    .enumerate()
    {
      self.lobby_action(
        cmd,
        name,
        &label,
        file,
        [120., 240. + index as f64 * 104., 400., 72.],
        enabled,
        false,
      );
    }
  }
  pub fn lobby_rules(&mut self, s: &V) {
    let title = self.tr(if s["lobby"].n() == 0 {
      "Common lobby rules"
    } else {
      "Lobby rules"
    });
    let rows = s["lobbyRules"]["rows"].list();
    let description = s["lobbyRules"]["description"].s();
    let description_height = if description.is_empty() {
      0.
    } else {
      self.wrapped(description, 1176., 18.).len() as f64 * 24.
    };
    let grid_height = 104. + rows.len().div_ceil(2) as f64 * 40.;
    let height = grid_height
      + if description_height > 0. {
        description_height + 16.
      } else {
        0.
      };
    let top = (768. - height) / 2.;
    let rect = [32., top, 1216., height];
    self.shade();
    self.region("lobby-rules-dialog", &title, "dialog", rect);
    self.panel(rect, PANEL, LINE);
    self.left(&title, [52., top + 12., 1100., 56.], 30., GOLD);
    self.tag("lobby-rules-title");
    self.icon("close", "Go back", "close.svg", 1176., top + 8., 64.);
    for (i, row) in rows.iter().enumerate() {
      let x = 52. + (i % 2) as f64 * 600.;
      let y = top + 88. + (i / 2) as f64 * 40.;
      let value_width = (self.text_width(row["value"].s(), 20.) + 4.).clamp(28., 260.);
      self.left(
        row["label"].s(),
        [x, y, 560. - value_width - 16., 32.],
        18.,
        TEXT,
      );
      self.tag(&format!("lobby-rule-label-{i}"));
      self.right(
        row["value"].s(),
        [x + 560. - value_width, y, value_width, 32.],
        20.,
        GOLD,
      );
      self.tag(&format!("lobby-rule-value-{i}"));
    }
    if description_height > 0. {
      self.paragraph(
        description,
        [52., top + grid_height - 8., 1176., description_height],
        18.,
        SUB,
        24.,
      );
      self.tag("lobby-rules-length-description");
    }
  }
  fn chat_width(&self, text: &str, bold: bool) -> f64 {
    self.c.save();
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    let pixels = (18. * ratio).ceil();
    self.c.set_font(&format!(
      "{}{pixels}px 'Alice Regular',sans-serif",
      if bold { "bold " } else { "" },
    ));
    // Advance width includes the space between the sender and message.
    let width = self.c.measure_text(text).map_or(0., |m| m.width() / ratio);
    self.c.restore();
    width
  }
  fn lobby_table(&mut self, t: &V) {
    let pixel = 1280. / self.c.canvas().unwrap().width() as f64;
    let rect = [640., 502., 256., 250.];
    self.panel(rect, PANEL, LINE);
    self.region("tournament-table-panel", "Your table", "region", rect);
    let x = self.unit(640.) + pixel + self.unit(16.);
    let y = self.unit(502.) + pixel + self.unit(48.) + self.unit(16.);
    self.fill([640. + pixel, 502. + pixel, 256. - 2. * pixel, 48.], INSET);
    self.left(
      &self.format("Your table · %1", &[&format!("#{}", t["tableIndex"])]),
      [x, 502. + pixel, 222., 48.],
      24.,
      GOLD,
    );
    self.tag("tournament-table");
    for (i, p) in t["players"].list().iter().enumerate() {
      let top = y + i as f64 * 44.;
      let wind = ["東", "南", "西", "北"][i % 4];
      self.text(wind, [x, top + 6., 24., 24.], 24., GOLD);
      self.tag(&format!("tournament-wind-{}", p["id"]));
      if let Some(c) = self.controls.borrow_mut().last_mut() {
        c["role"] = "img".into();
      }
      self.left(p["name"].s(), [x + 36., top + 4., 150., 28.], 20., TEXT);
      self.tag(&format!("tournament-player-{}", p["id"]));
      self.named_image(
        if p["ready"].yes() || p["bot"].yes() {
          "ready.svg"
        } else {
          "hourglass.svg"
        },
        &format!("tournament-seat-status-{}", p["id"]),
        [x + 198., top + 6., 24., 24.],
      );
      if let Some(c) = self.controls.borrow_mut().last_mut() {
        c["label"] = self
          .tr(if p["bot"].yes() {
            "Bot"
          } else if p["ready"].yes() {
            "Ready"
          } else {
            "Waiting"
          })
          .into();
      }
    }
  }
  fn lobby_input(&mut self, x: f64, y: f64, w: f64, enabled: bool) {
    self.c.save();
    if !enabled {
      self.c.set_global_alpha(0.5);
      self.v.editing = false;
      if self.v.keyboard_focus == "compose" {
        self.v.keyboard_focus.clear();
      }
    }
    self.input_blocked = !enabled;
    self.text_input("compose", "Message", [x, y, w - 56., 48.]);
    self.button(
      if enabled { "send" } else { "" },
      "➤",
      [x + w - 48., y, 48., 48.],
    );

    self.tag_button("send-message");
    self.input_blocked = false;
    self.c.restore();
  }
}

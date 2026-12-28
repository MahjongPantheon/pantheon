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
  assets::surface,
  model::{self, Data},
  ui::*,
};
use serde_json::Value as V;

pub(crate) const SHOP_TABS: [(&str, &str); 5] = [
  ("shop:riichiStick", "Riichi sticks"),
  ("shop:tileBack", "Tile backs"),
  ("shop:background", "Backgrounds"),
  ("shop:tableSurface", "Table surfaces"),
  ("shop:magicTools", "Magic tools"),
];

impl Ui {
  fn menu_action(&mut self, item: &crate::header::Item, [x, y, w, h]: Rect) {
    let data = &item.content;
    self.btn_content(&item.command, "", [x, y, w, h], false, |ui| {
      ui.tag(&item.id);
      ui.accessible_label(&ui.tr(data["label"].s()));
      ui.named_image(
        data["source"].s(),
        &format!("{}-icon", item.id),
        [x + 21., y + 21., 30., 30.],
      );
    });
    self.hint(&item.command, &self.tr(data["label"].s()), [x, y, w, h]);
    if data["unread"].n() > 0 {
      self.notification_badge(
        "messages-unread-count",
        &data["unread"].n().min(99).to_string(),
        [x + w - 20., y + h - 19., 24., 24.],
      );
    }
  }
  fn header(&mut self, s: &V) {
    use crate::header::Item;
    use serde_json::json;
    let screen = s["screen"].s();
    let guest = s["guest"].yes();
    let zen = s["zen"].yes();
    let account = &s["account"];
    let settings = !matches!(
      screen,
      "SILVER" | "GOLD" | "characters" | "draw-result" | "shop"
    );
    let mut items = vec![];
    let mut item = |id: &str,
                    command: &str,
                    left: bool,
                    order: f64,
                    group: &'static str,
                    width: f64,
                    flexible: bool,
                    enabled: bool,
                    content: V| {
      items.push(Item {
        id: id.into(),
        command: command.into(),
        left,
        order,
        group,
        width,
        flexible,
        enabled,
        content,
      });
    };
    if screen != "home" && screen != "draw-result" {
      item(
        "menu-back",
        "back",
        true,
        0.,
        "",
        72.,
        false,
        true,
        json!({"kind":"icon","source":"replay/previous.svg","label":"Back"}),
      );
    }
    let main = matches!(screen, "home" | "lobby" | "events" | "watch");
    let balances = matches!(screen, "shop" | "messages");
    if main || screen == "profile" {
      item(
        "player-nickname",
        "open:profile",
        true,
        1.,
        "",
        if guest { 272. } else { 400. },
        false,
        !guest && screen != "profile",
        json!({"kind":"profile","title":s["title"],"guest":guest,"rating":account["rating"],"rewards":s["achievementRewards"]}),
      );
    }
    if main && (guest || s["codeAccount"].yes()) {
      item(
        "account-register",
        "register",
        false,
        2.,
        "icon",
        72.,
        false,
        true,
        json!({"kind":"icon","source":"complete-account.svg","label":if guest{"Register"}else{"Complete registration"}}),
      );
    }
    if screen == "profile" && s["canChangeNickname"].yes() {
      item(
        "change-nickname",
        "change-nickname",
        true,
        2.,
        "icon",
        72.,
        false,
        !s["pending"].yes(),
        json!({"kind":"icon","source":"edit.svg","label":"Change nickname"}),
      );
    }
    if (main || balances) && !guest && screen != "messages" {
      item(
        "messages-open",
        "open:messages",
        false,
        1.75,
        "icon",
        72.,
        false,
        true,
        json!({"kind":"icon","source":"messages.svg","label":"Mail","unread":s["unread"]}),
      );
    }
    if !guest && !zen && (main || balances) {
      for (kind, key, order, source) in [
        ("SILVER", "silverTickets", 6., "ticket-silver.svg"),
        ("GOLD", "goldTickets", 5., "ticket-gold.svg"),
      ] {
        item(
          &format!("ticket-{kind}"),
          &format!("open:{kind}"),
          false,
          order,
          "account",
          72.,
          false,
          !s["waiting"].yes(),
          json!({"kind":"inventory","value":account[key],"source":source,"label":if kind == "GOLD" {"Gold tickets: %1"} else {"Silver tickets: %1"},"icon":format!("ticket-icon-{kind}")}),
        );
      }
      item(
        "coin-count",
        "open:shop:coins",
        false,
        4.,
        "account",
        220.,
        false,
        !s["pending"].yes(),
        json!({"kind":"counter","value":account["coins"],"source":"coin.svg","label":"Coins: %1","icon":"coin-icon"}),
      );
      if screen == "shop" && account["coins"] == 0 {
        item(
          "refill-coins",
          "refill",
          false,
          3.5,
          "account",
          220.,
          false,
          !s["pending"].yes(),
          json!({"kind":"button","label":"Refill 1,000 coins"}),
        );
      }
      if main && !s["onlinePlayersOpen"].yes() {
        item(
          "characters-open",
          "open:characters",
          false,
          1.,
          "corner",
          72.,
          false,
          s["collectionReady"].yes(),
          json!({"kind":"icon","source":"characters.svg","label":"My team"}),
        );
        item(
          "shop-open",
          "open:shop",
          false,
          1.5,
          "corner",
          72.,
          false,
          true,
          json!({"kind":"icon","source":"shop.svg","label":"Shop"}),
        );
      }
    }
    if !guest && !zen && (main || balances || screen == "characters") {
      item(
        "gem-count",
        "open:shop:gems",
        false,
        2.5,
        "account",
        72.,
        false,
        !s["pending"].yes(),
        json!({"kind":"inventory","value":s["gems"],"source":"gem.svg","label":"Wishing crystals: %1","icon":"gem-icon"}),
      );
    }
    self
      .v
      .header
      .update(items, self.v.now, self.v.reduced, settings);
    self.region("menu-header", "", "group", [0., 0., 1280., 102.]);
    self.region(
      "account-panel",
      "Your café tab",
      "region",
      [0., 0., 1280., 100.],
    );
    for (item, frame) in self
      .v
      .header
      .items(self.v.now)
      .into_iter()
      .filter(|(item, _)| item.group != "corner")
    {
      let x = frame.x;
      let y = 14.;
      let w = frame.width;
      let rect = [x, y, w, 72.];
      let data = &item.content;
      self.c.save();
      self.c.set_global_alpha(frame.alpha);
      self.input_blocked = !item.enabled;
      match data["kind"].s() {
        "profile" => {
          if screen == "profile" {
            self.input_blocked = false;
          }
          self.region("player-information", "Player information", "region", rect);
          self.groups.push("player-information".into());
          let contents = |ui: &mut Self| {
            if screen == "profile" {
              ui.region("player-nickname", data["title"].s(), "group", rect);
            } else {
              ui.tag(&item.id);
              ui.accessible_label(data["title"].s());
            }
            let details = if data["guest"].yes() { 0. } else { 128. };
            ui.text(
              data["title"].s(),
              [x + 16., y, w - details - 24., 72.],
              30.,
              TEXT,
            );
            ui.tag("player-nickname-label");
            if details > 0. {
              let rating = &data["rating"];
              let (stars, label) = model::rank(rating["rank"].s());
              let source = format!("ranks/rating-stars-{stars}.svg");
              let image_width = ui
                .a
                .image(&source)
                .map(|img| img.natural_width() as f64 / img.natural_height() as f64 * 24.)
                .unwrap_or(24.);
              ui.named_image(
                &source,
                "player-rank",
                [
                  x + w - 128. + (128. - image_width) / 2.,
                  y + 11.,
                  image_width,
                  24.,
                ],
              );
              if let Some(c) = ui
                .controls
                .borrow_mut()
                .last_mut()
                .filter(|c| c["semanticName"] == "player-rank")
              {
                c["label"] = ui.tr(label).into();
              }
              ui.text(
                &format!("{} RP", ui.tr(&format!("score:{}", rating["rating"]))),
                [x + w - 120., y + 37., 112., 24.],
                20.,
                GOLD,
              );
              ui.tag("player-rating");
            }
          };
          if screen == "profile" {
            self.panel_content(rect, "#3c294a", "#89729f", contents);
          } else {
            self.btn_content(&item.command, "", rect, false, contents);
          }
          if data["rewards"].n() > 0 {
            self.notification_badge(
              "achievements-ready",
              &data["rewards"].n().min(99).to_string(),
              [x + w - 20., y + 53., 24., 24.],
            );
          }
          self.groups.pop();
        }
        "icon" => self.menu_action(&item, rect),
        "button" => {
          self.button(&item.command, data["label"].s(), rect);
          self.tag_button(&item.id);
        }
        "inventory" => {
          let count = self.tr(&format!("score:{}", data["value"].n()));
          let label = self.format(data["label"].s(), &[&count]);
          let contents = |ui: &mut Self| {
            if item.command.is_empty() {
              ui.region(&item.id, &label, "text", rect);
              if let Some(record) = ui.controls.borrow_mut().last_mut() {
                record["text"] = count.clone().into();
              }
            } else {
              ui.tag(&item.id);
              ui.accessible_label(&label);
            }
            ui.uniform_image(
              data["source"].s(),
              data["icon"].s(),
              [x + (w - 30.) / 2., y + 21., 30., 30.],
            );
            ui.inventory_badge(&format!("{}-label", item.id), &count, rect);
          };
          if item.command.is_empty() {
            self.panel_content(rect, "#3C294A", "#89729F", contents);
          } else {
            self.btn_content(&item.command, "", rect, false, contents);
          }
          let hint = if item.command.starts_with("open:shop") {
            format!("{label} · {}", self.tr("Shop"))
          } else {
            label
          };
          self.hint(&item.command, &hint, rect);
        }
        "counter" => {
          let value = self.tr(&format!("score:{}", data["value"].n()));
          let label = self.format(data["label"].s(), &[&value]);
          let command = (!item.command.is_empty()).then_some(item.command.as_str());
          self.counter_badge(
            &item.id,
            command,
            &value,
            &label,
            (data["source"].s(), data["icon"].s()),
            rect,
          );
          self.hint(
            &item.command,
            &format!("{label} · {}", self.tr("Shop")),
            rect,
          );
        }
        _ => {}
      }
      self.input_blocked = false;
      self.c.restore();
    }
    if settings {
      self.icon("settings", "Settings", "settings.svg", 1190., 14., 72.);
      self.tag("game-settings-icon");
    }
  }
  pub fn menu(&mut self, s: &V) {
    if s["pending"].yes()
      && s["pendingCharacterId"].s().is_empty()
      && s["claimingAchievement"].s().is_empty()
    {
      self.v.busy_action = s["pendingAction"].s().into();
    }
    let screen = s["screen"].s();
    let zen = s["zen"].yes();
    if zen {
      self.fill([0., 0., 1280., 768.], "#171021");
    }
    if screen == "welcome" {
      self.welcome(s);
      return;
    }
    if matches!(screen, "login" | "register" | "status" | "") {
      self.image("tile-perch.png", [24., 24., 98., 112.]);
      self.tag("login-logo");
      if matches!(screen, "login" | "register") {
        self.button("language-menu", "Language", [1092., 14., 170., 72.]);
      }
      if screen == "status" {
        self.icon("settings", "Settings", "settings.svg", 1190., 14., 72.);
        self.tag("game-settings-icon");
        self.panel([206., 272., 868., 210.], PANEL, LINE);
        if s["watchWaiting"].yes() {
          self.label(
            "Wait for the game start",
            [226., 290., 828., 50.],
            28.,
            TEXT,
          );
          self.text(s["status"].s(), [226., 342., 828., 40.], 24., SUB);
          self.button("exit", "Exit watch", [490., 402., 300., 48.]);
        } else {
          self.text(s["status"].s(), [226., 302., 828., 50.], 28., TEXT);
          self.button(
            "exit",
            if s["watching"].yes() {
              "Exit watch"
            } else {
              "Back"
            },
            [330., 382., 274., 62.],
          );
          self.button("retryLoad", "Retry", [676., 382., 274., 62.]);
        }
      }
      return;
    }
    if screen == "characters" && s["collectionReady"].yes() && !zen {
      let id = s["collection"]["characters"]
        .list()
        .iter()
        .find(|c| c["id"] == s["viewed"])
        .map(|c| c["artwork"].s())
        .unwrap_or(s["character"].s());
      self.hit(
        &format!("portrait:{id}"),
        "View outfit",
        [624., 102., 656., 666.],
      );
      self.tag("character-portrait-open");
    }
    self.header(s);
    match screen {
      "home" => {
        self.region("home-choices", "", "group", [112., 252., 416., 336.]);
        self.button("lobby:0", "Common lobby", [120., 260., 400., 72.]);
        self.button("friendly", "Friendly match", [120., 364., 400., 72.]);
        if s["guest"].yes() {
          self.button("login", "Log in", [120., 468., 400., 72.]);
        } else {
          self.button(
            if s["events"].list().is_empty() {
              ""
            } else {
              "open:events"
            },
            "Event lobbies",
            [120., 468., 400., 72.],
          );
        }
      }
      "events" => self.events(s),
      "lobby" => self.lobby(s),
      "friendly" => self.friendly(s),
      "watch" => {
        self.panel([16., 104., 720., 648.], PANEL, LINE);
        self.label("Ongoing games", [30., 116., 690., 56.], 32., GOLD);
        self.tag("watch-list-title");
        let games = s["games"].list();
        self.v.limit = games.len().saturating_mul(136).saturating_sub(560);
        self.v.scroll = self.v.scroll.min(self.v.limit);
        if games.is_empty() {
          self.label("No ongoing games", [36., 350., 680., 56.], 26., SUB);
        }
        let list = [32., 176., 680., 560.];
        self.region("watch-list", "Ongoing games", "region", list);
        self.c.save();
        self.c.begin_path();
        self.c.rect(list[0], list[1], list[2], list[3]);
        self.c.clip();
        self.clip = Some(list);
        for (i, g) in games.iter().enumerate().skip(self.v.scroll / 136).take(6) {
          let y = 176. + i as f64 * 136. - self.v.scroll as f64;
          let title = g["players"]
            .list()
            .iter()
            .map(|p| p["name"].s())
            .collect::<Vec<_>>()
            .join(" · ");
          self.text(&title, [32., y, 680., 32.], 20., TEXT);
          self.tag(&format!("watch-players-{}", g["matchId"].s()));
          let mut details = vec![];
          if g["friendly"].yes() {
            details.push(self.tr("Friendly match"));
          }
          if let Some(round) = g["round"].as_u64().filter(|n| *n < 16) {
            let wind = self.tr(["East", "South", "West", "North"][round as usize / 4]);
            let honba = self.format("%1 honba", &[&g["honba"].n().max(0).to_string()]);
            details.push(format!("{wind} {} · {honba}", round % 4 + 1));
          }
          if !details.is_empty() {
            self.left(&details.join(" · "), [32., y + 32., 680., 28.], 20., SUB);
            self.tag(&format!("watch-round-{}", g["matchId"].s()));
          }
          self.button(
            &format!("spectate:{}", g["matchId"].s()),
            "Watch",
            [32., y + 64., 221., 48.],
          );
          self.tag_button(&format!("watch-{}", g["matchId"].s()));
          self.button(
            &format!("copy:/watch/{}?lobby={}", g["matchId"].s(), s["lobby"]),
            "Copy link",
            [261., y + 64., 221., 48.],
          );
          self.tag_button(&format!("watch-copy-{}", g["matchId"].s()));
          self.button(
            &format!("link:/watch/{}?lobby={}", g["matchId"].s(), s["lobby"]),
            "Open in new tab",
            [490., y + 64., 221., 48.],
          );
          self.tag_button(&format!("watch-open-{}", g["matchId"].s()));
        }
        self.clip = None;
        self.c.restore();
        self.vertical_scrollbar(
          "watch-scrollbar",
          &self.tr("Ongoing games"),
          [720., 176., 16., 560.],
          list,
          crate::kit::scroll::Target::Page,
        );
      }
      "characters" => self.characters(s),
      "shop" => self.shop(s),
      "messages" => self.inbox(s),
      "profile" => self.profile(s),
      "SILVER" | "GOLD" | "draw-result" => self.reward(s),
      _ => {}
    }
    // Keep outgoing corner actions above the next page during their fade-out.
    for (item, frame) in self
      .v
      .header
      .items(self.v.now)
      .into_iter()
      .filter(|(item, _)| {
        item.group == "corner"
          && !(s["onlinePlayersOpen"].yes()
            && matches!(item.id.as_str(), "shop-open" | "characters-open"))
      })
    {
      self.c.save();
      self.c.set_global_alpha(frame.alpha);
      self.input_blocked = !item.enabled;
      self.menu_action(&item, [frame.x, 768. - 18. - 72., frame.width, 72.]);
      self.input_blocked = false;
      self.c.restore();
    }
    if !s["eventsError"].s().is_empty() && screen == "home" {
      self.button("events-retry", "Retry", [424., 528., 96., 48.]);
    }
    if s["retry"].yes() && !matches!(screen, "SILVER" | "GOLD") {
      self.button("retry", "Recover ticket result", [20., 591., 530., 62.]);
    }
    if let Some(msg) = s["information"].as_str().filter(|x| !x.is_empty()) {
      let height = self.wrapped(msg, 760., 20.).len() as f64 * 28. + 24.;
      self.panel([36., 670. - height, 784., height], PANEL, LINE);
      self.paragraph(
        msg,
        [48., 682. - height, 760., height - 24.],
        20.,
        TEXT,
        28.,
      );
      self.tag("menu-notice");
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["role"] = "status".into();
      }
    }
    if let Some(msg) = s["error"]
      .as_str()
      .filter(|x| !x.is_empty() && !matches!(screen, "SILVER" | "GOLD" | "draw-result"))
    {
      if s["accountError"].yes() {
        self.groups.push("account-panel".into());
        self.left(msg, [24., 582., 470., 48.], 18., BAD);
        self.tag("account-error");
        if let Some(record) = self.controls.borrow_mut().last_mut() {
          record["role"] = "alert".into();
        }
        self.button("account-retry", "Retry", [24., 634., 110., 44.]);
        self.groups.pop();
      } else {
        self.panel([36., 614., 784., 56.], INSET, BAD);
        self.text(msg, [48., 614., 760., 56.], 20., BAD);
        self.region("menu-error", msg, "alert", [36., 614., 784., 56.]);
        if let Some(record) = self.controls.borrow_mut().last_mut() {
          record["text"] = msg.into();
        }
      }
    }
    if let Some(message) = s["matchmakingStatus"].as_str() {
      let width = self.text_width(message, 20.) + 32.;
      let rect = [18., 704., width.min(600.), 46.];
      self.panel(rect, PANEL, LINE);
      self.left(message, [34., 704., rect[2] - 32., 46.], 20., TEXT);
      self.tag("matchmaking-status");
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["role"] = "status".into();
      }
    }
    if self.v.focus_reveal && self.v.modal.is_empty() {
      self.v.focus_reveal = false;
      if self.reveal_keyboard_focus() {
        self.clear();
        self.menu(s);
        return;
      }
    }
    if self.v.header.preparation_pending() {
      // Font measurement and page preparation precede the 100/200/100 ms
      // playback. Starting at the frame's old timestamp can skip a whole phase.
      let now = web_sys::window()
        .and_then(|w| w.performance())
        .map_or(self.v.now, |p| p.now());
      self.v.header.prepared(now);
    }
  }
  pub fn matchmaking_confirmation(&mut self, s: &V) {
    let message = s["matchmakingLeave"]["message"].s();
    let lines = self.wrapped(message, 744., 26.).len().max(1);
    let height = lines as f64 * 36. + 140.;
    let top = (768. - height) / 2.;
    self.shade();
    let panel = [240., top, 800., height];
    self.panel(panel, PANEL, LINE);
    self.region("matchmaking-leave-confirmation", message, "dialog", panel);
    self.groups.push("matchmaking-leave-confirmation".into());
    self.paragraph(
      message,
      [268., top + 28., 744., height - 112.],
      26.,
      TEXT,
      36.,
    );
    self.btn_sized(
      "matchmaking-stay",
      s["matchmakingLeave"]["stay"].s(),
      [268., top + height - 76., 350., 48.],
      false,
      24.,
    );
    self.btn_sized(
      "matchmaking-leave",
      s["matchmakingLeave"]["leave"].s(),
      [662., top + height - 76., 350., 48.],
      false,
      24.,
    );
    self.groups.pop();
  }
  fn characters(&mut self, s: &V) {
    let id = s["collection"]["characters"]
      .list()
      .iter()
      .find(|c| c["id"] == s["viewed"])
      .map(|c| c["artwork"].s())
      .unwrap_or(s["character"].s());
    let failed = self.a.image_failed(&format!("characters/{id}.avif"));
    self.c.save();
    if !failed {
      self.c.set_global_alpha(0.);
    }
    self.text(
      &if failed {
        self.tr("Unable to load artwork. Please try again.")
      } else {
        String::new()
      },
      [648., 310., 608., 96.],
      26.,
      BAD,
    );
    self.tag("portrait-artwork-error");
    self.c.restore();
    let c = &s["collection"];
    let owned: Vec<_> = c["characters"]
      .list()
      .iter()
      .filter(|p| c["ownedCharacterIds"].has(p["id"].s()))
      .collect();
    self.region(
      "characters-dialog",
      "Your team",
      "dialog",
      [0., 0., 1280., 768.],
    );
    self.groups.push("characters-dialog".into());
    let layout = crate::kit::layout::ScrollLayout {
      outer: [16., 102., 144., 642.],
      padding: 8.,
      border: 0.,
      gutter: 16.,
    };
    let viewport = layout.outer;
    let content = self.measure_rect(layout.content());
    self.panel(viewport, PANEL, "");
    self.region("character-list", "My team", "region", viewport);
    let grid = crate::kit::layout::Grid {
      columns: 1,
      item: [112., 112.],
      gap: [0., 16.],
      padding: [0., 0.],
    };
    self.v.limit = layout.limit(grid.height(owned.len())) as usize;
    self.v.scroll = layout.clamp(self.v.scroll as f64, grid.height(owned.len())) as usize;
    self.c.save();
    self.c.begin_path();
    self.c.rect(content[0], content[1], content[2], content[3]);
    self.c.clip();
    self.clip = Some(content);
    self.groups.push("character-list".into());
    let selected = s["pendingCharacterId"]
      .as_str()
      .filter(|id| !id.is_empty())
      .unwrap_or(c["selectedCharacterId"].s());
    for (i, p) in owned.iter().enumerate() {
      let id = p["id"].s();
      let cell = grid.cell(i);
      let x = content[0] + self.unit(cell[0]);
      let y = content[1] + self.unit(cell[1]) - self.v.scroll as f64;
      let rect = [x, y, 112., 112.];
      let spent = p["spent"].n().clamp(0, c["outfitPrice"].n().max(0));
      self.selectable_avatar(
        &format!("view:{id}"),
        &format!("select:{id}"),
        &self.format("View %1", &[p["name"].s()]),
        &self.format("Play as %1", &[p["name"].s()]),
        &format!("characters/{}Avatar.avif", p["artwork"].s()),
        selected == id,
        !s["pending"].yes() && !s["retry"].yes(),
        rect,
        |ui| {
          ui.outfit_progress(
            &format!("outfit-progress-{id}"),
            spent,
            c["outfitPrice"].n(),
            [x, y + 88., 112., 24.],
          )
        },
      );
    }
    self.groups.pop();
    self.clip = None;
    self.c.restore();
    self.vertical_scrollbar(
      "character-list-scrollbar",
      &self.tr("My team"),
      [
        content[0] + content[2],
        content[1],
        layout.gutter,
        content[3],
      ],
      layout.content(),
      crate::kit::scroll::Target::Page,
    );
    if let Some(p) = c["characters"]
      .list()
      .iter()
      .find(|p| p["id"] == s["viewed"])
      .or_else(|| owned.first().copied())
    {
      let id = p["id"].s();
      let story = p["history"].s();
      let panel = [176., 102., 432., 642.];
      self.story_background("character-story-shade", "story-shade", panel, 0.);
      self.region("character-description", "", "group", panel);
      self.groups.push("character-description".into());
      self.left(p["name"].s(), [192., 118., 400., 48.], 32., GOLD);
      self.tag("character-name");
      self.region(
        "character-heading",
        p["name"].s(),
        "heading",
        [192., 118., 400., 48.],
      );
      let unlocked = c["unlockedBondCharacterIds"].has(id);
      // A pending contribution keeps the last confirmed value and exposes its
      // busy state separately from the settled zero-balance disabled action.
      let label = self.tr(if unlocked {
        "Change outfit"
      } else {
        "Offer a present"
      });
      let enabled = c["ownedCharacterIds"].has(id)
        && !s["pending"].yes()
        && !s["retry"].yes()
        && (unlocked || c["gems"].n() > 0);
      let action = self.action(
        &format!("{}:{id}", if unlocked { "outfit" } else { "give" }),
        enabled,
      );
      self.progress_button(
        &action,
        "character-outfit",
        &label,
        [192., 668., 400., 60.],
        c["activeBondCharacterIds"].has(id),
        p["spent"].n(),
        c["outfitPrice"].n(),
        if unlocked {
          "change-outfit.svg"
        } else {
          "gem.svg"
        },
      );
      let body = [176., 182., 432., 470.];
      self.text_field(
        "history",
        "character-history",
        "Character story",
        story,
        body,
      );
      self.groups.pop();
    }
    self.groups.pop();
  }
  fn outfit_progress(&self, name: &str, value: i32, maximum: i32, rect: Rect) {
    let offset = self.press_offset(rect);
    let paint = [rect[0] + offset, rect[1] + offset, rect[2], rect[3]];
    let fraction = if maximum > 0 {
      value as f64 / maximum as f64
    } else {
      0.
    };
    self.fill(paint, "#44394d");
    self.c.save();
    self.c.set_global_alpha(0.45);
    self.fill([paint[0], paint[1], paint[2] * fraction, paint[3]], GOLD);
    self.c.restore();
    self.text(&format!("{value} / {maximum}"), rect, 16., TEXT);
    self.region(
      name,
      &self.format(
        "%1 / %2 wishing crystals · %3 left",
        &[
          &value.to_string(),
          &maximum.to_string(),
          &(maximum - value).to_string(),
        ],
      ),
      "progressbar",
      rect,
    );
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] = serde_json::json!({"value":value,"minimum":0,"maximum":maximum});
      record["value"] = value.into();
    }
  }
  fn reward(&mut self, s: &V) {
    if s["screen"] == "draw-result" {
      self.draw_reward(s);
      return;
    }
    let kind = s["screen"].s();
    let title = self.tr(if kind == "GOLD" {
      "Gold lucky ticket"
    } else {
      "Silver lucky ticket"
    });
    self.region("ticket-dialog", &title, "dialog", [0., 0., 1280., 768.]);
    self.groups.push("ticket-dialog".into());
    let Some(offer) = s["collection"]["ticketOffers"]
      .list()
      .iter()
      .find(|o| o["type"] == kind)
    else {
      self.groups.pop();
      return;
    };
    let count = s["account"][if kind == "GOLD" {
      "goldTickets"
    } else {
      "silverTickets"
    }]
    .n();
    let complete = s["collection"]["characters"]
      .list()
      .iter()
      .all(|p| s["collection"]["ownedCharacterIds"].has(p["id"].s()));
    let description = self.tr("You can fold the ticket and whisper a magic phrase to it, and something unusual will happen. Maybe, a new acquaintance will hear you calling and come to play with you.");
    let mut layout = crate::kit::layout::ScrollLayout {
      outer: [290., 0., self.unit(700.), 0.],
      padding: self.unit(17.),
      border: 0.,
      gutter: 0.,
    };
    let inset = layout.padding;
    let gap = self.unit(16.);
    let action_height = self.unit(54.);
    let footer_height = gap + action_height;
    let maximum_height = self.unit(600.);
    let maximum_body_height = maximum_height - 2. * inset - footer_height;
    let text_offset = self.unit(220.);
    let retry = s["retry"].yes() && (!s["pending"].yes() || self.v.busy_action == "retry");
    let notice = s["error"].as_str().filter(|v| !v.is_empty());
    let (width, description_height, notice_height, body_height) = loop {
      let width = self.measure_rect(layout.content())[2] - text_offset;
      let description_height = self.wrapped(&description, width, 18.).len() as f64 * 24. + 12.;
      let notice_height = notice.map_or(0., |text| {
        self.wrapped(text, width, 18.).len() as f64 * 24. + 14.
      });
      let body_height = (52.
        + description_height
        + notice_height
        + if retry { 64. } else { 0. }
        + if !s["acquired"].s().is_empty() {
          64.
        } else {
          0.
        })
      .max(148.);
      if body_height > maximum_body_height && layout.gutter == 0. {
        layout.gutter = self.unit(16.);
        continue;
      }
      break (width, description_height, notice_height, body_height);
    };
    layout.outer[3] = (self.unit(body_height) + 2. * inset + footer_height).min(maximum_height);
    layout.outer[1] = (768. - layout.outer[3]) / 2.;
    let viewport = self.measure_rect(layout.outer);
    layout.outer = viewport;
    layout.outer[3] -= footer_height;
    let content = self.measure_rect(layout.content());
    self.v.limit = (body_height - content[3]).max(0.) as usize;
    self.v.scroll = self.v.scroll.min(self.v.limit);
    let offset = self.v.scroll as f64;
    let x = content[0] + text_offset;
    let mut y = content[1] - offset;
    self.panel(viewport, PANEL, LINE);
    self.region("ticket-content", "", "region", viewport);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] = serde_json::json!({"contentPadding":16});
    }
    self.region("ticket-content-content", "", "group", content);
    self.c.save();
    self.c.begin_path();
    self.c.rect(content[0], content[1], content[2], content[3]);
    self.c.clip();
    self.clip = Some(content);
    let ticket_icon = self.measure_rect([content[0], content[1] + 20. - offset, 192., 128.]);
    self.named_image(
      if kind == "GOLD" {
        "ticket-gold.svg"
      } else {
        "ticket-silver.svg"
      },
      "ticket-large-icon",
      ticket_icon,
    );
    let value = self.tr(&format!("score:{count}"));
    let counter_width =
      self.unit((self.text_width(&value, 28.).ceil() + 16.).clamp(40., ticket_icon[2]));
    let counter_height = self.unit(36.);
    self.text_badge(
      "ticket-count",
      &value,
      [
        ticket_icon[0] + ticket_icon[2] - counter_width,
        ticket_icon[1] + ticket_icon[3] - counter_height,
        counter_width,
        counter_height,
      ],
      PANEL,
      28.,
    );
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["label"] = self
        .format(
          if kind == "GOLD" {
            "Gold tickets: %1"
          } else {
            "Silver tickets: %1"
          },
          &[&value],
        )
        .into();
      record["value"] = count.into();
    }
    self.role_text(
      "ticket-page-title",
      &title,
      "heading",
      [x, y, width, 44.],
      30.,
      GOLD,
    );
    y += 52.;
    self.paragraph(
      &description,
      [x, y, width, description_height],
      18.,
      TEXT,
      24.,
    );
    y += description_height;
    if let Some(text) = notice {
      self.paragraph(text, [x, y, width, notice_height], 18., BAD, 24.);
      self.tag("ticket-notice");
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["role"] = if s["retry"].yes() {
          "alert".into()
        } else {
          "status".into()
        };
      }
      y += notice_height;
    }
    if retry {
      self.button(
        &self.action("retry", !s["pending"].yes()),
        "Retry ticket request",
        [x, y, width, 52.],
      );
      y += 64.;
    }
    if !s["acquired"].s().is_empty() {
      self.button("meet", "Meet your teammate", [x, y, width, 52.]);
    }
    self.c.restore();
    self.clip = None;
    let footer = [
      viewport[0] + inset,
      viewport[1] + viewport[3] - inset - action_height,
      viewport[2] - 2. * inset,
      action_height,
    ];
    let button_width = self.unit((footer[2] - gap) / 2.);
    let enabled = !s["pending"].yes() && !s["retry"].yes();
    let price = self.tr(&format!("score:{}", offer["price"]));
    let label = self.format(
      if kind == "GOLD" {
        "Buy gold ticket · %1 coins"
      } else {
        "Buy silver ticket · %1 coins"
      },
      &[&price],
    );
    let caption = self.tr("Buy");
    let button = self.measure_rect([footer[0], footer[1], button_width, footer[3]]);
    let price_width = self.unit(self.text_width(&price, 20.).ceil());
    let price_x = button[0] + button[2] - self.unit(16.) - price_width;
    let coin_x = price_x - self.unit(32.);
    self.btn_content(
      &self.action(
        &format!("purchase:{kind}"),
        enabled && s["account"]["coins"].n() >= offer["price"].n(),
      ),
      "",
      button,
      false,
      |ui| {
        ui.accessible_label(&label);
        ui.tag_button("ticket-buy");
        ui.left(
          &caption,
          [
            button[0] + 16.,
            button[1],
            coin_x - button[0] - 32.,
            button[3],
          ],
          20.,
          TEXT,
        );
        ui.tag("ticket-buy-caption");
        ui.uniform_image(
          "coin.svg",
          "ticket-buy-currency",
          [coin_x, button[1] + (button[3] - 24.) / 2., 24., 24.],
        );
        ui.right(
          &price,
          [price_x, button[1], price_width, button[3]],
          20.,
          TEXT,
        );
        ui.tag("ticket-buy-price");
      },
    );
    self.button(
      &self.action(&format!("spend:{kind}"), enabled && count > 0),
      if complete {
        "Use ticket · +2 crystals"
      } else {
        "Fold ticket"
      },
      [
        footer[0] + button_width + gap,
        footer[1],
        footer[2] - button_width - gap,
        footer[3],
      ],
    );
    self.tag_button("ticket-use");
    self.vertical_scrollbar(
      "ticket-scrollbar",
      &self.tr(&title),
      [
        content[0] + content[2],
        content[1],
        layout.gutter,
        content[3],
      ],
      content,
      crate::kit::scroll::Target::Page,
    );
    self.region(
      "ticket-content-extent",
      "",
      "presentation",
      [
        content[0] - 16.,
        content[1] - 16.,
        content[2] + 32.,
        body_height.max(content[3]) + 32.,
      ],
    );
    self.groups.pop();
  }
  fn draw_reward(&mut self, s: &V) {
    let draw = &s["draw"];
    self.region(
      "reward-dialog",
      "Invitation at Little Sparrow",
      "dialog",
      [0., 0., 1280., 768.],
    );
    self.groups.push("reward-dialog".into());
    if draw["challenge"].is_object() {
      self.draw_challenge(draw, s["pending"].yes());
    } else {
      self.draw_ticket_result(draw);
    }
    self.groups.pop();
  }
  fn draw_challenge(&mut self, draw: &V, pending: bool) {
    let status = draw["challenge"]["status"].s();
    if status == "OFFERED" {
      self.role_text(
        "challenge-title",
        &self.tr("New acquaintance!"),
        "heading",
        [40., 28., 1200., 52.],
        36.,
        GOLD,
      );
    }
    let speech = draw["speech"].s();
    let x = 678.4;
    let width = 561.6;
    let padding = 32.;
    let size = 32.;
    let leading = 42.;
    let inner = width - 2. * padding;
    let height = self.wrapped(speech, inner, size).len() as f64 * leading;
    let top = 310. - height / 2.;
    self.panel(
      [x, top - padding, width, height + 2. * padding],
      PANEL,
      LINE,
    );
    self.paragraph(
      speech,
      [x + padding, top, inner, height],
      size,
      TEXT,
      leading,
    );
    self.tag("challenge-speech");

    if status == "OFFERED" {
      let message = self.tr("Finish a tonpuusen game with more points than your new acquaintance, and they will join your team. The AI players' scores don't matter. Declining or forfeiting ends the challenge.");
      let message_width = 1232. * 0.7;
      let text_width = message_width - 32.;
      let text_height = self.wrapped(&message, text_width, 18.).len() as f64 * 22.;
      let message_height = text_height + 16.;
      let left = (1280. - message_width) / 2.;
      let top = 768. - 16. - message_height;
      self.panel([left, top, message_width, message_height], PANEL, LINE);
      self.paragraph(
        &message,
        [left + 16., top + 8., text_width, text_height],
        18.,
        TEXT,
        22.,
      );
      self.tag("challenge-win-condition");
    } else if status == "PLAYING" {
      self.panel([24., 650., 1232., 102.], PANEL, LINE);
      self.paragraph(&self.tr("Finish the full East-only game with more points than the visitor to recruit them. Winning one hand is not enough."), [40., 658., 1200., 42.], 18., TEXT, 22.);
      self.tag("challenge-win-condition");
      self.paragraph(&self.tr("Declining or forfeiting ends this invitation. Closing all game windows pauses the game; you can resume while the invitation remains active."), [40., 702., 1200., 44.], 18., TEXT, 22.);
      self.tag("challenge-leaving-rules");
    }

    let action = [x, 480., width, 64.];
    if matches!(status, "OFFERED" | "PLAYING") {
      self.button(
        &self.action("challenge", !pending),
        if status == "PLAYING" {
          "Resume challenge"
        } else {
          "Play challenge"
        },
        action,
      );
      if status == "OFFERED" {
        self.button(
          &self.action("declineChallenge", !pending),
          "Decline",
          [x, 560., width, 64.],
        );
      }
    } else {
      self.button(
        &self.action("ack", !pending),
        if status == "WON" {
          "Go to team"
        } else {
          "Go back"
        },
        action,
      );
    }
  }
  pub fn forfeit_confirmation(&mut self) {
    self.shade();
    self.region(
      "challenge-forfeit-confirmation",
      &self.tr("Forfeit challenge · +5 crystals"),
      "dialog",
      [250., 240., 780., 280.],
    );
    self.groups.push("challenge-forfeit-confirmation".into());
    self.panel([250., 240., 780., 280.], PANEL, LINE);
    self.paragraph(&self.tr("Declining or forfeiting ends this invitation. Closing all game windows pauses the game; you can resume while the invitation remains active."), [282., 264., 716., 130.], 22., TEXT, 30.);
    self.button("close", "Go back", [282., 432., 220., 56.]);
    self.button(
      "forfeit-confirm",
      "Forfeit challenge · +5 crystals",
      [518., 432., 480., 56.],
    );
    self.groups.pop();
  }
  fn draw_ticket_result(&mut self, d: &V) {
    let name = d["characterName"].s();
    let title = if !name.is_empty() {
      "A new teammate!"
    } else if d["gems"].n() > 1 {
      "Wishing crystals"
    } else if d["gems"].n() == 1 {
      "A wishing crystal!"
    } else {
      "An unanswered invitation"
    };
    self.role_text(
      "reward-title",
      &self.tr(title),
      "heading",
      [40., 28., 1200., 52.],
      36.,
      GOLD,
    );
    if name.is_empty() && d["gems"].n() > 0 {
      let count = d["gems"].n();
      let value = self.tr(&format!("score:{count}"));
      let icon = self.measure_rect(crate::reward_art::ICON_RECT.map(f64::from));
      let width = self.unit((self.text_width(&value, 28.).ceil() + 16.).clamp(40., icon[2]));
      let height = self.unit(36.);
      self.text_badge(
        "reward-count",
        &value,
        [
          icon[0] + icon[2] - width,
          icon[1] + icon[3] - height,
          width,
          height,
        ],
        PANEL,
        28.,
      );
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["role"] = "status".into();
        record["label"] = self.format("Wishing crystals: %1", &[&value]).into();
        record["value"] = count.into();
      }
    } else {
      let caption = if !name.is_empty() {
        name.into()
      } else {
        self.tr("No one replied")
      };
      self.role_text(
        "reward-caption",
        &caption,
        "status",
        [40., 638., 1200., 40.],
        28.,
        GOLD,
      );
    }
    self.button("back", "Go back", [530., 696., 220., 52.]);
    self.tag_button("reward-back");
  }
  fn shop(&mut self, s: &V) {
    let shop = &s["shop"];
    let kind = s["shopKind"].s();
    self.region("shop-dialog", "Shop", "dialog", [0., 0., 1280., 768.]);
    self.groups.push("shop-dialog".into());
    let tabs = SHOP_TABS.map(|(command, label)| crate::kit::Tab {
      command,
      name: command,
      label,
      enabled: true,
      badge: None,
    });
    let selected = SHOP_TABS
      .iter()
      .position(|(command, _)| command.strip_prefix("shop:") == Some(kind))
      .unwrap_or(0);
    let page = self.tabbed_panel("shop", "Shop", [16., 104., 1248., 640.], &tabs, selected);
    self.region(&format!("shop-page-{kind}"), "", "tabpanel", page);
    self.groups.push(format!("shop-page-{kind}"));
    if kind == "magicTools" {
      let offers = shop["magicToolOffers"].list();
      for (i, id) in ["silverTicket", "goldTicket", "crystal"].iter().enumerate() {
        let offer = offers.iter().find(|offer| offer["id"] == *id);
        let price = offer.map_or(0, |o| o["price"].n());
        let y = 176. + i as f64 * 186.;
        let name = self.tr(match *id {
          "silverTicket" => "Silver lucky ticket",
          "goldTicket" => "Gold lucky ticket",
          _ => "Wishing crystal",
        });
        self.panel([40., y, 1192., 170.], PANEL, LINE);
        self.uniform_image(
          match *id {
            "silverTicket" => "ticket-silver.svg",
            "goldTicket" => "ticket-gold.svg",
            _ => "gem.svg",
          },
          &format!("shop-tool-image-{id}"),
          [64., y + 37., 96., 96.],
        );
        self.left(&name, [184., y + 65., 832., 40.], 24., GOLD);
        let label = self.format(
          match *id {
            "silverTicket" => "Buy silver ticket · %1 coins",
            "goldTicket" => "Buy gold ticket · %1 coins",
            _ => "Buy a wishing crystal · %1 coins",
          },
          &[&self.tr(&format!("score:{price}"))],
        );
        let enabled = offer.is_some()
          && !s["pending"].yes()
          && !s["retry"].yes()
          && s["magicRetry"].is_null()
          && s["account"]["coins"].n() >= price;
        self.shop_price(
          &self.action(&format!("tool:{id}"), enabled),
          &format!("shop-tool-buy-{id}"),
          &label,
          "coin.svg",
          price,
          [1040., y + 61., 168., 48.],
        );
      }
      if let Some(id) = s["magicRetry"].as_str() {
        self.button(
          &format!("tool:{id}"),
          "Retry purchase",
          [40., 672., 240., 48.],
        );
      }
      self.groups.pop();
      self.groups.pop();
      return;
    }
    let backgrounds = kind == "background";
    let list_width = if backgrounds { 547. * 0.7 } else { 1216. };
    let columns = if backgrounds { 2 } else { 5 };
    let gap = 16.;
    let cell_width = (list_width - 24. - gap * (columns - 1) as f64) / columns as f64;
    let picture_height = if backgrounds {
      cell_width * 9. / 16.
    } else {
      156.
    };
    let cell_height = picture_height + 56.;
    let items: Vec<_> = shop["items"]
      .list()
      .iter()
      .filter(|item| item["kind"] == kind)
      .collect();
    self.v.limit =
      (items.len().div_ceil(columns) as f64 * (cell_height + gap) + 8. - 560.).max(0.) as usize;
    self.v.scroll = self.v.scroll.min(self.v.limit);
    let featured = items
      .iter()
      .find(|item| item["id"] == self.v.preview)
      .copied()
      .or_else(|| items.first().copied());
    let clip = [32., 168., list_width, 560.];
    self.region(&format!("shop-list-{kind}"), "", "region", clip);
    self.groups.push(format!("shop-list-{kind}"));
    self.clip = Some(clip);
    self.c.save();
    self.c.begin_path();
    self.c.rect(clip[0], clip[1], clip[2], clip[3]);
    self.c.clip();
    for (index, item) in items.iter().enumerate() {
      let id = item["id"].s();
      let value = id.split_once(':').map_or(id, |(_, value)| value);
      let name = self.shop_name(id);
      let x = 40. + (index % columns) as f64 * (cell_width + gap);
      let y = 176. + (index / columns) as f64 * (cell_height + gap) - self.v.scroll as f64;
      let owned = shop["ownedItemIds"].has(id);
      let selected = shop["selectedItemIds"].has(id);
      let rect = [x, y, cell_width, picture_height];
      let source = match kind {
        "riichiStick" => format!("cosmetics/stick-{value}.svg"),
        "tileBack" => format!("cosmetics/back-{value}.avif"),
        "tableSurface" => format!("surface/{value}.avif"),
        _ => format!("backgrounds/previews/{value}.avif"),
      };
      let picture = |ui: &mut Self| {
        if kind == "tileBack" {
          ui.shop_tile(&source, &format!("shop-image-{id}"), rect);
        } else if kind == "riichiStick" {
          ui.uniform_image(
            &source,
            &format!("shop-image-{id}"),
            [x + 4., y + 4., cell_width - 8., picture_height - 8.],
          );
        } else {
          ui.named_image(&source, &format!("shop-image-{id}"), rect);
        }
      };
      if backgrounds {
        self.btn_content(
          &format!("preview:{id}"),
          "",
          rect,
          featured.is_some_and(|p| p["id"] == id),
          |ui| {
            ui.accessible_label(&ui.format("View %1", &[&name]));
            ui.tag_button(&format!("shop-view-{id}"));
            picture(ui);
          },
        );
      } else {
        self.region(&format!("shop-view-{id}"), &name, "img", rect);
        self.panel_content(rect, PANEL, LINE, picture);
      }
      self.text(
        &name,
        [x, y + picture_height + 4., cell_width, 48.],
        16.,
        TEXT,
      );
      self.tag(&format!("shop-name-{id}"));
      let enabled = !s["pending"].yes() && !s["retry"].yes();
      if owned {
        let action = [x + cell_width - 52., y + 4., 48., 48.];
        let command = format!("equip:{id}");
        let label = self.format("Use %1", &[&name]);
        self.region(&command, &label, "button", action);
        self.tag(&format!("shop-select-{id}"));
        if let Some(c) = self.controls.borrow_mut().last_mut() {
          c["enabled"] = enabled.into();
          c["pressed"] = selected.into();
        }
        if enabled {
          self.hit(&command, &label, action);
        }
        self.panel(
          [action[0] + 16., action[1] + 8., 22., 22.],
          if selected { GOLD } else { PANEL },
          "#89729f",
        );
        if selected {
          self.text("✓", [action[0] + 16., action[1] + 8., 22., 22.], 16., INSET);
        }
        if self.v.busy_action == command {
          self.button_loading_spinner(&command, action);
          if let Some(record) = self
            .controls
            .borrow_mut()
            .iter_mut()
            .rev()
            .find(|r| r["name"] == command)
          {
            record["busy"] = true.into();
          }
        }
      } else {
        let price = item["price"].n();
        let label = self.format(
          "Buy %1 for %2 wishing crystals",
          &[&name, &price.to_string()],
        );
        let enough = s["gems"].as_i64().unwrap_or(shop["gems"].n() as i64) >= price as i64;
        self.shop_price(
          &self.action(&format!("buy:{id}"), enabled && enough),
          &format!("shop-buy-{id}"),
          &label,
          "gem.svg",
          price,
          [x + cell_width - 76., y + 4., 72., 48.],
        );
      }
    }
    self.c.restore();
    self.clip = None;
    self.groups.pop();
    self.vertical_scrollbar(
      &format!("shop-{kind}-scrollbar"),
      &self.tr("Shop"),
      [clip[0] + clip[2] - 16., clip[1], 16., clip[3]],
      clip,
      crate::kit::scroll::Target::Page,
    );
    if backgrounds {
      if let Some(item) = featured {
        let id = item["id"].s();
        let [preview_x, top, preview_width, height] =
          self.measure_rect(crate::shop_preview::VIEWPORT);
        // Prepared GPU artwork is below the interface, including its dialogs.
        self.c.clear_rect(preview_x, top, preview_width, height);
        self.region(
          "shop-background-preview-area",
          "",
          "region",
          [preview_x, top, preview_width, height],
        );
        self.text(
          &self.shop_name(id),
          [preview_x, 680., preview_width, 48.],
          24.,
          GOLD,
        );
        self.tag("shop-background-name");
      }
    }
    self.groups.pop();
    self.groups.pop();
  }
  fn shop_price(
    &mut self,
    command: &str,
    name: &str,
    label: &str,
    currency: &str,
    price: i32,
    rect: Rect,
  ) {
    self.btn_content(command, "", rect, false, |ui| {
      ui.accessible_label(label);
      ui.tag_button(name);
      let compact = rect[2] < 100.;
      let icon = if compact { 20. } else { 24. };
      let inset = if compact { 8. } else { 12. };
      ui.named_image(
        currency,
        &format!("{name}-currency"),
        [rect[0] + inset, rect[1] + (rect[3] - icon) / 2., icon, icon],
      );
      ui.text(
        &format!("×{}", ui.tr(&format!("score:{price}"))),
        [
          rect[0] + if compact { 32. } else { 44. },
          rect[1],
          rect[2] - if compact { 40. } else { 56. },
          rect[3],
        ],
        if compact { 18. } else { 20. },
        TEXT,
      );
      ui.tag(&format!("{name}-label"));
    });
  }
}

impl Ui {
  fn events(&mut self, s: &V) {
    self.panel([16., 102., 608., 642.], PANEL, LINE);
    self.region(
      "events-panel",
      "Event lobbies",
      "region",
      [16., 102., 608., 642.],
    );
    self.text(&self.tr("Event lobbies"), [32., 110., 576., 32.], 24., GOLD);
    self.tag("event-list-title");
    let viewport = [17., 151., 606., 592.];
    self.region("events-list", "Event lobbies", "region", viewport);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] = serde_json::json!({"contentPadding":16});
    }
    self.groups.push("events-list".into());
    self.clip = Some(viewport);
    self.c.save();
    self.c.begin_path();
    self
      .c
      .rect(viewport[0], viewport[1], viewport[2], viewport[3]);
    self.c.clip();
    let mut y = 167. - self.v.scroll as f64;
    for event in s["events"].list() {
      let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
      let border = 1. / ratio;
      let font = self.unit(20.);
      let font_height = self.text_height(font);
      let padding = 12f64.max((48. - font_height) / 2. - border);
      let text_width = 558. - 2. * (border + 16.);
      let lines = self.wrapped(event["title"].s(), text_width, font);
      let height = self.unit(
        lines.len() as f64 * font_height
          + lines.len().saturating_sub(1) as f64 * 8.
          + 2. * (padding + border),
      );
      self.btn(
        &format!("lobby:{}", event["id"]),
        "",
        [33., y, 558., height],
        false,
      );
      self.accessible_label(event["title"].s());
      for (i, line) in lines.iter().enumerate() {
        self.text(
          line,
          [
            33. + border + 16.,
            y + border + padding + i as f64 * (font_height + 8.),
            text_width,
            font_height,
          ],
          font,
          TEXT,
        );
      }
      y += height + 16.;
    }
    self.v.limit = (y + self.v.scroll as f64 - 16. + 24. - 743.).max(0.) as usize;
    self.c.restore();
    self.clip = None;
    self.vertical_scrollbar(
      "events-scrollbar",
      &self.tr("Event lobbies"),
      [
        viewport[0] + viewport[2] - 16.,
        viewport[1] + 8.,
        16.,
        viewport[3] - 16.,
      ],
      viewport,
      crate::kit::scroll::Target::Page,
    );
    self.groups.pop();
  }
}

impl Ui {
  fn shop_name(&self, id: &str) -> String {
    let key = if id.starts_with("surface:") {
      id
    } else {
      id.split_once(':').map_or(id, |(_, v)| v)
    };
    self.tr(match key {
      "classic" => "Classic",
      "obsidian" => "Obsidian mosaic",
      "cedar" => "Golden cedar",
      "glacier" => "Glacier glass",
      "ember" => "Ember basalt",
      "porcelain" => "Porcelain bloom",
      "fish" => "Jade fish",
      "wand" => "Star wand",
      "feather" => "Moon feather",
      "drumstick" => "Drumstick",
      "a-moon-small-enough-to-hold" => "A moon small enough to hold",
      "above-the-cloudline" => "Above the cloudline",
      "after-the-town-falls-asleep" => "After the town falls asleep",
      "an-encore-in-the-ginkgo-grove" => "An encore in the ginkgo grove",
      "before-the-break" => "Before the break",
      "before-the-lilies-close" => "Before the lilies close",
      "breakfast-at-the-glaziers" => "Breakfast at the glaziers",
      "dont-turn-it-yet" => "Dont turn it yet",
      "knees-above-the-sill" => "Knees above the sill",
      "last-chair-up" => "Last chair up",
      "late-tea-by-the-glass" => "Late tea by the glass",
      "laundry-weather" => "Laundry weather",
      "lemon-on-the-house" => "Lemon on the house",
      "listen-after-the-bell" => "Listen after the bell",
      "midnight-in-the-fountain" => "Midnight in the fountain",
      "moths-at-the-window" => "Moths at the window",
      "no-seat-like-the-front" => "No seat like the front",
      "one-for-the-album" => "One for the album",
      "one-more-stop-for-tea" => "One more stop for tea",
      "one-more-take" => "One more take",
      "one-step-onto-the-quay" => "One step onto the quay",
      "rain-after-the-last-curtain" => "Rain after the last curtain",
      "rain-on-the-downbeat" => "Rain on the downbeat",
      "rain-over-the-ferry-market" => "Rain over the ferry market",
      "storm-in-a-teacup" => "Storm in a teacup",
      "sunday-by-the-inland-sea" => "Sunday by the inland sea",
      "the-apple-in-the-way" => "The apple in the way",
      "the-bamboo-rehearsal" => "The bamboo rehearsal",
      "the-brass-fish" => "The brass fish",
      "the-bridge-over-lilies" => "The bridge over lilies",
      "the-door-that-listens" => "The door that listens",
      "the-dragons-midnight-visit" => "The dragons midnight visit",
      "the-fifth-sparrow" => "The fifth sparrow",
      "the-first-crack" => "The first crack",
      "the-first-glide" => "The first glide",
      "the-lantern-fleet" => "The lantern fleet",
      "the-last-local" => "The last local",
      "the-last-look-back" => "The last look back",
      "the-last-pear" => "The last pear",
      "the-loose-thread" => "The loose thread",
      "the-moon-delivery" => "The moon delivery",
      "the-noodle-carriers" => "The noodle carriers",
      "the-plum-swing" => "The plum swing",
      "the-precious-cargo" => "The precious cargo",
      "the-red-balloon-follows" => "The red balloon follows",
      "the-second-sunset" => "The second sunset",
      "the-steps-before-breakfast" => "The steps before breakfast",
      "the-stone-lions-secret" => "The stone lions secret",
      "the-umbrella-exchange" => "The umbrella exchange",
      "the-watching-tile" => "The watching tile",
      "the-whistle-test" => "The whistle test",
      "the-wind-up-waltz" => "The wind up waltz",
      "thunder-on-cue" => "Thunder on cue",
      "twist-at-little-sparrow" => "Twist at Little Sparrow",
      "waiting-with-a-leaf" => "Waiting with a leaf",
      "when-the-curtain-sticks" => "When the curtain sticks",
      "where-the-chart-runs-out" => "Where the chart runs out",
      "white-on-white" => "White on white",
      "wind-on-the-orchard-bank" => "Wind on the orchard bank",
      "winter-wait" => "Winter wait",
      "surface:1" => "Teal weave",
      "surface:2" => "Linen",
      "surface:3" => "Brown felt",
      "surface:4" => "Herringbone",
      "surface:5" => "Jade velvet",
      "surface:6" => "Blue felt",
      _ => key,
    })
  }
}
impl Ui {
  fn shop_tile(&mut self, source: &str, name: &str, rect: Rect) {
    let Some(img) = self.a.image(source).cloned() else {
      return;
    };
    let tile = if let Some(canvas) = self.shop_tiles.get(source) {
      canvas.clone()
    } else {
      let c = surface(492, 468);
      let _ = c.scale(3., 3.);
      let outline = |depth: f64| {
        c.save();
        let _ = c.translate(0., depth);
        let _ = c.transform(0.866, -0.42, 0.5, 0.727, 10., 40.);
        c.begin_path();
        let _ = c.round_rect_with_f64(0., 0., 84., 112., 9.);
      };
      let gradient = c.create_linear_gradient(10., 0., 139., 0.);
      for (stop, color) in [
        (0., "#bbafa6"),
        (0.06, "#f8f2e7"),
        (0.39, "#eee7db"),
        (0.42, "#fffaf0"),
        (0.49, "#c6bdb2"),
        (0.94, "#d7cfc2"),
        (1., "#a39993"),
      ] {
        let _ = gradient.add_color_stop(stop, color);
      }
      outline(30.);
      c.set_shadow_color("rgba(0,0,0,0.65)");
      c.set_shadow_offset_y(9.);
      c.set_shadow_blur(15.);
      c.set_fill_style_str("#91877f");
      c.fill();
      c.restore();
      for depth in (7..=29).rev() {
        outline(depth as f64);
        c.set_fill_style_canvas_gradient(&gradient);
        c.fill();
        c.restore();
      }
      let crop = img.natural_width() as f64 * 0.625;
      let inset = (img.natural_width() as f64 - crop) / 2.;
      for depth in [7., 0.] {
        outline(depth);
        c.clip();
        let _ = c.draw_image_with_html_image_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
          &img, inset, inset, crop, crop, 0., 0., 84., 112.,
        );
        if depth > 0. {
          c.set_fill_style_str("rgba(30,18,16,0.45)");
          c.fill();
        } else {
          let bevel = c.create_linear_gradient(0., 0., 84., 112.);
          for (stop, color) in [
            (0., "rgba(255,255,255,0.75)"),
            (0.5, "rgba(255,255,255,0.22)"),
            (1., "rgba(42,27,24,0.35)"),
          ] {
            let _ = bevel.add_color_stop(stop, color);
          }
          c.set_stroke_style_canvas_gradient(&bevel);
          c.set_line_width(5.);
          c.stroke();
        }
        c.restore();
      }
      let canvas = c.canvas().unwrap();
      self.shop_tiles.insert(source.into(), canvas.clone());
      canvas
    };
    let [x, y, w, h] = self.measure_rect(rect);
    let width = h * 164. / 156.;
    let _ = self.c.draw_image_with_html_canvas_element_and_dw_and_dh(
      &tile,
      x + (w - width) / 2.,
      y,
      width,
      h,
    );
    self.region(name, "", "img", [x, y, w, h]);
    if let Some(c) = self.controls.borrow_mut().last_mut() {
      c["source"] = img.src().into();
      c["naturalWidth"] = img.natural_width().into();
      c["naturalHeight"] = img.natural_height().into();
    }
  }
}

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

//! Gaming profile presentation using the same artwork and logical layout as game results.
use crate::{
  model::{self, Data},
  ui::{Rect, Ui, GOLD, PANEL, SUB, TEXT},
};
use serde_json::{json, Value as V};

pub(crate) const TABS: [(&str, &str, &str); 3] = [
  ("games", "profile-tab-games", "Games"),
  ("achievements", "profile-tab-achievements", "Achievements"),
  ("game-history", "profile-tab-history", "Game history"),
];
const HISTORY_ROW_HEIGHT: usize = 152;
const PLACEMENTS_MARGIN: f64 = 16.;
pub(crate) fn tab_index(command: &str) -> usize {
  TABS.iter().position(|tab| tab.0 == command).unwrap_or(0)
}
pub(crate) fn is_tab(command: &str) -> bool {
  TABS.iter().any(|tab| tab.0 == command)
}

impl Ui {
  fn profile_text(&mut self, name: &str, text: &str, r: Rect, size: f64, color: &str) {
    self.left(text, r, size, color);
    self.tag(&format!("profile-{name}"));
  }
  fn profile_right(&mut self, name: &str, text: &str, r: Rect, size: f64, color: &str) {
    self.right(text, r, size, color);
    self.tag(&format!("profile-{name}"));
  }
  pub fn profile(&mut self, s: &V) {
    let achievements = self.v.selected == "achievements";
    let history = self.v.selected == "game-history";
    let selected = tab_index(&self.v.selected);
    let page = self.tabbed_panel(
      "profile",
      "Gaming profile",
      [16., 102., 1248., 650.],
      &TABS.map(|(command, name, label)| crate::kit::Tab {
        command,
        name,
        label,
        enabled: true,
      }),
      selected,
    );
    let reward_tab = self
      .controls
      .borrow()
      .iter()
      .find(|c| {
        c["semanticName"] == "profile-tab-achievements" || c["name"] == "profile-tab-achievements"
      })
      .map(|c| c["rect"].clone());
    if s["achievementRewards"].n() > 0 {
      if let Some(rect) = reward_tab {
        if let Ok([x, y, w, _]) = serde_json::from_value::<Rect>(rect) {
          self.text_badge(
            "profile-achievements-ready",
            &s["achievementRewards"].n().min(99).to_string(),
            [x + w - 26., y + 4., 24., 24.],
            "#c64c32",
            14.,
          );
          self.accessible_label(&self.tr("Achievements"));
        }
      }
    }
    self.groups.push("profile".into());
    let (tab, _, title) = TABS[selected];
    self.region(&format!("profile-page-{tab}"), title, "tabpanel", page);
    self.groups.push(format!("profile-page-{tab}"));
    let name = if history {
      "gaming-profile-history"
    } else if achievements {
      "gaming-profile-achievements"
    } else {
      "gaming-profile"
    };
    self.fill(page, PANEL);
    self.region(name, "", "region", page);
    if let Some(c) = self.controls.borrow_mut().last_mut() {
      c["metadata"] = json!({"contentPadding":0});
    }
    let p = &s["profile"];
    if p.is_null() {
      if s["profileLoading"].yes() {
        self.profile_text(
          "loading",
          &self.tr("Loading gaming profile…"),
          page,
          20.,
          TEXT,
        );
      } else {
        self.button(
          "profile-retry",
          "Retry",
          [page[0] + 20., page[1] + 20., 200., 56.],
        );
      }
    } else {
      let height = if history {
        (s["profileHistory"].list().len().clamp(1, 20) * HISTORY_ROW_HEIGHT + 16) as f64
      } else if achievements {
        let mut y = 0.;
        for category in ["Yakuman", "Matches", "Results"] {
          let rows = p["achievements"]
            .list()
            .iter()
            .filter(|a| {
              a["category"] == category
                && (category != "Yakuman" || !a["unlockedAt"].s().is_empty())
            })
            .count();
          y += 48.
            + if rows == 0 && category == "Yakuman" {
              48.
            } else {
              (rows.div_ceil(2) * 110) as f64
            }
            + 20.;
        }
        y
      } else {
        1192. + PLACEMENTS_MARGIN
      };
      let layout = crate::kit::layout::ScrollLayout {
        outer: page,
        padding: 0.,
        border: 0.,
        gutter: 0.,
      };
      self.v.limit = layout.limit(height) as usize;
      self.v.scroll = layout.clamp(self.v.scroll as f64, height) as usize;
      let y = page[1] - self.v.scroll as f64;
      self.region(
        &format!("{name}-content"),
        "",
        "group",
        [page[0], y, page[2] - 24., height],
      );
      self.c.save();
      self.c.begin_path();
      self.c.rect(page[0], page[1], page[2], page[3]);
      self.c.clip();
      self.clip = Some(page);
      if history {
        self.profile_history(&s["profileHistory"], page[0], y, page[2] - 24.);
      } else if achievements {
        self.profile_achievements(p, page[0], y, page[2] - 24., s);
      } else {
        self.profile_games(p, page[0], y, page[2] - 24., s);
      }
      self.clip = None;
      self.c.restore();
      self.vertical_scrollbar(
        &format!("{name}-scrollbar"),
        &self.tr(title),
        [page[0] + page[2] - 16., page[1] + 8., 16., page[3] - 16.],
        page,
        crate::kit::scroll::Target::Page,
      );
    }
    self.groups.pop();
    self.groups.pop();
  }
  fn profile_history(&mut self, games: &V, x: f64, y: f64, width: f64) {
    if games.list().is_empty() {
      self.profile_text(
        "history-empty",
        &self.tr("Your first completed game at Little Sparrow will appear here."),
        [x + 20., y + 20., width - 40., 72.],
        22.,
        TEXT,
      );
      return;
    }
    for (index, game) in games.list().iter().take(20).enumerate() {
      let top = y + 8. + index as f64 * HISTORY_ROW_HEIGHT as f64;
      let left = x + 8.;
      let w = width - 16.;
      let name = format!("profile-history-game-{}", game["matchId"].s());
      self.panel([left, top, w, 144.], crate::ui::INSET, crate::ui::LINE);
      self.region(&name, game["date"].s(), "row", [left, top, w, 144.]);
      self.groups.push(name);
      self.left(
        game["date"].s(),
        [left + 16., top + 12., w - 456., 28.],
        18.,
        SUB,
      );
      self.fill([left + 16., top + 56., w - 32., 1.], crate::ui::LINE);
      if game["players"].list().len() == 4 {
        let column = (w - 32.) / 4.;
        self.fill([left + 16., top + 96., w - 32., 1.], crate::ui::LINE);
        for (seat, player) in game["players"].list().iter().enumerate() {
          let x = left + 16. + seat as f64 * column;
          if seat > 0 {
            self.fill([x, top + 56., 1., 80.], crate::ui::LINE);
          }
          self.text(
            player["name"].s(),
            [x + 8., top + 62., column - 16., 28.],
            22.,
            TEXT,
          );
          self.text(
            &self.tr(&format!("score:{}", player["score"].n())),
            [x + 8., top + 102., column - 16., 30.],
            24.,
            GOLD,
          );
        }
      } else {
        let label = self.tr("Loading…");
        self.text(&label, [left + 16., top + 68., w - 32., 52.], 22., SUB);
      }
      self.button(
        &if game["replay"].s().is_empty() {
          String::new()
        } else {
          format!("link:{}", game["replay"].s())
        },
        "Open replay",
        [left + w - 424., top + 4., 200., 48.],
      );
      self.tag_button(&format!("profile-replay-{}", game["matchId"].s()));
      self.button(
        &if game["replay"].s().is_empty() || game["players"].list().len() != 4 {
          String::new()
        } else {
          format!("tenhou6:{}", game["matchId"].s())
        },
        "Tenhou6 JSON",
        [left + w - 216., top + 4., 200., 48.],
      );
      self.tag_button(&format!("profile-tenhou6-{}", game["matchId"].s()));
      self.groups.pop();
    }
  }
  fn profile_games(&mut self, p: &V, x: f64, y: f64, w: f64, s: &V) {
    let (stars, label) = model::rank(p["rating"]["rank"].s());
    let source = format!("ranks/rating-stars-{stars}.svg");
    let width = self.a.image(&source).map_or(32., |a| {
      a.natural_width() as f64 / a.natural_height() as f64 * 32.
    });
    self.named_image(&source, "profile-rank-stars", [x, y + 4., width, 32.]);
    if let Some(c) = self.controls.borrow_mut().last_mut() {
      c["label"] = self.tr(label).into();
    }
    let rp = p["rating"]["rating"].as_f64().unwrap_or(0.);
    self.profile_text(
      "rank",
      &format!(
        "{} · {} RP",
        self.format("Rank: %1", &[&self.tr(label)]),
        self.tr(&format!("score:{}", rp.round()))
      ),
      [x + width + 12., y, w - width - 12., 40.],
      28.,
      GOLD,
    );
    let min = p["rankMin"].as_f64().unwrap_or(0.);
    let max = p["rankMax"].as_f64().unwrap_or(min + 1.);
    self.pump_gauge(
      "profile-rating-gauge",
      [x, y + 50., w, 40.],
      crate::kit::ValueRange {
        minimum: min,
        maximum: max,
      },
      rp,
      &if p["rankMax"].is_null() {
        self.tr("Maximum rank")
      } else {
        format!("{} RP", self.tr(&format!("score:{}", rp.round())))
      },
      p["rankMax"].is_null(),
    );
    self.profile_text(
      "rank-min",
      &format!("{} RP", self.tr(&format!("score:{min}"))),
      [x, y + 106., w / 2., 30.],
      18.,
      TEXT,
    );
    self.profile_right(
      "rank-max",
      &if p["rankMax"].is_null() {
        self.tr("Maximum rank")
      } else {
        format!("{} RP", self.tr(&format!("score:{max}")))
      },
      [x + w / 2., y + 106., w / 2., 30.],
      18.,
      TEXT,
    );
    let y = y + PLACEMENTS_MARGIN;
    self.profile_text(
      "history-title",
      &self.tr("Placements · Last 50 games"),
      [x, y + 138., w, 36.],
      26.,
      GOLD,
    );
    let placements = p["placements"].list();
    if placements.is_empty() {
      self.profile_text(
        "history-empty",
        &self.tr("Your first completed game at Little Sparrow will appear here."),
        [x, y + 222., w, 60.],
        20.,
        TEXT,
      );
    } else {
      let r = [x + 40., y + 206., w - 56., 150.];
      let caption = format!(
        "Placements, oldest to newest: {}",
        placements
          .iter()
          .map(|p| p["place"].to_string())
          .collect::<Vec<_>>()
          .join(", ")
      );
      self.placement_graph(
        "profile-placement-graph",
        &caption,
        "profile-place-axis",
        r,
        &placements
          .iter()
          .map(|p| p["place"].n())
          .collect::<Vec<_>>(),
      );
      self.profile_text(
        "history-first",
        &self.format("Game %1", &[&placements[0]["number"].to_string()]),
        [x + 40., y + 372., w / 2., 28.],
        16.,
        SUB,
      );
      self.profile_right(
        "history-last",
        &self.format(
          "Game %1",
          &[&placements.last().unwrap()["number"].to_string()],
        ),
        [x + w / 2., y + 372., w / 2. - 16., 28.],
        16.,
        SUB,
      );
    }
    self.profile_text(
      "best-title",
      &self.tr("Best winning hand · Last 100 games"),
      [x, y + 432., w, 40.],
      26.,
      GOLD,
    );
    let best = serde_json::from_str::<V>(p["bestHand"].s()).unwrap_or_default();
    if best.is_object() {
      self.profile_text(
        "best-score",
        &self.format(
          "%1 han · %2 fu",
          &[&best["han"].to_string(), &best["fu"].to_string()],
        ),
        [x, y + 482., w, 36.],
        24.,
        GOLD,
      );
      let winning = best["winningTile"].as_i64().map(|v| v as i32);
      let mut hand: Vec<_> = best["hand"]
        .list()
        .iter()
        .map(Data::n)
        .filter(|id| Some(*id) != winning)
        .collect();
      hand.sort_unstable();
      let seat = best["players"]
        .list()
        .iter()
        .position(|id| *id == best["playerId"])
        .unwrap_or(0);
      let melds: Vec<_> = best["melds"]
        .list()
        .iter()
        .map(|m| crate::results::meld(best["players"].list(), seat, m))
        .collect();
      let units = hand.len() as f64
        + if winning.is_some() { 1.5 } else { 0. }
        + melds.iter().map(|(_, width)| width + 0.4).sum::<f64>();
      let size = 46f64.min(w / units.max(1.));
      let mut left = x;
      for (i, id) in hand.iter().enumerate() {
        self.result_tile(
          &format!("profile-best-hand-{i}"),
          Some(*id),
          left,
          y + 537.,
          size,
          false,
          s,
        );
        left += size;
      }
      if let Some(winning) = winning {
        left += size * 0.5;
        self.result_tile(
          "profile-best-winning-tile",
          Some(winning),
          left,
          y + 537.,
          size,
          false,
          s,
        );
        left += size;
      }
      for (i, (tiles, width)) in melds.iter().enumerate() {
        left += size * 0.4;
        for (j, tile) in tiles.iter().enumerate() {
          self.result_tile(
            &format!("profile-best-meld-{i}-{j}"),
            tile.id,
            left + tile.x * size,
            y + 537. + tile.y * size,
            size,
            tile.sideways,
            s,
          );
        }
        left += width * size;
      }
      for (index, key) in ["indicators", "ura"].iter().enumerate() {
        if index == 1 && best["style"] != "riichi" {
          continue;
        }
        let rx = x + index as f64 * 240.;
        self.profile_text(
          &format!("best-{key}"),
          &self.tr(if index == 0 { "Dora" } else { "Ura" }),
          [rx, y + 626., 64., 30.],
          18.,
          SUB,
        );
        for i in 0..5 {
          self.result_tile(
            &format!("profile-best-{key}-{i}"),
            best[*key][i].as_i64().map(|v| v as i32),
            rx + 64. + i as f64 * 27.,
            y + 622.,
            24.,
            false,
            s,
          );
        }
      }
      let labels = best["yaku"]
        .as_object()
        .map(|ys| {
          ys.iter()
            .map(|(id, value)| format!("{} ({value})", self.tr(&format!("yaku:{id}"))))
            .collect::<Vec<_>>()
            .join(" · ")
        })
        .unwrap_or_default();
      self.profile_text("best-yaku", &labels, [x, y + 668., w, 40.], 18., SUB);
    } else {
      self.profile_text(
        "best-empty",
        &self.tr("No winning hands in your recent games yet."),
        [x, y + 502., w, 70.],
        20.,
        TEXT,
      );
    }
    let cw = (w - 16.) / 2.;
    self.profile_text(
      "styles-title",
      &self.tr("Winning hands · Last 100 games"),
      [x, y + 712., cw, 64.],
      26.,
      GOLD,
    );
    self.profile_text(
      "winds-title",
      &self.tr("Hand wins by seat wind · All games"),
      [x + cw + 16., y + 712., cw, 64.],
      26.,
      GOLD,
    );
    self.pie_chart(
      "profile-winning-hands",
      "Winning hands",
      [x, y + 784., cw, 176.],
      &[
        (self.tr("Riichi"), p["riichiWins"].n()),
        (self.tr("Open"), p["openWins"].n()),
        (self.tr("Damaten"), p["damatenWins"].n()),
      ],
    );
    self.pie_chart(
      "profile-seat-winds",
      "Hand wins by seat wind",
      [x + cw + 16., y + 784., cw, 176.],
      &["East", "South", "West", "North"]
        .iter()
        .enumerate()
        .map(|(i, k)| (self.tr(k), p["windWins"][i].n()))
        .collect::<Vec<_>>(),
    );
    self.profile_text(
      "ranking-title",
      &self.tr("Places · All games"),
      [x, y + 984., w, 36.],
      26.,
      GOLD,
    );
    for (i, n) in p["places"].list().iter().enumerate() {
      let count = n.n();
      let fraction = if p["matches"].n() > 0 {
        count as f64 / p["matches"].n() as f64
      } else {
        0.
      };
      let left = x + i as f64 * w / 4.;
      self.profile_text(
        &format!("ranking-{i}"),
        &format!("{} {}: {:.1}%", self.tr("Place"), i + 1, fraction * 100.),
        [left, y + 1034., w / 4. - 12., 32.],
        22.,
        TEXT,
      );
      self.fill([left, y + 1075., w / 4. - 16., 8.], "#514159");
      self.fill([left, y + 1075., (w / 4. - 16.) * fraction, 8.], "#d4a968");
      self.profile_text(
        &format!("ranking-count-{i}"),
        &format!(
          "{count} {}",
          self.tr(if count == 1 { "game" } else { "games" })
        ),
        [left, y + 1096., w / 4. - 12., 28.],
        18.,
        SUB,
      );
    }
  }

  fn profile_achievements(&mut self, p: &V, x: f64, y: f64, w: f64, s: &V) {
    let mut top = y;
    for (category, title) in [
      ("Yakuman", "Achieved yakumans"),
      ("Matches", "Games and hand wins"),
      ("Results", "Game results"),
    ] {
      self.profile_text(
        &format!("category-{category}"),
        &self.tr(title),
        [x, top, w, 38.],
        26.,
        GOLD,
      );
      top += 48.;
      let rows: Vec<_> = p["achievements"]
        .list()
        .iter()
        .filter(|a| {
          a["category"] == category && (category != "Yakuman" || !a["unlockedAt"].s().is_empty())
        })
        .collect();
      if rows.is_empty() && category == "Yakuman" {
        self.profile_text(
          "yakuman-empty",
          &self.tr("No yakuman achieved yet."),
          [x, top, w, 32.],
          20.,
          TEXT,
        );
        top += 48.;
      }
      for (i, a) in rows.iter().enumerate() {
        let left = x + (i % 2) as f64 * (w + 16.) / 2.;
        let y = top + (i / 2) as f64 * 110.;
        let width = (w - 16.) / 2.;
        let unlocked = !a["unlockedAt"].s().is_empty();
        self.panel(
          [left, y, width, 100.],
          if unlocked { "#493345ee" } else { PANEL },
          "",
        );
        self.profile_text(
          &format!("{}-name", a["id"].s()),
          &format!(
            "{}{}",
            if unlocked { "★ " } else { "" },
            self.tr(a["title"].s())
          ),
          [left + 12., y + 8., width - 24., 32.],
          18.,
          if unlocked { GOLD } else { TEXT },
        );
        self.profile_text(
          &format!("{}-progress", a["id"].s()),
          &if unlocked {
            self.tr("Unlocked")
          } else {
            format!("{} / {}", a["progress"], a["target"])
          },
          [left + 12., y + 60., width - 264., 28.],
          16.,
          SUB,
        );
        if unlocked && !s["zen"].yes() {
          let claimed = !a["claimedAt"].s().is_empty();
          let claiming = s["claimingAchievement"] == a["id"];
          let rect = [left + width - 240., y + 52., 228., 40.];
          let label = if claimed {
            self.tr("Reward claimed")
          } else {
            self.format("Claim %1 coins", &[&self.tr("score:2000")])
          };
          self.btn_content(
            &if claimed || s["pending"].yes() {
              String::new()
            } else {
              format!("claim-achievement:{}", a["id"].s())
            },
            if claimed { &label } else { "" },
            rect,
            false,
            |ui| {
              ui.accessible_label(&label);
              if !claimed {
                let action = ui.tr("Claim");
                let amount = ui.tr("score:2000");
                let action_width = ui.text_width(&action, 20.) + 2.;
                let amount_width = ui.text_width(&amount, 20.) + 2.;
                let start = rect[0] + (rect[2] - action_width - amount_width - 34.) / 2.;
                ui.text(&action, [start, rect[1], action_width, rect[3]], 20., TEXT);
                ui.named_image(
                  "coin.svg",
                  &format!("achievement-reward-{}-coin", a["id"].s()),
                  [start + action_width + 6., rect[1] + 8., 24., 24.],
                );
                ui.text(
                  &amount,
                  [start + action_width + 34., rect[1], amount_width, rect[3]],
                  20.,
                  TEXT,
                );
                ui.tag(&format!("achievement-reward-{}-amount", a["id"].s()));
                if claiming {
                  ui.button_loading_indicator(
                    &format!("achievement-claim-{}-loading", a["id"].s()),
                    rect,
                  );
                }
              }
            },
          );
          self.tag_button(&format!("achievement-claim-{}", a["id"].s()));
          if let Some(record) = self
            .controls
            .borrow_mut()
            .iter_mut()
            .rev()
            .find(|r| r["role"] == "button")
          {
            record["busy"] = claiming.into();
          }
        }
      }
      top += rows.len().div_ceil(2) as f64 * 110. + 20.;
    }
  }
}

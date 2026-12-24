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

//! Welcome playback stays native. Artwork is prepared once by MenuArt;
//! only changing text and a bounded handful of glints repaint during the reveal.
use crate::{model::Data, ui::*};
use serde_json::Value as V;

const LETTER_MS: f64 = 30.;
const APPEAR_MS: f64 = 250.;

#[derive(Default)]
pub struct Reveal {
  page: i32,
  text: String,
  pub lines: Vec<String>,
  since: Option<f64>,
  pub shown: usize,
  total: usize,
  frame: u64,
}
impl Reveal {
  pub fn sync(&mut self, page: i32, text: &str) -> bool {
    if self.page == page && self.text == text {
      return false;
    }
    *self = Self {
      page,
      text: text.into(),
      total: text.chars().count(),
      ..Self::default()
    };
    true
  }
  pub fn tick(&mut self, now: f64, reduced: bool) -> bool {
    if self.total == 0 || self.complete() {
      return false;
    }
    let first = self.since.is_none();
    let since = *self.since.get_or_insert(now);
    let elapsed = now - since - APPEAR_MS;
    let count = if reduced {
      self.total
    } else if elapsed < 0. {
      0
    } else {
      (1 + (elapsed / LETTER_MS) as usize).min(self.total)
    };
    let frame = (now.max(0.) / 50.) as u64;
    let changed = first || self.shown != count || (count > 0 && self.frame != frame);
    self.shown = count;
    self.frame = frame;
    changed
  }
  pub fn complete(&self) -> bool {
    self.total > 0 && self.shown == self.total
  }
  pub fn opacity(&self, now: f64, reduced: bool) -> f32 {
    if reduced {
      return 1.;
    }
    let Some(since) = self.since else {
      return 0.;
    };
    let t = ((now - since) / APPEAR_MS).clamp(0., 1.) as f32;
    t * t * (3. - 2. * t)
  }
  pub fn appearing(&self, now: f64, reduced: bool) -> bool {
    self.since.is_some() && self.opacity(now, reduced) < 1.
  }
  /// One activation either reveals or advances, never both. Loading absorbs input.
  pub fn advance(&mut self) -> bool {
    if self.since.is_none() || self.shown == 0 {
      return false;
    }
    if self.complete() {
      return true;
    }
    self.shown = self.total;
    false
  }
}

impl Ui {
  pub fn welcome(&mut self, s: &V) {
    let story = &s["welcome"];
    if story["checking"].yes() {
      self.panel([390., 304., 500., 160.], PANEL, LINE);
      if story["failed"].yes() {
        self.button("account-retry", "Retry", [510., 352., 260., 64.]);
      } else {
        self.loading_indicator("welcome-loading", [616., 360., 48., 48.]);
      }
      if !s["error"].s().is_empty() {
        self.text(s["error"].s(), [160., 650., 960., 62.], 24., "#f38b91");
      }
      return;
    }
    self.region(
      "welcome-screen",
      story["labels"]["title"].s(),
      "dialog",
      [0., 0., 1280., 768.],
    );
    let portrait = story["page"].n() > 0;
    let gifts = story["page"].n() == 2;
    let size = 28.;
    let leading = 38.;
    let width = if portrait { 624. } else { 992. * 0.7 };
    if self.v.welcome.lines.is_empty() {
      self.v.welcome.lines = self.wrapped(story["text"].s(), width - 64., size);
    }
    let text_height = self.v.welcome.lines.len() as f64 * leading;
    let [x, y, w, h] = if gifts {
      let height = 86. + text_height + 20. + 144. + 24.;
      [48., ((768. - height - 96.) / 2.).max(16.), width, height]
    } else if portrait {
      [48., 216., 624., 370.]
    } else {
      // Measure the entire localized message before the entrance, so the
      // block never changes size while its letters are being revealed.
      let height = self.v.welcome.lines.len() as f64 * leading + 64.;
      [(1280. - width) / 2., (768. - height) / 2., width, height]
    };
    self.panel([x, y, w, h], PANEL, LINE);
    self.region("welcome-message-block", "", "group", [x, y, w, h]);
    if portrait {
      self.left(
        story["speaker"].s(),
        [x + 32., y + 24., w - 64., 42.],
        28.,
        GOLD,
      );
      self.tag("welcome-speaker");
    }
    let text_rect = if gifts {
      [x + 32., y + 86., w - 64., text_height]
    } else if portrait {
      [x + 32., y + 86., w - 64., h - 110.]
    } else {
      [x + 32., y + 32., w - 64., h - 64.]
    };
    let mut remaining = self.v.welcome.shown;
    let mut visible = String::new();
    let mut frontier = None;
    self.c.save();
    self
      .c
      .set_font(&format!("{size}px 'Alice Regular',sans-serif"));
    self.c.set_text_align("left");
    self.c.set_text_baseline("top");
    self.c.set_fill_style_str(TEXT);
    for (index, line) in self.v.welcome.lines.iter().enumerate() {
      if remaining == 0 {
        break;
      }
      let shown: String = line.chars().take(remaining).collect();
      let count = shown.chars().count();
      remaining = remaining.saturating_sub(count);
      visible.push_str(&shown);
      let y = text_rect[1] + index as f64 * leading;
      let _ = self.c.fill_text(&shown, text_rect[0], y);
      let width = self
        .c
        .measure_text(&shown)
        .map_or(0., |metrics| metrics.width());
      frontier = Some([text_rect[0] + width, y + size / 2.]);
    }
    if !self.v.welcome.complete() && !self.v.reduced {
      if let Some([x, y]) = frontier {
        self.c.set_shadow_color("#d7adff");
        self.c.set_shadow_blur(12.);
        for i in 0..5 {
          let phase = self.v.now / 220. + i as f64 * 1.7;
          let alpha = 0.3 + 0.6 * (phase.sin() * 0.5 + 0.5);
          self.c.set_global_alpha(alpha);
          self
            .c
            .set_fill_style_str(if i % 2 == 0 { "#efd0ff" } else { GOLD });
          let px = x - 8. + phase.cos() * (9. + i as f64 * 2.);
          let py = y + phase.sin() * (10. + i as f64 * 2.);
          self.c.fill_rect(px - 1., py - 4., 2., 8.);
          self.c.fill_rect(px - 4., py - 1., 8., 2.);
        }
      }
    }
    self.c.restore();
    self.text_control(&visible, text_rect, size, TEXT);
    self.tag("welcome-message");
    if gifts {
      let left = x + (w - 304.) / 2.;
      let top = y + h - 144. - 24.;
      for (index, (id, source, title, field)) in [
        (
          "silver",
          "ticket-silver.svg",
          "Silver tickets",
          "silverTickets",
        ),
        ("coins", "coin.svg", "Coins", "coins"),
      ]
      .iter()
      .enumerate()
      {
        let rect = [left + index as f64 * 160., top, 144., 144.];
        let name = format!("welcome-gift-{id}");
        let count = story["resources"][*field].n();
        if s["zen"].yes() {
          self.panel(rect, INSET, LINE);
          self.region(&name, &format!("{}: {count}", self.tr(title)), "img", rect);
          self.label(title, [rect[0] + 8., top + 24., 128., 36.], 20., TEXT);
          self.text(
            &self.tr(&format!("score:{count}")),
            [rect[0] + 8., top + 76., 128., 36.],
            28.,
            GOLD,
          );
        } else {
          self.item_preview(&name, source, &self.tr(title), count, rect, true);
        }
      }
    }
    let saving = story["saving"].yes();
    let instruction = if saving {
      self.tr("Loading…")
    } else if story["failed"].yes() {
      story["labels"]["retry"].s().into()
    } else if !self.v.welcome.complete() {
      story["labels"]["reveal"].s().into()
    } else if story["page"].n() == 2 {
      story["labels"]["enter"].s().into()
    } else {
      story["labels"]["next"].s().into()
    };
    if saving || story["failed"].yes() {
      self.text(&instruction, [x, y + h + 18., w, 36.], 22., SUB);
      self.tag("welcome-instruction");
    }
    if saving {
      self.loading_indicator("welcome-saving", [x + w / 2. - 16., y + h + 62., 32., 32.]);
    } else if self.v.welcome.shown > 0 {
      self.hit("welcome-advance", &instruction, [0., 0., 1280., 768.]);
    }
    if !s["error"].s().is_empty() {
      self.text(s["error"].s(), [160., 698., 960., 54.], 24., "#f38b91");
    }
  }
}

#[cfg(test)]
mod tests {
  use super::Reveal;

  #[test]
  fn reveal_starts_after_preparation_and_clicks_reveal_before_advancing() {
    let mut reveal = Reveal::default();
    reveal.sync(0, "Welcome to Little Sparrow");
    assert!(!reveal.advance());
    assert_eq!(reveal.shown, 0);
    assert!(reveal.tick(8000., false));
    assert_eq!(reveal.shown, 0);
    assert_eq!(reveal.opacity(8000., false), 0.);
    assert!(!reveal.advance());
    assert!(!reveal.tick(8125., false));
    assert_eq!(reveal.shown, 0);
    assert_eq!(reveal.opacity(8125., false), 0.5);
    assert!(reveal.appearing(8125., false));
    reveal.tick(8250., false);
    assert_eq!(reveal.shown, 1);
    assert_eq!(reveal.opacity(8250., false), 1.);
    assert!(!reveal.appearing(8250., false));
    reveal.tick(8340., false);
    assert_eq!(reveal.shown, 4);
    assert!(!reveal.advance());
    assert!(reveal.complete());
    assert!(reveal.advance());
    assert!(!reveal.tick(9000., false));
  }

  #[test]
  fn each_message_and_language_starts_fresh_and_unicode_counts_as_letters() {
    let mut reveal = Reveal::default();
    reveal.sync(0, "春の喫茶店");
    reveal.tick(0., false);
    reveal.tick(370., false);
    assert_eq!(reveal.shown, 5);
    assert!(reveal.complete());
    assert!(!reveal.sync(0, "春の喫茶店"));
    assert!(reveal.sync(1, "春の喫茶店"));
    assert_eq!(reveal.shown, 0);
    reveal.tick(4000., true);
    assert!(reveal.complete());
    assert!(reveal.sync(1, "Добро пожаловать"));
    assert_eq!(reveal.shown, 0);
  }
}

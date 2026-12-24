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

//! Skadi's menu edge layout and shared 100/200/100 ms transition.
use serde_json::Value;
use std::collections::BTreeMap;
#[derive(Clone)]
pub struct Item {
  pub id: String,
  pub command: String,
  pub left: bool,
  pub order: f64,
  pub group: &'static str,
  pub width: f64,
  pub flexible: bool,
  pub enabled: bool,
  pub content: Value,
}
#[derive(Clone, Copy)]
pub struct Frame {
  pub x: f64,
  pub width: f64,
  pub alpha: f64,
}
#[derive(Clone)]
struct Entry {
  item: Item,
  from: Frame,
  target: Frame,
  mode: u8,
}
#[derive(Default)]
pub struct Header {
  entries: BTreeMap<String, Entry>,
  destination: BTreeMap<String, Frame>,
  started: f64,
  initialized: bool,
  preparing: bool,
}
fn layout(items: &[Item], settings: bool) -> BTreeMap<String, Frame> {
  let mut frames = BTreeMap::new();
  let mut left = 18.;
  let mut lhs: Vec<_> = items
    .iter()
    .filter(|i| i.left && i.group != "corner")
    .collect();
  lhs.sort_by(|a, b| a.order.total_cmp(&b.order));
  for item in lhs {
    frames.insert(
      item.id.clone(),
      Frame {
        x: left,
        width: item.width,
        alpha: 1.,
      },
    );
    left += item.width + 16.;
  }
  let mut rhs: Vec<_> = items
    .iter()
    .filter(|i| !i.left && i.group != "corner")
    .collect();
  rhs.sort_by(|a, b| a.order.total_cmp(&b.order));
  let mut widths: Vec<_> = rhs.iter().map(|i| i.width).collect();
  let gaps: Vec<_> = rhs
    .iter()
    .enumerate()
    .map(|(n, item)| {
      if n == 0 && !settings {
        return 0.;
      }
      let previous = if n == 0 { "icon" } else { rhs[n - 1].group };
      if previous != item.group {
        16.
      } else if item.group == "account" {
        12.
      } else {
        8.
      }
    })
    .collect();
  let mut edge = 1280. - 18. - if settings { 72. } else { 0. };
  let overflow = widths.iter().zip(&gaps).map(|(a, b)| a + b).sum::<f64>() - (edge - left);
  let flexible = rhs.iter().filter(|i| i.flexible).count();
  if overflow > 0. && flexible > 0 {
    for (item, width) in rhs.iter().zip(&mut widths) {
      if item.flexible {
        *width = (*width - (overflow / flexible as f64).ceil()).max(72.);
      }
    }
  }
  for (n, item) in rhs.iter().enumerate() {
    edge -= gaps[n] + widths[n];
    frames.insert(
      item.id.clone(),
      Frame {
        x: edge,
        width: widths[n],
        alpha: 1.,
      },
    );
  }
  let mut corner: Vec<_> = items.iter().filter(|i| i.group == "corner").collect();
  corner.sort_by(|a, b| a.order.total_cmp(&b.order));
  let mut edge = 1280. - 18.;
  for item in corner {
    edge -= item.width;
    frames.insert(
      item.id.clone(),
      Frame {
        x: edge,
        width: item.width,
        alpha: 1.,
      },
    );
    edge -= 8.;
  }
  frames
}
impl Header {
  fn frame(entry: &Entry, elapsed: f64) -> Frame {
    match entry.mode {
      1 => Frame {
        alpha: entry.from.alpha * (1. - elapsed / 100.).clamp(0., 1.),
        ..entry.from
      },
      2 => Frame {
        alpha: ((elapsed - 300.) / 100.).clamp(0., 1.),
        ..entry.target
      },
      _ => {
        let t = ((elapsed - 100.) / 200.).clamp(0., 1.);
        let ease = if t < 0.5 {
          2. * t * t
        } else {
          1. - (-2. * t + 2.).powi(2) / 2.
        };
        Frame {
          x: entry.from.x + (entry.target.x - entry.from.x) * ease,
          width: entry.from.width + (entry.target.width - entry.from.width) * ease,
          alpha: entry.from.alpha + (1. - entry.from.alpha) * ease,
        }
      }
    }
  }
  pub fn update(&mut self, items: Vec<Item>, now: f64, reduced: bool, settings: bool) {
    let destination = layout(&items, settings);
    let same = destination.len() == self.destination.len()
      && destination.iter().all(|(name, frame)| {
        self
          .destination
          .get(name)
          .is_some_and(|p| p.x == frame.x && p.width == frame.width)
      });
    if same && self.initialized {
      for item in items {
        if let Some(entry) = self.entries.get_mut(&item.id) {
          entry.item = item;
        }
      }
      if reduced {
        self.started = now - 400.;
      }
      return;
    }
    let immediate = reduced || !self.initialized;
    let elapsed = now - self.started;
    let mut previous = std::mem::take(&mut self.entries);
    for item in items {
      let target = destination[&item.id];
      let old = previous.remove(&item.id);
      let from = old
        .as_ref()
        .map(|e| Self::frame(e, elapsed))
        .unwrap_or(Frame {
          alpha: 0.,
          ..target
        });
      let mode = if old.is_some() && from.alpha > 0. {
        0
      } else {
        2
      };
      self.entries.insert(
        item.id.clone(),
        Entry {
          item,
          from: if immediate { target } else { from },
          target,
          mode: if immediate { 0 } else { mode },
        },
      );
    }
    if !immediate {
      for (name, mut entry) in previous {
        entry.from = Self::frame(&entry, elapsed);
        entry.mode = 1;
        self.entries.insert(name, entry);
      }
    }
    self.destination = destination;
    self.started = if immediate { now - 400. } else { now };
    self.initialized = true;
    self.preparing = !immediate;
  }
  pub fn preparation_pending(&self) -> bool {
    self.preparing
  }
  pub fn prepared(&mut self, now: f64) {
    if self.preparing {
      self.started = now;
      self.preparing = false;
    }
  }
  pub fn phase(&self, now: f64) -> &'static str {
    if !self.initialized || now - self.started >= 400. {
      "idle"
    } else if now - self.started < 100. {
      "disappearing"
    } else if now - self.started < 300. {
      "moving"
    } else {
      "appearing"
    }
  }
  pub fn active(&self, now: f64) -> bool {
    self.phase(now) != "idle"
  }
  pub fn items(&self, now: f64) -> Vec<(Item, Frame)> {
    let elapsed = now - self.started;
    self
      .entries
      .values()
      .filter(|entry| entry.mode != 1 || elapsed < 100.)
      .map(|entry| {
        let mut item = entry.item.clone();
        item.enabled &= entry.mode == 0 || elapsed >= 400.;
        let frame = if elapsed >= 400. {
          entry.target
        } else {
          Self::frame(entry, elapsed)
        };
        (item, frame)
      })
      .collect()
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  fn item(id: &str, order: f64, width: f64) -> Item {
    Item {
      id: id.into(),
      command: id.into(),
      left: true,
      order,
      group: "icon",
      width,
      flexible: false,
      enabled: true,
      content: Value::Null,
    }
  }
  #[test]
  fn preparation_finishes_before_the_header_playback_clock_starts() {
    let mut header = Header::default();
    header.update(vec![item("player", 1., 200.)], 0., false, true);
    assert!(!header.preparation_pending());
    header.update(
      vec![item("back", 0., 72.), item("player", 1., 200.)],
      100.,
      false,
      true,
    );
    assert!(header.preparation_pending());
    header.prepared(160.);
    assert_eq!(header.phase(259.), "disappearing");
    assert_eq!(header.phase(260.), "moving");
    assert_eq!(header.phase(460.), "appearing");
    let back = header
      .items(510.)
      .into_iter()
      .find(|(i, _)| i.id == "back")
      .unwrap();
    assert_eq!(back.1.alpha, 0.5);
    assert!(!back.0.enabled);
    header.prepared(900.); // A later resource refresh cannot restart playback.
    assert_eq!(header.phase(560.), "idle");
  }
  #[test]
  fn corner_actions_share_the_right_edge_without_reserving_header_space() {
    let coins = Item {
      left: false,
      group: "account",
      ..item("coins", 4., 220.)
    };
    let characters = Item {
      left: false,
      group: "corner",
      ..item("characters", 1., 72.)
    };
    let shop = Item {
      left: false,
      group: "corner",
      ..item("shop", 1.5, 72.)
    };
    let before = layout(std::slice::from_ref(&coins), true);
    let after = layout(&[coins, characters, shop], true);
    assert_eq!(after["coins"].x, before["coins"].x);
    assert_eq!(after["characters"].x, 1190.);
    assert_eq!(after["shop"].x, 1110.);
  }
  #[test]
  fn corner_actions_keep_the_existing_fade_and_input_timing() {
    let characters = Item {
      group: "corner",
      ..item("characters", 1., 72.)
    };
    let mut header = Header::default();
    header.update(vec![characters.clone()], 0., false, true);
    header.update(vec![], 100., false, true);
    let fading = header.items(150.);
    assert_eq!(fading[0].0.group, "corner");
    assert!(!fading[0].0.enabled);
    assert_eq!(fading[0].1.x, 1190.);
    assert_eq!(fading[0].1.alpha, 0.5);
    assert!(header.items(201.).is_empty());
    header.update(vec![characters], 300., false, true);
    assert_eq!(header.items(650.)[0].1.alpha, 0.5);
    assert!(!header.items(650.)[0].0.enabled);
    assert!(header.items(700.)[0].0.enabled);
  }
}

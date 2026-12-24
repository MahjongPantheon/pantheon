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

//! Proportional scroll thumb geometry shared by drawing, pointer and keyboard input.
use crate::ui::*;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Target {
  Page,
  Story,
  Message,
  LobbyPlayers,
  Stickers,
  Chat,
  Wall,
}
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Axis {
  Vertical,
  Horizontal,
}
pub struct Drag {
  pub target: Target,
  pub active: bool,
  position: f64,
  offset: f64,
  scale: f64,
}
impl Drag {
  pub fn new(target: Target, position: f64, offset: f64, scale: f64) -> Self {
    Self {
      target,
      active: false,
      position,
      offset,
      scale,
    }
  }
  pub fn update(&mut self, position: f64, maximum: f64) -> Option<f64> {
    let delta = self.position - position;
    if !self.active && delta.abs() < 8. {
      return None;
    }
    self.active = true;
    self.offset = (self.offset + delta / self.scale).clamp(0., maximum);
    self.position = position;
    Some(self.offset)
  }
}
#[derive(Clone, Copy)]
pub struct Scrollbar {
  pub track: Rect,
  pub viewport: f64,
  pub content: f64,
  pub offset: f64,
  pub axis: Axis,
}
impl Scrollbar {
  pub fn position(self, x: f64, y: f64) -> f64 {
    if self.axis == Axis::Horizontal {
      x
    } else {
      y
    }
  }
  fn length(self, rect: Rect) -> f64 {
    if self.axis == Axis::Horizontal {
      rect[2]
    } else {
      rect[3]
    }
  }
  pub fn maximum(self) -> f64 {
    (self.content - self.viewport).max(0.)
  }
  pub fn thumb(self) -> Rect {
    let [x, y, w, h] = self.track;
    let track = self.length(self.track);
    let thickness = if self.axis == Axis::Horizontal { h } else { w };
    let length = (track * self.viewport / self.content.max(1.))
      .max(thickness * 2.)
      .min(track);
    let fraction = crate::kit::ValueRange {
      minimum: 0.,
      maximum: self.maximum(),
    }
    .fraction(self.offset);
    if self.axis == Axis::Horizontal {
      [x + (w - length) * fraction, y, length, h]
    } else {
      [x, y + (h - length) * fraction, w, length]
    }
  }
  pub fn offset_at(self, y: f64, grab: f64) -> f64 {
    let travel = self.length(self.track) - self.length(self.thumb());
    if travel <= 0. {
      return 0.;
    }
    ((y - self.position(self.track[0], self.track[1]) - grab) / travel).clamp(0., 1.)
      * self.maximum()
  }
  pub fn page(self, y: f64) -> f64 {
    let thumb = self.thumb();
    let start = self.position(thumb[0], thumb[1]);
    (self.offset
      + if y < start {
        -self.viewport
      } else if y > start + self.length(thumb) {
        self.viewport
      } else {
        0.
      })
    .clamp(0., self.maximum())
  }
}
impl Ui {
  pub fn scroll_maximum(&self, target: Target) -> f64 {
    match target {
      Target::Page | Target::Chat => self.v.limit as f64,
      Target::Story => self.v.read_limit as f64,
      Target::Message => self.v.message_limit as f64,
      Target::LobbyPlayers => self.v.lobby_players_limit as f64,
      Target::Stickers => self.v.sticker_limit as f64,
      Target::Wall => self.replay_wall.overflow(),
    }
  }
  pub fn scroll_offset(&self, target: Target) -> f64 {
    match target {
      Target::Page => self.v.scroll as f64,
      Target::Story => self.v.read_scroll as f64,
      Target::Message => self.v.message_scroll as f64,
      Target::LobbyPlayers => self.v.lobby_players_scroll as f64,
      Target::Stickers => self.v.sticker_scroll as f64,
      Target::Chat => self.v.limit.saturating_sub(self.v.scroll) as f64,
      Target::Wall => self.replay_wall.offset,
    }
  }
  pub fn set_scroll_offset(&mut self, target: Target, offset: f64) {
    let value = offset.round() as usize;
    match target {
      Target::Page => {
        self.v.scroll = value.min(self.v.limit);
        self.v.page = self.v.scroll;
      }
      Target::Story => self.v.read_scroll = value.min(self.v.read_limit),
      Target::Message => self.v.message_scroll = value.min(self.v.message_limit),
      Target::LobbyPlayers => self.v.lobby_players_scroll = value.min(self.v.lobby_players_limit),
      Target::Stickers => self.v.sticker_scroll = value.min(self.v.sticker_limit),
      Target::Chat => self.v.scroll = self.v.limit.saturating_sub(value),
      Target::Wall => self.replay_wall.set_offset(offset),
    }
    self.v.focus_reveal = false;
  }
  pub fn vertical_scrollbar(
    &mut self,
    command: &str,
    label: &str,
    track: Rect,
    area: Rect,
    target: Target,
  ) {
    let maximum = self.scroll_maximum(target);
    let viewport = area[3];
    if maximum > 0. && !self.input_blocked {
      self.scroll_areas.push((area, target, 1.));
    }
    self.scrollbar(
      command,
      label,
      target,
      Scrollbar {
        track,
        viewport,
        content: viewport + maximum,
        offset: self.scroll_offset(target),
        axis: Axis::Vertical,
      },
    );
  }
  pub fn scrollbar(&mut self, command: &str, label: &str, target: Target, bar: Scrollbar) {
    if bar.maximum() <= 0. {
      return;
    }
    self.control(command, "scrollbar", label, bar.track, true);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["value"] = bar.offset.into();
      record["min"] = 0.into();
      record["max"] = bar.maximum().into();
      record["metadata"] = serde_json::json!({"orientation":if bar.axis == Axis::Horizontal {"horizontal"} else {"vertical"},"viewport":bar.viewport});
    }
    self.hit(command, label, bar.track);
    self.scrollbars.insert(command.into(), (target, bar));
    let [x, y, w, h] = bar.track;
    self.fill(
      if bar.axis == Axis::Horizontal {
        [x, y + (h - 4.) / 2., w, 4.]
      } else {
        [x + (w - 4.) / 2., y, 4., h]
      },
      LINE,
    );
    let [x, y, w, h] = bar.thumb();
    let thumb = if bar.axis == Axis::Horizontal {
      [x, y + 2., w, h - 4.]
    } else {
      [x + 2., y, w - 4., h]
    };
    self.panel(
      thumb,
      SCROLL_HANDLE,
      if self.v.keyboard_focus == command {
        TEXT
      } else {
        LINE
      },
    );
    self.region(&format!("{command}-thumb"), "", "presentation", thumb);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["color"] = SCROLL_HANDLE.to_uppercase().into();
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn proportional_thumb_preserves_grab_offset_clamps_and_pages() {
    let mut bar = Scrollbar {
      track: [10., 20., 16., 200.],
      viewport: 200.,
      content: 1000.,
      offset: 200.,
      axis: Axis::Vertical,
    };
    assert_eq!(bar.thumb(), [10., 60., 16., 40.]);
    assert_eq!(bar.offset_at(70., 10.), 200.);
    assert_eq!(bar.offset_at(500., 10.), 800.);
    assert_eq!(bar.offset_at(-100., 10.), 0.);
    assert_eq!(bar.page(0.), 0.);
    assert_eq!(bar.page(200.), 400.);
    bar.content = 100.;
    assert_eq!(bar.maximum(), 0.);
    assert_eq!(bar.thumb(), [10., 20., 16., 200.]);
    assert_eq!(bar.offset_at(100., 10.), 0.);
  }
  #[test]
  fn horizontal_thumb_uses_the_same_drag_and_page_geometry() {
    let bar = Scrollbar {
      track: [20., 10., 200., 16.],
      viewport: 200.,
      content: 1000.,
      offset: 200.,
      axis: Axis::Horizontal,
    };
    assert_eq!(bar.thumb(), [60., 10., 40., 16.]);
    assert_eq!(bar.offset_at(70., 10.), 200.);
    assert_eq!(bar.offset_at(500., 10.), 800.);
    assert_eq!(bar.page(0.), 0.);
    assert_eq!(bar.page(200.), 400.);
  }
  #[test]
  fn content_drag_latches_once_and_tracks_small_moves_and_boundary_reversals() {
    let mut drag = Drag::new(Target::Stickers, 200., 0., 1.);
    assert_eq!(drag.update(198., 100.), None);
    assert!(!drag.active);
    assert_eq!(drag.update(190., 100.), Some(10.));
    assert_eq!(drag.update(188., 100.), Some(12.));
    assert_eq!(drag.update(188.25, 100.), Some(11.75));
    assert_eq!(drag.update(188.5, 100.), Some(11.5));
    assert_eq!(drag.update(-500., 100.), Some(100.));
    assert_eq!(drag.update(-499., 100.), Some(99.));
    assert_eq!(drag.update(500., 100.), Some(0.));
    assert_eq!(drag.update(499., 100.), Some(1.));
    let mut scaled = Drag::new(Target::Stickers, 200., 0., 0.5);
    assert_eq!(scaled.update(190., 100.), Some(20.));
    assert_eq!(scaled.update(189., 100.), Some(22.));
  }
}

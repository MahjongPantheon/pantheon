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

//! The replay wall is a small, clipped interface strip. The table keeps its
//! perspective projection and fits the reserved 80 logical pixels above it.
use crate::{model::Data, ui::*};
use serde_json::{json, Value as V};

pub fn viewport(s: &V) -> [f64; 3] {
  if s["replay"]["wallOpen"].yes() && !s["replay"]["roundsOpen"].yes() {
    let zoom = 688. / 768.;
    [(1280. - 1280. * zoom) / 2., 80., zoom]
  } else {
    [0., 0., 1.]
  }
}
/// WebGL's bottom-left viewport for the same table region used by UI/picking.
pub fn gl_viewport(s: &V, width: i32, height: i32) -> [i32; 4] {
  let [left, _, zoom] = viewport(s);
  [
    (left / 1280. * width as f64) as i32,
    0,
    (zoom * width as f64) as i32,
    (zoom * height as f64) as i32,
  ]
}
#[derive(Default)]
pub struct Wall {
  key: String,
  round: i32,
  tiles: Vec<Tile>,
  started: f64,
  settled: bool,
  pub offset: f64,
  width: f64,
  drag: Option<(f64, f64)>,
}
struct Tile {
  key: String,
  data: V,
  from: f64,
  to: f64,
  removed: bool,
}
impl Wall {
  pub fn dragging(&self) -> bool {
    self.drag.is_some()
  }
  pub fn active(&self) -> bool {
    !self.settled && !self.tiles.is_empty()
  }
  pub fn overflow(&self) -> f64 {
    (self.width - 1244.).max(0.)
  }
  pub fn set_offset(&mut self, offset: f64) {
    self.offset = offset.clamp(0., self.overflow());
  }
  pub fn scroll(&mut self, delta: f64) {
    self.set_offset(self.offset + delta);
  }
  pub fn pointer(&mut self, kind: &str, x: f64, y: f64) -> bool {
    if matches!(kind, "cancel" | "leave") {
      return self.drag.take().is_some();
    }
    if kind == "down"
      && (18. ..=1262.).contains(&x)
      && (10. ..64.).contains(&y)
      && self.overflow() > 0.
    {
      self.drag = Some((x, self.offset));
      return true;
    }
    if let Some((origin, offset)) = self.drag {
      if kind == "move" {
        self.set_offset(offset - (x - origin));
      }
      if kind == "up" {
        self.drag = None;
      }
      return true;
    }
    false
  }
  pub fn draw(&mut self, u: &mut Ui, s: &V) {
    let replay = &s["replay"];
    if !replay["wallOpen"].yes() || replay["roundsOpen"].yes() {
      self.drag = None;
      return;
    }
    let now = u.v.now;
    let key = format!(
      "{}:{}:{}:{}",
      replay["round"], replay["cursor"], replay["seat"], replay["phase"]
    );
    if key != self.key {
      let progress = ((now - self.started) / 240.).clamp(0., 1.);
      let t = progress * progress * (3. - 2. * progress);
      if self.round != replay["round"].n() {
        self.tiles.clear();
        self.offset = 0.;
      }
      self.round = replay["round"].n();
      for tile in &mut self.tiles {
        tile.from += (tile.to - tile.from) * t;
        tile.to = tile.from - 43.;
        tile.removed = true;
      }
      let draws = if replay["phase"] == "table" {
        replay["wallTiles"].list()
      } else {
        &[]
      };
      for (index, data) in draws.iter().enumerate() {
        let key = data["key"].s();
        let to = 12. + index as f64 * 43.;
        if let Some(tile) = self.tiles.iter_mut().find(|tile| tile.key == key) {
          tile.to = to;
          tile.removed = false;
          tile.data = data.clone();
        } else {
          self.tiles.push(Tile {
            key: key.into(),
            data: data.clone(),
            from: to,
            to,
            removed: false,
          });
        }
      }
      self.width = 12. + draws.len() as f64 * 43.;
      self.scroll(0.);
      self.started = now;
      self.settled = false;
      self.key = key;
      if draws.is_empty() {
        self.tiles.clear();
        self.settled = true;
      }
    }
    let progress = ((now - self.started) / 240.).clamp(0., 1.);
    let t = progress * progress * (3. - 2. * progress);
    if progress >= 1. {
      self.tiles.retain(|tile| !tile.removed);
      self.settled = true;
    }
    let rect = [18., 10., 1244., 64.];
    u.panel(rect, PANEL, LINE);
    u.region("replay-wall-strip", "", "region", rect);
    if let Some(record) = u.controls.borrow_mut().last_mut() {
      record["metadata"] = json!({"scrollOffset":self.offset,"contentWidth":self.width});
    }
    u.c.save();
    u.c.begin_path();
    u.c.rect(rect[0], rect[1], rect[2], rect[3]);
    u.c.clip();
    u.clip = Some(rect);
    for tile in &self.tiles {
      let x = 18. + tile.from + (tile.to - tile.from) * t - self.offset;
      let alpha = if tile.data["willBeDrawn"].yes() {
        1.
      } else {
        0.68
      } * if tile.removed { 1. - t } else { 1. };
      let highlighted = tile.data["willBeDrawn"].yes() && tile.data["seat"] == replay["seat"];
      u.c.save();
      u.c.set_global_alpha(alpha);
      let id = tile.data["tile"].as_i64();
      let color = if id.is_none() {
        "#b38b42"
      } else if highlighted {
        "#b6d9bd"
      } else {
        "#eee9e0"
      };
      u.fill([x, 13., 36., 48.], color);
      if let Some(id) = id {
        u.result_face(id as i32, [x + 2.5, 15., 31., 44.]);
      }
      if highlighted {
        u.c.set_line_width(3.);
        u.c.set_stroke_style_str("#75aa83");
        u.c.stroke_rect(x + 1.5, 14.5, 33., 45.);
        u.c.set_line_width(1.);
      }
      u.region(
        &format!("replay-wall-tile-{}", tile.key),
        "",
        "img",
        [x, 13., 36., 48.],
      );
      if let Some(record) = u.controls.borrow_mut().last_mut() {
        record["metadata"] = tile.data.clone();
        record["metadata"]["highlighted"] = highlighted.into();
      }
      u.c.restore();
    }
    u.clip = None;
    u.c.restore();
    u.scrollbar(
      "replay-wall-scroll",
      &u.tr("Wall scroll"),
      crate::kit::scroll::Target::Wall,
      crate::kit::scroll::Scrollbar {
        track: [26., 64., 1228., 10.],
        viewport: 1244.,
        content: self.width,
        offset: self.offset,
        axis: crate::kit::scroll::Axis::Horizontal,
      },
    );
    if replay["phase"] != "table" {
      return;
    }
    let [left, top, zoom] = viewport(s);
    let panel = [8., top + 12. * zoom, left + 224. * zoom - 8., 118.];
    u.panel(panel, PANEL, LINE);
    u.region("replay-dead-wall", "", "region", panel);
    for data in replay["deadTiles"]
      .list()
      .iter()
      .filter(|data| !data["taken"].yes())
    {
      let slot = data["slot"].n();
      let x = panel[0] + 10. + (slot / 2) as f64 * 35.;
      let y = panel[1] + 10. + (slot % 2) as f64 * 52.;
      u.c.save();
      u.c
        .set_global_alpha(if data["opened"].yes() { 1. } else { 0.72 });
      let id = data["tile"].as_i64();
      u.fill(
        [x, y, 32., 46.],
        if id.is_none() { "#c39559" } else { "#eee9e0" },
      );
      if let Some(id) = id {
        u.result_face(id as i32, [x + 2., y + 2., 28., 42.]);
      }
      u.region(
        &format!("replay-dead-wall-tile-{slot}"),
        "",
        "img",
        [x, y, 32., 46.],
      );
      if let Some(record) = u.controls.borrow_mut().last_mut() {
        record["metadata"] = data.clone();
        record["metadata"]["left"] = (x - panel[0]).into();
        record["metadata"]["top"] = (y - panel[1]).into();
      }
      u.c.restore();
    }
  }
}

impl Ui {
  fn result_face(&mut self, id: i32, rect: [f64; 4]) {
    let [x, y, w, h] = self.measure_rect(rect);
    let width = w.min(h * 2. / 3.);
    let height = width * 1.5;
    if self.v.red && matches!(id, 19 | 55 | 91) {
      if let Some(face) = self.a.red_face(id) {
        let _ = self.c.draw_image_with_html_canvas_element_and_dw_and_dh(
          face,
          x + (w - width) / 2.,
          y + (h - height) / 2.,
          width,
          height,
        );
      }
    } else if let Some(face) = self.a.image(&crate::model::face(id / 4)) {
      let _ = self.c.draw_image_with_html_image_element_and_dw_and_dh(
        face,
        x + (w - width) / 2.,
        y + (h - height) / 2.,
        width,
        height,
      );
    }
  }
  pub fn replay_wall(&mut self, s: &V) {
    let mut wall = std::mem::take(&mut self.replay_wall);
    wall.draw(self, s);
    self.replay_wall = wall;
  }
  pub fn fit_table(&mut self, s: &V) {
    self.fit_viewport(s, Self::table_ui);
  }
  pub fn fit_controls(&mut self, s: &V) {
    self.fit_viewport(s, Self::table_controls);
  }
  fn table_controls(&mut self, s: &V) {
    if !self.v.greeting_visible {
      self.ai_exit(s);
    }
    if s["settingsAvailable"] != false {
      self.icon(
        "settings",
        "Settings",
        "settings.svg",
        if s["replay"].is_object() {
          1110.
        } else {
          1190.
        },
        14.,
        72.,
      );
      self.tag("game-settings-icon");
    }
    if s["replay"].is_object() {
      self.playback(s);
    }
  }
  pub(crate) fn ai_exit(&mut self, s: &V) {
    if (s["isAiMatch"].yes() || s["canCancelMatch"].yes())
      && s["challenge"].is_null()
      && s["replay"].is_null()
    {
      self.icon(
        "leave-ai",
        "Exit game",
        "replay/exit.svg",
        if s["isAiMatch"].yes() { 1110. } else { 1030. },
        14.,
        72.,
      );
      self.tag("ai-exit-icon");
    }
  }
  fn fit_viewport(&mut self, s: &V, draw: fn(&mut Ui, &V)) {
    let [left, top, zoom] = viewport(s);
    let hit = self.hits.len();
    let areas = self.scroll_areas.len();
    let records = self.controls.borrow().len();
    let snow_start = self.snow_surfaces.borrow().len();
    self.c.save();
    let _ = self.c.translate(left, top);
    let _ = self.c.scale(zoom, zoom);
    draw(self, s);
    self.c.restore();
    if zoom == 1. {
      return;
    }
    let transform = |rect: [f64; 4]| {
      [
        left + rect[0] * zoom,
        top + rect[1] * zoom,
        rect[2] * zoom,
        rect[3] * zoom,
      ]
    };
    for surface in self.snow_surfaces.borrow_mut().iter_mut().skip(snow_start) {
      surface.transform(left, top, zoom);
    }
    for item in self.hits.iter_mut().skip(hit) {
      item.rect = transform(item.rect);
      item.clip = item.clip.map(transform);
      if let Some((_, bar)) = self.scrollbars.get_mut(&item.name) {
        bar.track = transform(bar.track);
      }
    }
    for (rect, _, scale) in self.scroll_areas.iter_mut().skip(areas) {
      *rect = transform(*rect);
      *scale *= zoom;
    }
    for item in self.controls.borrow_mut().iter_mut().skip(records) {
      if let Ok(rect) = serde_json::from_value::<[f64; 4]>(item["rect"].clone()) {
        item["rect"] = json!(transform(rect));
      }
      if let Ok(rect) = serde_json::from_value::<[f64; 4]>(item["clip"].clone()) {
        item["clip"] = json!(transform(rect));
      }
      if let Some(size) = item["fontSize"].as_f64() {
        item["fontSize"] = (size * zoom).into();
      }
    }
  }
}

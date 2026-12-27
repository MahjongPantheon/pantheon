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

//! Shared native buttons; no application state or networking.
use crate::ui::*;

impl Ui {
  pub(crate) fn action(&self, command: &str, enabled: bool) -> String {
    if enabled || self.v.busy_action == command {
      command.into()
    } else {
      String::new()
    }
  }
  pub fn loading_indicator(&mut self, name: &str, rect: Rect) {
    let [x, y, w, h] = self.measure_rect(rect);
    let angle = if self.v.reduced {
      0.
    } else {
      self.v.now / 180.
    };
    self.c.save();
    self.c.set_line_width(h / 10.);
    self.c.set_stroke_style_str(GOLD);
    self.c.begin_path();
    let _ = self.c.arc(
      x + w / 2.,
      y + h / 2.,
      h * 0.4,
      angle,
      angle + std::f64::consts::TAU * 0.75,
    );
    self.c.stroke();
    self.c.restore();
    self.region(name, &self.tr("Loading…"), "progressbar", rect);
  }
  pub(crate) fn button_loading_indicator(&mut self, name: &str, [x, y, w, h]: Rect) {
    let size = if w < 100. { 10. } else { 12. };
    self.loading_indicator(name, [x + w - size - 4., y + h - size - 4., size, size]);
  }
  pub(crate) fn button_loading_spinner(&mut self, command: &str, rect: Rect) {
    if !command.is_empty() && self.v.busy_action == command {
      self.button_loading_indicator(&format!("button-loading-{command}"), rect);
    }
  }
  pub fn button(&mut self, id: &str, key: &str, r: Rect) {
    self.btn(id, &self.tr(key), r, false);
  }
  pub fn btn(&mut self, id: &str, label: &str, r: Rect, active: bool) {
    self.btn_sized(id, label, r, active, 20.);
  }
  pub fn btn_sized(&mut self, id: &str, label: &str, r: Rect, active: bool, font: f64) {
    self.btn_paint(id, label, r, active, font, |_| {});
  }
  pub(crate) fn btn_content(
    &mut self,
    id: &str,
    label: &str,
    r: Rect,
    active: bool,
    content: impl FnOnce(&mut Self),
  ) {
    self.btn_paint(id, label, r, active, 20., content);
  }
  fn btn_paint(
    &mut self,
    id: &str,
    label: &str,
    r: Rect,
    active: bool,
    font: f64,
    content: impl FnOnce(&mut Self),
  ) {
    self.last_button = id.into();
    let busy = !id.is_empty() && self.v.busy_action == id;
    let snow_start = self.snow_surfaces.borrow().len();
    self.control(id, "button", label, r, !id.is_empty());
    if let Some(c) = self.controls.borrow_mut().last_mut() {
      c["pressed"] = active.into();
      c["selected"] = active.into();
      c["busy"] = busy.into();
      c["border"] = if active {
        if id == "riichi" {
          6
        } else {
          3
        }
      } else if !id.is_empty() && self.v.pressed == id {
        2
      } else {
        1
      }
      .into();
    }
    self.hit(id, label, r);
    let [x, y, w, h] = r;
    let selected = active || (!id.is_empty() && (self.v.focus == id || self.v.pressed == id));
    let bg = if id.is_empty() {
      "#2b2533"
    } else if self.v.pressed == id {
      "#261c32"
    } else if active {
      "#51412f"
    } else if selected {
      "#50375f"
    } else {
      "#3c294a"
    };
    let offset = if !id.is_empty() && self.v.pressed == id {
      2.
    } else {
      0.
    };
    for surface in self.snow_surfaces.borrow_mut().iter_mut().skip(snow_start) {
      surface.transform(offset, offset, 1.);
    }
    if offset == 0. {
      self.panel([x + 2., y + 4., w, h], "#00000061", "");
    }
    self.c.set_line_width(if active {
      if id == "riichi" {
        6.
      } else {
        3.
      }
    } else if !id.is_empty() && self.v.pressed == id {
      2.
    } else {
      1.
    });
    self.panel_content(
      [x + offset, y + offset, w, h],
      bg,
      if selected {
        GOLD
      } else if id == "ready" {
        TEXT
      } else {
        "#89729f"
      },
      |ui| {
        if !label.is_empty() {
          ui.text(
            label,
            [x + 9., y, w - 18., h],
            font,
            if id.is_empty() { SUB } else { TEXT },
          );
        }
        content(ui);
        if busy {
          ui.button_loading_spinner(id, r);
        }
      },
    );
    self.c.set_line_width(1.);
  }
  pub(crate) fn press_offset(&self, [x, y, w, h]: Rect) -> f64 {
    if self
      .hits
      .iter()
      .any(|hit| hit.name == self.v.pressed && hit.contains(x, y) && hit.contains(x + w, y + h))
      || self.controls.borrow().iter().any(|c| {
        if c["name"] != self.v.pressed || self.v.pressed.is_empty() {
          return false;
        }
        let r = &c["rect"];
        x >= r[0].as_f64().unwrap_or(0.)
          && y >= r[1].as_f64().unwrap_or(0.)
          && x + w <= r[0].as_f64().unwrap_or(0.) + r[2].as_f64().unwrap_or(0.)
          && y + h <= r[1].as_f64().unwrap_or(0.) + r[3].as_f64().unwrap_or(0.)
      })
    {
      2.
    } else {
      0.
    }
  }
  pub fn icon(&mut self, id: &str, label: &str, file: &str, x: f64, y: f64, size: f64) {
    let title = self.tr(label);
    self.btn_content(id, "", [x, y, size, size], false, |ui| {
      ui.accessible_label(&title);
      ui.image(
        file,
        [
          x + size * 7. / 24.,
          y + size * 7. / 24.,
          size * 5. / 12.,
          size * 5. / 12.,
        ],
      );
    });
    self.hint(id, &title, [x, y, size, size]);
  }

  pub fn hud_button(&mut self, id: &str, label: &str, rect: Rect, font: f64) {
    let label = self.tr(label);
    let disabled = id.is_empty();
    self.last_button = id.into();
    let snow_start = self.snow_surfaces.borrow().len();
    self.control(id, "button", &label, rect, !disabled);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] = serde_json::json!({"hudId":id});
    }
    self.hit(id, &label, rect);
    let pressed = !disabled && self.v.pressed == id;
    let hover = !disabled && self.v.focus == id;
    let offset = if pressed { 2. } else { 0. };
    for surface in self.snow_surfaces.borrow_mut().iter_mut().skip(snow_start) {
      surface.transform(offset, offset, 1.);
    }
    let [x, y, w, h] = self.measure_rect(rect);
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    self.c.save();
    self
      .c
      .set_global_alpha(self.c.global_alpha() * if disabled { 0.5 } else { 1. });
    self
      .c
      .set_shadow_color(if pressed { "#00000029" } else { "#00000073" });
    self
      .c
      .set_shadow_blur(if pressed { 2. } else { 4. } * ratio);
    self
      .c
      .set_shadow_offset_x(if pressed { 1.5 } else { 3. } * ratio);
    self
      .c
      .set_shadow_offset_y(if pressed { 1.5 } else { 3. } * ratio);
    let thickness = if disabled { 1. } else { 2. };
    self.c.set_line_width(thickness);
    self.panel(
      [x + offset, y + offset, w, h],
      if disabled {
        "#2b2533"
      } else if pressed {
        "#261c32"
      } else if hover {
        "#50375f"
      } else {
        "#3c294a"
      },
      "",
    );
    self.c.set_shadow_color("transparent");
    self.panel(
      [x + offset, y + offset, w, h],
      "transparent",
      if disabled {
        "#51465d"
      } else if pressed || hover {
        GOLD
      } else {
        TEXT
      },
    );
    self.text(
      &label,
      [x + 16., y, w - 32., h],
      font,
      if disabled { "#aa9db8" } else { TEXT },
    );
    self.c.restore();
  }
  pub fn hud_button_at(&mut self, id: &str, label: &str, rect: Rect, font: f64) {
    // Center alignment can land between physical pixels on an odd-sized slot.
    let aligned = self.measure_rect(rect);
    let delta = [rect[0] - aligned[0], rect[1] - aligned[1]];
    let before = self.controls.borrow().len();
    let hits = self.hits.len();
    let snow_start = self.snow_surfaces.borrow().len();
    self.c.save();
    let _ = self.c.translate(delta[0], delta[1]);
    self.hud_button(id, label, aligned, font);
    self.c.restore();
    for surface in self.snow_surfaces.borrow_mut().iter_mut().skip(snow_start) {
      surface.transform(delta[0], delta[1], 1.);
    }
    for record in self.controls.borrow_mut().iter_mut().skip(before) {
      if let Some(bounds) = record["rect"].as_array_mut() {
        for axis in 0..2 {
          bounds[axis] = (bounds[axis].as_f64().unwrap_or(0.) + delta[axis]).into();
        }
      }
    }
    for hit in self.hits.iter_mut().skip(hits) {
      hit.rect[0] += delta[0];
      hit.rect[1] += delta[1];
    }
  }
}

impl Ui {
  /// A normal button with retained value metadata and a bounded progress fill.
  #[allow(clippy::too_many_arguments)]
  pub fn progress_button(
    &mut self,
    command: &str,
    name: &str,
    label: &str,
    rect: Rect,
    checked: bool,
    value: i32,
    maximum: i32,
    icon: &str,
  ) {
    self.btn_content(command, "", rect, checked, |ui| {
      ui.accessible_label(label);
      ui.tag_button(name);
      if let Some(record) = ui
        .controls
        .borrow_mut()
        .iter_mut()
        .rev()
        .find(|r| r["role"] == "button")
      {
        record["metadata"] = serde_json::json!({"value":value,"minimum":0,"maximum":maximum});
      }
      let progress = if maximum > 0 {
        value as f64 / maximum as f64
      } else {
        0.
      };
      let offset = ui.press_offset(rect);
      let fill = [
        rect[0] + 1. + offset,
        rect[1] + 1. + offset,
        (rect[2] - 2.) * progress.clamp(0., 1.),
        rect[3] - 2.,
      ];
      ui.c.save();
      ui.c.set_global_alpha(0.25);
      ui.fill(fill, GOLD);
      ui.region(&format!("{name}-fill"), "", "presentation", fill);
      ui.c.restore();
      ui.named_image(
        icon,
        &format!("{name}-icon"),
        [rect[0] + 16., rect[1] + 18., 24., 24.],
      );
      ui.text(
        label,
        [rect[0] + 48., rect[1], rect[2] - 64., rect[3]],
        20.,
        TEXT,
      );
      ui.tag(&format!("{name}-title"));
      ui.region(
        &format!("{name}-label"),
        "",
        "presentation",
        [rect[0] + 1., rect[1] + 1., rect[2] - 2., rect[3] - 2.],
      );
    });
  }
}

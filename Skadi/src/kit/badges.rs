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

//! Account counters share icon, label and surface placement.
use crate::ui::*;
impl Ui {
  pub fn counter_badge(
    &mut self,
    name: &str,
    command: Option<&str>,
    value: &str,
    label: &str,
    (source, icon_name): (&str, &str),
    [x, y, w, h]: Rect,
  ) {
    let content = |ui: &mut Self| {
      if command.is_some() {
        ui.tag(name);
        ui.accessible_label(label);
      } else {
        ui.region(name, label, "text", [x, y, w, h]);
        if let Some(record) = ui.controls.borrow_mut().last_mut() {
          record["text"] = value.into();
        }
      }
      ui.named_image(source, icon_name, [x + 18., y + 18., 36., 36.]);
      ui.left(value, [x + 72., y, w - 96., h], 30., GOLD);
      ui.tag(&format!("{name}-label"));
      if command.is_some() {
        let circle = ui.measure_rect([x + w - 24., y + h - 24., 24., 24.]);
        let cx = circle[0] + circle[2] / 2.;
        let cy = circle[1] + circle[3] / 2.;
        ui.c.save();
        ui.c.set_fill_style_str(GOLD);
        ui.c.begin_path();
        let _ = ui
          .c
          .arc(cx, cy, circle[2] / 2. - 1., 0., std::f64::consts::TAU);
        ui.c.fill();
        ui.c.set_stroke_style_str(PANEL);
        ui.c.set_line_width(2.);
        ui.c.begin_path();
        ui.c.move_to(cx - 5., cy);
        ui.c.line_to(cx + 5., cy);
        ui.c.move_to(cx, cy - 5.);
        ui.c.line_to(cx, cy + 5.);
        ui.c.stroke();
        ui.c.restore();
        ui.region(&format!("{name}-plus"), "", "img", circle);
      }
    };
    if let Some(command) = command {
      self.btn_content(command, "", [x, y, w, h], false, content);
    } else {
      self.panel_content([x, y, w, h], "#3C294A", "#89729F", content);
    }
  }
}

impl Ui {
  pub fn notification_badge(&mut self, name: &str, value: &str, rect: Rect) {
    self.count_badge(name, value, rect, "#ff3b30");
  }
  pub fn inventory_badge(&mut self, name: &str, value: &str, [x, y, w, h]: Rect) {
    let width = (self.text_width(value, 14.) + 16.).clamp(28., (w - 8.).max(28.));
    self.text_badge(
      name,
      value,
      [x + w + 4. - width, y + h - 19., width, 24.],
      "#3c294a",
      14.,
    );
  }
  fn count_badge(&mut self, name: &str, value: &str, rect: Rect, color: &str) {
    let [x, y, w, h] = self.measure_rect(rect);
    let pixel = 1280. / self.c.canvas().unwrap().width() as f64;
    let radius = h / 2. - pixel / 2.;
    self.c.save();
    self.c.begin_path();
    let _ = self.c.arc(
      x + h / 2.,
      y + h / 2.,
      radius,
      std::f64::consts::FRAC_PI_2,
      3. * std::f64::consts::FRAC_PI_2,
    );
    let _ = self.c.arc(
      x + w - h / 2.,
      y + h / 2.,
      radius,
      -std::f64::consts::FRAC_PI_2,
      std::f64::consts::FRAC_PI_2,
    );
    self.c.close_path();
    self.c.set_fill_style_str(color);
    self.c.fill();
    self.c.set_stroke_style_str("#ffffff");
    self.c.set_line_width(pixel);
    self.c.stroke();
    self.c.restore();
    self.text(value, rect, 14., TEXT);
    self.tag(name);
  }
  pub fn text_badge(&mut self, name: &str, value: &str, rect: Rect, color: &str, size: f64) {
    self.panel_content(rect, color, "#ffffff", |ui| {
      ui.text(value, rect, size, TEXT);
      ui.tag(name);
    });
  }
}

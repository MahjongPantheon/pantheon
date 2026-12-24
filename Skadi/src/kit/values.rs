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

//! Value controls use the same button input, focus and disabled policies.
use crate::ui::*;
impl Ui {
  pub fn checkbox_button(&mut self, command: &str, label: &str, rect: Rect, checked: bool) {
    self.btn(command, label, rect, checked);
    if let Some(record) = self
      .controls
      .borrow_mut()
      .iter_mut()
      .rev()
      .find(|c| c["name"] == command)
    {
      record["role"] = "checkbox".into();
      record["checked"] = checked.into();
    }
  }
}

#[derive(Clone, Copy)]
pub struct ValueRange {
  pub minimum: f64,
  pub maximum: f64,
}
impl ValueRange {
  pub fn fraction(self, value: f64) -> f64 {
    if !value.is_finite()
      || !self.minimum.is_finite()
      || !self.maximum.is_finite()
      || self.maximum <= self.minimum
    {
      0.
    } else {
      ((value - self.minimum) / (self.maximum - self.minimum)).clamp(0., 1.)
    }
  }
}
impl Ui {
  #[allow(clippy::too_many_arguments)]
  pub fn value_slider(
    &mut self,
    command: &str,
    name: &str,
    label: &str,
    rect: Rect,
    range: ValueRange,
    value: f64,
    vertical: bool,
    enabled: bool,
  ) {
    let [x, y, w, h] = rect;
    let fraction = range.fraction(value);
    self.control(command, "slider", label, rect, enabled);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["semanticName"] = name.into();
      record["value"] = value.into();
      record["min"] = range.minimum.into();
      record["max"] = range.maximum.into();
      record["metadata"] =
        serde_json::json!({"value":value,"minimum":range.minimum,"maximum":range.maximum});
    }
    if enabled {
      self.hit(command, label, rect);
    }
    if vertical {
      self.fill([x + (w - 8.) / 2., y, 8., h], "#44394d");
      self.panel(
        [x + 3., y + (1. - fraction) * (h - 16.), w - 6., 16.],
        GOLD,
        "#89729f",
      );
    } else {
      self.fill([x, y + (h - 8.) / 2., w, 8.], LINE);
      self.fill([x, y + (h - 8.) / 2., w * fraction, 8.], GOLD);
      self.fill([x - 6. + fraction * w, y + (h - 28.) / 2., 12., 28.], TEXT);
    }
  }
  pub fn pump_gauge(
    &mut self,
    name: &str,
    rect: Rect,
    range: ValueRange,
    value: f64,
    label: &str,
    maximum: bool,
  ) {
    self.panel_content(rect, "#392e44", LINE, |ui| {
      ui.fill(
        [
          rect[0] + 2.,
          rect[1] + 2.,
          (rect[2] - 4.) * if maximum { 1. } else { range.fraction(value) },
          rect[3] - 4.,
        ],
        "#d8b575",
      );
      let caption = if maximum || range.maximum > range.minimum {
        label
      } else {
        "—"
      };
      let label_width = (ui.text_width(caption, 20.) + 24.).min((rect[2] - 8.).max(0.));
      let caption_rect = [
        rect[0] + (rect[2] - label_width) / 2.,
        rect[1] + 4.,
        label_width,
        (rect[3] - 8.).max(0.),
      ];
      ui.fill(caption_rect, INSET);
      ui.text(caption, caption_rect, 20., TEXT);
      ui.region(name, label, "progressbar", rect);
    });
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["value"] = value.into();
      record["metadata"] = serde_json::json!({"value":value,"minimum":range.minimum,"maximum":range.maximum,"full":maximum});
    }
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn sliders_and_gauges_share_bounded_finite_range_values() {
    let range = ValueRange {
      minimum: 10.,
      maximum: 30.,
    };
    assert_eq!(range.fraction(0.), 0.);
    assert_eq!(range.fraction(20.), 0.5);
    assert_eq!(range.fraction(40.), 1.);
    assert_eq!(range.fraction(f64::NAN), 0.);
    assert_eq!(
      ValueRange {
        minimum: 30.,
        maximum: 10.
      }
      .fraction(20.),
      0.
    );
  }
}

impl Ui {
  pub fn radio_option(
    &mut self,
    command: &str,
    label: &str,
    rect: Rect,
    selected: bool,
    enabled: bool,
    content: impl FnOnce(&mut Self, f64),
  ) -> f64 {
    let border = if selected { 3. } else { 1. };
    self.c.set_line_width(border);
    self.control(command, "radio", label, rect, enabled);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["pressed"] = selected.into();
      record["checked"] = selected.into();
      record["border"] = border.into();
    }
    if enabled {
      self.hit(command, label, rect);
    }
    self.panel_content(rect, PANEL, if selected { GOLD } else { LINE }, |ui| {
      content(ui, border)
    });
    self.c.set_line_width(1.);
    border
  }
}

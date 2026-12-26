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

//! Joined headers and fixed-height content. The owner retains each page's state.
use crate::ui::*;
pub struct Tab<'a> {
  pub command: &'a str,
  pub name: &'a str,
  pub label: &'a str,
  pub enabled: bool,
  pub badge: Option<(&'a str, &'a str)>,
}
impl Ui {
  pub fn tabbed_panel(
    &mut self,
    name: &str,
    label: &str,
    rect: Rect,
    tabs: &[Tab<'_>],
    selected: usize,
  ) -> Rect {
    let rect = self.measure_rect(rect);
    let [x, y, w, h] = rect;
    let bottom = self.unit(y + 48.);
    self.panel_shape(
      [x, bottom, w, (y + h - bottom).max(0.)],
      PANEL,
      "#89729f",
      true,
      false,
    );
    self.region(name, label, "group", rect);
    self.groups.push(name.into());
    let width = w / tabs.len().max(1) as f64;
    for (i, tab) in tabs.iter().enumerate() {
      let active = i == selected;
      // Round shared edges once so adjacent tabs meet and fit the parent frame.
      let left = self.unit(x + i as f64 * width);
      let right = self.unit(x + (i + 1) as f64 * width);
      let top = self.unit(y + if active { 0. } else { 3. });
      let r = [left, top, right - left, bottom - top];
      self.panel_shape(
        r,
        if active { PANEL } else { INSET },
        if active { "#89729f" } else { LINE },
        false,
        true,
      );
      if active {
        let pixel = 1280. / self.c.canvas().unwrap().width() as f64;
        self.fill(
          [
            r[0] + pixel,
            bottom - pixel,
            (r[2] - 2. * pixel).max(0.),
            2. * pixel,
          ],
          PANEL,
        );
      }
      self.control(tab.command, "tab", &self.tr(tab.label), r, tab.enabled);
      self.tag(tab.name);
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["selected"] = active.into();
      }
      if tab.enabled {
        self.hit(tab.command, &self.tr(tab.label), r);
      }
      let label = self.tr(tab.label);
      let color = if active { GOLD } else { TEXT };
      if let Some((name, value)) = tab.badge {
        let label_width = self.text_width(&label, 16.).min((r[2] - 56.).max(0.));
        let left = r[0] + (r[2] - label_width - 32.) / 2.;
        self.text(&label, [left, r[1], label_width, r[3]], 16., color);
        self.tag(&format!("{}-label", tab.name));
        self.notification_badge(
          name,
          value,
          [left + label_width + 8., r[1] + (r[3] - 24.) / 2., 24., 24.],
        );
      } else {
        self.text(&label, r, 16., color);
        self.tag(&format!("{}-label", tab.name));
      }
    }
    self.groups.pop();
    [x + 16., y + 64., (w - 32.).max(0.), (h - 80.).max(0.)]
  }
}

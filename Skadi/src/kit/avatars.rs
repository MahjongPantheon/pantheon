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

//! Avatar card with independent preview and selection targets.
use crate::ui::*;
impl Ui {
  #[allow(clippy::too_many_arguments)]
  pub fn selectable_avatar(
    &mut self,
    preview_command: &str,
    select_command: &str,
    preview_label: &str,
    select_label: &str,
    source: &str,
    selected: bool,
    enabled: bool,
    rect: Rect,
    content: impl FnOnce(&mut Self),
  ) {
    let [x, y, _, _] = rect;
    self.btn(preview_command, "", rect, false);
    self.accessible_label(preview_label);
    let offset = self.press_offset(rect);
    let paint = [rect[0] + offset, rect[1] + offset, rect[2], rect[3]];
    self.c.set_line_width(if selected { 2. } else { 1. });
    self.panel_content(
      paint,
      INSET,
      if selected { GOLD } else { "#89729f" },
      |ui| {
        ui.c.set_line_width(1.);
        ui.image(source, rect);
        content(ui);
        let check = [x + 64., y, 48., 48.];
        ui.region(select_command, select_label, "button", check);
        if let Some(record) = ui.controls.borrow_mut().last_mut() {
          record["pressed"] = (selected).into();
          record["enabled"] = (enabled).into();
        }
        if enabled {
          ui.hit(select_command, select_label, check);
        }
        ui.panel(
          [x + 80. + offset, y + 8. + offset, 22., 22.],
          if selected { GOLD } else { PANEL },
          "#89729f",
        );
        if selected {
          ui.text("✓", [x + 80., y + 8., 22., 22.], 16., INSET);
        }
      },
    );
    self.c.set_line_width(1.);
  }
}

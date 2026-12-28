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

//! Shared native popups; no application state or networking.
use crate::ui::*;

impl Ui {
  pub fn side_popup(&mut self, rows: &[(String, String, String, bool)], expand_label: &str) {
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    let width = self.v.sidebar_width();
    let top = self.unit(348.);
    let height = self.unit(rows.len() as f64 * 54.);
    let tab_height = (rows.len() as f64 / 2. * 54.).min(96.);
    let tab_top = top + self.unit((rows.len() as f64 * 54. - tab_height) / 2.);
    let stroke = (1.0_f64).max(ratio) / ratio;
    let half = stroke / 2.;
    let edge = self.unit(width) - half;
    let right = edge + 32.;
    let bottom = top + height - half;
    let cut = 8.0_f64;
    let shoulder = cut.min(tab_top - top);
    let outline = [
      [0., top + half],
      [edge - shoulder, top + half],
      [edge, top + half + shoulder],
      [edge, tab_top + half],
      [right - cut, tab_top + half],
      [right, tab_top + half + cut],
      [right, tab_top + self.unit(tab_height) - half - cut],
      [right - cut, tab_top + self.unit(tab_height) - half],
      [edge, tab_top + self.unit(tab_height) - half],
      [edge, bottom - shoulder],
      [edge - shoulder, bottom],
      [0., bottom],
    ];
    self.c.save();
    self.c.set_shadow_color("#00000073");
    self.c.set_shadow_blur(4. * ratio);
    self.c.set_shadow_offset_x(3. * ratio);
    self.c.set_shadow_offset_y(3. * ratio);
    self.poly(&outline, "#3C294A", "");
    self.c.restore();
    self.c.save();
    self.c.begin_path();
    for [x, y] in outline {
      self.c.line_to(x, y);
    }
    self.c.close_path();
    self.c.clip();
    for (i, (id, long, icon, checked)) in rows.iter().enumerate() {
      let rect = [
        0.,
        top + self.unit(i as f64 * 54.),
        self.unit(width),
        self.unit(54.),
      ];
      self.control(
        id,
        "button",
        long,
        rect,
        !self.input_blocked && !id.is_empty(),
      );
      if let Some(c) = self.controls.borrow_mut().last_mut() {
        c["metadata"] = serde_json::json!({"hudId":id});
        c["pressed"] = (*checked).into();
        c["border"] = 0.into();
      }
      self.hit(id, long, rect);
      if width < 240. {
        self.hint(id, long, rect);
      }
      let background = if *checked {
        "#51412F"
      } else if self.v.pressed == *id {
        "#261C32"
      } else if self.v.focus == *id {
        "#50375F"
      } else {
        "#3C294A"
      };
      self.fill(rect, background);
      self.named_image(
        icon,
        &format!("{}-icon", id.replace("auto:", "hud-auto-")),
        [16., rect[1] + self.unit(11.), 32., 32.],
      );
      let opacity = ((width - 64.) / (312. - 64.) - 0.3) / 0.4;
      self.c.save();
      self
        .c
        .set_global_alpha(self.c.global_alpha() * opacity.clamp(0., 1.));
      self.text(
        long,
        [64., rect[1], 236., rect[3]],
        20.,
        if id.is_empty() {
          SUB
        } else if *checked {
          GOLD
        } else {
          TEXT
        },
      );
      self.tag(&format!("{}-long", id.replace("auto:", "hud-auto-")));
      self.c.restore();
    }
    let tab = [self.unit(width), tab_top, 48., self.unit(tab_height)];
    self.control("expand", "button", expand_label, tab, true);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["border"] = 0.into();
      record["expanded"] = self.v.expanded.into();
      record["metadata"] = serde_json::json!({"hudId":"auto-expand"});
    }
    self.hit("expand", expand_label, tab);
    self.hint("expand", expand_label, tab);
    self.named_image(
      if self.v.expanded {
        "replay/previous.svg"
      } else {
        "replay/next.svg"
      },
      "sidebar-chevron",
      [
        self.unit(width) + self.unit(6.),
        tab_top + self.unit((tab_height - 20.) / 2.),
        20.,
        20.,
      ],
    );
    self.c.restore();
    self.c.set_line_width(stroke);
    self.c.set_stroke_style_str("#89729F");
    self.c.begin_path();
    for [x, y] in outline {
      self.c.line_to(x, y);
    }
    self.c.close_path();
    self.c.move_to(edge, tab_top + half);
    self.c.line_to(edge, tab_top + self.unit(tab_height) - half);
    for i in 1..rows.len() {
      let y = top + self.unit(i as f64 * 54.) + half;
      self.c.move_to(0., y);
      self.c.line_to(edge, y);
    }
    self.c.stroke();
    self.c.set_line_width(1.);
  }
}

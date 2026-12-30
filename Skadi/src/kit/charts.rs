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

//! Reusable native statistics graphics.
use crate::ui::*;
impl Ui {
  pub fn pie_chart(&mut self, name: &str, title: &str, r: Rect, items: &[(String, i32)]) {
    let total: i32 = items.iter().map(|(_, n)| (*n).max(0)).sum();
    let colors = ["#D4A968", "#9FC9AC", "#BDA3D3", "#E8A1AC"];
    let mut angle = -std::f64::consts::FRAC_PI_2;
    self.region(name, title, "img", r);
    self.groups.push(name.into());
    self.c.save();
    self.c.set_fill_style_str("#392e44");
    self.c.begin_path();
    let _ = self
      .c
      .arc(r[0] + 80., r[1] + 88., 79., 0., std::f64::consts::TAU);
    self.c.fill();
    for (i, (label, count)) in items.iter().enumerate() {
      let fraction = if total > 0 {
        (*count).max(0) as f64 / total as f64
      } else {
        0.
      };
      let end = angle + fraction * std::f64::consts::TAU;
      if fraction > 0. {
        self.c.begin_path();
        self.c.move_to(r[0] + 80., r[1] + 88.);
        let _ = self.c.arc(r[0] + 80., r[1] + 88., 79., angle, end);
        self.c.close_path();
        self.c.set_fill_style_str(colors[i % colors.len()]);
        self.c.fill();
        self.c.set_stroke_style_str(PANEL);
        self.c.set_line_width(2.);
        self.c.stroke();
      }
      angle = end;
      let top = ((176. - items.len() as f64 * 40.) / 2.).max(0.) + i as f64 * 40.;
      self.fill(
        [r[0] + 180., r[1] + top + 8., 16., 16.],
        colors[i % colors.len()],
      );
      let percentage = if (fraction * 100. - (fraction * 100.).round()).abs() < 1e-8 {
        format!("{:.0}", fraction * 100.)
      } else {
        format!("{:.1}", fraction * 100.)
      };
      self.left(
        &format!("{label}: {count} ({percentage}%)"),
        [r[0] + 208., r[1] + top, (r[2] - 208.).max(0.), 32.],
        16.,
        TEXT,
      );
      self.tag(&format!("{name}-legend-{i}"));
    }
    self.c.restore();
    if total == 0 {
      self.text(
        &self.tr("No wins yet"),
        [r[0], r[1] + 68., 160., 40.],
        16.,
        SUB,
      );
    }
    self.groups.pop();
  }
}

impl Ui {
  pub fn placement_graph(
    &mut self,
    name: &str,
    caption: &str,
    axis_name: &str,
    r: Rect,
    samples: &[i32],
  ) {
    self.region(name, caption, "img", r);
    self.c.save();
    self.c.set_line_width(1.);
    self.c.set_stroke_style_str(LINE);
    for i in 0..4 {
      let py = r[1] + i as f64 * r[3] / 3.;
      self.c.begin_path();
      self.c.move_to(r[0], py);
      self.c.line_to(r[0] + r[2], py);
      self.c.stroke();
      self.left(
        &(i + 1).to_string(),
        [r[0] - 40., py - 11., 28., 28.],
        18.,
        TEXT,
      );
      self.tag(&format!("{axis_name}-{}", i + 1));
    }
    self.c.set_line_width(3.);
    self.c.set_stroke_style_str(GOLD);
    self.c.begin_path();
    for (i, p) in samples.iter().enumerate() {
      let px = r[0]
        + if samples.len() > 1 {
          i as f64 / (samples.len() - 1) as f64 * r[2]
        } else {
          r[2] / 2.
        };
      let py = r[1] + (*p - 1).clamp(0, 3) as f64 * r[3] / 3.;
      if i == 0 {
        self.c.move_to(px, py);
      } else {
        self.c.line_to(px, py);
      }
    }
    self.c.stroke();
    if samples.len() == 1 {
      self.c.begin_path();
      let _ = self.c.arc(
        r[0] + r[2] / 2.,
        r[1] + (samples[0] - 1).clamp(0, 3) as f64 * r[3] / 3.,
        5.,
        0.,
        std::f64::consts::TAU,
      );
      self.c.set_fill_style_str(GOLD);
      self.c.fill();
    }
    self.c.restore();
  }
}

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

//! The four Skadi settlement cards share routed, tapered payment ribbons.
use serde::{Deserialize, Serialize};
use web_sys::CanvasRenderingContext2d as C;
pub type Point = [f64; 2];
pub const ACCENT: &str = "#D8B575";
const HEAD: f64 = 34.;
const HALF: f64 = 30.;
const END: f64 = 12.;
const CENTER: Point = [640., 370.];
#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Card {
  pub x: f64,
  pub y: f64,
  pub width: f64,
  pub height: f64,
}
pub fn cards() -> [Card; 4] {
  [[470., 480.], [880., 275.], [470., 70.], [60., 275.]].map(|[x, y]| Card {
    x,
    y,
    width: 340.,
    height: 190.,
  })
}
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Body {
  pub route: Vec<Point>,
  pub points: Vec<Point>,
  pub source_join: Point,
  pub outline: Vec<Point>,
}
#[derive(Serialize, Deserialize)]
pub struct Arrows {
  pub tip: Point,
  pub join: Point,
  pub head: Vec<Point>,
  pub bodies: Vec<Body>,
}
fn add(a: Point, b: Point, t: f64) -> Point {
  [a[0] + b[0] * t, a[1] + b[1] * t]
}
fn perpendicular([x, y]: Point) -> Point {
  [-y, x]
}
fn distance(a: Point, b: Point) -> f64 {
  (a[0] - b[0]).hypot(a[1] - b[1])
}
fn unit([x, y]: Point) -> Point {
  let length = x.hypot(y);
  if length > 0. {
    [x / length, y / length]
  } else {
    [0.; 2]
  }
}
fn center(c: Card) -> Point {
  [c.x + c.width / 2., c.y + c.height / 2.]
}
fn between(a: Point, b: Point, t: f64) -> Point {
  add(a, add(b, a, -1.), t)
}
fn anchor(c: Card) -> Point {
  let direction = unit(add(CENTER, center(c), -1.));
  let edge = (c.width / 2. / direction[0].abs().max(0.001))
    .min(c.height / 2. / direction[1].abs().max(0.001));
  add(center(c), direction, edge + 12.)
}
fn straight(a: Point, b: Point) -> Vec<Point> {
  let steps = (distance(a, b) / 3.).ceil().max(1.) as usize;
  (0..=steps)
    .map(|i| between(a, b, i as f64 / steps as f64))
    .collect()
}
fn route(from: Card, to: Card) -> Vec<Point> {
  let incoming = unit(add(CENTER, center(from), -1.));
  let outgoing = unit(add(center(to), CENTER, -1.));
  let turn = incoming[0] * outgoing[1] - incoming[1] * outgoing[0];
  if turn == 0. {
    let start = anchor(from);
    let tip = anchor(to);
    let reverse = incoming[0] < 0. || incoming[1] < 0.;
    let (first, last) = if reverse { (tip, start) } else { (start, tip) };
    let direction = unit(add(last, first, -1.));
    let source = add(first, direction, HEAD);
    let destination = add(last, direction, -HEAD);
    let mut points = straight(first, source);
    points.extend(straight(source, destination).into_iter().skip(1));
    points.extend(straight(destination, last).into_iter().skip(1));
    if reverse {
      points.reverse();
    }
    return points;
  }
  let reverse = incoming[1] != 0.;
  let (side, vertical) = if reverse { (to, from) } else { (from, to) };
  let start = anchor(side);
  let tip = anchor(vertical);
  let source = add(start, unit(add(CENTER, center(side), -1.)), HEAD);
  let join = add(tip, unit(add(center(vertical), CENTER, -1.)), -HEAD);
  let corner = [join[0], source[1]];
  let first = between(source, corner, 0.6);
  let second = between(join, corner, 0.8);
  let steps = ((distance(source, corner) + distance(corner, join)) / 3.).ceil() as usize;
  let mut points = straight(start, source);
  points.extend((1..=steps).map(|i| {
    let t = i as f64 / steps as f64;
    between(
      between(between(source, first, t), between(first, second, t), t),
      between(between(first, second, t), between(second, join, t), t),
      t,
    )
  }));
  points.extend(straight(join, tip).into_iter().skip(1));
  if reverse {
    points.reverse();
  }
  points
}
fn trim_head(route: &[Point]) -> Vec<Point> {
  let mut remaining = HEAD;
  for index in (1..route.len()).rev() {
    let length = distance(route[index], route[index - 1]);
    if remaining <= length {
      let end = between(route[index], route[index - 1], remaining / length);
      let mut points = route[..index].to_vec();
      if distance(end, route[index - 1]) > 0.000001 {
        points.push(end);
      }
      return points;
    }
    remaining -= length;
  }
  route[..2].to_vec()
}
fn tapered(points: &[Point]) -> Vec<Point> {
  let mut length = 0.;
  let along: Vec<_> = points
    .iter()
    .enumerate()
    .map(|(i, &point)| {
      if i > 0 {
        length += distance(points[i - 1], point);
      }
      length
    })
    .collect();
  let mut left = vec![];
  let mut right = vec![];
  for (i, &point) in points.iter().enumerate() {
    let tangent = unit(add(
      points[(i + 1).min(points.len() - 1)],
      points[i.saturating_sub(1)],
      -1.,
    ));
    let normal = perpendicular(tangent);
    let half = HALF - (HALF - END) * along[i] / length;
    left.push(add(point, normal, half));
    right.push(add(point, normal, -half));
  }
  left.extend(right.into_iter().rev());
  left
}
pub fn arrows(from: &[Card], to: Card) -> Arrows {
  let tip = anchor(to);
  let direction = unit(add(center(to), CENTER, -1.));
  let normal = perpendicular(direction);
  let join = add(tip, direction, -HEAD);
  let bodies = from
    .iter()
    .copied()
    .filter(|&card| distance(center(card), center(to)) > 0.)
    .map(|card| {
      let route = route(card, to);
      let mut points = trim_head(&route);
      *points.last_mut().unwrap() = join;
      let source_join = add(anchor(card), unit(add(CENTER, center(card), -1.)), HEAD);
      let outline = tapered(&points);
      Body {
        route,
        points,
        source_join,
        outline,
      }
    })
    .collect();
  Arrows {
    tip,
    join,
    head: vec![tip, add(join, normal, -HALF), add(join, normal, HALF)],
    bodies,
  }
}
fn path(paint: &C, points: &[Point]) {
  paint.move_to(points[0][0], points[0][1]);
  for p in &points[1..] {
    paint.line_to(p[0], p[1]);
  }
  paint.close_path();
}
pub fn draw(paint: &C, geometry: &Arrows) {
  if geometry.bodies.is_empty() {
    return;
  }
  paint.save();
  let _ = paint.set_global_composite_operation("lighten");
  for body in &geometry.bodies {
    let start = body.points[0];
    let g = paint.create_linear_gradient(start[0], start[1], geometry.join[0], geometry.join[1]);
    for (stop, color) in [
      (0., ACCENT),
      (0.25, ACCENT),
      (0.75, crate::ui::GOLD),
      (1., crate::ui::GOLD),
    ] {
      let _ = g.add_color_stop(stop, color);
    }
    paint.set_fill_style_canvas_gradient(&g);
    paint.begin_path();
    path(paint, &body.outline);
    paint.fill();
  }
  paint.set_fill_style_str(crate::ui::GOLD);
  paint.begin_path();
  path(paint, &geometry.head);
  paint.fill();
  paint.restore();
}

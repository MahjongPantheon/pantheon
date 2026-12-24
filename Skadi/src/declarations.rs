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

//! Prepare a clipped portrait once per seat. During playback only the position and opacity change.
use crate::{
  assets::{surface, Assets},
  model::Data,
};
use web_sys::HtmlCanvasElement;

pub const LAYOUT: [[f32; 4]; 4] = [
  [343.2, 312.16, 0., 1.],
  [756., 200., 1., 0.],
  [420., 0., 0., -1.],
  [-7.76, 215.36, -1., 0.],
];
pub const PLAIN: [[f32; 2]; 4] = [[510., 648.], [1000., 336.], [510., 20.], [20., 336.]];
const OUTLINES: [[[f64; 2]; 4]; 4] = [
  [[0.3, 0.04], [1., 0.], [0.72, 1.], [0., 0.94]],
  [[0., 0.], [1., 0.2], [1., 1.], [0.22, 0.76]],
  [[0.3, 0.], [1., 0.], [0.72, 0.9], [0., 1.]],
  [[0., 0.2], [1., 0.], [0.78, 0.76], [0., 1.]],
];
pub const TITLES: [&str; 7] = ["pon", "chi", "kan", "riichi", "ron", "tsumo", "draw"];

pub fn settings<'a>(a: &'a Assets, id: &str, side: usize) -> &'a serde_json::Value {
  &a.data["declarations"][id][["self", "right", "opposite", "left"][side]]
}

pub fn mirrored(a: &Assets, id: &str, side: usize) -> bool {
  settings(a, id, side)["mirrored"].yes()
}

pub fn prepare(
  a: &mut Assets,
  id: &str,
  side: usize,
  density: f64,
  maximum: f64,
) -> Option<(HtmlCanvasElement, [f32; 2], serde_json::Value)> {
  let settings = settings(a, id, side);
  let value = |k: &str| {
    settings[k]
      .as_f64()
      .unwrap_or(if k == "scale" { 1. } else { 0. })
  };
  let title = [value("titleOffsetX") as f32, value("titleOffsetY") as f32];
  let logical_h = if side == 0 { 338.1 } else { 320. };
  let h = logical_h;
  let w = if side % 2 == 1 { 460. } else { 440. };
  let outline = OUTLINES[side];
  let [x, y] = outline[2];
  let inset = outline.map(|[u, v]| [x + (u - x) * 0.8, y + (v - y) * 0.8]);
  let center = w
    * (inset.iter().map(|p| p[0]).fold(f64::INFINITY, f64::min)
      + inset.iter().map(|p| p[0]).fold(f64::NEG_INFINITY, f64::max))
    * 0.5;
  let cx = center + value("offsetX");
  let top = value("offsetY");
  let height = 843.75 * value("scale");
  let flip = mirrored(a, id, side);
  let img = a.image(&format!("characters/{id}.avif"))?;
  let width = height * img.natural_width() as f64 / img.natural_height() as f64;
  let padding = 112_f64
    .max(
      (if side == 3 {
        cx + width / 2. - w
      } else {
        width / 2. - cx
      }) + 65.,
    )
    .max(-top + 65.)
    .max(-title[0] as f64 + 16.)
    .max(title[0] as f64 + 260. - w + 16.)
    .max(-title[1] as f64 + 16.)
    .max(title[1] as f64 + 96. - h + 16.)
    .ceil();
  let logical = [w + 2. * padding, h + 2. * padding];
  let scale = (density * 2.)
    .clamp(2., 4.)
    .min(maximum / logical[0].max(logical[1]));
  let unit = |v: f64| (v * scale).ceil() / scale;
  let h = unit(h);
  let c = surface(
    (logical[0] * scale).ceil() as u32,
    (logical[1] * scale).ceil() as u32,
  );
  c.scale(scale, scale).ok()?;
  c.translate(padding, padding).ok()?;
  let polygon = |points: [[f64; 2]; 4], padding: f64| {
    c.begin_path();
    for [u, v] in points {
      c.line_to(
        padding + u * (w - 2. * padding),
        padding + v * (h - 2. * padding),
      );
    }
    c.close_path();
  };
  polygon(inset, 1.);
  c.set_fill_style_str("rgba(16,13,24,0.5)");
  c.set_shadow_color("rgba(0,0,0,1)");
  c.set_shadow_blur(30. * scale);
  c.set_shadow_offset_x(5. * scale);
  c.set_shadow_offset_y(5. * scale);
  c.fill();
  c.set_stroke_style_str("#ddd");
  c.set_line_width(2.);
  c.stroke();
  let [u, v] = outline[1];
  let [l, b] = outline[3];
  let top_limit = -(padding / h).max(1.);
  let left_limit = -(padding / w).max(1.);
  let right_limit = (1. + padding / w).max(2.);
  let mask = if side == 3 {
    let [u, v] = inset[0];
    let [l, b] = inset[3];
    [
      [u + (u - l) * (v - top_limit) / (b - v), top_limit],
      [right_limit, top_limit],
      [right_limit, b + (right_limit - l) * (y - b) / (x - l)],
      [l, b],
    ]
  } else {
    [
      [left_limit, top_limit],
      [u + (u - x) * (v - top_limit) / (y - v), top_limit],
      [x, y],
      [left_limit, y + (left_limit - x) * (b - y) / (l - x)],
    ]
  };
  c.save();
  polygon(mask, 3.);
  c.clip();
  let image_center = unit(3.) + unit(w - 6.) / 2. + unit(cx - w / 2.);
  let image_top = unit(3.) + unit(top - 3.);
  let image_width = unit(width);
  let image_height = unit(height);
  let fitted =
    (image_width / img.natural_width() as f64).min(image_height / img.natural_height() as f64);
  let drawn_width = img.natural_width() as f64 * fitted;
  let drawn_height = img.natural_height() as f64 * fitted;
  c.translate(image_center, image_top).ok()?;
  if flip {
    c.scale(-1., 1.).ok()?;
  }
  c.draw_image_with_html_image_element_and_dw_and_dh(
    img,
    -drawn_width / 2.,
    (image_height - drawn_height) / 2.,
    drawn_width,
    drawn_height,
  )
  .ok()?;
  c.restore();
  brush(&c, &inset, w, h, side, scale);
  Some((
    c.canvas()?,
    title,
    serde_json::json!({"character":id,"image":[cx-w/2.,top-3.,width,height],"mirror":if flip{-1}else{1},"window":[3.,3.,w-6.,h-6.],"root":[padding,padding,w,h],"title":title,"rect":[-padding,-padding,logical[0],logical[1]],"scale":scale,"portraitCenterX":cx,"popupCenterX":center}),
  ))
}

pub fn border(side: usize, x: f32, y: f32) -> [f32; 4] {
  let w = if side % 2 == 1 { 460. } else { 440. };
  let logical_h = if side == 0 { 338.1 } else { 320. };
  let h = logical_h;
  let [cx, cy] = OUTLINES[side][2];
  let points = OUTLINES[side].map(|[u, v]| {
    [
      (cx + (u - cx) * 0.8) as f32 * w + x,
      (cy + (v - cy) * 0.8) as f32 * h + y,
    ]
  });
  [
    points.iter().map(|p| p[0]).fold(f32::INFINITY, f32::min),
    points.iter().map(|p| p[1]).fold(f32::INFINITY, f32::min),
    points
      .iter()
      .map(|p| p[0])
      .fold(f32::NEG_INFINITY, f32::max),
    points
      .iter()
      .map(|p| p[1])
      .fold(f32::NEG_INFINITY, f32::max),
  ]
}

pub fn corners(side: usize, x: f32, y: f32) -> [[f32; 2]; 4] {
  let w = if side % 2 == 1 { 460. } else { 440. };
  let logical_h = if side == 0 { 338.1 } else { 320. };
  let h = logical_h;
  let [cx, cy] = OUTLINES[side][2];
  OUTLINES[side].map(|[u, v]| {
    [
      x + 1. + (cx + (u - cx) * 0.8) as f32 * (w - 2.),
      y + 1. + (cy + (v - cy) * 0.8) as f32 * (h - 2.),
    ]
  })
}

fn brush(
  c: &web_sys::CanvasRenderingContext2d,
  outline: &[[f64; 2]; 4],
  w: f64,
  h: f64,
  side: usize,
  scale: f64,
) {
  const POINTS: &[[f64; 2]] = &[
    [0.14, 0.045],
    [0.18, 0.06],
    [0.24, 0.055],
    [0.31, 0.065],
    [0.37, 0.055],
    [0.43, 0.06],
    [0.5, 0.055],
    [0.57, 0.035],
    [0.6, 0.025],
    [0.63, 0.055],
    [0.69, 0.055],
    [0.75, 0.07],
    [0.81, 0.075],
    [0.86, 0.09],
    [0.9, 0.105],
    [0.93, 0.13],
    [0.944, 0.155],
    [0.97, 0.17],
    [0.974, 0.19],
    [1., 0.205],
    [0.984, 0.225],
    [0.993, 0.245],
    [0.974, 0.275],
    [0.98, 0.3],
    [0.96, 0.34],
    [0.969, 0.365],
    [0.946, 0.4],
    [0.957, 0.425],
    [0.938, 0.46],
    [0.946, 0.49],
    [0.921, 0.535],
    [0.93, 0.56],
    [0.907, 0.59],
    [0.914, 0.63],
    [0.894, 0.655],
    [0.903, 0.68],
    [0.882, 0.72],
    [0.89, 0.735],
    [0.867, 0.77],
    [0.877, 0.8],
    [0.853, 0.825],
    [0.86, 0.855],
    [0.841, 0.89],
    [0.852, 0.91],
    [0.822, 0.94],
    [0.786, 0.94],
    [0.75, 0.925],
    [0.7, 0.935],
    [0.65, 0.94],
    [0.59, 0.955],
    [0.52, 0.955],
    [0.46, 0.97],
    [0.39, 0.975],
    [0.32, 0.99],
    [0.25, 1.],
    [0.19, 0.99],
    [0.14, 0.975],
    [0.105, 0.955],
    [0.09, 0.925],
    [0.095, 0.9],
    [0.062, 0.89],
    [0.071, 0.865],
    [0.044, 0.845],
    [0.034, 0.815],
    [0.058, 0.795],
    [0.039, 0.77],
    [0.076, 0.745],
    [0.065, 0.72],
    [0.052, 0.705],
    [0.057, 0.68],
    [0.022, 0.655],
    [0., 0.61],
    [0.028, 0.62],
    [0.076, 0.64],
    [0.064, 0.61],
    [0.083, 0.585],
    [0.074, 0.55],
    [0.091, 0.525],
    [0.079, 0.495],
    [0.103, 0.47],
    [0.094, 0.43],
    [0.112, 0.415],
    [0.106, 0.38],
    [0.122, 0.355],
    [0.114, 0.325],
    [0.132, 0.295],
    [0.12, 0.27],
    [0.135, 0.245],
    [0.127, 0.22],
    [0.145, 0.195],
    [0.137, 0.165],
    [0.15, 0.135],
    [0.145, 0.105],
    [0.16, 0.08],
    [0.14, 0.075],
  ];
  let start = [1. + outline[3][0] * (w - 2.), 1. + outline[3][1] * (h - 2.)];
  let end = [1. + outline[2][0] * (w - 2.), 1. + outline[2][1] * (h - 2.)];
  let dx = end[0] - start[0];
  let dy = end[1] - start[1];
  let length = dx.hypot(dy);
  let [ratio, height, along, normal] = [
    [1.22, 30., -0.125, -1.],
    [1.47, 36., -0.205, 6.],
    [1.25, 32., -0.025, 1.5],
    [1.55, 38., 0.18, 0.],
  ][side];
  let width = length * ratio;
  let angle = dy.atan2(dx);
  let center = [
    (start[0] + end[0]) / 2. + angle.cos() * length * along - angle.sin() * normal,
    (start[1] + end[1]) / 2. + angle.sin() * length * along + angle.cos() * normal,
  ];
  let unit = |v: f64| (v * scale).ceil() / scale;
  let left = unit(center[0] - width / 2.);
  let top = unit(center[1] - height / 2.);
  let dw = unit(width);
  let dh = unit(height);
  let cap = (width / 2.).min(height * 4.25 * 0.18);
  let body = width - 2. * cap;
  c.save();
  let _ = c.translate(left + dw / 2., top + dh / 2.);
  let _ = c.rotate(angle);
  c.begin_path();
  for &[x, y] in POINTS {
    let x = if x < 0.18 {
      x / 0.18 * cap
    } else if x > 0.82 {
      width - (1. - x) / 0.18 * cap
    } else {
      cap + (x - 0.18) / 0.64 * body
    } / width;
    c.line_to(
      (if side == 1 { 1. - x } else { x } - 0.5) * dw,
      (y - 0.5) * dh,
    );
  }
  c.close_path();
  c.set_fill_style_str(crate::ui::PANEL);
  c.set_shadow_color("rgba(0,0,0,1)");
  c.set_shadow_blur(30. * scale);
  c.set_shadow_offset_x(5. * scale);
  c.set_shadow_offset_y(5. * scale);
  c.fill();
  c.restore();
}

/// Supersampled title artwork and its shadow are prepared once, before playback.
pub fn prepare_title(image: &web_sys::HtmlImageElement, density: f64) -> HtmlCanvasElement {
  let scale = (density * 2.).clamp(2., 4.);
  let c = surface((308. * scale).ceil() as u32, (144. * scale).ceil() as u32);
  let _ = c.scale(scale, scale);
  let aspect = image.natural_width() as f64 / image.natural_height() as f64;
  let width = 260_f64.min(96. * aspect);
  let height = width / aspect;
  c.set_shadow_color("black");
  c.set_shadow_blur(7.);
  c.set_shadow_offset_x(4. * scale);
  c.set_shadow_offset_y(4. * scale);
  let _ = c.draw_image_with_html_image_element_and_dw_and_dh(
    image,
    24. + (260. - width) / 2.,
    24. + (96. - height) / 2.,
    width,
    height,
  );
  c.canvas().unwrap()
}

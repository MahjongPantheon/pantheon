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

//! Static triangles from Skadi's authored GLBs. Only their used accessor types
//! and rigid node transforms are supported. No skins, animations or scene engine.
use crate::{math::*, model::Data};
use serde_json::Value as V;
pub struct MeshData {
  pub vertices: Vec<f32>,
}
#[derive(Clone)]
pub struct PreparedMesh {
  pub vertices: Vec<f32>,
  pub transform: Mat4,
}
impl PreparedMesh {
  pub fn from_glb(bytes: &[u8], name: &str) -> Self {
    let classic = name == "riichiStick";
    let mut mesh = MeshData::glb(bytes, name == "tile" || name == "tile-rounded" || classic);
    if name == "tile-rounded" {
      // Restore the authored rounded shell, fitting the current shared bounds.
      // Layout, contact, picking and animation keep one set of physical dimensions.
      let scale = [
        crate::tile::LENGTH / 4.8,
        crate::tile::THICKNESS / 2.4,
        crate::tile::WIDTH / 3.6,
      ];
      for v in mesh.vertices.as_chunks_mut::<13>().0 {
        for axis in 0..3 {
          v[axis] *= scale[axis];
        }
        let normal = norm([v[3] / scale[0], v[4] / scale[1], v[5] / scale[2]]);
        v[3..6].copy_from_slice(&normal);
        v[10] = v[0] / crate::tile::LENGTH + 0.5;
        v[11] = v[2] / crate::tile::WIDTH + 0.5;
      }
    }
    let transform = if classic {
      MeshData::classic_stick_transform(bytes)
    } else {
      ID
    };
    if classic || name.starts_with("cosmetic-") {
      for v in mesh.vertices.as_chunks_mut::<13>().0 {
        if classic {
          let base = v[12] < 0.5;
          v[6..10].copy_from_slice(if base {
            &[0.961, 0.937, 0.898, 1.]
          } else {
            &[0.737, 0.271, 0.345, 1.]
          });
        } else {
          for channel in &mut v[6..9] {
            *channel = channel.powf(1. / 2.2);
          }
        }
      }
    }
    Self {
      vertices: mesh.vertices,
      transform,
    }
  }
}
impl MeshData {
  pub fn glb(bytes: &[u8], tile: bool) -> Self {
    let end = 20 + u32::from_le_bytes(bytes[12..16].try_into().unwrap()) as usize;
    let j: V = serde_json::from_slice(&bytes[20..end]).unwrap();
    let bin = &bytes[end + 8..];
    let read = |id: &V, index: usize, width: usize| -> Vec<f32> {
      let a = &j["accessors"][id.n() as usize];
      let b = &j["bufferViews"][a["bufferView"].n() as usize];
      let kind = a["componentType"].n();
      let size = match kind {
        5120 | 5121 => 1,
        5122 | 5123 => 2,
        _ => 4,
      };
      let start = b["byteOffset"].n() as usize
        + a["byteOffset"].n() as usize
        + index * b["byteStride"].as_u64().unwrap_or((size * width) as u64) as usize;
      (0..width)
        .map(|i| {
          let data = &bin[start + i * size..];
          let v = match kind {
            5120 => data[0] as i8 as f32,
            5121 => data[0] as f32,
            5122 => i16::from_le_bytes(data[..2].try_into().unwrap()) as f32,
            5123 => u16::from_le_bytes(data[..2].try_into().unwrap()) as f32,
            5125 => u32::from_le_bytes(data[..4].try_into().unwrap()) as f32,
            5126 => f32::from_le_bytes(data[..4].try_into().unwrap()),
            _ => panic!("Unsupported Skadi GLB accessor"),
          };
          if a["normalized"].yes() {
            match kind {
              5120 => (v / 127.).max(-1.),
              5121 => v / 255.,
              5122 => (v / 32767.).max(-1.),
              5123 => v / 65535.,
              _ => v,
            }
          } else {
            v
          }
        })
        .collect()
    };
    let mut vertices = vec![];
    fn walk(
      j: &V,
      node: usize,
      parent: Mat4,
      read: &impl Fn(&V, usize, usize) -> Vec<f32>,
      out: &mut Vec<f32>,
      tile: bool,
    ) {
      let n = &j["nodes"][node];
      let arr = |key: &str, default: &[f32]| -> Vec<f32> {
        default
          .iter()
          .enumerate()
          .map(|(i, &d)| n[key][i].as_f64().unwrap_or(d as f64) as f32)
          .collect()
      };
      let mat = if tile {
        ID
      } else {
        mul(
          parent,
          mul(
            mul(
              translation(arr("translation", &[0.; 3]).try_into().unwrap()),
              quaternion(arr("rotation", &[0., 0., 0., 1.]).try_into().unwrap()),
            ),
            scaling(arr("scale", &[1.; 3]).try_into().unwrap()),
          ),
        )
      };
      if let Some(idx) = n["mesh"].as_u64() {
        for (part, p) in j["meshes"][idx as usize]["primitives"]
          .list()
          .iter()
          .enumerate()
        {
          let material = &j["materials"][p["material"].n() as usize];
          let color = material["pbrMetallicRoughness"]["baseColorFactor"].list();
          let indexed = p["indices"].is_number();
          let accessor = if indexed {
            &p["indices"]
          } else {
            &p["attributes"]["POSITION"]
          };
          let count = j["accessors"][accessor.n() as usize]["count"].n() as usize;
          for i in 0..count {
            let idx = if indexed {
              read(&p["indices"], i, 1)[0] as usize
            } else {
              i
            };
            let point = read(&p["attributes"]["POSITION"], idx, 3);
            let normal = read(&p["attributes"]["NORMAL"], idx, 3);
            let pos = transform(mat, point.try_into().unwrap());
            let mut nor = [0.; 3];
            for k in 0..3 {
              let axis = [mat[k * 4], mat[k * 4 + 1], mat[k * 4 + 2]];
              nor = add(nor, scale(axis, normal[k] / dot(axis, axis).max(1e-12)));
            }
            if !tile {
              nor = norm(nor);
            }
            out.extend(pos);
            out.extend(nor);
            for c in 0..4 {
              out.push(color.get(c).and_then(V::as_f64).unwrap_or(1.) as f32);
            }
            // Only the center's face is unlit. Other GLBs retain their part index.
            let part = if material["name"].s() == "center_face" {
              -1.
            } else {
              part as f32
            };
            let uv = if tile {
              // Match the reference's Number arithmetic followed by Float32 storage.
              [
                (pos[0] as f64 / crate::tile::LENGTH as f64 + 0.5) as f32,
                (pos[2] as f64 / crate::tile::WIDTH as f64 + 0.5) as f32,
              ]
            } else {
              [0., 0.]
            };
            out.extend(uv);
            out.push(part);
          }
        }
      }
      for child in n["children"].list() {
        walk(j, child.n() as usize, mat, read, out, tile);
      }
    }
    for n in j["scenes"][0]["nodes"].list() {
      walk(
        &j,
        n.n() as usize,
        if tile { ID } else { scaling([1., 1., -1.]) },
        &read,
        &mut vertices,
        tile,
      );
    }
    Self { vertices }
  }
  pub fn classic_stick_transform(bytes: &[u8]) -> Mat4 {
    // The reference reparents this node without its glTF conversion root.
    // Retain its quantization transform for the GPU: the dot and base touch
    // at equal depth, so baking each vertex first changes their coverage.
    let end = 20 + u32::from_le_bytes(bytes[12..16].try_into().unwrap()) as usize;
    let root: V = serde_json::from_slice(&bytes[20..end]).unwrap();
    let node = &root["nodes"][0];
    let vector = |key: &str, fallback: Vec3| {
      std::array::from_fn(|i| node[key][i].as_f64().unwrap_or(fallback[i] as f64) as f32)
    };
    mul(
      translation(vector("translation", [0.; 3])),
      scaling(vector("scale", [1.; 3])),
    )
  }
  pub fn tile_face(style: &str) -> Self {
    use crate::tile::HALF_THICKNESS;
    let [width, length] = crate::tile::face_size(style);
    // Ink stays on the flat front, immediately above the ivory surface.
    let corners = [
      [-length / 2., HALF_THICKNESS + 0.002, -width / 2.],
      [length / 2., HALF_THICKNESS + 0.002, -width / 2.],
      [length / 2., HALF_THICKNESS + 0.002, width / 2.],
      [-length / 2., HALF_THICKNESS + 0.002, width / 2.],
    ];
    let mut vertices = Vec::with_capacity(78);
    for i in [0, 2, 1, 0, 3, 2] {
      vertices.extend(corners[i]);
      vertices.extend([0., 1., 0., 1., 1., 1., 1., 0., 0., 2.]);
    }
    Self { vertices }
  }
  pub fn info_plane() -> Self {
    // The authored information display is a vertical 7.2-unit plane before its
    // parent rotation; retain that vertex/matrix order at MSAA sample boundaries.
    let corners = [
      [-3.6, -3.6, 0.],
      [3.6, -3.6, 0.],
      [3.6, 3.6, 0.],
      [-3.6, 3.6, 0.],
    ];
    let uv = [[0., 1.], [1., 1.], [1., 0.], [0., 0.]];
    let mut vertices = Vec::with_capacity(78);
    for i in [0, 1, 2, 0, 2, 3] {
      vertices.extend(corners[i]);
      vertices.extend([0., 0., -1., 1., 1., 1., 1.]);
      vertices.extend(uv[i]);
      vertices.push(0.);
    }
    Self { vertices }
  }
  pub fn plane() -> Self {
    let mut v = vec![];
    for [u, w] in [[0., 0.], [1., 0.], [0., 1.], [0., 1.], [1., 0.], [1., 1.]] {
      v.extend([w - 0.5, 0., u - 0.5, 0., 1., 0., 1., 1., 1., 1., u, w, 0.]);
    }
    Self { vertices: v }
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn restored_rounded_model_shares_sharp_layout_bounds_and_has_a_different_shell() {
    let sharp = PreparedMesh::from_glb(
      include_bytes!(concat!(env!("OUT_DIR"), "/tile.glb")),
      "tile",
    );
    let rounded = PreparedMesh::from_glb(
      include_bytes!(concat!(env!("OUT_DIR"), "/tile-rounded.glb")),
      "tile-rounded",
    );
    assert_ne!(sharp.vertices.len(), rounded.vertices.len());
    for (axis, expected) in [
      crate::tile::LENGTH,
      crate::tile::THICKNESS,
      crate::tile::WIDTH,
    ]
    .into_iter()
    .enumerate()
    {
      for mesh in [&sharp, &rounded] {
        let vertices = mesh.vertices.as_chunks::<13>().0;
        let low = vertices
          .iter()
          .map(|v| v[axis])
          .fold(f32::INFINITY, f32::min);
        let high = vertices
          .iter()
          .map(|v| v[axis])
          .fold(f32::NEG_INFINITY, f32::max);
        assert!((high - low - expected).abs() < 0.00001);
        assert!((high + low).abs() < 0.00001);
      }
    }
    for v in rounded.vertices.as_chunks::<13>().0 {
      assert!((dot([v[3], v[4], v[5]], [v[3], v[4], v[5]]) - 1.).abs() < 0.00001);
      assert!((0. ..=1.).contains(&v[10]) && (0. ..=1.).contains(&v[11]));
    }
  }
  #[test]
  fn physical_tile_preparation_keeps_dimensions_uvs_and_batch_order() {
    let data = PreparedMesh::from_glb(
      include_bytes!(concat!(env!("OUT_DIR"), "/tile.glb")),
      "tile",
    );
    let vertices = data.vertices.as_chunks::<13>().0;
    for (axis, expected) in [
      crate::tile::LENGTH,
      crate::tile::THICKNESS,
      crate::tile::WIDTH,
    ]
    .into_iter()
    .enumerate()
    {
      let low = vertices
        .iter()
        .map(|v| v[axis])
        .fold(f32::INFINITY, f32::min);
      let high = vertices
        .iter()
        .map(|v| v[axis])
        .fold(f32::NEG_INFINITY, f32::max);
      assert!((high - low - expected).abs() < 0.000001);
    }
    let mut back = false;
    for vertex in vertices {
      assert!(
        (dot(
          [vertex[3], vertex[4], vertex[5]],
          [vertex[3], vertex[4], vertex[5]]
        )
        .sqrt()
          - 1.)
          .abs()
          < 0.000001
      );
      assert!(vertex[10] >= 0. && vertex[10] <= 1. && vertex[11] >= 0. && vertex[11] <= 1.);
      if vertex[12] == 1. {
        back = true;
      } else {
        assert!(!back);
      }
    }
    assert!(back);
    for vertex in MeshData::tile_face("sharp").vertices.as_chunks::<13>().0 {
      assert!(vertex[0].abs() < crate::tile::HALF_LENGTH - crate::tile::RADIUS);
      assert!(vertex[2].abs() < crate::tile::HALF_WIDTH - crate::tile::RADIUS);
      assert_eq!(vertex[12], 2.);
    }
  }
  #[test]
  fn authored_quantized_models_keep_real_dimensions() {
    for (b, axis, extent) in [
      (
        include_bytes!(concat!(env!("OUT_DIR"), "/tableBorder.glb")).as_slice(),
        0,
        75.,
      ),
      (
        include_bytes!(concat!(env!("OUT_DIR"), "/riichiStick.glb")).as_slice(),
        0,
        10.,
      ),
    ] {
      let m = MeshData::glb(b, false);
      let min = m
        .vertices
        .chunks_exact(13)
        .map(|v| v[axis])
        .fold(f32::INFINITY, f32::min);
      let max = m
        .vertices
        .chunks_exact(13)
        .map(|v| v[axis])
        .fold(f32::NEG_INFINITY, f32::max);
      assert!((max - min - extent).abs() < 0.01);
      assert!(m.vertices.iter().all(|n| n.is_finite()));
    }
  }
}

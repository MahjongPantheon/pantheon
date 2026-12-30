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

//! The table, console, sticks, decals and tiles all share one perspective depth buffer.
use crate::{
  assets::{surface, Assets},
  math::*,
  mesh::MeshData,
  model::{self, Data},
  render::{program, texture},
  scene::{Scene, WinAnchor, WinEffect},
};
use serde_json::Value as V;
use std::f32::consts::FRAC_PI_2 as Q;
use wasm_bindgen::JsValue;
use web_sys::{
  CanvasRenderingContext2d as C, HtmlCanvasElement, WebGl2RenderingContext as Gl, WebGlBuffer,
  WebGlTexture, WebGlVertexArrayObject,
};

const DORA_CYCLE_MS: f64 = 3000.;
const DORA_SWEEP_MS: f64 = 1000.;

/// A slower complete sweep followed by rest, shared by drawing and inspection.
fn dora_phase(elapsed: f64) -> f32 {
  let phase = elapsed.max(0.) % DORA_CYCLE_MS;
  if phase < DORA_SWEEP_MS {
    (phase / DORA_SWEEP_MS) as f32
  } else {
    -1.
  }
}
/// Every input that can change the displayed console, including a score-only
/// update with no physical tile movement and terminal/recovery snapshots.
fn center_inputs(s: &V) -> [&V; 11] {
  [
    &s["currentMatchId"],
    &s["replay"]["epoch"],
    &s["currentRound"]["tableState"],
    &s["currentRound"]["tilesRemaining"],
    &s["currentRound"]["riichi"],
    &s["currentRound"]["playerIndex"],
    &s["currentGame"]["scores"],
    &s["currentGame"]["greeting"],
    &s["currentGame"]["roundConfirmationScreen"],
    &s["currentGame"]["sessionResult"],
    &s["differences"],
  ]
}
fn declared_sticks(s: &V) -> [bool; 4] {
  let accepted = &s["currentGame"]["roundConfirmationScreen"]["status"]["riichi"];
  std::array::from_fn(|seat| {
    if accepted.is_array() {
      accepted
        .list()
        .iter()
        .any(|id| *id == s["currentRound"]["tableState"]["players"][seat])
    } else {
      s["currentRound"]["riichi"][seat].yes()
    }
  })
}
struct Mesh {
  vao: WebGlVertexArrayObject,
  _buffer: WebGlBuffer,
  count: i32,
  bounds: [Vec3; 2],
  parts: usize,
  clockwise: bool,
}
impl Mesh {
  fn new(g: &Gl, data: MeshData) -> Result<Self, JsValue> {
    let vao = g.create_vertex_array().ok_or("World VAO")?;
    g.bind_vertex_array(Some(&vao));
    let buffer = g.create_buffer().ok_or("World vertices")?;
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&buffer));
    unsafe {
      g.buffer_data_with_array_buffer_view(
        Gl::ARRAY_BUFFER,
        &js_sys::Float32Array::view(&data.vertices),
        Gl::STATIC_DRAW,
      );
    }
    for (i, size, offset) in [(0, 3, 0), (1, 3, 12), (2, 4, 24), (3, 2, 40), (4, 1, 48)] {
      g.enable_vertex_attrib_array(i);
      g.vertex_attrib_pointer_with_i32(i, size, Gl::FLOAT, false, 52, offset);
    }
    Ok(Self {
      vao,
      _buffer: buffer,
      count: (data.vertices.len() / 13) as i32,
      bounds: mesh_bounds(&data),
      parts: mesh_parts(&data),
      clockwise: false,
    })
  }
  fn update(&mut self, g: &Gl, data: MeshData) {
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&self._buffer));
    unsafe {
      g.buffer_data_with_array_buffer_view(
        Gl::ARRAY_BUFFER,
        &js_sys::Float32Array::view(&data.vertices),
        Gl::DYNAMIC_DRAW,
      );
    }
    self.count = (data.vertices.len() / 13) as i32;
    self.bounds = mesh_bounds(&data);
    self.parts = mesh_parts(&data);
  }
}
pub struct World {
  pub scene: Scene,
  installed: std::collections::BTreeSet<String>,
  center_surface: V,
  slot_floors: [Option<f32>; 4],
  placed_sticks: [bool; 4],
  effects: crate::effects::Gpu,
  program: crate::render::Program,
  tiles: crate::render::Program,
  border: Mesh,
  center: Mesh,
  plane: Mesh,
  information: Mesh,
  contacts: Mesh,
  contact_state: crate::shadows::Contacts,
  contact_mask: WebGlTexture,
  center_mask: WebGlTexture,
  turn_mask: WebGlTexture,
  sticks: Vec<(String, Mesh)>,
  classic_transform: Mat4,
  tile_vao: WebGlVertexArrayObject,
  _tile_buffer: WebGlBuffer,
  tile_count: i32,
  tile_base_count: i32,
  pub tile_style: String,
  instances: WebGlBuffer,
  atlas: WebGlTexture,
  back: WebGlTexture,
  back_key: String,
  fabric: WebGlTexture,
  floor: WebGlTexture,
  console: WebGlTexture,
  style: String,
  fabric_source: String,
  light_intensity: f32,
  shimmer_started: Option<f64>,
  drag_gaps: std::collections::HashMap<i32, (Mat4, Mat4, f64)>,
  console_key: String,
  next_console_key: String,
  center_inputs: Option<[V; 11]>,
  center_revisions: u64,
  displayed_center: V,
  score_values: [i32; 4],
  score_colors: [&'static str; 4],
  floor_ready: bool,
  turn_from: [f32; 4],
  turn_to: usize,
  turn_since: f64,
  pub batch: Vec<f32>,
  pub last: Vec<crate::scene::Piece>,
  backs: crate::backs::Backs,
}
impl World {
  pub fn new(g: &Gl) -> Result<Self, JsValue> {
    let lighting =
      |shader: &str| shader.replace("#include \"lighting\"", include_str!("lighting.glsl"));
    let mesh_program = program(
      g,
      include_str!("world.vert"),
      &lighting(include_str!("world.frag")),
    )?;
    let tiles = program(
      g,
      include_str!("tile.vert"),
      &lighting(include_str!("tile.frag")),
    )?;
    let border = Mesh::new(g, MeshData { vertices: vec![] })?;
    let center = Mesh::new(g, MeshData { vertices: vec![] })?;
    let plane = Mesh::new(g, MeshData::plane())?;
    let information = Mesh::new(g, MeshData::info_plane())?;
    let sticks = ["classic", "wand", "fish", "feather", "drumstick"]
      .into_iter()
      .map(|id| Ok((id.to_string(), Mesh::new(g, MeshData { vertices: vec![] })?)))
      .collect::<Result<Vec<_>, JsValue>>()?;
    let tile = MeshData { vertices: vec![] };
    let tile_vao = g.create_vertex_array().ok_or("Tile VAO")?;
    g.bind_vertex_array(Some(&tile_vao));
    let tile_buffer = g.create_buffer().ok_or("Tiles")?;
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&tile_buffer));
    unsafe {
      g.buffer_data_with_array_buffer_view(
        Gl::ARRAY_BUFFER,
        &js_sys::Float32Array::view(&tile.vertices),
        Gl::STATIC_DRAW,
      );
    }
    for (i, size, offset) in [(0, 3, 0), (1, 3, 12), (2, 1, 48), (9, 2, 40)] {
      g.enable_vertex_attrib_array(i);
      g.vertex_attrib_pointer_with_i32(i, size, Gl::FLOAT, false, 52, offset);
    }
    let instances = g.create_buffer().ok_or("Tile placements")?;
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&instances));
    g.buffer_data_with_i32(Gl::ARRAY_BUFFER, 256 * 96, Gl::DYNAMIC_DRAW);
    for i in 3..9 {
      g.enable_vertex_attrib_array(i);
      g.vertex_attrib_pointer_with_i32(i, 4, Gl::FLOAT, false, 96, ((i - 3) * 16) as i32);
      g.vertex_attrib_divisor(i, 1);
    }
    Ok(Self {
      scene: Scene::default(),
      installed: Default::default(),
      center_surface: V::Null,
      slot_floors: [None; 4],
      placed_sticks: [false; 4],
      effects: crate::effects::Gpu::new(g)?,
      program: mesh_program,
      tiles,
      border,
      center,
      plane,
      information,
      contacts: Mesh::new(g, MeshData { vertices: vec![] })?,
      contact_state: crate::shadows::Contacts::default(),
      contact_mask: Self::mask(g, 64, &crate::shadows::tile_mask())?,
      center_mask: Self::mask(g, 128, &crate::shadows::center_mask())?,
      turn_mask: Self::turn_texture(g)?,
      sticks,
      classic_transform: ID,
      tile_vao,
      _tile_buffer: tile_buffer,
      tile_count: (tile.vertices.len() / 13) as i32,
      tile_base_count: 0,
      tile_style: String::new(),
      instances,
      atlas: texture(g)?,
      back: texture(g)?,
      back_key: String::new(),
      fabric: texture(g)?,
      floor: texture(g)?,
      console: texture(g)?,
      style: String::new(),
      fabric_source: String::new(),
      light_intensity: 1.,
      shimmer_started: None,
      drag_gaps: Default::default(),
      console_key: String::new(),
      next_console_key: String::new(),
      center_inputs: None,
      center_revisions: 0,
      displayed_center: V::Null,
      score_values: [0; 4],
      score_colors: ["#F6EED8"; 4],
      floor_ready: false,
      turn_from: [0.; 4],
      turn_to: usize::MAX,
      turn_since: 0.,
      batch: Vec::with_capacity(2720),
      last: vec![],
      backs: Default::default(),
    })
  }
  pub fn install_model(&mut self, g: &Gl, a: &Assets) -> bool {
    for (name, target) in [
      ("tableBorder", 0),
      ("center", 1),
      (crate::tile::model_name(&a.tile_model), 2),
      ("riichiStick", 3),
      ("cosmetic-wand", 4),
      ("cosmetic-fish", 5),
      ("cosmetic-feather", 6),
      ("cosmetic-drumstick", 7),
    ] {
      if if target == 2 {
        self.tile_style == a.tile_model
      } else {
        self.installed.contains(name)
      } {
        continue;
      }
      let Some(prepared) = a.model(name) else {
        continue;
      };
      let mut data = MeshData {
        vertices: prepared.vertices,
      };
      if target == 3 {
        self.classic_transform = prepared.transform;
        self.sticks[0].1.clockwise = true;
      }
      match target {
        0 => self.border.update(g, data),
        1 => {
          self.center_surface = center_surface(&data);
          self.slot_floors = std::array::from_fn(|side| {
            let p = transform(seat(side), [6.65, 0., 0.]);
            vertical_hit(&data, p[0], p[2]).map(|y| y * 1.4 - 0.3)
          });
          self.center.update(g, data);
        }
        2 => {
          self.tile_style.clone_from(&a.tile_model);
          data
            .vertices
            .extend(MeshData::tile_face(&self.tile_style).vertices);
          g.bind_buffer(Gl::ARRAY_BUFFER, Some(&self._tile_buffer));
          unsafe {
            g.buffer_data_with_array_buffer_view(
              Gl::ARRAY_BUFFER,
              &js_sys::Float32Array::view(&data.vertices),
              Gl::STATIC_DRAW,
            );
          }
          self.tile_count = (data.vertices.len() / 13) as i32;
          self.tile_base_count = data
            .vertices
            .as_chunks::<13>()
            .0
            .iter()
            .filter(|v| v[12] < 0.5)
            .count() as i32;
        }
        _ => self.sticks[target - 3].1.update(g, data),
      }
      self.installed.insert(name.into());
      return true;
    }
    false
  }
  pub fn models_ready(&self, s: &V) -> bool {
    s["currentMatchId"].is_null()
      || (self.tile_count > 0
        && ["tableBorder", "center", "riichiStick"]
          .into_iter()
          .all(|id| self.installed.contains(id))
        && (s["zen"].yes()
          || s["players"].list().iter().all(|p| {
            let id = s["cosmetics"][p["id"].to_string()]["riichiStick"].s();
            matches!(id, "" | "classic") || self.installed.contains(&format!("cosmetic-{id}"))
          })))
  }
  fn prepare_atlas(&self, g: &Gl, a: &mut Assets) -> Result<(), JsValue> {
    if a.atlas_key != a.value_key {
      if let Some(image) = a.prepared_values() {
        Self::canvas(g, &self.atlas, image)?;
        g.generate_mipmap(Gl::TEXTURE_2D);
        g.tex_parameteri(
          Gl::TEXTURE_2D,
          Gl::TEXTURE_MIN_FILTER,
          Gl::LINEAR_MIPMAP_LINEAR as i32,
        );
        for axis in [Gl::TEXTURE_WRAP_S, Gl::TEXTURE_WRAP_T] {
          g.tex_parameteri(Gl::TEXTURE_2D, axis, Gl::CLAMP_TO_EDGE as i32);
        }
        a.atlas_key.clone_from(&a.value_key);
      }
    }
    Ok(())
  }
  pub fn draw_tile_preview(
    &self,
    g: &Gl,
    a: &mut Assets,
    s: &V,
    back: &WebGlTexture,
  ) -> Result<(), JsValue> {
    self.prepare_atlas(g, a)?;
    let mut instance =
      rotation([0., -0.18 + crate::scene::discard_angle(s, 0.) as f32, 0.]).to_vec();
    instance.extend([18., 0., 1., 0., 0., 0., 1., 1.]);
    g.bind_vertex_array(Some(&self.tile_vao));
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&self.instances));
    unsafe {
      g.buffer_sub_data_with_i32_and_array_buffer_view(
        Gl::ARRAY_BUFFER,
        0,
        &js_sys::Float32Array::view(&instance),
      );
    }
    g.use_program(Some(&self.tiles));
    g.active_texture(Gl::TEXTURE0);
    g.bind_texture(Gl::TEXTURE_2D, Some(&self.atlas));
    g.uniform1i(self.tiles.location(g, "atlas").as_ref(), 0);
    g.active_texture(Gl::TEXTURE1);
    g.bind_texture(Gl::TEXTURE_2D, Some(back));
    g.uniform1i(self.tiles.location(g, "tileBack").as_ref(), 1);
    g.uniform1i(self.tiles.location(g, "backRotation").as_ref(), 0);
    let view = norm([0.5225, 0.779, -0.099]);
    let sx = 0.32 / crate::tile_preview::ASPECT_RATIO;
    let sy = 0.32;
    let projection = [
      0.18 * sx,
      -0.82 * sy,
      -view[0] * 0.1,
      0.,
      0.,
      0.55 * sy,
      -view[1] * 0.1,
      0.,
      0.95 * sx,
      0.,
      -view[2] * 0.1,
      0.,
      0.,
      0.,
      0.,
      1.,
    ];
    g.uniform_matrix4fv_with_f32_array(self.tiles.location(g, "vp").as_ref(), false, &projection);
    g.uniform3fv_with_f32_array(self.tiles.location(g, "eye").as_ref(), &scale(view, 12.));
    g.uniform3fv_with_f32_array(
      self.tiles.location(g, "cameraLight").as_ref(),
      &[10., 20., -10.],
    );
    g.uniform2f(
      self.tiles.location(g, "tileSize").as_ref(),
      crate::tile::WIDTH,
      crate::tile::LENGTH,
    );
    let [width, length] = crate::tile::face_size(&self.tile_style);
    g.uniform2f(self.tiles.location(g, "faceSize").as_ref(), width, length);
    g.uniform1f(self.tiles.location(g, "time").as_ref(), 400.);
    g.enable(Gl::CULL_FACE);
    g.front_face(Gl::CW);
    g.disable(Gl::BLEND);
    g.draw_arrays_instanced(Gl::TRIANGLES, 0, self.tile_base_count, 1);
    g.draw_arrays_instanced(
      Gl::TRIANGLES,
      self.tile_base_count,
      self.tile_count - self.tile_base_count - 6,
      1,
    );
    g.enable(Gl::BLEND);
    g.depth_mask(false);
    g.draw_arrays_instanced(Gl::TRIANGLES, self.tile_count - 6, 6, 1);
    Ok(())
  }
  fn mask(g: &Gl, size: i32, pixels: &[u8]) -> Result<WebGlTexture, JsValue> {
    let tex = texture(g)?;
    g.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      size,
      size,
      0,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      Some(pixels),
    )?;
    Ok(tex)
  }
  fn turn_texture(g: &Gl) -> Result<WebGlTexture, JsValue> {
    let tex = texture(g)?;
    g.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      256,
      32,
      0,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      Some(&crate::shadows::turn_mask()),
    )?;
    g.generate_mipmap(Gl::TEXTURE_2D);
    g.tex_parameteri(
      Gl::TEXTURE_2D,
      Gl::TEXTURE_MIN_FILTER,
      Gl::LINEAR_MIPMAP_LINEAR as i32,
    );
    Self::anisotropy(g);
    Ok(tex)
  }
  fn canvas(g: &Gl, tex: &WebGlTexture, c: &HtmlCanvasElement) -> Result<(), JsValue> {
    g.bind_texture(Gl::TEXTURE_2D, Some(tex));
    g.tex_image_2d_with_u32_and_u32_and_html_canvas_element(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      c,
    )?;
    Self::anisotropy(g);
    Ok(())
  }
  fn image(g: &Gl, tex: &WebGlTexture, img: &web_sys::HtmlImageElement) -> Result<(), JsValue> {
    g.bind_texture(Gl::TEXTURE_2D, Some(tex));
    g.tex_image_2d_with_u32_and_u32_and_html_image_element(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      img,
    )?;
    g.generate_mipmap(Gl::TEXTURE_2D);
    g.tex_parameteri(
      Gl::TEXTURE_2D,
      Gl::TEXTURE_MIN_FILTER,
      Gl::LINEAR_MIPMAP_LINEAR as i32,
    );
    for axis in [Gl::TEXTURE_WRAP_S, Gl::TEXTURE_WRAP_T] {
      g.tex_parameteri(Gl::TEXTURE_2D, axis, Gl::REPEAT as i32);
    }
    Self::anisotropy(g);
    Ok(())
  }
  fn anisotropy(g: &Gl) {
    if g
      .get_extension("EXT_texture_filter_anisotropic")
      .ok()
      .flatten()
      .is_some()
    {
      // Babylon's default also applies to the oblique canvas-backed tile and score atlases.
      let limit = g
        .get_parameter(0x84ff)
        .ok()
        .and_then(|v| v.as_f64())
        .unwrap_or(1.);
      g.tex_parameterf(Gl::TEXTURE_2D, 0x84fe, limit.min(4.) as f32);
    }
  }
  #[allow(clippy::too_many_arguments)]
  fn draw(
    &self,
    g: &Gl,
    mesh: &Mesh,
    matrix: Mat4,
    color: [f32; 4],
    kind: i32,
    tex: Option<&WebGlTexture>,
    region: [f32; 4],
  ) {
    g.use_program(Some(&self.program));
    g.bind_vertex_array(Some(&mesh.vao));
    g.uniform_matrix4fv_with_f32_array(self.program.location(g, "model").as_ref(), false, &matrix);
    g.uniform_matrix4fv_with_f32_array(self.program.location(g, "vp").as_ref(), false, &vp());
    g.uniform4fv_with_f32_array(self.program.location(g, "color").as_ref(), &color);
    g.uniform4fv_with_f32_array(self.program.location(g, "region").as_ref(), &region);
    g.uniform1i(self.program.location(g, "kind").as_ref(), kind);
    g.uniform1f(
      self.program.location(g, "lightIntensity").as_ref(),
      self.light_intensity,
    );
    g.uniform3fv_with_f32_array(self.program.location(g, "eye").as_ref(), &eye());
    g.uniform3fv_with_f32_array(
      self.program.location(g, "cameraLight").as_ref(),
      &transform(camera(), [0., 12., 0.]),
    );
    if let Some(tex) = tex {
      g.bind_texture(Gl::TEXTURE_2D, Some(tex));
    }
    if kind == 0 {
      g.enable(Gl::CULL_FACE);
      g.front_face(if mesh.clockwise { Gl::CW } else { Gl::CCW });
    }
    g.draw_arrays(Gl::TRIANGLES, 0, mesh.count);
    g.disable(Gl::CULL_FACE);
    g.front_face(Gl::CCW);
  }
  fn panel(
    &self,
    g: &Gl,
    pos: Vec3,
    size: [f32; 2],
    side: usize,
    region: [f32; 4],
    tint: [f32; 4],
  ) {
    self.draw(
      g,
      &self.plane,
      mul(seat(side), trs(pos, [0.; 3], [size[1], 1., size[0]])),
      tint,
      1,
      Some(&self.console),
      region,
    );
  }
  #[allow(clippy::too_many_arguments)]
  pub fn render(
    &mut self,
    g: &Gl,
    a: &mut Assets,
    s: &V,
    now: f64,
    hover: i32,
    drag: Option<(i32, f32, f32)>,
    revealing: bool,
  ) {
    // Keep an interrupted upload's key pending so a later frame retries it.
    let _ = self.prepare_atlas(g, a);
    if self.back_key != s["back"].s() {
      if let Some(image) = a.image(&format!("cosmetics/back-{}.avif", s["back"].s())) {
        if Self::image(g, &self.back, image).is_ok() {
          self.back_key = s["back"].s().into();
        }
      }
    }
    if self.style != s["surface"].s() {
      if let Some(img) = a.image(&format!("surface/{}.avif", s["surface"].s())) {
        if Self::image(g, &self.fabric, img).is_ok() {
          self.style = s["surface"].s().into();
          self.fabric_source = img.src();
        }
      }
    }
    if !self.floor_ready {
      if let Some(img) = a.image("floor.avif") {
        self.floor_ready = Self::image(g, &self.floor, img).is_ok();
      }
    }
    let state = &self.scene.state;
    let t = &state["currentRound"]["tableState"];
    let result = &state["currentGame"]["roundConfirmationScreen"];
    let terminal = result.is_object() || state["currentGame"]["sessionResult"].is_object();
    // Compare borrowed inputs: clock/animation frames must not clone and serialize
    // the console snapshot. Keep the pending key until required artwork is ready.
    let inputs = center_inputs(state);
    if self.center_inputs.as_ref().is_none_or(|old| {
      !inputs
        .iter()
        .zip(old)
        .all(|(next, previous)| *next == previous)
    }) {
      self.center_inputs = Some(inputs.map(Clone::clone));
      self.center_revisions += 1;
      let previous = &self.displayed_center;
      let same_match = previous["currentMatchId"] == state["currentMatchId"];
      let restore =
        previous.is_null() || !same_match || previous["replayEpoch"] != state["replay"]["epoch"];
      // Round results cancel a declaration whose discard was won by Ron. Keep
      // accepted sticks on the frozen table, but discard stale live flags.
      if !terminal || restore || result["status"]["riichi"].is_array() {
        self.placed_sticks = declared_sticks(state);
      }
      if !terminal || restore {
        let new_round = restore
          || previous["currentRound"]["tableState"]["players"] != t["players"]
          || previous["currentRound"]["tableState"]["currentRound"] != t["currentRound"]
          || previous["currentRound"]["tableState"]["honbaCount"] != t["honbaCount"]
          || state["currentGame"]["greeting"].is_object();
        let mut scores = if new_round {
          state["currentGame"]["scores"].clone()
        } else {
          previous["currentGame"]["scores"].clone()
        };
        let mut table = t.clone();
        if terminal && restore && result.is_object() {
          if let Some(settlement) = result["settlement"]["scores"].as_object() {
            scores = serde_json::json!(settlement
              .iter()
              .map(|(id, v)| (id.clone(), v["before"].clone()))
              .collect::<serde_json::Map<_, _>>());
          }
          table["currentRound"] = result["status"]["roundIndex"].clone();
          table["honbaCount"] = result["status"]["honbaCount"].clone();
          table["riichiOnTable"] = (result["settlement"]["riichiPool"]["before"].n() / 1000
            + result["status"]["riichi"].list().len() as i32)
            .into();
        }
        self.displayed_center = serde_json::json!({"currentMatchId":state["currentMatchId"],"replayEpoch":state["replay"]["epoch"],"currentRound":{"tableState":table,"tilesRemaining":state["currentRound"]["tilesRemaining"]},"currentGame":{"scores":scores}});
      }
      self.displayed_center["differences"] = state["differences"].clone();
      // The local seat is also needed by the console's four oriented rows.
      self.displayed_center["currentRound"]["playerIndex"] =
        state["currentRound"]["playerIndex"].clone();
      self.next_console_key = self.displayed_center.to_string();
    }
    if self.next_console_key != self.console_key && a.ready() {
      let state = &self.displayed_center;
      let t = &state["currentRound"]["tableState"];
      let scores = &state["currentGame"]["scores"];
      let own = scores[t["players"][model::local(&state["currentRound"])].to_string()].n();
      self.score_values = std::array::from_fn(|i| {
        scores[t["players"][i].to_string()].n() - if state["differences"].yes() { own } else { 0 }
      });
      self.score_colors =
        std::array::from_fn(|i| score_color(self.score_values[i], state["differences"].yes()).0);
      if Self::canvas(g, &self.console, &console(a, state)).is_ok() {
        g.tex_parameteri(
          Gl::TEXTURE_2D,
          Gl::TEXTURE_MIN_FILTER,
          Gl::LINEAR_MIPMAP_LINEAR as i32,
        );
        g.generate_mipmap(Gl::TEXTURE_2D);
        self.console_key.clone_from(&self.next_console_key);
      }
    }
    self.scene.settle(now);
    let pieces_visible = revealing || !s["currentGame"]["roundConfirmationScreen"].is_object();
    if let Some(data) = self.contact_state.sync(&self.scene, now, pieces_visible) {
      self.contacts.update(g, data);
    }
    g.disable(Gl::CULL_FACE);
    g.enable(Gl::DEPTH_TEST);
    g.depth_func(Gl::LEQUAL);
    g.depth_mask(true);
    g.enable(Gl::BLEND);
    g.blend_func_separate(
      Gl::SRC_ALPHA,
      Gl::ONE_MINUS_SRC_ALPHA,
      Gl::ONE,
      Gl::ONE_MINUS_SRC_ALPHA,
    );
    g.clear_color(0., 0., 0., 1.);
    g.clear(Gl::COLOR_BUFFER_BIT);
    self.draw(
      g,
      &self.plane,
      trs([0., -20., 0.], [0.; 3], [180., 1., 180.]),
      // The reference floor is unlit at 0.65 opacity over the black scene clear.
      [0.65, 0.65, 0.65, 1.],
      2,
      Some(&self.floor),
      [0., 0., 10., 10.],
    );
    self.draw(
      g,
      &self.plane,
      scaling([75., 1., 75.]),
      [1.; 4],
      2,
      Some(&self.fabric),
      [0., 0., 4., 4.],
    );
    g.depth_mask(false);
    self.draw(
      g,
      &self.contacts,
      ID,
      [1.; 4],
      4,
      Some(&self.contact_mask),
      [0., 0., 1., 1.],
    );
    self.draw(
      g,
      &self.plane,
      trs([0.252, 0.036, 0.49], [0.; 3], [25.34, 1., 25.34]),
      [27. / 255., 23. / 255., 34. / 255., 1.],
      4,
      Some(&self.center_mask),
      [0., 0., 1., 1.],
    );
    g.depth_mask(true);
    // The ground/contact pass precedes the authored rigid geometry. The original
    // renderer clears depth between those groups; keep that same occlusion.
    g.clear(Gl::DEPTH_BUFFER_BIT);
    self.draw(
      g,
      &self.border,
      ID,
      [81. / 255., 66. / 255., 94. / 255., 1.],
      0,
      None,
      [0., 0., 1., 1.],
    );
    let center = trs([0., -0.3, 0.], [0.; 3], [1.4; 3]);
    self.draw(g, &self.center, center, [1.; 4], 0, None, [0., 0., 1., 1.]);
    let r = &s["currentRound"];
    let local = model::local(r);
    let round = r["tableState"]["currentRound"].n() as usize;
    let turn = (r["tableState"]["currentTurn"].n() as usize + 4 - local) % 4;
    if turn != self.turn_to {
      let t = ((now - self.turn_since) / 200.).clamp(0., 1.) as f32;
      let ease = 0.5 - 0.5 * (t * std::f32::consts::PI).cos();
      self.turn_from = std::array::from_fn(|i| {
        self.turn_from[i] + (f32::from(i == self.turn_to) - self.turn_from[i]) * ease
      });
      self.turn_to = turn;
      self.turn_since = now;
    }
    let t = ((now - self.turn_since) / 200.).clamp(0., 1.) as f32;
    let ease = 0.5 - 0.5 * (t * std::f32::consts::PI).cos();
    for side in 0..4 {
      let y = 1.12 * 1.4 - 0.3;
      let seat = (local + side) % 4;
      self.panel(
        g,
        [4.8 * 1.4, y, 1.4],
        [6.3 * 1.4, 1.5 * 1.4],
        side,
        [0.5, side as f32 * 192. / 2048., 768. / 2048., 192. / 2048.],
        score_color(
          self.score_values[seat],
          self.scene.state["differences"].yes(),
        )
        .1,
      );
      let wind = (seat + 4 - round % 4) % 4;
      let colors = [
        [155., 85., 88.],
        [170., 147., 75.],
        [101., 131., 93.],
        [82., 111., 141.],
      ];
      let [red, green, blue] = colors[wind];
      self.draw(
        g,
        &self.plane,
        mul(
          crate::math::seat(side),
          trs(
            [4.8 * 1.4, y - 0.0028, -3.25 * 1.4],
            [0.; 3],
            [2.1, 1., 2.1],
          ),
        ),
        [red / 255., green / 255., blue / 255., 1.],
        5,
        None,
        [0., 0., 1., 1.],
      );
      self.panel(
        g,
        [4.8 * 1.4, y, -3.25 * 1.4],
        [2.1, 2.1],
        side,
        [
          1792. / 2048.,
          side as f32 * 128. / 2048.,
          128. / 2048.,
          128. / 2048.,
        ],
        score_color(0, false).1,
      );
      let opacity =
        self.turn_from[side] + (f32::from(side == self.turn_to) - self.turn_from[side]) * ease;
      let track = mul(
        crate::math::seat(side),
        trs(
          [5.85 * 1.4, y + 0.012, 0.],
          [0.; 3],
          [0.65 * 1.4, 1., 7.1 * 1.4],
        ),
      );
      g.depth_mask(false);
      self.draw(
        g,
        &self.plane,
        track,
        [69. / 255., 54. / 255., 79. / 255., 1.],
        4,
        Some(&self.turn_mask),
        [0., 0., 1., 1.],
      );
      let glow = opacity * (0.8 + 0.15 * ((now as f32 * std::f32::consts::PI) / 1200.).sin());
      self.draw(
        g,
        &self.plane,
        mul(translation([0., 0.005, 0.]), track),
        [1., 239. / 255., 195. / 255., glow],
        4,
        Some(&self.turn_mask),
        [0., 0., 1., 1.],
      );
      g.depth_mask(true);
      if self.placed_sticks[seat] {
        let (mesh, _, model, eased) = self.stick_pose(s, side, now);
        self.draw(
          g,
          mesh,
          model,
          [1., 1., 1., eased],
          0,
          None,
          [0., 0., 1., 1.],
        );
      }
    }
    self.draw(
      g,
      &self.information,
      info_matrix(),
      score_color(0, false).1,
      1,
      Some(&self.console),
      [0., 0., 0.5, 0.5],
    );
    let _ = round;
    let next = self.scene.poses(now, hover, drag);
    self.backs.sync(
      &self.scene,
      &self.last,
      &next,
      s["deterministicBacks"].yes(),
    );
    self.last = next;
    self.preview_drag_gaps(now, drag);
    if !revealing && s["currentGame"]["roundConfirmationScreen"].is_object() {
      self.last.clear();
    }
    self.batch.clear();
    for p in &self.last {
      self.batch.extend(p.matrix);
      self.batch.extend([
        if p.id < 0 || p.flags & 64 != 0 {
          -1.
        } else {
          (p.id / 4) as f32
        },
        p.flags as f32,
        p.alpha,
        (p.key * 31 % 137) as f32,
      ]);
      self.batch.extend(self.backs.get(p).unwrap());
    }
    g.use_program(Some(&self.tiles));
    g.uniform1i(
      self.tiles.location(g, "backRotation").as_ref(),
      i32::from(self.back_key == "cedar"),
    );
    g.bind_vertex_array(Some(&self.tile_vao));
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&self.instances));
    unsafe {
      g.buffer_sub_data_with_i32_and_array_buffer_view(
        Gl::ARRAY_BUFFER,
        0,
        &js_sys::Float32Array::view(&self.batch),
      );
    }
    g.active_texture(Gl::TEXTURE1);
    g.bind_texture(Gl::TEXTURE_2D, Some(&self.back));
    g.uniform1i(self.tiles.location(g, "tileBack").as_ref(), 1);
    g.active_texture(Gl::TEXTURE0);
    g.bind_texture(Gl::TEXTURE_2D, Some(&self.atlas));
    g.uniform_matrix4fv_with_f32_array(self.tiles.location(g, "vp").as_ref(), false, &vp());
    g.uniform3fv_with_f32_array(self.tiles.location(g, "eye").as_ref(), &eye());
    g.uniform2f(
      self.tiles.location(g, "tileSize").as_ref(),
      crate::tile::WIDTH,
      crate::tile::LENGTH,
    );
    g.uniform2f(
      self.tiles.location(g, "faceSize").as_ref(),
      crate::tile::face_size(&self.tile_style)[0],
      crate::tile::face_size(&self.tile_style)[1],
    );
    g.uniform3fv_with_f32_array(
      self.tiles.location(g, "cameraLight").as_ref(),
      &transform(camera(), [0., 12., 0.]),
    );
    if self.shimmer_started.is_none() && self.last.iter().any(|p| p.flags & 4 != 0) {
      self.shimmer_started = Some(now);
    }
    g.uniform1f(
      self.tiles.location(g, "doraPhase").as_ref(),
      self
        .shimmer_started
        .map_or(-1., |start| dora_phase(now - start)),
    );
    // Submit all bodies before all backs, preserving the reference's shared
    // part batches where adjacent bevels meet at equal depth.
    let instances = (self.batch.len() / 24) as i32;
    g.enable(Gl::CULL_FACE);
    g.front_face(Gl::CW);
    g.draw_arrays_instanced(Gl::TRIANGLES, 0, self.tile_base_count, instances);
    g.draw_arrays_instanced(
      Gl::TRIANGLES,
      self.tile_base_count,
      self.tile_count - self.tile_base_count - 6,
      instances,
    );
    g.draw_arrays_instanced(Gl::TRIANGLES, self.tile_count - 6, 6, instances);
    g.disable(Gl::CULL_FACE);
    g.front_face(Gl::CCW);
    self.scene.effects.retain(|(style, _, at)| {
      now - *at
        < if self.scene.reduced {
          450.
        } else {
          crate::effects::duration(style)
        }
    });
    self.effects.triangles = 0;
    // Capture the physical anchor once, immediately before the effect appears.
    for effect in &mut self.scene.wins {
      if !matches!(effect.anchor, WinAnchor::Fixed(..)) {
        if let Some((anchor, width)) = win_pose(effect, &self.last, now, self.scene.reduced) {
          effect.anchor = WinAnchor::Fixed(anchor, width);
        }
      }
    }
    let active = self.scene.effects.iter().any(|(_, _, at)| now > *at)
      || self
        .scene
        .wins
        .iter()
        .any(|effect| effect.active(now, self.scene.reduced));
    if let Err(error) = self.effects.bloom.begin(
      g,
      active,
      crate::replay_wall::gl_viewport(s, g.drawing_buffer_width(), g.drawing_buffer_height()),
    ) {
      web_sys::console::warn_1(&error);
    }

    for (style, id, at) in &self.scene.effects {
      let progress = if self.scene.reduced {
        match style.as_str() {
          "gravity" => 0.48,
          "seal" => 0.4,
          _ => 0.43,
        }
      } else {
        (now - at) / crate::effects::duration(style)
      };
      if let Some(p) = self.last.iter().find(|p| p.id == *id) {
        let width = effect_width(p.matrix);
        let anchor = [
          p.matrix[12],
          if style == "moon" || style == "seal" {
            0.05
          } else {
            p.matrix[13]
          },
          p.matrix[14],
        ];
        self.effects.render(g, style, progress, anchor, width);
      }
    }
    for effect in &self.scene.wins {
      if let Some((anchor, width)) = win_pose(effect, &self.last, now, self.scene.reduced) {
        self.effects.render(
          g,
          &effect.style,
          if self.scene.reduced {
            if effect.style == "gravity" {
              0.48
            } else {
              0.43
            }
          } else {
            (now - effect.at) / effect.duration(false)
          },
          anchor,
          width,
        );
      }
    }
    if active {
      self.effects.bloom.finish(g);
    }
  }
  pub fn inspect(&self, now: f64, hover: i32) -> V {
    let state = &self.scene.state;
    let mut zones = serde_json::json!({"hand":0,"discard":0,"meld":0,"reveal":0});
    let tiles:Vec<_>=self.last.iter().map(|p| {
      let shadow=self.contact_state.patches.iter().any(|(key,_)|*key==p.key);
      let zone=match p.zone {crate::scene::Zone::River=>"discard",crate::scene::Zone::Meld=>"meld",crate::scene::Zone::Reveal=>"reveal",_=>"hand"};
      if shadow {zones[zone]=(zones[zone].n()+1).into();}
      let mut root=p.clone();
      let hover_offset=if p.side==0&&p.zone==crate::scene::Zone::Hand&&p.id==hover {-0.6} else {0.};
      if hover_offset!=0. {root.matrix=mul(root.matrix,translation([-hover_offset,0.,0.]));}
      let relative=crate::scene::relative_pose(&root,state["replay"].is_object());
      let canonical=crate::scene::canonical_world(root.matrix,model::local(&state["currentRound"]));
      let snap=|v:f32| if v.abs()<0.00001 {0.}else{v};
      let rotation=[relative[6].atan2(relative[5]),relative[8].atan2(relative[0]),relative[1].atan2(relative[0])].map(snap);
      let crop=self.backs.get(p);
      let flying=self.scene.tracks.iter().any(|t|t.piece.key==p.key&&t.duration>1.&&matches!(t.movement,crate::scene::Move::Discard)&&now>=t.at&&now<t.at+t.duration);
      serde_json::json!({
        "id":p.id,"tileId":p.id,"key":p.key,"side":p.side,"seat":(model::local(&state["currentRound"])+p.side)%4,"zone":zone,"matrix":p.matrix,"alpha":p.alpha,"bounds":bounds(p.matrix),"flying":flying,
        "visible":p.alpha>0.,"shadow":shadow,"dora":p.flags&4!=0,"shimmer":if p.flags&4!=0 {serde_json::json!({"count":1,"active":self.shimmer_started.is_some_and(|start|dora_phase(now-start)>=0.),"pickable":false})}else{V::Null},
        "locked":p.flags&16!=0,"matched":p.flags&2!=0,"dangerous":p.flags&8!=0,"tsumogiri":p.flags&32!=0,"offered":p.flags&128!=0,
        "hoverOffset":hover_offset,"position":[snap(relative[12]),snap(relative[13]),snap(relative[14])],"renderPosition":[root.matrix[12],root.matrix[13],root.matrix[14]],"worldMatrix":canonical,"worldPosition":[canonical[12],canonical[13],canonical[14]],"rotation":rotation,
        "materials":[if p.flags&32!=0 {"tile_tsumogiri"}else{"tile"},format!("tile_back_{}",state["back"].s()),format!("tile_value_{}",p.id/4)],
        "backCrop":crop,
        "faceColor":if p.flags&1!=0 {"#A83232"}else{"#FFFFFF"},"opacity":[p.alpha,p.alpha,p.alpha],"animations":self.scene.animations.get(&p.key).cloned().unwrap_or_default(),"meshPositions":[[0.,0.,0.],[0.,0.,0.],[0.,0.,0.]],
      })
    }).collect();
    let t = ((now - self.turn_since) / 200.).clamp(0., 1.) as f32;
    let ease = 0.5 - 0.5 * (t * std::f32::consts::PI).cos();
    let glows:Vec<_>=(0..4).map(|side| {
      let y=1.12*1.4-0.3;
      let opacity=self.turn_from[side]+(f32::from(side==self.turn_to)-self.turn_from[side])*ease;
      serde_json::json!({"seat":side,"center":transform(seat(side),[5.85*1.4,y+0.012,0.]),"scoreCenter":transform(seat(side),[4.8*1.4,y,1.4]),"scoreRotation":[0.,-(side as f32)*Q,0.],"windRotation":[0.,-(side as f32)*Q,0.],"stickCenter":transform(seat(side),[6.65*1.4,y,0.]),"trackVisible":true,"length":7.1*1.4,"width":0.65*1.4,"vertices":4,"pickable":false,"opacity":opacity,"pulseAlpha":0.8+0.15*((now as f32*std::f32::consts::PI)/1200.).sin(),"height":y+0.017,"surfaceHeight":y})
    }).collect();
    let information = mul(view(), info_matrix());
    let info_axes = [
      norm([information[0], information[1], information[2]]),
      norm([information[4], information[5], information[6]]),
    ];
    serde_json::json!({
      "consoleRevisions":self.center_revisions,
      "infoAxes":info_axes,"projection":vp(),"view":view(),"lighting":{"cameraLight":transform(camera(), [0.,12.,0.])},
      "shadows":{"patches":self.contact_state.patches,"uploads":self.contact_state.uploads,"maps":0,"renderTargets":[],"batches":usize::from(!self.contact_state.patches.is_empty()),"center":true,"contacts":self.contact_state.patches.len(),"zones":zones},
      "backPlacements":self.backs.physical.iter().enumerate().map(|(id,crop)|serde_json::json!({"id":id,"crop":crop})).collect::<Vec<_>>(),
      "models":{"border":self.border.count,"center":self.center.count,"sticks":self.sticks.iter().map(|(id,m)|serde_json::json!([id,m.count])).collect::<Vec<_>>()},
      "riichiSticks":(0..4).map(|seat|self.inspect_stick(state,(seat+4-model::local(&state["currentRound"]))%4,now)).collect::<Vec<_>>(),
      "centerSurface":self.center_surface,"animationCounts":self.scene.animations,"meshes":5+self.sticks.len(),"tiles":tiles,"busyUntil":self.scene.end,"effects":self.scene.effects,"effectTriangles":self.effects.triangles,"bloomPasses":self.effects.bloom.passes,
      "tableSurface":{"source":self.fabric_source,"scale":[4.,4.]},
      "activeEffects":self.active_effects(now),
      "scores":self.score_values,"scoreColors":self.score_colors,
      "turnIndicators":glows.iter().filter(|g|g["opacity"].as_f64().unwrap_or(0.)>0.001).map(|g|g["seat"].clone()).collect::<Vec<_>>(),"turnGlows":glows,
    })
  }
}
fn text(c: &C, a: &mut Assets, value: &str, x: f64, y: f64, size: f64, max: f64) {
  let font = a.data["font"].clone();
  let glyphs: Vec<_> = value
    .chars()
    .map(|ch| font[ch.to_string()].clone())
    .collect();
  let width: f64 = glyphs
    .iter()
    .map(|g| g["advance"].as_f64().unwrap_or(0.5))
    .sum();
  let size = size.min(max / width);
  let top = glyphs
    .iter()
    .map(|g| g["top"].as_f64().unwrap_or(0.))
    .fold(f64::INFINITY, f64::min);
  let bottom = glyphs
    .iter()
    .map(|g| g["top"].as_f64().unwrap_or(0.) + g["height"].n() as f64 / 120.)
    .fold(f64::NEG_INFINITY, f64::max);
  let mut cursor = x - width * size / 2.;
  let baseline = y - (top + bottom) * size / 2.;
  let Some(img) = a.image("table-font/glyphs.png") else {
    return;
  };
  for g in glyphs {
    let _ = c.draw_image_with_html_image_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
      img,
      g["x"].n() as f64,
      g["y"].n() as f64,
      g["width"].n() as f64,
      g["height"].n() as f64,
      cursor + g["left"].as_f64().unwrap_or(0.) * size,
      baseline + g["top"].as_f64().unwrap_or(0.) * size,
      g["width"].n() as f64 * size / 120.,
      g["height"].n() as f64 * size / 120.,
    );
    cursor += g["advance"].as_f64().unwrap_or(0.5) * size;
  }
}
fn console(a: &mut Assets, s: &V) -> HtmlCanvasElement {
  let c = surface(2048, 2048);
  let r = &s["currentRound"];
  let t = &r["tableState"];
  let n = t["currentRound"].n() as usize;
  let winds = ["東", "南", "西", "北"];
  for (x, y, w, h) in [
    (24., 24., 976., 280.),
    (24., 328., 976., 360.),
    (24., 712., 476., 288.),
    (524., 712., 476., 288.),
  ] {
    c.set_fill_style_str("#66536f");
    c.fill_rect(x, y, w, h);
    c.set_fill_style_str("#211a2b");
    c.fill_rect(x + 6., y + 6., w - 12., h - 12.);
  }
  text(
    &c,
    a,
    &format!("{} {} 局", winds[n / 4 % 4], n % 4 + 1),
    512.,
    164.,
    180.,
    912.,
  );
  let remaining = r["tilesRemaining"].n().to_string();
  let metrics = &a.data["font"];
  let remaining_width = (remaining
    .chars()
    .map(|ch| metrics[ch.to_string()]["advance"].as_f64().unwrap_or(0.5) * 285.)
    .sum::<f64>())
  .min(600.);
  let stack_size =
    285. * metrics["0"]["height"].n() as f64 / metrics["\u{e000}"]["height"].n().max(1) as f64;
  let stack_width = metrics["\u{e000}"]["advance"].as_f64().unwrap_or(1.) * stack_size;
  text(
    &c,
    a,
    &remaining,
    512. + (stack_width + 40.) / 2.,
    508.,
    285.,
    600.,
  );
  text(
    &c,
    a,
    "\u{e000}",
    512. - (remaining_width + 40.) / 2.,
    508.,
    stack_size,
    1000.,
  );
  for (i, key) in ["riichiOnTable", "honbaCount"].iter().enumerate() {
    let x = 24. + i as f64 * 500.;
    let value = t[*key].n().to_string();
    let width = (value
      .chars()
      .map(|ch| {
        a.data["font"][ch.to_string()]["advance"]
          .as_f64()
          .unwrap_or(0.5)
          * 180.
      })
      .sum::<f64>())
    .min(285.);
    let left = x + (476. - 95. - 32. - width) / 2.;
    if let Some(img) = a.image(if i == 0 {
      "indicator_riichi.avif"
    } else {
      "indicator_honba.avif"
    }) {
      let _ = c.draw_image_with_html_image_element_and_dw_and_dh(img, left, 766., 95., 180.);
    }
    text(
      &c,
      a,
      &value,
      left + 95. + 32. + width / 2.,
      856.,
      180.,
      285.,
    );
  }
  let local = model::local(r);
  let own = s["currentGame"]["scores"][t["players"][local].to_string()].n();
  for side in 0..4 {
    let j = (local + side) % 4;
    let mut points = s["currentGame"]["scores"][t["players"][j].to_string()].n();
    if s["differences"].yes() {
      points -= own;
    }
    let mut value = points.to_string();
    let len = value.len();
    for i in (1..len).rev() {
      if (len - i).is_multiple_of(3) && value.as_bytes()[i - 1] != b'-' {
        value.insert(i, ' ');
      }
    }
    if s["differences"].yes() && points > 0 {
      value.insert(0, '+');
    }
    text(&c, a, &value, 1408., side as f64 * 192. + 96., 160., 736.);
    let wind = (j + 4 - n % 4) % 4;
    text(
      &c,
      a,
      winds[wind],
      1856.,
      side as f64 * 128. + 64.,
      113.,
      120.,
    );
  }
  c.canvas().unwrap()
}

/// Vertical samples are taken from the same prepared triangles uploaded to WebGL.
fn center_surface(data: &MeshData) -> V {
  let top = data
    .vertices
    .as_chunks::<13>()
    .0
    .iter()
    .filter(|v| v[12] < 0.)
    .map(|v| v[1] * 1.4 - 0.3)
    .fold(f32::NEG_INFINITY, f32::max);
  let mut samples = vec![];
  for (x, z) in [(3.06, 0.), (0., 3.06), (-3.06, 0.), (0., -3.06)] {
    for (dx, dz) in [(0., 0.), (0.15, 0.), (-0.15, 0.), (0., 0.15), (0., -0.15)] {
      let mut hit: Option<(f32, f32)> = None;
      for tri in data.vertices.as_chunks::<39>().0 {
        let a = &tri[..13];
        let b = &tri[13..26];
        let c = &tri[26..];
        let denominator = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
        if denominator.abs() < 1e-8 {
          continue;
        }
        let u = ((b[2] - c[2]) * (x + dx - c[0]) + (c[0] - b[0]) * (z + dz - c[2])) / denominator;
        let v = ((c[2] - a[2]) * (x + dx - c[0]) + (a[0] - c[0]) * (z + dz - c[2])) / denominator;
        if u < -1e-6 || v < -1e-6 || u + v > 1.000001 {
          continue;
        }
        let height = (u * a[1] + v * b[1] + (1. - u - v) * c[1]) * 1.4 - 0.3;
        let normal_y = u * a[4] + v * b[4] + (1. - u - v) * c[4];
        if hit.is_none_or(|(y, _)| height > y) {
          hit = Some((height, normal_y));
        }
      }
      samples.push(hit.map_or_else(
        || serde_json::json!({}),
        |(height, normal)| serde_json::json!({"height":height,"normalY":normal}),
      ));
    }
  }
  serde_json::json!({"top":top,"samples":samples})
}

fn score_color(value: i32, difference: bool) -> (&'static str, [f32; 4]) {
  let (name, [r, g, b]) = if difference && value < 0 {
    ("#F0A5A8", [240., 165., 168.])
  } else if difference && value > 0 {
    ("#B0D8AD", [176., 216., 173.])
  } else {
    ("#F6EED8", [246., 238., 216.])
  };
  (name, [r / 255., g / 255., b / 255., 1.])
}

fn mesh_bounds(data: &MeshData) -> [Vec3; 2] {
  let mut bounds = [[f32::INFINITY; 3], [f32::NEG_INFINITY; 3]];
  for v in data.vertices.as_chunks::<13>().0 {
    for (axis, &value) in v[..3].iter().enumerate() {
      bounds[0][axis] = bounds[0][axis].min(value);
      bounds[1][axis] = bounds[1][axis].max(value);
    }
  }
  if data.vertices.is_empty() {
    [[0.; 3]; 2]
  } else {
    bounds
  }
}
fn mesh_parts(data: &MeshData) -> usize {
  data
    .vertices
    .as_chunks::<13>()
    .0
    .iter()
    .map(|v| v[12] as i32)
    .collect::<std::collections::BTreeSet<_>>()
    .len()
}
fn vertical_hit(data: &MeshData, x: f32, z: f32) -> Option<f32> {
  let mut hit: Option<f32> = None;
  for tri in data.vertices.as_chunks::<39>().0 {
    let a = &tri[..13];
    let b = &tri[13..26];
    let c = &tri[26..];
    let d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if d.abs() < 1e-8 {
      continue;
    }
    let u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    let v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    if u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001 {
      let y = u * a[1] + v * b[1] + (1. - u - v) * c[1];
      if hit.is_none_or(|old| y > old) {
        hit = Some(y);
      }
    }
  }
  hit
}
impl World {
  fn stick_pose(&self, s: &V, side: usize, now: f64) -> (&Mesh, Vec3, Mat4, f32) {
    let seat_index = (model::local(&s["currentRound"]) + side) % 4;
    let placed = self.placed_sticks[seat_index];
    let terminal = s["currentGame"]["roundConfirmationScreen"].is_object()
      || s["currentGame"]["sessionResult"].is_object();
    let progress = if placed && !terminal {
      ((now - self.scene.sticks[side]) / 350.).clamp(0., 1.) as f32
    } else {
      1.
    };
    let eased = (progress * Q).sin();
    let position = transform(seat(side), [6.65, 1.04 + 3. * (1. - eased), 0.]);
    let id = if s["zen"].yes() {
      "classic"
    } else {
      s["cosmetics"][s["players"][seat_index]["id"].to_string()]["riichiStick"].s()
    };
    let (model_id, mesh) = self
      .sticks
      .iter()
      .find(|(name, _)| name == id)
      .unwrap_or(&self.sticks[0]);
    let model = mul(
      trs([0., -0.3, 0.], [0.; 3], [1.4; 3]),
      mul(
        seat(side),
        trs(
          [6.65, 1.04 + 3. * (1. - eased), 0.],
          [0., -Q, 0.],
          [0.75, 1., 0.8],
        ),
      ),
    );
    let model = if model_id == "classic" {
      mul(model, self.classic_transform)
    } else {
      model
    };
    (mesh, position, model, if placed { eased } else { 0. })
  }
  fn inspect_stick(&self, s: &V, side: usize, now: f64) -> V {
    let (mesh, position, matrix, alpha) = self.stick_pose(s, side, now);
    let mut bounds = [[f32::INFINITY; 3], [f32::NEG_INFINITY; 3]];
    for x in [mesh.bounds[0][0], mesh.bounds[1][0]] {
      for y in [mesh.bounds[0][1], mesh.bounds[1][1]] {
        for z in [mesh.bounds[0][2], mesh.bounds[1][2]] {
          let point = transform(matrix, [x, y, z]);
          for axis in 0..3 {
            bounds[0][axis] = bounds[0][axis].min(point[axis]);
            bounds[1][axis] = bounds[1][axis].max(point[axis]);
          }
        }
      }
    }
    let inverse = inverse_affine(trs([0., -0.3, 0.], [0.; 3], [1.4; 3]));
    let unseat = inverse_affine(seat(side));
    let mut distance = 0_f32;
    for x in [bounds[0][0], bounds[1][0]] {
      for z in [bounds[0][2], bounds[1][2]] {
        let p = transform(unseat, transform(inverse, [x, 0., z]));
        distance = distance.max((p[0] - 6.65).hypot((p[2].abs() - (8.15 - 1.05) / 2.).max(0.)));
      }
    }
    let cosmetic = self
      .sticks
      .iter()
      .find(|(_, candidate)| std::ptr::eq(candidate, mesh))
      .map(|(name, _)| name.as_str())
      .unwrap_or("classic");
    serde_json::json!({"seat":(model::local(&s["currentRound"])+side)%4,"side":side,"cosmetic":cosmetic,"position":position,"visibility":vec![alpha;mesh.parts],"slot":{"inside":distance<=(1.05-0.2)/2.+0.0001,"floorHeight":self.slot_floors[side],"bottom":bounds[0][1],"top":bounds[1][1]}})
  }
}

impl World {
  pub fn effects_busy(&self, now: f64) -> bool {
    self
      .scene
      .wins
      .iter()
      .any(|effect| now < effect.at + effect.duration(self.scene.reduced))
      || self
        .scene
        .effects
        .iter()
        .any(|(style, _, at)| now < at + crate::effects::duration(style))
  }
  pub fn clear_win_effects(&mut self) {
    self.scene.wins.clear();
  }
  pub fn queue_ron(&mut self, player: i64, style: &str, piece_key: i32, at: f64) {
    if let Some(piece) = self.last.iter().find(|p| p.key == piece_key) {
      let width = effect_width(piece.matrix);
      self.scene.queue_win(WinEffect {
        player,
        style: style.into(),
        anchor: WinAnchor::Fixed(ron_anchor(piece.matrix), width),
        at,
      });
    }
  }
  fn active_effects(&self, now: f64) -> Vec<V> {
    let describe = |style: &str, anchor: Vec3, width: f64| serde_json::json!({"cosmeticEffect":style,"anchor":anchor,"tileWidth":width,"diameter":width*3.5});
    let mut entries: Vec<_> = self
      .scene
      .effects
      .iter()
      .filter(|(_, _, at)| now >= *at)
      .filter_map(|(style, id, _)| {
        self.last.iter().find(|p| p.id == *id).map(|p| {
          let width = effect_width(p.matrix);
          describe(
            style,
            [
              p.matrix[12],
              if style == "moon" || style == "seal" {
                0.05
              } else {
                p.matrix[13]
              },
              p.matrix[14],
            ],
            width,
          )
        })
      })
      .collect();
    entries.extend(self.scene.wins.iter().filter_map(|effect| {
      win_pose(effect, &self.last, now, self.scene.reduced)
        .map(|(anchor, width)| describe(&effect.style, anchor, width))
    }));
    entries
  }
}

impl World {
  pub fn surface_colors(&mut self, g: &Gl, a: &mut Assets) -> Result<V, JsValue> {
    let img = a
      .image(&format!("surface/{}.avif", self.style))
      .ok_or("Surface is not prepared")?;
    let c = surface(img.natural_width(), img.natural_height());
    c.draw_image_with_html_image_element(img, 0., 0.)?;
    let original = c
      .get_image_data(
        0.,
        0.,
        img.natural_width() as f64,
        img.natural_height() as f64,
      )?
      .data();
    let average = |bytes: &[u8]| -> Vec<f64> {
      (0..3)
        .map(|channel| {
          bytes
            .as_chunks::<4>()
            .0
            .iter()
            .map(|pixel| pixel[channel] as f64)
            .sum::<f64>()
            / (bytes.len() / 4) as f64
        })
        .collect()
    };
    let source = average(&original);
    let mut rendered = vec![];
    g.bind_framebuffer(Gl::FRAMEBUFFER, None);
    g.viewport(0, 0, g.drawing_buffer_width(), g.drawing_buffer_height());
    g.depth_mask(true);
    g.enable(Gl::DEPTH_TEST);
    g.disable(Gl::BLEND);
    for intensity in [1., 0., 100.] {
      self.light_intensity = intensity;
      g.clear_color(0., 0., 0., 1.);
      g.clear(Gl::COLOR_BUFFER_BIT | Gl::DEPTH_BUFFER_BIT);
      self.draw(
        g,
        &self.plane,
        scaling([75., 1., 75.]),
        [1.; 4],
        2,
        Some(&self.fabric),
        [0., 0., 4., 4.],
      );
      let mut pixels = vec![0; 128 * 128 * 4];
      g.read_pixels_with_opt_u8_array(
        g.drawing_buffer_width() / 2 - 64,
        g.drawing_buffer_height() / 2 - 64,
        128,
        128,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        Some(&mut pixels),
      )?;
      rendered.push(average(&pixels));
    }
    self.light_intensity = 1.;
    Ok(serde_json::json!({"source":source,"rendered":rendered}))
  }
}

impl World {
  fn preview_drag_gaps(&mut self, now: f64, drag: Option<(i32, f32, f32)>) {
    let Some((id, x, _)) = drag else {
      self.drag_gaps.clear();
      return;
    };
    let mut order = model::hand(
      &self.scene.state["currentRound"],
      self.scene.state["automation"]["sortHand"] != false,
    );
    let Some(from) = order.iter().position(|&tile| tile == id) else {
      return;
    };
    let to = crate::scene::hand_slot(
      &self.scene.state["currentRound"],
      self.scene.state["automation"]["sortHand"] != false,
      x,
    );
    order.remove(from);
    order.insert(to, id);
    let round = &self.scene.state["currentRound"];
    let draw = &round["drawnTile"];
    let drawn = if draw["player"] == round["tableState"]["players"][model::local(round)] {
      draw["tile"].as_i64()
    } else {
      None
    };
    for piece in self
      .last
      .iter_mut()
      .filter(|p| p.side == 0 && p.zone == crate::scene::Zone::Hand && p.id != id)
    {
      let index = order.iter().position(|&tile| tile == piece.id).unwrap();
      let separate = drawn == Some(piece.id as i64) && order.last() == Some(&piece.id);
      let target = crate::scene::hand_matrix(index, separate, false);
      let entry = self
        .drag_gaps
        .entry(piece.id)
        .or_insert((piece.matrix, target, now));
      if entry.1 != target {
        *entry = (piece.matrix, target, now);
      }
      let t = ((now - entry.2) / 160.).clamp(0., 1.) as f32;
      piece.matrix = crate::math::mix_transform(entry.0, entry.1, 1. - (1. - t).powi(3));
    }
  }
}

fn info_matrix() -> Mat4 {
  // Preserve the authored parent/local composition: multiplying the Float32
  // matrices uses Number precision before rounding the final world matrix.
  mul(
    trs([0., -0.3, 0.], [0.; 3], [1.4; 3]),
    trs([0., 1.12, 0.], [Q, -Q, 0.], [1.; 3]),
  )
}

fn win_pose(
  effect: &WinEffect,
  pieces: &[crate::scene::Piece],
  now: f64,
  reduced: bool,
) -> Option<(Vec3, f64)> {
  if !effect.active(now, reduced) {
    return None;
  }
  match effect.anchor {
    WinAnchor::Fixed(anchor, width) => Some((anchor, width)),
    WinAnchor::Discard(id) => pieces
      .iter()
      .find(|p| p.id == id && p.zone == crate::scene::Zone::River)
      .map(|p| (ron_anchor(p.matrix), effect_width(p.matrix))),
    WinAnchor::Draw { id, side } => pieces
      .iter()
      .find(|p| p.id == id && p.side == side && p.zone == crate::scene::Zone::Reveal)
      .map(|p| {
        (
          [p.matrix[12], p.matrix[13], p.matrix[14]],
          effect_width(p.matrix),
        )
      }),
  }
}

fn ron_anchor(matrix: Mat4) -> Vec3 {
  let bottom = crate::tile::corners()
    .map(|point| transform(matrix, point)[1])
    .fold(f32::INFINITY, f32::min);
  [matrix[12], bottom + 0.025, matrix[14]]
}

fn effect_width(matrix: Mat4) -> f64 {
  // Decomposition in the reference operates on Number components of a Float32 matrix.
  let length =
    ((matrix[8] as f64).powi(2) + (matrix[9] as f64).powi(2) + (matrix[10] as f64).powi(2)).sqrt();
  crate::tile::WIDTH as f64 * length
}

#[cfg(test)]
mod console_tests {
  use super::*;
  #[test]
  fn dora_sweeps_for_one_second_then_rests_until_the_next_cycle() {
    assert_eq!(dora_phase(-10.), 0.);
    assert_eq!(dora_phase(0.), 0.);
    assert_eq!(dora_phase(500.), 0.5);
    assert!(dora_phase(999.) > 0.99);
    assert_eq!(dora_phase(1000.), -1.);
    assert_eq!(dora_phase(2999.), -1.);
    assert_eq!(dora_phase(3000.), 0.);
    assert_eq!(dora_phase(6500.), 0.5);
  }
  #[test]
  fn terminal_sticks_follow_accepted_declarations_instead_of_stale_live_flags() {
    let mut state = serde_json::json!({"currentRound": {
      "tableState":{"players":[101,-1,-2,-3]},"riichi":[true,true,false,false]
    }});
    assert_eq!(declared_sticks(&state), [true, true, false, false]);
    state["currentGame"] = serde_json::json!({"roundConfirmationScreen":{
      "status":{"type":"ron","riichi":[101]}
    }});
    assert_eq!(declared_sticks(&state), [true, false, false, false]);
    state["currentRound"]["riichi"] = serde_json::json!([false, false, false, false]);
    assert_eq!(declared_sticks(&state), [true, false, false, false]);
    state["currentGame"]["roundConfirmationScreen"]["status"]["riichi"] = serde_json::json!([]);
    assert_eq!(declared_sticks(&state), [false; 4]);
  }
  #[test]
  fn console_inputs_ignore_clock_ticks_but_include_nonphysical_updates() {
    let state = serde_json::json!({"currentMatchId":"one", "currentRound": {
      "tableState":{"players":[1,2,3,4],"currentRound":0},"tilesRemaining":70,
      "riichi":[false,false,false,false],"playerIndex":0
    },"currentGame":{"scores":{"1":25000,"2":25000,"3":25000,"4":25000}}});
    let mut next = state.clone();
    next["clock"] = serde_json::json!({"deadline":10000});
    assert_eq!(center_inputs(&state), center_inputs(&next));
    next["currentGame"]["scores"]["1"] = 24000.into();
    assert_ne!(center_inputs(&state), center_inputs(&next));
    for field in ["greeting", "roundConfirmationScreen", "sessionResult"] {
      next = state.clone();
      next["currentGame"][field] = serde_json::json!({});
      assert_ne!(center_inputs(&state), center_inputs(&next));
    }
    next = state.clone();
    next["replay"] = serde_json::json!({"epoch":2});
    assert_ne!(center_inputs(&state), center_inputs(&next));
    next = state.clone();
    next["differences"] = true.into();
    assert_ne!(center_inputs(&state), center_inputs(&next));
  }
}

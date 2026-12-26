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

// Build-time decompression keeps meshoptimizer and glTF loading out of the game.
// The Rust runtime only consumes the static rigid meshes used by Skadi.
fn main() {
  println!("cargo:rerun-if-changed=assets/models");
  println!("cargo:rerun-if-changed=web/prepare-models.mjs");
  println!("cargo:rerun-if-changed=web/tile-model.mjs");
  let status = std::process::Command::new("node")
    .args(["web/prepare-models.mjs", &std::env::var("OUT_DIR").unwrap()])
    .status()
    .expect("Node.js and Skadi's locked meshoptimizer dependency are needed to prepare meshes");
  assert!(status.success(), "Skadi model preparation failed");
}

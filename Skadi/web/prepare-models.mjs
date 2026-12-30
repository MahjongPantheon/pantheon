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

// Expand only compression. Node transforms, mesh parts and authored materials
// are retained and interpreted by Rust. No meshoptimizer code ships to browsers.
import { rustDimensions } from './tile-model.mjs';
import { MeshoptDecoder } from '../node_modules/meshoptimizer/meshopt_decoder.mjs';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
await MeshoptDecoder.ready;
await writeFile(resolve(process.argv[2], 'tile_dimensions.rs'), rustDimensions());
const root = new URL('../assets/models/', import.meta.url);
for (const name of (await readdir(root)).filter((file) => file.endsWith('.glb'))) {
  const input = await readFile(new URL(name, root));
  const end = 20 + input.readUInt32LE(12);
  const json = JSON.parse(input.subarray(20, end));
  const binary = input.subarray(end + 8);
  const chunks = [];
  let offset = 0;
  for (const view of json.bufferViews) {
    const extension = view.extensions?.EXT_meshopt_compression;
    let decoded;
    if (extension) {
      decoded = Buffer.alloc(extension.count * extension.byteStride);
      MeshoptDecoder.decodeGltfBuffer(
        decoded,
        extension.count,
        extension.byteStride,
        binary.subarray(extension.byteOffset, extension.byteOffset + extension.byteLength),
        extension.mode,
        extension.filter
      );
    } else {
      decoded = binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    }
    view.buffer = 0;
    view.byteOffset = offset;
    view.byteLength = decoded.length;
    delete view.extensions;
    const padding = Buffer.alloc((4 - (decoded.length % 4)) % 4);
    chunks.push(decoded, padding);
    offset += decoded.length + padding.length;
  }
  json.buffers = [{ byteLength: offset }];
  for (const key of ['extensionsRequired', 'extensionsUsed'])
    if (json[key])
      json[key] = json[key].filter((extensionName) => extensionName !== 'EXT_meshopt_compression');
  const content = Buffer.from(JSON.stringify(json));
  const text = Buffer.concat([content, Buffer.alloc((4 - (content.length % 4)) % 4, 32)]);
  const header = Buffer.alloc(20),
    binHeader = Buffer.alloc(8);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + text.length + offset, 8);
  header.writeUInt32LE(text.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(offset, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  await writeFile(
    resolve(process.argv[2], name),
    Buffer.concat([header, text, binHeader, ...chunks])
  );
}

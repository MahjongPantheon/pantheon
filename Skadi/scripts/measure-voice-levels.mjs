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

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const targetLufs = -21;
const peakCeilingDbtp = -1.5;
const loudnessToleranceLu = 0.1;
const normalize = process.argv.includes('--normalize');
if (process.argv.slice(2).some((arg) => arg !== '--normalize'))
  throw new Error('Usage: measure-voice-levels.mjs [--normalize]');
const root = new URL('../assets/characters/', import.meta.url);
const declarations = new Set([
  'chi.mp3',
  'pon.mp3',
  'kan.mp3',
  'riichi.mp3',
  'ron.mp3',
  'tsumo.mp3',
]);
const clips = {};
const replacements = [];
const staging = mkdtempSync(join(tmpdir(), 'skadi-voices-'));
function run(command, args) {
  const result = spawnSync(command, args, { maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.toString());
  return result;
}
function measure(path) {
  const result = run('ffmpeg', [
    '-hide_banner',
    '-nostats',
    '-i',
    path,
    '-af',
    `loudnorm=I=${targetLufs}:TP=${peakCeilingDbtp}:LRA=11:print_format=json`,
    '-f',
    'null',
    '-',
  ]);
  const report = result.stderr
    .toString()
    .match(/\{[^{}]+\}/g)
    ?.at(-1);
  if (!report) throw new Error(`Missing loudness measurement for ${path}`);
  const measured = JSON.parse(report);
  const lufs = Number(measured.input_i);
  const truePeakDbtp = Number(measured.input_tp);
  if (!Number.isFinite(lufs) || !Number.isFinite(truePeakDbtp))
    throw new Error(`No measurable speech in ${path}`);
  return { lufs, truePeakDbtp };
}
function format(path) {
  const result = run('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'a:0',
    '-show_entries',
    'stream=sample_rate,channels',
    '-of',
    'json',
    path,
  ]);
  const stream = JSON.parse(result.stdout.toString()).streams[0];
  return { sampleRate: Number(stream.sample_rate), channels: stream.channels };
}
function sampleCount(path, channels) {
  return (
    run('ffmpeg', ['-v', 'error', '-i', path, '-map', '0:a:0', '-f', 's16le', '-']).stdout.length /
    (2 * channels)
  );
}
function matches(levels) {
  return (
    Math.abs(levels.lufs - targetLufs) <= loudnessToleranceLu + 1e-6 &&
    levels.truePeakDbtp <= peakCeilingDbtp
  );
}
try {
  for (const character of readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const directory = new URL(character.name + '/', root);
    for (const file of readdirSync(directory)
      .filter((name) => declarations.has(name))
      .sort()) {
      const source = fileURLToPath(new URL(file, directory));
      const original = measure(source);
      const info = format(source);
      const samples = sampleCount(source, info.channels);
      let path = source;
      let levels = original;
      if (!matches(original)) {
        if (!normalize)
          throw new Error(`Normalize ${source} with --normalize before recording its levels`);
        path = join(staging, `${character.name}-${file}`);
        let gainDb = targetLufs - original.lufs;
        for (let attempt = 0; attempt < 3; attempt++) {
          // Every attempt uses the original input, avoiding cumulative re-encoding.
          run('ffmpeg', [
            '-v',
            'error',
            '-nostdin',
            '-y',
            '-i',
            source,
            '-map',
            '0:a:0',
            '-map_metadata',
            '0',
            '-af',
            `volume=${gainDb}dB`,
            '-c:a',
            'libmp3lame',
            '-q:a',
            '0',
            '-ar',
            String(info.sampleRate),
            '-ac',
            String(info.channels),
            '-write_xing',
            '1',
            path,
          ]);
          levels = measure(path);
          if (matches(levels)) break;
          gainDb += Math.min(targetLufs - levels.lufs, peakCeilingDbtp - levels.truePeakDbtp);
        }
        if (!matches(levels))
          throw new Error(`Could not normalize ${source} with constant gain and safe peaks`);
        const encoded = format(path);
        if (
          encoded.sampleRate !== info.sampleRate ||
          encoded.channels !== info.channels ||
          sampleCount(path, encoded.channels) !== samples
        )
          throw new Error(`Normalization changed audio timing or format: ${source}`);
        replacements.push({ source, path });
      }
      clips[`characters/${character.name}/${file.slice(0, -4)}`] = {
        sha256: createHash('sha256').update(readFileSync(path)).digest('hex'),
        ...levels,
        ...info,
        samples,
      };
    }
  }
  // Publish only after every staged recording passes loudness, peak and timing checks.
  for (const { source, path } of replacements) copyFileSync(path, source);
  writeFileSync(
    new URL('voice-levels.json', root),
    JSON.stringify({ targetLufs, peakCeilingDbtp, loudnessToleranceLu, clips }, null, 2) + '\n'
  );
  process.stdout.write(
    `Verified ${Object.keys(clips).length} normalized recordings; updated ${replacements.length} MP3s.\n`
  );
} finally {
  rmSync(staging, { recursive: true, force: true });
}

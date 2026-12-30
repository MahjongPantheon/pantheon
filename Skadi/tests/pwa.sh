#!/usr/bin/env bash
# This file is part of Pantheon.
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.

# Check the production service worker with development inspection enabled.
set -euo pipefail
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
./run task Skadi build development
mkdir -p tmp
preview_log=$(mktemp "$root/tmp/skadi_pwa_preview.XXXXXX.log")
preview_pid=''
launcher=''
cleanup() {
  if [[ -z $preview_pid ]]; then
    while read -r marker url pid; do
      if [[ $marker == SKADI_PWA_READY ]]; then preview_pid=$pid; break; fi
    done < "$preview_log"
  fi
  if [[ -n $preview_pid ]]; then ./run exec Skadi kill -TERM "$preview_pid" || true; fi
  if [[ -n $launcher ]]; then wait "$launcher" || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
./run exec Skadi node tests/pwaPreview.mjs > "$preview_log" 2>&1 &
launcher=$!
ready=''
for (( attempt=0; attempt<120; attempt++ )); do
  while IFS= read -r line; do
    if [[ $line == SKADI_PWA_READY\ * ]]; then ready=$line; break; fi
  done < "$preview_log"
  [[ -z $ready ]] || break
  if ! kill -0 "$launcher" 2>/dev/null; then cat "$preview_log"; exit 1; fi
  sleep 0.25
done
[[ -n $ready ]] || { cat "$preview_log"; echo 'Skadi preview did not become ready.' >&2; exit 1; }
read -r _ preview_url preview_pid <<< "$ready"
./run exec Fenrir env SKADI_URL=http://skadi.pantheon.local SKADI_PWA_URL="$preview_url" bash tasks.sh run skadi-pwa.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0 "$@"

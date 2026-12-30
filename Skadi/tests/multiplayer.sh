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

# Run from any directory; all application and browser commands stay in containers.
set -euo pipefail
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
mkdir -p tmp
fixture_log=$(mktemp "$root/tmp/njord_multiplayer_fixture.XXXXXX.log")
fixture_pid=''
launcher=''
cleanup() {
  if [[ -z $fixture_pid ]]; then
    while read -r marker value rest; do
      if [[ $marker == NJORD_MULTIPLAYER_PID ]]; then fixture_pid=$value; break; fi
    done < "$fixture_log"
  fi
  if [[ -n $fixture_pid ]]; then ./run exec Njord kill -TERM "$fixture_pid" || true; fi
  if [[ -n $launcher ]]; then wait "$launcher" || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
./run task Njord multiplayer-fixture > "$fixture_log" 2>&1 &
launcher=$!
ready=''
for (( attempt=0; attempt<120; attempt++ )); do
  while IFS= read -r line; do
    if [[ $line == NJORD_MULTIPLAYER_READY\ * ]]; then ready=$line; break; fi
  done < "$fixture_log"
  [[ -z $ready ]] || break
  if ! kill -0 "$launcher" 2>/dev/null; then cat "$fixture_log"; exit 1; fi
  sleep 0.25
done
[[ -n $ready ]] || { cat "$fixture_log"; echo 'Njord fixture did not become ready.' >&2; exit 1; }
read -r _ fixture_url fixture_pid <<< "$ready"
echo "Real Redis fixture ready; log: $fixture_log"
./run exec Fenrir env SKADI_URL=http://skadi.pantheon.local NJORD_MULTIPLAYER_URL="$fixture_url" bash tasks.sh run skadi-multiplayer.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0 "$@"

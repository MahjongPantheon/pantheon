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

set -euo pipefail
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
mkdir -p tmp
batch=$(python3 -c 'import uuid; print(uuid.uuid4())')
fixture_log=$(mktemp "$root/tmp/messages.XXXXXX.log")
fixture_json=$(mktemp "$root/tmp/messages.XXXXXX.json")
container_file="/tmp/messages-$batch.json"
cleanup() {
  ./run exec Frey pnpm exec tsx app/tests/messagesFixture.ts cleanup "$batch" > "$fixture_log.cleanup.log" 2>&1 || true
  ./run exec Fenrir rm -f "$container_file" || true
  rm -f "$fixture_json"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
./run exec Frey pnpm exec tsx app/tests/messagesFixture.ts create "$batch" > "$fixture_log" 2>&1
python3 - "$fixture_log" "$fixture_json" <<'PY'
import json, pathlib, sys
marker = 'MESSAGES_FIXTURE '
lines = pathlib.Path(sys.argv[1]).read_text().splitlines()
payload = next(line[len(marker):] for line in lines if line.startswith(marker))
pathlib.Path(sys.argv[2]).write_text(json.dumps(json.loads(payload)))
PY
./run copy Fenrir "$fixture_json" ":$container_file"
./run exec Fenrir env SKADI_URL=http://skadi.pantheon.local FREY_URL=http://frey.pantheon.local FORSETI_URL=http://forseti.pantheon.local MESSAGES_FIXTURE="$container_file" bash tasks.sh run skadi-messages.spec.ts --project=chromium-isolated --no-deps --workers=1 --retries=0 "$@"

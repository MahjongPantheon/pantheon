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
mkdir -p "${1:?Report directory required}"
{
  bin/pantheon compose ps --all || true
  ids=$(bin/pantheon compose ps --all -q) || ids=''
  if [[ -n $ids ]]; then
    # State includes OOMKilled and exit codes, without exposing container env.
    bin/pantheon runtime inspect --format '{{.Name}} {{json .State}}' $ids || true
  fi
  bin/pantheon compose logs --no-color --tail=200 || true
} 2>&1 | tee "$1/containers.log"

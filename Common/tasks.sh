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
cd -- "$(dirname -- "$0")"
case "${1:-help}" in
  lint) ./protolint ./proto ;;
  autofix) ./protolint -fix ./proto ;;
  prod-deps) cd tsclients; rm -rf node_modules; pnpm install ;;
  help) echo 'Common tasks: lint autofix prod-deps' ;;
  *) echo "Unknown Common task: $1" >&2; exit 1 ;;
esac

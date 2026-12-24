#!/bin/sh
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

set -eu

service_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
case "${PANTHEON_MODE:-development}" in
  production)
    cd "$service_dir-dist"
    exec node jobs.js "$@"
    ;;
  development)
    cd "$service_dir"
    exec pnpm exec tsx src/jobs.ts "$@"
    ;;
  *) echo 'PANTHEON_MODE must be development or production' >&2; exit 1 ;;
esac

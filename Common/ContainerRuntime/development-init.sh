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
# Shared clients are mounted by every application. Install them once, before
# service installs, rather than letting parallel pnpm processes change the tree.
cd /var/www/html/Common/tsclients
mkdir -p node_modules /.pnpm/cache/pnpm
chown user: node_modules /.pnpm /.pnpm/cache /.pnpm/cache/pnpm
exec su-exec user env HOME=/home/user CI=true XDG_CACHE_HOME=/.pnpm/cache pnpm install --frozen-lockfile \
  --prod=false --prefer-offline --reporter=append-only --store-dir /.pnpm

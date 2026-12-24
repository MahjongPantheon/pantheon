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
service=$1
cd "/var/www/html/$service"
store=${npm_config_store_dir:-/.pnpm}
cache="$store/cache"
mkdir -p node_modules "$store" "$cache/pnpm"
chown user: node_modules "$store" "$cache" "$cache/pnpm"
. /var/www/html/Common/ContainerRuntime/install-slot.sh
echo "$service: waiting for a dependency installation slot"
wait_install_slot "$store"
echo "$service: installing development dependencies"
su-exec user node /var/www/html/Common/ContainerRuntime/refresh-development-client.mjs
# Keep package contents and registry policy metadata across container recreation.
# Only tsclients is invalidated; --force would reinstall every dependency.
su-exec user env HOME=/home/user CI=true XDG_CACHE_HOME="$cache" pnpm install --frozen-lockfile \
  --prod=false --prefer-offline --reporter=append-only --store-dir "$store"

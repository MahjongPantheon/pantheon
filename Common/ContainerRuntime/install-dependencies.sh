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
root=${2:-/var/www/html}
case "$service" in
  Tyr|Forseti|Skadi) exit 0 ;; # Static bundles have no Node.js runtime.
esac
store=${npm_config_store_dir:-/.pnpm/store}
cache="$(dirname "$store")/cache"
mkdir -p "$store" "$cache/pnpm"
chown user: "$store" "$cache" "$cache/pnpm"
. /var/www/html/Common/ContainerRuntime/install-slot.sh
echo "$service: waiting for a dependency installation slot"
wait_install_slot "$store"

install_dependencies() {
  cd "$root/$1"
  mkdir -p node_modules
  chown user: node_modules
  echo "$1: installing dependencies"
  su-exec user env HOME=/home/user CI=true XDG_CACHE_HOME="$cache" pnpm install --frozen-lockfile \
    --reporter=append-only --force --store-dir "$store" "$2"
  # Keep installed packages in .pnpm; only remove legacy caches after success.
  rm -rf node_modules/.pnpm-store
  echo "$1: dependencies installed"
}

case "$service" in
  Frey|Mimir)
    # Source migrations and cron jobs require CLI tools from devDependencies.
    install_dependencies "$service" --prod=false
    ;;
esac
install_dependencies "$service-dist" --prod

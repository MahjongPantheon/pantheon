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
case "${PANTHEON_MODE:-development}" in
  development)
    # Unmodified older tooling containers can still be used for one-off tasks.
    if [ "${PANTHEON_PREPARE_DEVELOPMENT:-false}" != true ]; then exit 0; fi
    ;;
  production) export NODE_ENV=production ;;
  *) echo 'PANTHEON_MODE must be development or production' >&2; exit 1 ;;
esac

ready=/run/pantheon-ready
failed=/run/pantheon-startup-failed
rm -f "$ready" "$failed"
trap 'result=$?; if [ "$result" -ne 0 ]; then echo "$result" > "$failed"; fi' EXIT
if [ "${PANTHEON_MODE:-development}" = development ]; then
  /bin/sh /var/www/html/Common/ContainerRuntime/prepare-development.sh "$service"
  touch "$ready"
  trap - EXIT
  exit 0
fi
/bin/sh /var/www/html/Common/ContainerRuntime/install-dependencies.sh "$service"
node /var/www/html/Common/ContainerRuntime/configure.mjs "$service"
case "$service" in
  Frey|Mimir|Hugin)
    node /var/www/html/Common/ContainerRuntime/wait-db.mjs "$service"
    cd "/var/www/html/$service"
    case "$service" in
      Frey) su-exec user pnpm exec tsx app/database/migrate.ts ;;
      Mimir) su-exec user pnpm exec mikro-orm migration:up --config src/mikro-orm.config.ts ;;
      Hugin) cd ../Hugin-dist; su-exec user node migrate.js ;;
    esac
    ;;
esac
touch "$ready"
trap - EXIT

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
/bin/sh /var/www/html/Common/ContainerRuntime/install-development.sh "$service"
case "$service" in
  Frey|Mimir|Hugin)
    node /var/www/html/Common/ContainerRuntime/wait-db.mjs "$service"
    case "$service" in
      Frey) su-exec user pnpm exec tsx app/database/migrate.ts ;;
      Mimir) su-exec user bash /var/www/html/Mimir/tasks.sh migrate ;;
      Hugin) su-exec user pnpm exec tsx src/migrate.ts ;;
    esac
    ;;
esac
mkdir -p /etc/supervisor.d
if [ "${PANTHEON_DEV_WATCH:-false}" = true ]; then
  cat > /etc/supervisor.d/development.conf <<EOF
[program:development]
command = su-exec user bash /var/www/html/$service/tasks.sh dev
directory = /var/www/html/$service
environment = HOME="/home/user"
autostart = true
autorestart = unexpected
startsecs = 2
stopasgroup = true
killasgroup = true
stdout_logfile = /dev/stdout
stderr_logfile = /dev/stderr
stdout_logfile_maxbytes = 0
stderr_logfile_maxbytes = 0
EOF
else
  rm -f /etc/supervisor.d/development.conf
fi

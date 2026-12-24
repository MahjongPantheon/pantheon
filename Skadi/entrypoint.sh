#!/bin/bash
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

export HOME=/home/user
echo "export PS1=\"|\033[1;31m Skadi container \033[0m~> \$PWD (\\u) \\$ \"" > /etc/profile.d/external.sh

if [ "${PANTHEON_MODE:-development}" = production ]; then
  export NODE_ENV=production
fi
if [ "${PANTHEON_DEV_WATCH:-false}" = true ]; then
  cp /etc/nginx/skadi-development.conf /etc/nginx/http.d/skadi.conf
else
  cp /etc/nginx/skadi-static.conf /etc/nginx/http.d/skadi.conf
fi
/prepare-service.sh Skadi

# composer care
mkdir -p /home/user/.composer-cache
chown user /home/user/.composer-cache

echo 'Starting NGINX';
exec supervisord -c /etc/supervisord.conf


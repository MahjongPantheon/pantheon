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
cd /var/www/html/Common/tsclients
pnpm install --frozen-lockfile
cd "/var/www/html/$service"
# Build tools are needed even when the final worker uses NODE_ENV=production.
pnpm install --frozen-lockfile
mkdir -p "../$service-dist"
PANTHEON_IMAGE_BUILD=1 NODE_ENV=production bash "/var/www/html/$service/tasks.sh" build
bash "/var/www/html/$service/tasks.sh" prebuild
# Remove build dependencies in the same RUN layer that installed them. Runtime
# dependencies are installed into volumes by prepare.sh on every production start.
rm -rf "/var/www/html/$service/node_modules" /var/www/html/Common/tsclients/node_modules
# Source is retained for migration CLIs and cron jobs, which run as user.
chown -R user: "/var/www/html/$service" "/var/www/html/$service-dist"

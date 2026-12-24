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

# Owning service commands; normally invoked in a container by bin/pantheon.
set -euo pipefail
task_directory=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
self="$task_directory/tasks.sh"
cd "$task_directory"
action=${1:-help}; if (( $# )); then shift; fi
source ../Common/ContainerRuntime/service-tasks.sh
case "$action" in
  deps)
    pnpm install --frozen-lockfile
    pnpm exec playwright install --with-deps
    ;;
  dev-deps)
    pnpm install --no-frozen-lockfile
    pnpm exec playwright install --with-deps
    ;;
  run)
    CI=true ./node_modules/.bin/playwright test "$@"
    ;;
  profile-skadi)
    node scripts/profile-skadi.mjs "$@"
    ;;
  profile-skadi-native)
    node scripts/profile-skadi-native.mjs "$@"
    ;;
  ui-proxy)
    cp fenrir-container.nginx.conf /etc/nginx/conf.d/fenrir.conf
    nginx -t
    nginx -s reload
    ;;
  ui)
    bash "$self" ui-proxy
    echo 'Open Playwright UI at http://localhost:4011 (Ctrl+C to stop).'
    env -u CI ./node_modules/.bin/playwright test --ui --ui-host=127.0.0.1 --ui-port=4017 --workers=1 --retries=0 "$@"
    ;;
  help) echo "Fenrir tasks: deps dev-deps run profile-skadi profile-skadi-native ui-proxy ui $common_tasks" ;;
  *) common_task "$action" "$@" ;;
esac

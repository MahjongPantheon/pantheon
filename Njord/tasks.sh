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
task_directory=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$task_directory"
action=${1:-help}; if (( $# )); then shift; fi
source ../Common/ContainerRuntime/service-tasks.sh
case "$action" in
  benchmark) pnpm exec tsx app/benchmark/main.ts "$@" ;;
  profile-owner) pnpm exec tsx app/tests/profileOwner.ts "$@" ;;
  multiplayer-fixture) pnpm exec tsx app/tests/multiplayerServer.ts ;;
  migrate-replays) pnpm exec tsx app/tools/migrateReplays.ts "$@" ;;
  test|test-verbose)
    pnpm exec vitest run --coverage "$@"
    ;;
  build)
    pnpm exec tsc --project tsconfig.build.json --noEmit
    pnpm exec esbuild server.ts worker.ts --bundle --platform=node --format=cjs --packages=external --alias:tsclients=../Common/tsclients --outdir=dist
    ;;
  prebuild)
    mkdir -p ../Njord-dist
    cp -R dist/. ../Njord-dist/
    cp package.json pnpm-lock.yaml pnpm-workspace.yaml ../Njord-dist/
    ;;
  dev)
    bash ./start-dev.sh
    ;;
  reload) supervisorctl restart 'njord:*' ;;
  help) echo "Tasks: benchmark profile-owner test test-verbose multiplayer-fixture migrate-replays build prebuild dev $common_tasks" ;;
  *) common_task "$action" "$@" ;;
esac

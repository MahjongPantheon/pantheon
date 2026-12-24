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
# Standard application commands run in the owning development container.
# Browser smoke checks use the host's Fenrir installation and Chromium.
if [[ $task_directory != /var/www/html/Skadi ]]; then
  case "$action" in
    serve|browser|help) ;;
    *) exec ../run task Skadi "$action" "$@" ;;
  esac
fi
wasm() { mkdir -p generated/models; node web/prepare-models.mjs generated/models; wasm-pack build --release --target web --out-dir pkg --locked; }
case "$action" in
  wasm) wasm ;;
  build)
    wasm
    pnpm exec tsc --noEmit
    pnpm exec vite build --mode "${1:-production}" --configLoader runner
    ;;
  bundle) pnpm exec vite build --mode "${1:-development}" --configLoader runner ;;
  dev) wasm; pnpm exec vite --host 0.0.0.0 --clearScreen=false --configLoader runner ;;
  prebuild)
    find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.woff2' -o -name '*.glb' -o -name '*.wasm' -o -name '*.svg' \) -exec gzip -k -9 -f {} +
    mkdir -p ../Skadi-dist
    cp -R dist/. ../Skadi-dist/
    ;;
  cleanup-prebuilts) : ;;
  test|test-verbose)
    node --test tests/*.test.mjs
    cargo test --locked
    cargo fmt --check
    cargo clippy --locked --target wasm32-unknown-unknown -- -D warnings
    ;;
  format) pnpm exec oxfmt --write "$@" ;;
  check) common_task typecheck; common_task oxfmt ;;
  parity) node tests/replay-reference.mjs; cargo test --locked compare_common_replays -- --ignored ;;
  serve) node web/serve.mjs ;;
  browser) node tests/browser.mjs "$@" ;;
  i18n-extract|i18n-update)
    if [[ $action == i18n-extract ]]; then
      ./node_modules/.bin/stex -s 'app/**/*.ts' -o app/i18n/messages.pot.json
      ./node_modules/.bin/jsonpo -s app/i18n/messages.pot.json -o app/i18n/messages.pot --printOccurences
      rm app/i18n/messages.pot.json
      for lang in ru be de ko jp cn ema; do msgmerge --no-fuzzy-matching -s -U "app/i18n/$lang.po" app/i18n/messages.pot --backup=none; done
    else
      for lang in ru be de ko jp cn ema; do ./node_modules/.bin/pojson -s "app/i18n/$lang.po" -o "app/i18n/$lang.json" --withMeta; done
    fi
    ;;
  help) echo "Skadi tasks: build [mode] wasm bundle dev prebuild test parity browser serve i18n-extract i18n-update $common_tasks" ;;
  *) common_task "$action" "$@" ;;
esac

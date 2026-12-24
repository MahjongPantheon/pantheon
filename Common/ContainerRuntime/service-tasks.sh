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

# Sourced by service tasks.sh files after changing into the owning directory.
common_tasks='deps dev-deps oxlint oxfmt typecheck format autofix'
common_task() {
  local action=$1; shift
  case "$action" in
    deps) pnpm install --frozen-lockfile "$@" ;;
    dev-deps) pnpm install --no-frozen-lockfile "$@" ;;
    oxlint) pnpm exec oxlint . "$@" ;;
    oxfmt) pnpm exec oxfmt --check "$@" ;;
    typecheck) pnpm exec tsc --project tsconfig.json --noEmit "$@" ;;
    format) pnpm exec oxfmt "$@" ;;
    autofix) pnpm exec oxlint . --fix "$@"; pnpm exec oxfmt ;;
    *) echo "Unknown task: $action (see tasks.sh help)" >&2; exit 1 ;;
  esac
}

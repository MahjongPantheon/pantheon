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

# Sourced by dependency installers. The shared store limits memory-heavy pnpm
# processes across containers; flock releases the slot even after a crash.
wait_install_slot() {
  while :; do
    for install_slot in 1 2; do
      exec 9>"$1/install-$install_slot.lock"
      if flock -n 9; then return; fi
      exec 9>&-
    done
    sleep 1
  done
}

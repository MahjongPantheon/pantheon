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

replay_directory=${1:-/var/lib/pantheon/replays}
archive_directory=${2:-/var/lib/postgresql/backup/replays}

if [ ! -d "$replay_directory" ]; then
  echo "Replay directory is unavailable: $replay_directory" >&2
  exit 1
fi

mkdir -p "$archive_directory"
staging=$(mktemp -d "$archive_directory/.staging.XXXXXX")
trap 'rm -rf -- "$staging"' EXIT
trap 'exit 1' HUP INT TERM

# Complete every archive before replacing the previous backup. In-progress
# replay writes end in .tmp; only their final, atomically published files matter.
for folder in "$replay_directory"/*; do
  [ -d "$folder" ] || continue
  prefix=${folder##*/}
  tar czf "$staging/$prefix.tar.gz" --exclude='*.tmp' -C "$replay_directory" "./$prefix"
done

for archive in "$archive_directory"/*.tar.gz; do
  [ -f "$archive" ] || continue
  [ -f "$staging/${archive##*/}" ] || rm -- "$archive"
done
for archive in "$staging"/*.tar.gz; do
  [ -f "$archive" ] || continue
  mv -f -- "$archive" "$archive_directory/"
done

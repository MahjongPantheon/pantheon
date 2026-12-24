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

backup_directory=${1:-/var/lib/postgresql/backup}
replay_directory=${2:-/var/lib/pantheon/replays}
script_directory=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

if [ ! -d "$replay_directory" ]; then
  echo "Replay directory is unavailable: $replay_directory" >&2
  exit 1
fi
cd "$backup_directory"
backup_directory=$(pwd)
rm -rf frey2 mimir2 hugin
for database in frey2 mimir2 hugin; do
  pg_dump --clean -Z0 -Fd "$database" -f "$database"
  (cd "$database" && zstd -T4 -9 --rm ./*)
done

sh "$script_directory/backup-replays.sh" "$replay_directory" "$backup_directory/replays"
git add --all -- frey2 mimir2 hugin replays ':(exclude,glob)replays/.staging.*/**'
if ! git diff --cached --quiet; then
  git commit -m "Backup @ $(date)"
fi

if [ -z "${BACKUP_GIT_REMOTE:-}" ]; then
  echo "No remote backups are set up"
  exit 0
fi
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$BACKUP_GIT_REMOTE"
else
  git remote add origin "$BACKUP_GIT_REMOTE"
fi

if git push origin main 2>"$script_directory/gitpush.log"; then
  echo "Success"
else
  echo "Backup failed!"
  bash "$script_directory/err_mailer.sh" "$script_directory/gitpush.log"
  exit 1
fi

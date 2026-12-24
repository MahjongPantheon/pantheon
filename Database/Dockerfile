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

FROM alpine:3.24.3

# PostgreSQL runtime plus initialization, compression and remote-backup tools.
RUN apk add --no-cache bash ca-certificates curl git openssh postgresql16 su-exec tzdata zstd
ENV TIMEZONE=Europe/Berlin
ENV LANG=en_US.utf8
RUN cp /usr/share/zoneinfo/${TIMEZONE} /etc/localtime && \
    echo "${TIMEZONE}" > /etc/timezone
RUN mkdir -p /home/user /etc/profile.d

ENV PGDATA=/var/lib/postgresql/data
ENV POSTGRES_PASSWORD=pgpass

# copy entry point
COPY --chmod=755 entrypoint.sh /entrypoint.sh

# copy db init scripts
RUN mkdir -p /container-entrypoint-initdb.d
COPY dbinit_mimir2.sql /container-entrypoint-initdb.d/dbinit_mimir2.sql
COPY dbinit_frey2.sql /container-entrypoint-initdb.d/dbinit_frey2.sql
COPY dbinit_hugin.sql /container-entrypoint-initdb.d/dbinit_hugin.sql
COPY mimir_privileges.sql /container-entrypoint-initdb.d/mimir_privileges.sql
COPY create_frey2_db.sh /create_frey2_db.sh
COPY create_mimir2_db.sh /create_mimir2_db.sh
COPY ensure_mimir_migrations_privileges.sh /ensure_mimir_migrations_privileges.sh
COPY tasks.sh /var/lib/postgresql/tasks.sh

# Copy cron defs
COPY cron/tabs/postgres /var/spool/cron/crontabs/postgres
COPY cron/backup.sh /var/lib/postgresql/backup.sh
COPY cron/backup-replays.sh /var/lib/postgresql/backup-replays.sh

# Folders init
RUN mkdir -p /run/postgresql && chown postgres /run/postgresql
RUN mkdir -p /var/lib/postgresql/.ssh && chown postgres /var/lib/postgresql/.ssh
RUN mkdir -p /var/lib/postgresql/backup && chown postgres /var/lib/postgresql/backup

# Git backups related
RUN echo "" > /var/lib/postgresql/.gitconfig
RUN echo "[user]" >> /var/lib/postgresql/.gitconfig
RUN echo "    email = pantheon_backup@pantheon.local" >> /var/lib/postgresql/.gitconfig
RUN echo "    name = Pantheon Backup" >> /var/lib/postgresql/.gitconfig
COPY err_mailer.sh /var/lib/postgresql/err_mailer.sh

# Entry point
CMD ["/entrypoint.sh"]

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

ARG CONTAINER_ARCH=amd64
ARG BASE_TAG=latest
FROM ghcr.io/mahjongpantheon/pantheon-container-base-v4-${CONTAINER_ARCH}:${BASE_TAG} AS development

RUN apk add --no-cache postfix rsyslog opendkim opendkim-utils ca-certificates

COPY       Hermod/configs/supervisord.conf     /etc/supervisord.conf
COPY       Hermod/configs/rsyslog*.conf        /etc/
COPY       Hermod/configs/opendkim.conf        /etc/opendkim/opendkim.conf
COPY       Hermod/configs/smtp_header_checks   /etc/postfix/smtp_header_checks
COPY       Hermod/scripts/*.sh                 /

# copy nginx configs
COPY Hermod/hermod-container.nginx.conf /etc/nginx/http.d/hermod.conf
RUN        chmod +x /run.sh /opendkim.sh

USER       root
WORKDIR    /tmp

# Folders init
RUN mkdir -p /etc/opendkim/keys
RUN mkdir -p /var/www/html/Hermod /var/www/html/Hermod-dist

EXPOSE     587 25
CMD        ["/bin/sh", "-c", "/run.sh"]

# Build artifacts in CI; install runtime dependencies into volumes at startup.
COPY Common /var/www/html/Common
COPY Hermod /var/www/html/Hermod
COPY --chmod=755 Common/ContainerRuntime/prepare.sh /prepare-service.sh
ENV PANTHEON_MODE=development
ENV PANTHEON_PRODUCTION_WORKERS=false
ENV PANTHEON_DEV_WATCH=false
RUN mkdir -p /etc/supervisor.d && printf '\n[include]\nfiles = /etc/supervisor.d/*.conf\n' >> /etc/supervisord.conf

FROM development AS production
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    --mount=type=cache,target=/root/.cache/pnpm \
    /bin/sh /var/www/html/Common/ContainerRuntime/build.sh Hermod
ENV PANTHEON_MODE=production
ENV PANTHEON_PRODUCTION_WORKERS=true

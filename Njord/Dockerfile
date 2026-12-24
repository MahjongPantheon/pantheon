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

# copy entry point
COPY --chmod=755 Njord/entrypoint.sh /entrypoint.sh
# copy supervisor config
COPY Njord/supervisord.conf /etc/supervisord.conf
# copy nginx configs
COPY Njord/njord-container.nginx.conf /etc/nginx/http.d/njord.conf
# Folders init
RUN mkdir -p /var/www/html/Njord
RUN mkdir -p /var/www/html/Njord-dist

# Build artifacts in CI; install runtime dependencies into volumes at startup.
COPY Common /var/www/html/Common
COPY Njord /var/www/html/Njord
COPY --chmod=755 Common/ContainerRuntime/prepare.sh /prepare-service.sh
ENV PANTHEON_MODE=development
ENV PANTHEON_PRODUCTION_WORKERS=false
ENV PANTHEON_DEV_WATCH=false
RUN mkdir -p /etc/supervisor.d && printf '\n[include]\nfiles = /etc/supervisor.d/*.conf\n' >> /etc/supervisord.conf

FROM development AS production
COPY --from=riichi_node . /var/www/riichi-rs/release/node
# Temporary local package dependency, supplied as a separate BuildKit context.
COPY --from=mahjong_bot_node . /var/www/rs-mahjong-bot/release/node
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    --mount=type=cache,target=/root/.cache/pnpm \
    /bin/sh /var/www/html/Common/ContainerRuntime/build.sh Njord
ENV PANTHEON_MODE=production
ENV PANTHEON_PRODUCTION_WORKERS=true

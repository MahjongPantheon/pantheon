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
FROM rust:1.100.0-alpine3.24 AS rust-toolchain
RUN apk add --no-cache build-base pkgconf openssl-dev openssl-libs-static && \
    rustup component add rustfmt clippy && \
    rustup target add wasm32-unknown-unknown && \
    cargo install wasm-pack --version 0.15.1 --locked && \
    cargo install wasm-bindgen-cli --version 0.2.130 --locked && \
    rm -rf /usr/local/cargo/registry /usr/local/cargo/git

FROM ghcr.io/mahjongpantheon/pantheon-container-base-v4-${CONTAINER_ARCH}:${BASE_TAG} AS runtime
COPY --chmod=755 Skadi/entrypoint.sh /entrypoint.sh
COPY Skadi/skadi-container.nginx.conf /etc/nginx/http.d/skadi.conf
COPY Skadi/skadi-container.nginx.conf /etc/nginx/skadi-static.conf
COPY Skadi/skadi-development.nginx.conf /etc/nginx/skadi-development.conf
COPY Common /var/www/html/Common
COPY --chmod=755 Common/ContainerRuntime/prepare.sh /prepare-service.sh
COPY Common/ContainerRuntime/static-supervisord.conf /etc/supervisord.conf
RUN mkdir -p /var/www/html/Skadi /var/www/html/Skadi-dist /etc/supervisor.d && \
    printf '\n[include]\nfiles = /etc/supervisor.d/*.conf\n' >> /etc/supervisord.conf
ENV PANTHEON_MODE=development
ENV PANTHEON_PRODUCTION_WORKERS=false
ENV PANTHEON_DEV_WATCH=false

FROM runtime AS development
RUN apk add --no-cache build-base binaryen
COPY --from=rust-toolchain /usr/local/cargo/bin /usr/local/cargo/bin
COPY --from=rust-toolchain /usr/local/rustup /usr/local/rustup
ENV PATH="/usr/local/cargo/bin:${PATH}"
ENV RUSTUP_HOME=/usr/local/rustup
ENV RUSTUP_TOOLCHAIN=1.100.0
ENV CARGO_HOME=/home/user/.cargo
COPY Skadi /var/www/html/Skadi

FROM development AS compiled
ARG TARGETARCH
COPY --from=riichi_bundlers . /var/www/riichi-rs/release/bundlers
RUN --mount=type=cache,id=skadi-cargo-${TARGETARCH},target=/home/user/.cargo \
    --mount=type=cache,id=skadi-target-${TARGETARCH},target=/var/www/html/Skadi/target \
    --mount=type=cache,target=/root/.local/share/pnpm/store \
    --mount=type=cache,target=/root/.cache/pnpm \
    /bin/sh /var/www/html/Common/ContainerRuntime/build.sh Skadi

# The published static client needs neither Cargo nor the Rust compiler.
FROM runtime AS production
COPY --from=compiled /var/www/html/Skadi-dist /var/www/html/Skadi-dist
RUN chown -R user: /var/www/html/Skadi-dist
ENV PANTHEON_MODE=production
ENV PANTHEON_PRODUCTION_WORKERS=true

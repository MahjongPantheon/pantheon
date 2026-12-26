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

# Install official static Linux releases; keep bindgen in sync with Cargo.lock.
set -eu

wasm_pack_version=0.15.1
wasm_bindgen_version=0.2.130
case "${1:-}" in
  amd64|x86_64)
    target=x86_64-unknown-linux-musl
    wasm_pack_sha256=410101009739b9d01c7d5affaaad6e9c9a24b4cba6791a4805db8e89b9bf7af2
    wasm_bindgen_sha256=9687f3bb551b9f66f37ed32a40d7913a00f7962db653054e56857bc306c3227f
    ;;
  arm64|aarch64)
    target=aarch64-unknown-linux-musl
    wasm_pack_sha256=7004853c7925ae1984033b5f25866ec604bbc921ef956d5e6c5595bc5af6d30c
    wasm_bindgen_sha256=99ffc93ce80081b91632e2b539b782821a8f3439ab0fddc645287462b2f55d3d
    ;;
  *) echo "Unsupported Wasm tooling architecture: ${1:-missing}" >&2; exit 1 ;;
esac

destination=${2:-/usr/local/cargo/bin}
staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT
trap 'exit 1' HUP INT TERM
wasm_pack=wasm-pack-v${wasm_pack_version}-${target}
wasm_bindgen=wasm-bindgen-${wasm_bindgen_version}-${target}
curl --fail --location --silent --show-error --connect-timeout 30 --max-time 180 --retry 3 --retry-all-errors \
  --output "$staging/wasm-pack.tar.gz" \
  "https://github.com/wasm-bindgen/wasm-pack/releases/download/v${wasm_pack_version}/${wasm_pack}.tar.gz"
curl --fail --location --silent --show-error --connect-timeout 30 --max-time 180 --retry 3 --retry-all-errors \
  --output "$staging/wasm-bindgen.tar.gz" \
  "https://github.com/wasm-bindgen/wasm-bindgen/releases/download/${wasm_bindgen_version}/${wasm_bindgen}.tar.gz"
# Verify both archives before extracting or replacing any installed tools.
printf '%s  %s\n%s  %s\n' \
  "$wasm_pack_sha256" "$staging/wasm-pack.tar.gz" \
  "$wasm_bindgen_sha256" "$staging/wasm-bindgen.tar.gz" | sha256sum -c -
tar -xzf "$staging/wasm-pack.tar.gz" -C "$staging"
tar -xzf "$staging/wasm-bindgen.tar.gz" -C "$staging"
mkdir -p "$destination"
install -m 755 "$staging/$wasm_pack/wasm-pack" "$destination/wasm-pack"
for binary in wasm-bindgen wasm-bindgen-test-runner wasm2es6js; do
  install -m 755 "$staging/$wasm_bindgen/$binary" "$destination/$binary"
done

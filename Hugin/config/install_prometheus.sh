#!/bin/bash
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


set -ex
ARCH=$(uname -m)

mkdir -p /opt/prometheus
cd /opt/prometheus

if [ "$ARCH" == "x86_64" ]; then
  echo "Installing for x86_64";
  curl --fail https://github.com/prometheus/prometheus/releases/download/v2.55.1/prometheus-2.55.1.linux-amd64.tar.gz -L -o prometheus.tar.gz
  curl --fail https://github.com/prometheus/node_exporter/releases/download/v1.8.2/node_exporter-1.8.2.linux-amd64.tar.gz -L -o node_exporter.tar.gz
else
  echo "Installing for arm64";
  curl --fail https://github.com/prometheus/prometheus/releases/download/v2.55.1/prometheus-2.55.1.linux-arm64.tar.gz -L -o prometheus.tar.gz
  curl --fail https://github.com/prometheus/node_exporter/releases/download/v1.8.2/node_exporter-1.8.2.linux-arm64.tar.gz -L -o node_exporter.tar.gz
fi

tar -xvzf prometheus.tar.gz
tar -xvzf node_exporter.tar.gz
rm prometheus.tar.gz
rm node_exporter.tar.gz

mv prometheus*/prometheus /usr/local/bin/
mv prometheus*/promtool /usr/local/bin/
mkdir -p /etc/prometheus
mv prometheus*/prometheus.yml /etc/prometheus/
mkdir -p /var/lib/prometheus

mv prometheus*/consoles/ /etc/prometheus/
mv prometheus*/console_libraries/ /etc/prometheus/

mv node_exporter*/node_exporter /usr/local/bin/

cat /prometheus_partial_config.conf >> /etc/prometheus/prometheus.yml

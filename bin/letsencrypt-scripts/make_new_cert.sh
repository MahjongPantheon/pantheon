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


cd /home/certbotrunner/letsencrypt/

certbot \
    --config-dir=./conf \
    --work-dir=./workdir \
    --logs-dir=./logs \
    certonly --webroot \
    -w /srv/assist.pantheon.org -d assist.pantheon.org \
    -w /srv/manage.pantheon.org -d manage.pantheon.org \
    -w /srv/gameapi.pantheon.org/www -d gameapi.pantheon.org \
    -w /srv/userapi.pantheon.org/www -d userapi.pantheon.org \
    -w /srv/rating.pantheon.org/www -d rating.pantheon.org \
    -w /srv/syslog.pantheon.org/www -d syslog.pantheon.org \
    -w /srv/storage.pantheon.org/www -d storage.pantheon.org

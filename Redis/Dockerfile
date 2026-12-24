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

RUN apk add --no-cache redis su-exec tzdata
ENV TIMEZONE=Europe/Berlin
RUN cp /usr/share/zoneinfo/${TIMEZONE} /etc/localtime && \
    echo "${TIMEZONE}" > /etc/timezone && \
    mkdir -p /home/user /etc/profile.d

# copy entry point
COPY --chmod=755 entrypoint.sh /entrypoint.sh

RUN mkdir -p /var/lib/redis && chown redis /var/lib/redis

RUN sed -i "s|bind 127.0.0.1 -::1|# bind 127.0.0.1 -::1|g" /etc/redis.conf
RUN sed -i "s|protected-mode yes|protected-mode no|g" /etc/redis.conf
RUN echo "user redis on allkeys allchannels allcommands -DEBUG ~* >redispass" >> /etc/redis.conf

# Entry point
CMD ["/entrypoint.sh"]


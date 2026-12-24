#!/usr/bin/env bash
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

set -e

echo "export PS1=\"|\033[1;31m Hermod container \033[0m~> \$PWD (\\u) \\$ \"" > /etc/profile.d/external.sh

if [ "${PANTHEON_MODE:-development}" = production ]; then
  export NODE_ENV=production
fi
/prepare-service.sh Hermod

. /common.sh
. /common-run.sh

announce_startup                    # Print startup banner
setup_timezone                      # Check if we need to configure the container timezone
rsyslog_log_format                  # Setup rsyslog output format
reown_folders                       # Make and reown postfix folders
postfix_disable_utf8                # Disable SMTPUTF8, because libraries (ICU) are missing in alpine
postfix_create_aliases              # Update aliases database. It's not used, but postfix complains if the .db file is missing
postfix_disable_local_mail_delivery # Disable local mail delivery
postfix_disable_domain_relays       # Don't relay for any domains
postfix_increase_header_size_limit  # Increase the allowed header size, the default (102400) is quite smallish
postfix_restrict_message_size       # Restrict the size of messages (or set them to unlimited)
postfix_reject_invalid_helos        # Reject invalid HELOs
postfix_set_hostname                # Set up host name
postfix_set_relay_tls_level         # Set TLS level security for relays
postfix_setup_networks              # Set MYNETWORKS
postfix_setup_debugging             # Enable debugging, if defined
postfix_setup_sender_domains        # Configure allowed sender domains
postfix_setup_masquarading          # Setup masquaraded domains
postfix_setup_header_checks         # Enable SMTP header checks, if defined
postfix_setup_dkim                  # Configure DKIM, if enabled
postfix_custom_commands             # Apply custom postfix settings
opendkim_custom_commands            # Apply custom OpenDKIM settings
postfix_open_submission_port        # Enable the submission port
execute_post_init_scripts           # Execute any scripts found in /docker-init.db/
postfix_setup_relayhost             # Setup a relay host, if defined

chown -R opendkim:opendkim /etc/opendkim/keys
chown -R postfix:postfix /var/spool/postfix/*
chown -R postfix:postdrop /var/spool/postfix/public
chown -R postfix:postdrop /var/spool/postfix/maildrop

notice "Starting: ${emphasis}rsyslog${reset}, ${emphasis}postfix${reset}$DKIM_ENABLED"
exec supervisord -c /etc/supervisord.conf

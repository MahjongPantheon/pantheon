# Pantheon installation steps on clean VPS

Steps described here were executed during last moving of Pantheon main instance from one server to another. New server
was running clean Debian 12 Bookworm. Note that if you run different distro, package names and package installation
commands must be adjusted accordingly.

### Prerequisites

- The service provider stated that port 25 was not blocked in any way, so nothing should prevent the system from
  sending emails.
- Server IP was not included in any blocklists and spamlists.
- Note that less popular TLDs can be the reason of issues during sending emails (check with TLD status if required).

I'll use vim as editor of choice, you can use nano or any other editor as well.

### Initial configuration of the host

All following commands are run as root.

```bash
apt update
apt upgrade
apt install htop vim iptables mailutils apache2-utils

# change port to some other to prevent malicious ssh login attempts:
vi /etc/ssh/sshd_config # edit port here
systemctl reload sshd

# here select all locales you want to have in your system
dpkg-reconfigure locales
 
# here select "internet site; mail is sent and received directly using SMTP"
dpkg-reconfigure exim4-config

# test sending email, enter address to send email to, enter some test text, and then press Ctrl-D to send the email.
mail -s 'TEST'

# Check logs in a while for email status. It should be sent (maybe with a warning)
cat /var/log/exim4/mainlog

# Install docker engine:
for pkg in docker.io docker-doc docker-compose podman-docker containerd runc; do sudo apt-get remove $pkg; done
apt-get install ca-certificates curl
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian \
     $(. /etc/os-release && echo "$VERSION_CODENAME") stable" |   sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
apt-get install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Check that docker is set up correctly
docker run hello-world

# Enable autostart of docker services
systemctl enable docker.service
systemctl enable containerd.service

# Add a local user so you won't need to login as root (good practice in general)    

adduser YOUR_USERNAME
usermod -aG docker YOUR_USERNAME
usermod -aG sudo YOUR_USERNAME
```

After the user is created and added to these groups, you may log in with this user and use docker commands as well as
`sudo` command.

### Setting up local users and pantheon folder

All following commands are run from the user account (all `sudo` commands can be run as root as well).

```bash
# zsh is optional, if you want a better shell :)
sudo apt install nginx certbot zsh
# install zsh goodies (also optional)
sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)"

# add separate non-root user for certificates handling
sudo adduser certbotrunner
sudo mkdir /home/certbotrunner/letsencrypt/
sudo chown -R certbotrunner /home/certbotrunner/letsencrypt/

# Make a folder for pantheon and clone the repo there
sudo mkdir -p /srv/__pantheon
sudo chown YOUR_USERNAME /srv/__pantheon
cd /srv/__pantheon
git clone https://github.com/MahjongPantheon/pantheon.git . # note the trailing dot

# Create directories for letsencrypt bot
sudo mkdir /srv/__pantheon/Bragi-dist/.well-known
sudo mkdir /srv/__pantheon/Tyr-dist/.well-known
sudo mkdir /srv/__pantheon/Forseti-dist/.well-known
sudo mkdir /srv/__pantheon/Sigrun-dist/.well-known
sudo mkdir /srv/__pantheon/Gullveig/www/.well-known
sudo mkdir /srv/__pantheon/Mimir/www/.well-known
sudo mkdir /srv/__pantheon/Frey/www/.well-known
sudo mkdir /srv/__pantheon/Hugin/www/.well-known

# Assign proper owner to created directories
sudo chown certbotrunner /srv/__pantheon/Bragi-dist/.well-known
sudo chown certbotrunner /srv/__pantheon/Tyr-dist/.well-known
sudo chown certbotrunner /srv/__pantheon/Forseti-dist/.well-known
sudo chown certbotrunner /srv/__pantheon/Sigrun-dist/.well-known
sudo chown certbotrunner /srv/__pantheon/Gullveig/www/.well-known
sudo chown certbotrunner /srv/__pantheon/Mimir/www/.well-known
sudo chown certbotrunner /srv/__pantheon/Frey/www/.well-known
sudo chown certbotrunner /srv/__pantheon/Hugin/www/.well-known

# Make a directory for pgadmin root to issue the certificate
sudo mkdir /srv/pgadmin
sudo mkdir /srv/pgadmin/.well-known
sudo chown certbotrunner /srv/pgadmin/.well-known

# Make a directory for grafana root to issue the certificate
sudo mkdir /srv/grafana
sudo mkdir /srv/grafana/.well-known
sudo chown certbotrunner /srv/grafana/.well-known
```

### Scripts for letsencrypt SSL certificates setup

Now we need to setup letsencrypt certificates update on host machine. Make some scripts in
`/home/certbotrunner/letsencrypt/` directory as root:

- Script named `make_new_cert.sh`:

```bash
#!/bin/bash

cd /home/certbotrunner/letsencrypt/

# List the root directories and the corresponding domains here (after -d flag)
certbot \
    --config-dir=./conf \
    --work-dir=./workdir \
    --logs-dir=./logs \
    certonly --webroot \
    -w /srv/__pantheon/Bragi-dist -d pantheon.org \
    -w /srv/pgadmin -d database.pantheon.org \
    -w /srv/grafana -d monitoring.pantheon.org \
    -w /srv/__pantheon/Tyr-dist -d assist.pantheon.org \
    -w /srv/__pantheon/Forseti-dist -d manage.pantheon.org \
    -w /srv/__pantheon/Mimir/www -d gameapi.pantheon.org \
    -w /srv/__pantheon/Frey/www -d userapi.pantheon.org \
    -w /srv/__pantheon/Sigrun-dist -d rating.pantheon.org \
    -w /srv/__pantheon/Hugin/www -d syslog.pantheon.org \
    -w /srv/__pantheon/Gullveig/www -d storage.pantheon.org

```

- Script named `update_cert.sh`

```bash
#!/bin/bash

cd /home/certbotrunner/letsencrypt/

echo "Updating certs..."
certbot \
    --config-dir=./conf \
    --work-dir=./workdir \
    --logs-dir=./logs \
    renew --verbose
echo "Success!"

```

- Script named `copy_certs.sh`

```bash
#!/bin/bash

# Note that you'll need to adjust paths in /home/certbotrunner/letsencrypt/conf/live accordingly 
# after the certificates are prepared.  
cp /home/certbotrunner/letsencrypt/conf/live/pantheon.org-0001/cert.pem /etc/nginx/cert/
cp /home/certbotrunner/letsencrypt/conf/live/pantheon.org-0001/chain.pem /etc/nginx/cert/
cp /home/certbotrunner/letsencrypt/conf/live/pantheon.org-0001/fullchain.pem /etc/nginx/cert/
cp /home/certbotrunner/letsencrypt/conf/live/pantheon.org-0001/privkey.pem /etc/nginx/cert/
systemctl reload nginx

```

As root, add execution flag for all created scripts:
```bash
chmod +x *.sh
```

Add the following lines to your `/etc/crontab` (using `sudo vi /etc/crontab`):

```cronexp

12 3 * * * certbotrunner /bin/bash /home/certbotrunner/letsencrypt/update_cert.sh
12 15 * * * certbotrunner /bin/bash /home/certbotrunner/letsencrypt/update_cert.sh
22 3 * * * root /bin/bash /home/certbotrunner/letsencrypt/copy_certs.sh
22 15 * * * root /bin/bash /home/certbotrunner/letsencrypt/copy_certs.sh

```

You may note that most of these actions are already automated by certbot. If this works for you, you can just rely on it
with updating your nginx configs on host.

### Environment variables for Pantheon

Create `/srv/__pantheon/Env/.env.production` using `Env/.env.example.production`
as a starting point. Configure service URLs, database credentials and mail settings.
`RONIN_URL` is the Ronin address accepted in replay links of online Ronin events; Mimir
downloads the replays from it, or from `RONIN_URL_INTERNAL` when that is set.
Then run `./run prod pull <tag>` followed by
`./run prod start <tag>` from the Pantheon folder for the eleven base applications.
Use `./run prod_full` with the same commands to include Njord and Skadi.
Startup waits for the selected applications and warms SSR services.
`./run prod restart` restarts existing containers; `./run prod recreate <tag>`
adopts new images or settings.
The older server-side compilation flow is isolated under
`./run source-prod start` and `source-prod compile`; image deployments never
compile mounted sources. See [container workflows](../../README.md#container-workflows)
for Compose layers and local production testing.

CI images contain production bundles and dependency manifests/lockfiles, without
application `node_modules`. On every production start, Node.js services run
`pnpm install --frozen-lockfile` into a shared `services_modules` volume before
starting any application processes. Frey and Mimir also install source dependencies
for migration CLIs and cron jobs. Frey, Mimir and Hugin then apply pending migrations
before starting workers. The volume is mounted at `/.pnpm`: `store/` holds the
package contents, `cache/pnpm/` holds metadata and verification caches, and
`modules/<project>/` holds each separate dependency tree, for
example `modules/Mimir` and `modules/Mimir-dist`. Volume subdirectory mounts expose
these at each project's usual `node_modules` path. The `dependencies-init` service
creates directories before use; production Make shortcuts run it automatically.
Direct Compose users should run `docker compose -f docker-compose-production.yml
--env-file Env/.env.production run --rm --no-deps dependencies-init` before `up`.
Compose and the container runtime must support volume subdirectory mounts.
The `.pnpm` within each tree holds installed packages; old
`.pnpm-store` caches inside the trees are removed after a successful install.
The volume survives recreation. Previous dependency/cache volumes are not deleted;
the new combined volume is populated from lockfiles. Missing packages require
access to package registries and Git sources. Development retains its separate
`pnpmstore01` cache volume.
Production installation sets `XDG_CACHE_HOME=/.pnpm/cache` to keep metadata in
the shared volume. Build-time npm and pnpm caches use BuildKit cache mounts and
are excluded from image layers. Older images need rebuilding to remove their
previously included caches.
Tyr and Forseti serve static bundles and need no runtime install. You do not need
`./run deps` or `./run source-prod compile` on the server. An install or migration failure
stops startup; inspect container logs before retrying.

Application containers expose healthchecks that remain false until dependency
installation and migrations succeed, all Supervisor programs (including cron)
are running, and Nginx plus all production workers accept connections on IPv4 or
IPv6 localhost. Check the health column in production Compose `ps` output. Local
`./run local-prod local` follows this health status without a startup deadline and
reports installation/migration failures, stopped/restarting containers, and
Supervisor `FATAL`/`STOPPED` programs. It rechecks earlier healthy applications
until the whole stack is ready. Worker stdout/stderr goes to container logs.

For updates, run `./run prod update` (pull images and recreate application containers).
For environment changes, including `VITE_*`, run `./run prod recreate`.
Application recreation and updates use `--no-deps`: Redis retains its container,
server process and in-memory state, and PostgreSQL stays running. Use `start`
when intentionally applying infrastructure image or configuration changes.
Public frontend settings are generated at startup; `VITE_*` must never contain
secrets. See the
[root deployment guide](../../README.md#production-build) for commit-tag pinning and
production Compose details. Keep deployment configuration files in sync with the
release separately from pulling images.

### Nginx setup

Now we'll need to set up nginx reverse proxy on host machine to allow access to pantheon services from the outside.
Create a file called `/etc/nginx/conf.d/proxy.conf` as root, with following content (adjusting all `server_name`
directives accordingly to your domains):

```nginx configuration
 server {
    listen 80;
    
    server_name rating.pantheon.org;
    if ($http_user_agent ~* "SemrushBot|Semrush|AhrefsBot|MJ12bot|YandexImages|MegaIndex.ru|BLEXbot|BLEXBot|ZoominfoBot|YaK|VelenPublicWebCrawler|SentiBot|Vagabondo|SEOkicks|SEOkicks-Robot|mtbot/1.1.0i|SeznamBot|DotBot|Cliqzbot|coccocbot|Scrap|SiteCheck-sitecrawl|MauiBot|GumGum|Clickagy|AspiegelBot|TkBot|CCBot|Qwantify|MBCrawler|serpstatbot|AwarioSmartBot|Semantici|ScholarBot|proximic|MojeekBot|GrapeshotCrawler|IAScrawler|linkdexbot|contxbot|PlurkBot|PaperLiBot|BomboraBot|Leikibot|weborama-fetcher|NTENTbot|Screaming Frog SEO Spider|admantx-usaspb|Eyeotabot|VoluumDSP-content-bot|SirdataBot|adbeat_bot|TTD-Content|admantx|Nimbostratus-Bot|Mail.RU_Bot|Quantcastboti|Onespot-ScraperBot|Taboolabot|Jobboerse|VoilaBot|Sogou|Jyxobot|Exabot|ZGrab|Proximi|Sosospider|Accoona|aiHitBot|Genieo|BecomeBot|ConveraCrawler|NerdyBot|OutclicksBot|findlinks|JikeSpider|Gigabot|CatchBot|Huaweisymantecspider|Offline Explorer|SiteSnagger|Xaldon_WebSpider|BackDoorBot|AITCSRoboti|Arachnophilia|BackRub|BlowFishi|CherryPicker|CyberSpyder|EmailCollector|Foobot|LinkScan|Openbot|Snooper|SuperBot|URLSpiderPro|MAZBot|EchoboxBot|SerendeputyBot|LivelapBot|linkfluence.com|TweetmemeBot|LinkisBot|CrowdTanglebot") { return 403; }

    location / {
          proxy_pass http://127.0.0.1:4002/;
          gzip on;
          gzip_proxied any;
          proxy_set_header Host sigrun.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /.well-known/ {
         root /srv/__pantheon/Sigrun-dist;
    }
 }

server {
    listen 80;

    server_name gameapi.pantheon.org;

    location / {
          gzip on;
          gzip_proxied any;
          proxy_pass http://127.0.0.1:4001/;
          proxy_set_header Host mimir.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    location /.well-known/ {
        root /srv/__pantheon/Mimir/www;
    }
 }

server {
    listen 80;

    server_name userapi.pantheon.org;

    location / {
          gzip on;
          gzip_proxied any;
          proxy_pass http://127.0.0.1:4004/;
          proxy_set_header Host frey.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    location /.well-known/ {
        root /srv/__pantheon/Frey/www;
    }
 }

 server {
    listen 80;

    server_name assist.pantheon.org;

    location /.well-known/ {
        root /srv/__pantheon/Tyr-dist;
    }

    location / {
          gzip on;
          gzip_proxied any;
          proxy_pass http://127.0.0.1:4003/;
          proxy_set_header Host tyr.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
 }

server {
    listen 80;

    server_name manage.pantheon.org;

    location / {
          gzip on;
          gzip_proxied any;
          proxy_pass http://127.0.0.1:4005/;
          proxy_set_header Host forseti.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    location /.well-known/ {
         root /srv/__pantheon/Forseti-dist;
    }
}

server {
    listen 80;

    server_name syslog.pantheon.org;

    location / {
          gzip on;
          gzip_proxied any;
          proxy_pass http://127.0.0.1:4008/;
          proxy_set_header Host hugin.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header REMOTE_ADDR $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    location /.well-known/ {
        root /srv/__pantheon/Hugin/www;
    }
}

server {
    listen 80;

    server_name database.pantheon.org;

    location /.well-known/ {
        root /srv/pgadmin;
    }

    location / {
          gzip on;
          gzip_proxied any;
          auth_basic           "Restricted area";
          auth_basic_user_file conf.d/htpasswd;
          proxy_pass http://127.0.0.1:5632/;
          proxy_set_header Host database.pantheon.org; # should match server_name directive content
          proxy_pass_header    Set-Cookie;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;

    server_name storage.pantheon.org;

    location /.well-known/ {
        root /srv/__pantheon/Gullveig/www;
    }

    location / {
          gzip on;
          gzip_proxied any;
          proxy_pass http://127.0.0.1:4009/;
          proxy_set_header Host gullveig.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header REMOTE_ADDR $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;

    server_name monitoring.pantheon.org;

    location /.well-known/ {
        root /srv/grafana;
    }

    location / {
          gzip on;
          gzip_proxied any;
          auth_basic           "Restricted area";
          auth_basic_user_file conf.d/htpasswd;
          proxy_pass http://127.0.0.1:3000/;
          proxy_set_header Host $host;
          proxy_pass_header    Set-Cookie;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header REMOTE_ADDR $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# This one can be omitted, if you don't want pantheon landing page to be hosted anywhere
server {
    listen 80;

    server_name pantheon.org;

    location / {
          proxy_pass http://127.0.0.1:4006/;
          gzip on;
          gzip_proxied any;
          proxy_set_header Host bragi.pantheon.internal;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /.well-known/ {
         root /srv/__pantheon/Bragi-dist;
    }

    location ~ /\.ht {
          deny  all;
    }

    location ~ /\.git {
          deny all;
    }

    error_page   500 502 503 504  /50x.html;
    location = /50x.html {
          root   html;
    }
}

```

Note that some services (database manager, monitoring) require basic http authentication, so `htpasswd` file
should be created in `/etc/nginx/conf.d/`. Use `htpasswd` command from `apache2-utils` package, run as root:

```bash
cd /etc/nginx/conf.d/
htpasswd -c htpasswd YOUR_USERNAME
```

After this is done, you should be able to restart your nginx service on host machine:

```bash
sudo nginx -t # check if configuration is good
sudo systemctl reload nginx # reload the configuration
```

Check if everything is good by running the following:

```bash
curl http://127.0.0.1 -H 'Host: rating.pantheon.org'
```

If this command outputs proper html from pantheon, you should be good to continue.

### Setting up DNS and reverse DNS

Now you will need to adjust your DNS settings in your DNS control panel and set IP address for all your
domains to new server IP. This may take some time to update everywhere.

Also, to send emails, you will need to set your reverse DNS lookup to match your primary hostname
(it should be the hostname emails are sent from, e.g. it should be `pantheon.org` if email
address is `noreply@pantheon.org`. This is typically done through the control panel of your
hosting provider. If you need to reboot the server, running production containers
return automatically when Docker starts, using `restart: unless-stopped`.
Manually stopped containers stay stopped. Ensure Docker and containerd are enabled
at boot as shown in the host setup above. For an existing installation, run
`./run prod start <tag>` after updating the Compose files to apply the
policies to applications and infrastructure; `prod restart` alone does not update
container configuration. Source deployments use `./run source-prod start`.

### Issuing SSL certificates and finalizing nginx setup

After the above is done and all changes are propagated to all DNS servers, you will need to try issuing the https
certificates. Use `make_new_cert.sh` script created earlier and just run it under `certbotrunner` user:

```bash
./make_new_cert.sh
```

If there are some errors during certificates issuing, this means DNS records are not updated yet. Wait a bit for this process to complete.

When the certificates are issued successfully, you can return/uncomment the removed/commented lines in your `/etc/nginx/conf.d/proxy.conf`.
Next copy certificates to the nginx folder, run as root:
```bash
mkdir /etc/nginx/cert
chmod 600 /etc/nginx/cert
openssl dhparam -out /etc/nginx/cert/dhparams.pem 4096 # generate initial config for diffie-hellman handshakes, may take couple of minutes
bash /home/certbotrunner/letsencrypt/copy_certs.sh
```

Nginx server on your host should be set up for handling SSL connections using issued certificates. For this, add the following lines
inside each `server {}` directive right after `listen 80;`:

```nginx configuration
listen 443 ssl http2;
ssl_certificate         /etc/nginx/cert/fullchain.pem;
ssl_certificate_key     /etc/nginx/cert/privkey.pem;
ssl_trusted_certificate /etc/nginx/cert/chain.pem;
ssl_session_cache  shared:SSL:10m;
ssl_session_timeout  10m;
ssl_ciphers "EECDH+ECDSA+AESGCM EECDH+aRSA+AESGCM EECDH+ECDSA+SHA384 EECDH+ECDSA+SHA256 EECDH+aRSA+SHA384 EECDH+aRSA+SHA256 EECDH+aRSA+RC4 EECDH EDH+aRSA RC4 !aNULL !eNULL !LOW !3DES !MD5 !EXP !PSK !SRP !DSS !RC4";
ssl_prefer_server_ciphers on;
ssl_dhparam /etc/nginx/cert/dhparams.pem;
ssl_protocols TLSv1 TLSv1.1 TLSv1.2;
add_header Strict-Transport-Security max-age=31536000;
```

Test the configuration and restart nginx on your host if it's ok:
```bash
nginx -t
systemctl reload nginx
```

### Setting up mail agent

Next you'll need to create opendkim keys for your mailserver or migrate them from your previous setup.

To migrate:
- We assume all keys are already generated and DNS records are added.
- As root on your previous server, archive the keys folder like this: `tar czf /root/keys.tar.gz /srv/__pantheon/Hermod/opendkim_keys`
- Copy the archive to the new server any way you like (ssh, sftp, etc) and place it under root home folder.
- Unarchive the keys folder on the new server: `cd / && tar xf /root/keys.tar.gz`

To make new keys:
- Ensure you have previously set ALLOWED_SENDER_DOMAINS variable in `Env/.env.production`. If not, set it and restart the containers using `./run prod recreate`.
- Enter Hermod container using `./run shell hermod`
- Make a folder inside container named as your domain: `mkdir /etc/opendkim/keys/pantheon.org`
- Run key generator: `opendkim-genkey -b 1024 -d pantheon.org -D /etc/opendkim/keys/pantheon.org -s default -v`
- Set proper owner for the files: `chown opendkim:opendkim /etc/opendkim/keys -R`
- Set up a symlink for default private key: `cd /etc/opendkim/keys && ln -s pantheon.org/default.private pantheon.org.private`
- Ensure files `/etc/opendkim/KeyTable` and `/etc/opendkim/SigningTable` to contain your host everywhere.
- Get public key: `cat /etc/opendkim/keys/pantheon.org/default.txt`
- The contents displayed should be added as a TXT record to the DNS record list of your domain. Make sure to remove the trailing comment
  and remove parentheses from the generated content. Also replace the "default._domainkey" with "mail._domainkey" to make spam filters happy.
  Resulting string should look like this:
  ```
  mail._domainkey 10800 IN TXT "v=DKIM1; k=rsa; " "p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA5mHvWwX15ZjNxzqaz48WPGFy5YKzYuOLfbRGvhazyVx6kBtKautNFZbXOj+J8hbxo+1al3HcUKtR8jl0C2EKVNWoDjRSKMUeqggnZsVT9THFVeuwqtp0x4xjZwD+EoFuT8dxFacTY0r7oFW5zsfVWttiU19gdPSyZC2I4D0IwDrTEv+W1OfSUMxl1DfXjRw63SHIZ0VkzD37hd"
  ```

- Add DMARC record to your DNS: `_dmarc 10800 IN TXT "v=DMARC1; p=reject; pct=100; rua=mailto:noreply@pantheon.org"`
- Add SPF record to your DNS: `@ 10800 IN TXT "v=spf1 a mx ip4:IP_OF_YOUR_SERVER ~all"`
- Restart your containers to update configuration of mail agent.

This is likely to be enough to send mails from your server. Ensure that port 25 is not closed by your hosting provider, otherwise you might need to use
external mail agent (see RELAYHOST_* variables in production environment config example).

### Database and backups related hints

If you're migrating to the new instance, transfer the database:
- From pantheon folder on your old server, run `./run db export` as user
- Copy `Database/export.tar.gz` file from one server to another, to the same location
- From pantheon folder on your new server, run `./run db import` as user as well.

Don't forget to setup your backups on github:
- Create a private repository
- Update environment config and set the following variable to your repo address: `BACKUP_GIT_REMOTE=git@github.com:YOUR_USERNAME/backups.git`
- Open database container using `./run shell Database` as user from pantheon folder
- Get your public key using `cat /var/lib/postgresql/.ssh/id_rsa.pub` - it's generated automatically on container start.
- Add this public key to the list of SSH keys in github settings.
- Exectue the following commands in container to reinitialize your backup repo folder:
```bash
su postgres
cd ~/backup
git remote add origin git@github.com:YOUR_USERNAME/backups.git
git branch -M main
git push -u origin main
```

Now the backups are set up and will be performed once an hour.

### Monitoring

Pantheon comes with Prometheus installed inside Hugin service, and also offers cAdvisor and Grafana containers in its
`compose.yaml` file. Note that migrating prometheus data from one host to another is not supported (yet?), so
it's gonna be a clear setup.

No setup is required for Prometheus itself and for cAdvisor. To set up Grafana, get to `https://monitoring.pantheon.org`
and use `admin` as login and password. After first login, it will ask you to change your password.

In Grafana, you should create new Data Source first, select "Prometheus" there. Use `http://hugin.pantheon.internal:9090`
as prometheus host name.

After it's done, you can import one or more dashboard configurations from `Hugin/dashboards` to Grafana, and that should be it.

### Miscellaneous

To setup Telegram bot for notifications, just put your bot token to the `BOT_TOKEN` variable in environment config
and put your bot nickname to `VITE_BOT_NICKNAME` variable (this is used only in admin panel in informational purposes).
After it's set, restart containers via `./run prod recreate` from pantheon folder.

If you're migrating existing installation, you'll also need to transfer uploaded avatars to new server.
- On your old server, run `./run shell gullveig` from pantheon folder as user
- Archive the avatars using `cd /var/storage/files && tar czf avatars.tar.gz avatars`
- Exit the container shell (Ctrl-D or `exit`)
- Find Gullveig service ID using `docker ps | grep gullveig` - you'll need the first value in the line.
- Copy avatars archive to host machine with `docker cp GULLVEIG_ID:/var/storage/files/avatars.tar.gz ~/`
- Transfer avatar archive to your new server any way you want (ssh, sftp, etc) and place it into your user home folder
- On your new server, find Gullveig service ID again using the same command `docker ps | grep gullveig`
- Copy the archive inside container using `docker cp ~/avatars.tar.gz GULLVEIG_ID:/var/storage/files/`
- Go to pantheon folder and open Gullveig container using `./run shell gullveig`
- In Gullveig shell, run `cd /var/storage/files && tar xf avatars.tar.gz`
- Remove the archive: `rm /var/storage/files/avatars.tar.gz`

Avatars should be displayed correctly after this is completed.

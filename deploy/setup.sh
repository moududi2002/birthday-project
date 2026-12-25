#!/usr/bin/env bash
# Puts the built site on this server. Usage: sudo bash deploy/setup.sh <domain> [dist folder]
# Touches only: /var/www/birthday-project-live, one nginx site file, and that domain's certificate.
set -euo pipefail
DOMAIN=${1:-}
WEB=/var/www/birthday-project-live   # built files only; never the git clone
SITE=/etc/nginx/sites-available/$DOMAIN
SRC=${2:-dist}
say() { printf '\n==> %s\n' "$*"; }
stop() { printf '\nSTOPPED, nothing else changed: %s\n' "$*" >&2; exit 1; }

[[ "$DOMAIN" =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || stop "give the domain: sudo bash deploy/setup.sh example.com"
[ "$(id -u)" = 0 ] || stop "run as root (sudo)"
[ -f "$SRC/index.html" ] || stop "$SRC/index.html not found; build first"
case "$(readlink -f "$SRC")/" in "$WEB"/*) stop "$SRC is inside $WEB, which this script replaces" ;; esac
[ ! -e "$WEB" ] || [ -f "$WEB/index.html" ] && [ ! -e "$WEB/.git" ] && [ ! -e "$WEB/package.json" ] || stop "$WEB holds something other than this built site"
command -v nginx >/dev/null || stop "nginx is not installed here. Port 80/443 is used by: $(ss -ltnpH '( sport = :80 or sport = :443 )' 2>/dev/null | grep -o '"[^"]*"' | sort -u | tr '\n' ' ')"
[ -d /etc/nginx/sites-enabled ] || stop "/etc/nginx/sites-enabled does not exist; this nginx is laid out differently"
nginx -t 2>/dev/null || stop "the current nginx config already has an error (see: nginx -t); fix that first"
other=$(grep -rlsF "$DOMAIN" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null | xargs -r -n1 readlink -f | grep -vxF "$SITE" || true)
[ -z "$other" ] || stop "$DOMAIN is already configured in: $other"

say "Copying files to $WEB"
mkdir -p "$WEB.new"; cp -r "$SRC"/. "$WEB.new"/; chmod -R a+rX "$WEB.new"
rm -rf "$WEB.old"; [ -d "$WEB" ] && mv "$WEB" "$WEB.old"; mv "$WEB.new" "$WEB"; rm -rf "$WEB.old"

if [ ! -f "$SITE" ]; then
  say "Adding nginx site"
  cat > "$SITE" <<NGINX
server {
    listen 80;
    server_name $DOMAIN;
    root $WEB;
    index index.html;

    add_header X-Robots-Tag "noindex, nofollow, noimageindex" always;
    gzip on;
    gzip_types text/css application/javascript text/javascript model/gltf-binary image/svg+xml;

    location /assets/ { expires 1y; }
    location ~ \.glb\$ { types { } default_type model/gltf-binary; expires 1d; }
    location / { expires -1; try_files \$uri \$uri/ /index.html; }
}
NGINX
  ln -sfn "$SITE" "/etc/nginx/sites-enabled/$DOMAIN"
  if ! nginx -t; then rm -f "/etc/nginx/sites-enabled/$DOMAIN" "$SITE"; stop "new config failed the test and was removed"; fi
fi
systemctl reload nginx 2>/dev/null || nginx -s reload

if ! grep -q 'listen 443' "$SITE"; then
  if command -v certbot >/dev/null; then
    say "Getting HTTPS certificate"
    certbot --nginx -d "$DOMAIN" --redirect --non-interactive --keep-until-expiring || echo "HTTPS not ready. Run: certbot --nginx -d $DOMAIN"
  else echo "certbot is not installed; the site is on http only for now."; fi
fi
say "Check"
for u in http https; do printf '%s://%s -> ' "$u" "$DOMAIN"; curl -s -o /dev/null -m 15 -w '%{http_code}\n' --resolve "$DOMAIN:80:127.0.0.1" --resolve "$DOMAIN:443:127.0.0.1" "$u://$DOMAIN/" || echo failed; done

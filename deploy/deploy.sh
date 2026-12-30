#!/usr/bin/env bash
# Deploy or update Vazheban on the VPS. Safe to run again and again.
#
#   sudo bash /srv/vazheban/deploy/deploy.sh
#   sudo PROXY=http://127.0.0.1:10809 bash /srv/vazheban/deploy/deploy.sh   # downloads via a proxy
#
# Optional environment:
#   PROXY=http://host:port   HTTP proxy for git/uv/npm only (never a system-wide VPN)
#   NPM_REGISTRY=url         an npm mirror instead of registry.npmjs.org
#   PY_WHEELS=/tmp/vazheban-wheels   install Python packages from a folder made on the PC by
#                            deploy/make-wheels.sh (needed when backend/uv.lock changed, because
#                            PyPI downloads time out on our VPS; otherwise nothing is downloaded)
#   PYPI_MIRROR=url          a PyPI "simple" mirror instead of pypi.org (e.g. .../simple)
#   UV_HTTP_TIMEOUT=secs     per-download timeout for uv (default here: 300)
#   SKIP_PULL=1              deploy what is on disk (no git pull)
#   FORCE_BUILD=1            rebuild the frontend even if frontend/ didn't change
#
# Steps: git pull → uv sync → alembic upgrade → seed → restart API → npm ci → npm run build →
#        restart web → nginx reload → health check. Config files in deploy/ are (re)installed
#        each run, so editing them in git and re-running is all an update needs.
set -Eeuo pipefail

APP_DIR=/srv/vazheban
APP_USER=vazheban
DATA_DIR=/var/lib/vazheban
SELF="$APP_DIR/deploy/deploy.sh"

STEP="start"
WEB_STOPPED=0

log()  { STEP="$*"; printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '    \033[32m%s\033[0m\n' "$*"; }
die()  { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

on_error() {
  printf '\n\033[1;31mDEPLOY FAILED during: %s\033[0m\n' "$STEP" >&2
  if [[ $WEB_STOPPED == 1 ]]; then
    printf 'The site shows the maintenance page until a deploy succeeds.\n' >&2
  fi
  printf 'Fix the error above and run the same command again (it is safe to repeat).\n' >&2
}

# Run a command as the app user in a directory, with only the environment we choose.
as_app() {
  local dir=$1; shift
  local envs=(
    "HOME=/home/$APP_USER"
    "PATH=/usr/local/bin:/usr/bin:/bin"
    "UV_PYTHON_DOWNLOADS=never"          # use Ubuntu's Python 3.12, never download one
    "NEXT_TELEMETRY_DISABLED=1"
    "PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1"
    "npm_config_fund=false" "npm_config_audit=false" "npm_config_update_notifier=false"
    # Networks from Iran can be slow and flaky: long timeouts, few parallel downloads, retries.
    "UV_HTTP_TIMEOUT=${UV_HTTP_TIMEOUT:-300}" "UV_CONCURRENT_DOWNLOADS=2" "UV_HTTP_RETRIES=5"
    "npm_config_fetch_timeout=600000" "npm_config_fetch_retries=5"
    "npm_config_fetch_retry_mintimeout=20000" "npm_config_fetch_retry_maxtimeout=120000"
    "npm_config_maxsockets=4"
  )
  if [[ -n ${PROXY:-} ]]; then
    envs+=("HTTPS_PROXY=$PROXY" "HTTP_PROXY=$PROXY" "https_proxy=$PROXY" "http_proxy=$PROXY"
           "NO_PROXY=127.0.0.1,localhost" "no_proxy=127.0.0.1,localhost")
  fi
  [[ -n ${NPM_REGISTRY:-} ]] && envs+=("npm_config_registry=$NPM_REGISTRY")
  sudo -u "$APP_USER" env -i -C "$dir" "${envs[@]}" "$@"
}

# Network steps get three tries; uv and npm reuse what they already downloaded.
retry() {
  local n
  for n in 1 2 3; do
    "$@" && return 0
    [[ $n == 3 ]] && return 1
    printf '    \033[33mfailed (try %s of 3); retrying in 10 s…\033[0m\n' "$n"
    sleep 10
  done
}

# Python packages from uv.lock. With PYPI_MIRROR, export the locked versions (with hashes, so a
# mirror can't swap files) and install them from the mirror instead of pypi.org.
# With PY_WHEELS, install from a folder made on the PC by deploy/make-wheels.sh (no internet),
# then check offline that the venv matches uv.lock (fails if the folder is older than the lock).
python_packages() {
  if [[ -n ${PY_WHEELS:-} ]]; then
    [[ -f $PY_WHEELS/requirements.txt ]] || die "$PY_WHEELS/requirements.txt not found"
    ok "Python packages from $PY_WHEELS (offline)"
    chmod -R a+rX "$PY_WHEELS"
    as_app "$APP_DIR/backend" uv venv --allow-existing --quiet .venv
    as_app "$APP_DIR/backend" uv pip sync --python .venv/bin/python --no-index \
      --find-links "$PY_WHEELS" "$PY_WHEELS/requirements.txt"
    as_app "$APP_DIR/backend" uv sync --frozen --no-dev --offline \
      || die "the wheels don't match backend/uv.lock: run deploy/make-wheels.sh on the PC again"
    return
  fi
  if [[ -z ${PYPI_MIRROR:-} ]]; then
    as_app "$APP_DIR/backend" uv sync --frozen --no-dev
    return
  fi
  ok "Python packages from mirror $PYPI_MIRROR"
  as_app "$APP_DIR/backend" uv export --frozen --no-dev --no-emit-project --quiet \
    -o "/home/$APP_USER/requirements.lock.txt"
  as_app "$APP_DIR/backend" uv venv --allow-existing --quiet .venv
  as_app "$APP_DIR/backend" uv pip sync --python .venv/bin/python --index-url "$PYPI_MIRROR" \
    "/home/$APP_USER/requirements.lock.txt"
}

# Copy a config file only when it changed; prints whether it did.
install_if_changed() {
  local src=$1 dst=$2
  if [[ -f $dst ]] && cmp -s "$src" "$dst"; then
    echo "    unchanged: $dst"
    return 1
  fi
  install -m 644 "$src" "$dst"
  echo "    installed: $dst"
}

main() {
  trap on_error ERR

  log "Checks"
  [[ $EUID -eq 0 ]] || die "run it with sudo: sudo bash $SELF"
  id "$APP_USER" >/dev/null 2>&1 || die "user '$APP_USER' is missing (see deploy/README.md, step 4)"
  [[ -d $APP_DIR/.git ]] || die "$APP_DIR is not a git checkout"
  [[ -x /usr/local/bin/node ]] || die "Node.js is missing at /usr/local/bin/node"
  [[ -x /usr/local/bin/uv ]] || die "uv is missing at /usr/local/bin/uv"
  command -v nginx >/dev/null || die "nginx is not installed"
  ok "node $(/usr/local/bin/node --version), $(/usr/local/bin/uv --version), $(python3 --version)"
  [[ -n ${PROXY:-} ]] && ok "downloads go through $PROXY"

  # ---- 1. code -------------------------------------------------------------------------------
  if [[ -z ${SKIP_PULL:-} ]]; then
    log "git pull"
    local before; before=$(sha256sum "$SELF" | cut -d' ' -f1)
    as_app "$APP_DIR" git pull --ff-only
    if [[ $(sha256sum "$SELF" | cut -d' ' -f1) != "$before" ]]; then
      ok "deploy.sh itself changed; running the new version"
      # sudo already cleaned the environment, so the options are passed on as they are.
      exec env SKIP_PULL=1 bash "$SELF"
    fi
  fi
  local commit; commit=$(as_app "$APP_DIR" git log -1 --format='%h %s')
  ok "at commit: $commit"

  # ---- 2. API settings + database directory -------------------------------------------------
  log "API settings and database directory"
  install -d -o "$APP_USER" -g "$APP_USER" -m 750 "$DATA_DIR"
  local envfile="$APP_DIR/backend/.env"
  if [[ ! -f $envfile ]]; then
    local secret; secret=$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')
    sed "s|^SECRET_KEY=CHANGE_ME$|SECRET_KEY=$secret|" "$APP_DIR/deploy/backend.env.production" \
      > "$envfile"
    ok "created backend/.env with a new random SECRET_KEY"
  else
    ok "backend/.env exists (kept as is)"
  fi
  chown "$APP_USER:$APP_USER" "$envfile"
  chmod 600 "$envfile"
  grep -q '^SECRET_KEY=CHANGE_ME' "$envfile" && die "SECRET_KEY in $envfile is still CHANGE_ME"

  # ---- 3. backend ----------------------------------------------------------------------------
  log "uv sync (Python packages)"
  retry python_packages

  log "alembic upgrade head (database migrations)"
  as_app "$APP_DIR/backend" .venv/bin/alembic upgrade head

  log "seed (words and banks; safe to repeat)"
  as_app "$APP_DIR/backend" .venv/bin/python -m app.seed

  # ---- 4. config files -----------------------------------------------------------------------
  log "systemd units and nginx site"
  local units_changed=0
  for unit in vazheban-api vazheban-web; do
    install_if_changed "$APP_DIR/deploy/systemd/$unit.service" "/etc/systemd/system/$unit.service" \
      && units_changed=1
  done
  [[ $units_changed == 1 ]] && systemctl daemon-reload
  systemctl enable --quiet vazheban-api vazheban-web
  # The file in git is plain HTTP. Once HTTPS is set up on the server (certbot edits the live
  # file), copying ours over it would switch HTTPS off, so the live file is kept.
  local site=/etc/nginx/sites-available/vazheban
  if [[ -f $site ]] && grep -Eq '^[[:space:]]*(ssl_certificate|listen[^;]*(443|ssl))' "$site"; then
    ok "kept $site (it has HTTPS settings)"
    cmp -s "$APP_DIR/deploy/nginx/vazheban.conf" "$site" \
      || ok "if deploy/nginx/vazheban.conf changed in git, copy that change by hand"
  else
    install_if_changed "$APP_DIR/deploy/nginx/vazheban.conf" "$site" || true
  fi
  ln -sf /etc/nginx/sites-available/vazheban /etc/nginx/sites-enabled/vazheban
  if [[ -e /etc/nginx/sites-enabled/default ]]; then
    rm /etc/nginx/sites-enabled/default
    ok "disabled nginx's default site"
  fi
  nginx -t 2>&1 | sed 's/^/    /'
  systemctl enable --quiet nginx
  systemctl reload-or-restart nginx

  log "restart API"
  systemctl restart vazheban-api

  # ---- 5. frontend ---------------------------------------------------------------------------
  # Rebuild only when frontend/ changed since the last good build (or FORCE_BUILD=1), so a
  # repeated run doesn't take the site down for nothing.
  local tree stamp="$APP_DIR/frontend/.next/DEPLOYED_TREE"
  tree=$(as_app "$APP_DIR" git rev-parse HEAD:frontend)
  if [[ -z ${FORCE_BUILD:-} && -f $stamp && $(cat "$stamp") == "$tree" \
        && -f $APP_DIR/frontend/.next/BUILD_ID && -d $APP_DIR/frontend/node_modules ]]; then
    log "frontend unchanged since the last build: skipping npm ci + build"
  else
    log "stop web (visitors see the maintenance page)"
    systemctl stop vazheban-web
    WEB_STOPPED=1

    log "npm ci (Node packages)"
    retry as_app "$APP_DIR/frontend" npm ci --no-audit --no-fund

    log "npm run build (takes 1–4 minutes)"
    as_app "$APP_DIR/frontend" npm run build
    echo "$tree" > "$stamp"
    chown "$APP_USER:$APP_USER" "$stamp"
  fi

  log "restart web"
  systemctl restart vazheban-web
  WEB_STOPPED=0

  # ---- 6. health check -----------------------------------------------------------------------
  log "health check"
  # Straight to the two services: with HTTPS on, port 80 only answers with a redirect.
  local i api="" web=""
  for i in $(seq 1 45); do
    api=$(curl -fsS http://127.0.0.1:8000/healthz 2>/dev/null || true)
    web=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/ 2>/dev/null || true)
    [[ $api == *'"ok"'* && $web == 200 ]] && break
    sleep 1
  done
  [[ $api == *'"ok"'* ]] || die "API not healthy. Logs: journalctl -u vazheban-api -n 50"
  [[ $web == 200 ]] || die "web returned '$web'. Logs: journalctl -u vazheban-web -n 50"
  ok "/healthz → $api"
  ok "/ → HTTP $web"
  systemctl is-active --quiet nginx || die "nginx is not running. Logs: journalctl -u nginx -n 50"

  local ip; ip=$(hostname -I | awk '{print $1}')
  printf '\n\033[1;32mDEPLOYED %s\033[0m\nOpen http://%s/ (or your public IP) on your phone.\n' \
    "$commit" "$ip"
}

main "$@"

# Deploy (Ubuntu 24.04 VPS, plain HTTP)

| File | Installed as |
|---|---|
| `deploy.sh` | run with `sudo bash /srv/vazheban/deploy/deploy.sh` (safe to repeat) |
| `nginx/vazheban.conf` | `/etc/nginx/sites-available/vazheban` (by deploy.sh) |
| `systemd/vazheban-{api,web}.service` | `/etc/systemd/system/` (by deploy.sh) |
| `backend.env.production` | `/srv/vazheban/backend/.env` on first run, with a random `SECRET_KEY` |
| `maintenance.html` | shown by nginx while the frontend rebuilds |

Layout on the server: code `/srv/vazheban` (user `vazheban`), database
`/var/lib/vazheban/vazheban.db`, node + uv in `/usr/local/bin`. API on 127.0.0.1:8000, web on
127.0.0.1:3000, only nginx (:80) is public.

## First time (as a sudo user)

1. `sudo apt update && sudo apt -y upgrade && sudo apt -y install nginx git curl ca-certificates python3 ufw sqlite3 xz-utils libatomic1`
   (minimal Ubuntu images lack libatomic1, which Node needs)
2. Swap (once): `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab`
3. Firewall: `sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw --force enable`
4. Node 26 LTS into /usr/local:
   `cd /tmp && V=$(curl -fsSL https://nodejs.org/dist/latest-v26.x/SHASUMS256.txt | grep -o 'node-v[0-9.]*-linux-x64.tar.xz' | head -1) && curl -fsSLO https://nodejs.org/dist/latest-v26.x/$V && sudo tar -xJf $V -C /usr/local --strip-components=1 --exclude='*.md' --exclude=LICENSE`
5. uv: `curl -LsSf https://astral.sh/uv/install.sh | sudo env UV_INSTALL_DIR=/usr/local/bin UV_NO_MODIFY_PATH=1 sh`
6. User + code:
   `sudo useradd --system --create-home --home-dir /home/vazheban --shell /usr/sbin/nologin vazheban && sudo install -d -o vazheban -g vazheban /srv/vazheban`
   `cd /srv && sudo -u vazheban -H git config --global credential.helper store && sudo -u vazheban -H git clone https://github.com/ShirkavandDev/vazheban.git /srv/vazheban`
   (private repo: username = GitHub user, password = a fine-grained token with read-only Contents)
7. `cd /srv && sudo bash /srv/vazheban/deploy/deploy.sh`
8. Optional demo user: `cd /srv/vazheban/backend && sudo -u vazheban -H .venv/bin/python -m app.demo_seed`

Blocked downloads: run any step through an HTTP proxy on the server, e.g.
`curl -x http://127.0.0.1:10809 …`, `sudo env HTTPS_PROXY=http://127.0.0.1:10809 …`, and
`sudo PROXY=http://127.0.0.1:10809 bash /srv/vazheban/deploy/deploy.sh`.

## Update

Push from the PC, then on the VPS: `cd /srv && sudo bash /srv/vazheban/deploy/deploy.sh`.
The frontend is rebuilt only when `frontend/` changed (`FORCE_BUILD=1` to force).

## When something is wrong

- `systemctl status vazheban-api vazheban-web nginx --no-pager`
- `journalctl -u vazheban-api -n 50 --no-pager` (or `-u vazheban-web`)
- `curl -s http://127.0.0.1/healthz` → `{"status":"ok","db":"ok"}`
- `sudo nginx -t`

## Backup (optional, nightly, keeps 7 days)

`echo '30 3 * * * vazheban sqlite3 /var/lib/vazheban/vazheban.db ".backup /var/lib/vazheban/backup-$(date +\%a).db"' | sudo tee /etc/cron.d/vazheban-backup`

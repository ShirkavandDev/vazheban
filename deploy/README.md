# Production VPS runbook

Everything needed to run, update or rebuild the production server. Set up in S11 (2026-11-05).

## The server

| | |
|---|---|
| Provider | ArvanCloud cloud server (سرور ابری), Iranian region |
| Plan | 2 vCPU, 2 GB RAM (+ 2 GB swap at `/swapfile`), Ubuntu 24.04 LTS |
| Login | `ssh root@<IP>` from PowerShell (IP and root password: ArvanCloud panel) |
| Firewall | ufw allows OpenSSH (22) + 80/tcp; the ArvanCloud panel firewall must allow them too |
| URL | `http://<IP>/` (plain HTTP, no domain yet) |

## What is where

| What | Where |
|---|---|
| Code (git checkout, owner `vazheban`) | `/srv/vazheban` |
| Database (SQLite, WAL) | `/var/lib/vazheban/vazheban.db` (outside git) |
| API settings + `SECRET_KEY` | `/srv/vazheban/backend/.env` (only on the server; from `backend.env.production`) |
| Python venv | `/srv/vazheban/backend/.venv` (Ubuntu's Python 3.12) |
| Node 26, npm, uv | `/usr/local/bin` |
| GitHub token for `git pull` | `/home/vazheban/.git-credentials` |
| nginx site | `/etc/nginx/sites-available/vazheban` ← `deploy/nginx/vazheban.conf` |
| systemd units | `/etc/systemd/system/vazheban-{api,web}.service` ← `deploy/systemd/` |

Processes: nginx :80 (public) → `vazheban-web` (Next, 127.0.0.1:3000) and `vazheban-api`
(uvicorn, 127.0.0.1:8000, `/api` prefix stripped). nginx serves `/audio/` from
`data/build/audio` and shows `deploy/maintenance.html` while the frontend rebuilds.
deploy.sh reinstalls the nginx/systemd files from git on every run, so edit them in the repo.

## What the VPS network can reach (tested 2026-11-05)

| Works | Doesn't |
|---|---|
| apt (Ubuntu mirrors), github.com (with token), registry.npmjs.org, nodejs.org, astral.sh | **files.pythonhosted.org (PyPI) times out** → Python packages come from the PC (below) |

## Update the site (the normal case)

1. On the PC: commit and `git push`.
2. On the VPS: `cd /srv && sudo bash /srv/vazheban/deploy/deploy.sh`
   It ends with `DEPLOYED <commit>`. Python packages are not downloaded unless `backend/uv.lock`
   changed; the frontend is rebuilt only if `frontend/` changed (`FORCE_BUILD=1` forces it).
   During a rebuild (2–5 min on this plan) visitors see the maintenance page.

## Update when `backend/uv.lock` changed (new/updated Python package)

1. PC (Git Bash, repo root): `bash deploy/make-wheels.sh` → `C:\Users\OverGame\vazheban-wheels.tgz`
2. PC (PowerShell): `scp C:\Users\OverGame\vazheban-wheels.tgz root@<IP>:/tmp/`
3. VPS: `cd /tmp && rm -rf vazheban-wheels && tar -xzf vazheban-wheels.tgz`
4. VPS: `cd /srv && sudo PY_WHEELS=/tmp/vazheban-wheels bash /srv/vazheban/deploy/deploy.sh`

If the folder doesn't match uv.lock, deploy.sh stops and says so (re-run step 1).
Other options (see the top of deploy.sh): `PROXY=http://host:port`, `NPM_REGISTRY=`, `PYPI_MIRROR=`.

## Day-to-day operations

- Health: `curl -s http://127.0.0.1/healthz` → `{"status":"ok","db":"ok"}`
- Status: `systemctl status vazheban-api vazheban-web nginx --no-pager`
- Logs: `journalctl -u vazheban-api -n 100 --no-pager` (or `-u vazheban-web`, `/var/log/nginx/error.log`)
- Restart: `sudo systemctl restart vazheban-api vazheban-web`
- Demo user (demo / demo-vazheban, replaced each run):
  `cd /srv/vazheban/backend && sudo -u vazheban -H .venv/bin/python -m app.demo_seed`
- Nightly backup, keeps 7 (install once; check with `ls /var/lib/vazheban`):
  `echo '30 3 * * * vazheban sqlite3 /var/lib/vazheban/vazheban.db ".backup /var/lib/vazheban/backup-$(date +\%a).db"' | sudo tee /etc/cron.d/vazheban-backup`
- Copy a backup to the PC: `scp root@<IP>:/var/lib/vazheban/backup-Mon.db .`
- Restore: `sudo systemctl stop vazheban-api && sudo -u vazheban cp /var/lib/vazheban/backup-Mon.db /var/lib/vazheban/vazheban.db && sudo rm -f /var/lib/vazheban/vazheban.db-wal /var/lib/vazheban/vazheban.db-shm && sudo systemctl start vazheban-api`
- Don't change `SECRET_KEY` (it logs everyone out). Never copy `.env` into git.

## GitHub token expired

`git pull` fails with "Invalid username or token". Make a new fine-grained token on GitHub
(Settings → Developer settings → Fine-grained tokens; repository `ShirkavandDev/vazheban` only;
Contents: Read-only), then on the VPS:
`sudo rm /home/vazheban/.git-credentials && cd /srv/vazheban && sudo -u vazheban -H git pull`
(username `ShirkavandDev`, password = the token; it is saved again).

## Rebuild a server from scratch (as root)

1. `apt update && apt -y upgrade && apt -y install nginx git curl ca-certificates python3 ufw sqlite3 xz-utils libatomic1`
   (minimal images lack `libatomic1`; Node fails to start without it)
2. `fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab`
3. `ufw allow OpenSSH && ufw allow 80/tcp && ufw --force enable`
4. Node 26: `cd /tmp && V=$(curl -fsSL https://nodejs.org/dist/latest-v26.x/SHASUMS256.txt | grep -o 'node-v[0-9.]*-linux-x64.tar.xz' | head -1) && curl -fsSLO https://nodejs.org/dist/latest-v26.x/$V && tar -xJf $V -C /usr/local --strip-components=1 --exclude='*.md' --exclude=LICENSE && node --version`
5. uv: `curl -LsSf https://astral.sh/uv/install.sh | env UV_INSTALL_DIR=/usr/local/bin UV_NO_MODIFY_PATH=1 sh`
6. `useradd --system --create-home --home-dir /home/vazheban --shell /usr/sbin/nologin vazheban && install -d -o vazheban -g vazheban /srv/vazheban`
7. `cd /srv && sudo -u vazheban -H git config --global credential.helper store && sudo -u vazheban -H git clone https://github.com/ShirkavandDev/vazheban.git /srv/vazheban` (token as password)
8. Python packages via the wheels steps 1–3 above, then
   `cd /srv && sudo PY_WHEELS=/tmp/vazheban-wheels bash /srv/vazheban/deploy/deploy.sh`
   (first run creates `backend/.env` with a random `SECRET_KEY`, the DB, units and nginx site)
9. To move users over, copy the old `/var/lib/vazheban/vazheban.db` (API stopped) and the old
   `backend/.env` (same `SECRET_KEY` keeps people logged in).

## Later

- Domain + HTTPS: point the domain at the IP, `apt install certbot python3-certbot-nginx`,
  `certbot --nginx`, then `COOKIE_SECURE=true` in `backend/.env` and restart the API.
  Note deploy.sh rewrites the nginx site from git, so put certbot's changes into
  `deploy/nginx/vazheban.conf` too.
- Upgrade Node: repeat "from scratch" step 4 with the new major, then `FORCE_BUILD=1` deploy.
- Upgrade uv: `uv self update` (needs github.com, which works).

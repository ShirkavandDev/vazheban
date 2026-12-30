# Update the VPS

For a normal update: the new code is on GitHub and `backend/uv.lock` did not change.
Everything else (new packages, expired token, restore) is in [README.md](README.md).

1. On your PC, log in to the server:

   ```
   ssh root@<IP>
   ```

2. Back up the database:

   ```
   sudo -u vazheban sqlite3 /var/lib/vazheban/vazheban.db ".backup /var/lib/vazheban/before-update.db"
   ```

3. Update and restart everything:

   ```
   cd /srv && sudo bash /srv/vazheban/deploy/deploy.sh
   ```

   It pulls from GitHub, migrates the database, rebuilds the site and restarts the services.
   Your HTTPS settings in nginx are kept. Visitors see a maintenance page for 2–5 minutes. Success ends with `DEPLOYED <commit>`.

4. Check it:

   ```
   curl -s https://vazhebaan.ir/healthz
   ```

   Expected: `{"status":"ok","db":"ok"}`. Then open https://vazhebaan.ir and rate one card.

The services start by themselves after a reboot. To restart them by hand:
`sudo systemctl restart vazheban-api vazheban-web`

## If it fails

- Read the step named in `DEPLOY FAILED during: …`, fix it, and run step 3 again. Repeating is safe.
- API log: `journalctl -u vazheban-api -n 50 --no-pager` (the site's log: `vazheban-web`).
- `Invalid username or token`: see "GitHub token expired" in [README.md](README.md).

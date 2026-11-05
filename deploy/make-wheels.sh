#!/usr/bin/env bash
# Run on the Windows PC (Git Bash), from anywhere in the repo:  bash deploy/make-wheels.sh
#
# The VPS can't download from PyPI (files.pythonhosted.org times out from Iran), so this
# downloads the backend's Python packages for Linux (x86_64, CPython 3.12) here and packs them:
#   ~/vazheban-wheels.tgz  →  scp to the VPS  →  deploy.sh with PY_WHEELS=/tmp/vazheban-wheels
# Versions come from backend/uv.lock, so run it again whenever uv.lock changes.
set -euo pipefail

REPO=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
OUT="$HOME/vazheban-wheels"
LINUX=(--python-platform x86_64-manylinux_2_28 --python-version 3.12)

rm -rf "$OUT" && mkdir -p "$OUT"
cd "$REPO/backend"

# 1. Locked versions → a Linux-only list. uv export keeps markers like "sys_platform != 'win32'",
#    which pip would evaluate for Windows (dropping uvloop); compiling for Linux resolves them.
uv export --frozen --no-dev --no-emit-project --no-hashes --quiet -o "$OUT/locked.txt"
uv pip compile "$OUT/locked.txt" "${LINUX[@]}" --generate-hashes --no-header --quiet \
  -o "$OUT/requirements.txt"
rm "$OUT/locked.txt"

# 2. Download the Linux wheels (binary only; hashes are checked).
uvx pip download -r "$OUT/requirements.txt" -d "$OUT" --only-binary=:all: --quiet \
  --implementation cp --python-version 3.12 --abi cp312 \
  --platform manylinux_2_28_x86_64 --platform manylinux_2_17_x86_64 \
  --platform manylinux2014_x86_64 --platform manylinux1_x86_64 --platform linux_x86_64

# 3. Prove the folder alone is enough for Linux, then pack it.
uv venv --quiet --allow-existing "$OUT/.check"
uv pip install --dry-run --quiet --python "$OUT/.check" "${LINUX[@]}" --no-index \
  --find-links "$OUT" -r "$OUT/requirements.txt"
rm -rf "$OUT/.check"

tar -czf "$HOME/vazheban-wheels.tgz" -C "$HOME" vazheban-wheels
echo "$(ls "$OUT"/*.whl | wc -l) wheels → $(cygpath -w "$HOME/vazheban-wheels.tgz" 2>/dev/null || echo "$HOME/vazheban-wheels.tgz")"

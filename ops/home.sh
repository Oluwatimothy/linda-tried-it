#!/bin/bash
# Puts Linda's home on its Sprite and restarts it. Usage: ops/home.sh
set -euo pipefail; cd "$(dirname "$0")/.."; . ops/names.sh
COPYFILE_DISABLE=1 tar --no-xattrs -czf /tmp/linda-home.tgz home laptop plantsitter exam package.json package-lock.json 2>/dev/null || tar -czf /tmp/linda-home.tgz home laptop plantsitter exam package.json package-lock.json
fly sprites file push -o "$ORG" -s "$HOME_SPRITE" /tmp/linda-home.tgz /tmp/linda-home.tgz >/dev/null
quiet
on "$HOME_SPRITE" 'mkdir -p ~/linda && cd ~/linda && rm -rf home laptop plantsitter exam && tar xzf /tmp/linda-home.tgz 2>/dev/null && npm i --omit=dev --no-audit --no-fund --silent && (sprite-env services restart http >/dev/null 2>&1 || true) && node -v'

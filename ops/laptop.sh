#!/bin/bash
# Puts the laptop's code on its Sprite, starts it, and saves that as the new clean
# laptop. Prints the checkpoint to hand to ops/start.sh. Usage: ops/laptop.sh
set -euo pipefail; cd "$(dirname "$0")/.."; . ops/names.sh; WHERE=$(address)
COPYFILE_DISABLE=1 tar --no-xattrs -czf /tmp/linda-laptop.tgz laptop package.json package-lock.json 2>/dev/null || tar -czf /tmp/linda-laptop.tgz laptop package.json package-lock.json
fly sprites file push -o "$ORG" -s "$LAPTOP_SPRITE" /tmp/linda-laptop.tgz /tmp/linda-laptop.tgz >/dev/null
quiet
on "$LAPTOP_SPRITE" 'set -e; mkdir -p ~/laptop && cd ~/laptop && rm -rf laptop && tar xzf /tmp/linda-laptop.tgz 2>/dev/null && npm i --omit=dev --no-audit --no-fund --silent
ls ~/.cache/ms-playwright 2>/dev/null | grep -q chromium || npx playwright-core install --with-deps --only-shell chromium >/dev/null 2>&1
sprite-env services delete http >/dev/null 2>&1 || true
sprite-env services create http --cmd node --args laptop/server.ts --env NODE_NO_WARNINGS=1 --env LINDA_HOME_URL='"$WHERE"' --http-port 8080 --dir /home/sprite/laptop >/dev/null
sleep 2; curl -fsS --retry 5 --retry-delay 1 --retry-all-errors localhost:8080/ok'
echo; fly sprites checkpoint create -o "$ORG" -s "$LAPTOP_SPRITE" --comment "clean laptop" --json | grep checkpoint

#!/bin/bash
# Opens Linda's front door and tells her where the laptop is and which checkpoint of it
# is the clean one. Usage: ops/start.sh <checkpoint, e.g. v1>
set -euo pipefail; CLEAN=$1; cd "$(dirname "$0")"; . ./names.sh; WHERE=$(address)
on "$HOME_SPRITE" "mkdir -p ~/linda-data && (sprite-env services delete http >/dev/null 2>&1 || true) && sprite-env services create http --cmd node --args home/server.ts --env NODE_NO_WARNINGS=1 --env LINDA_HOME_URL=$WHERE --env LINDA_LAPTOP=$LAPTOP_SPRITE --env LINDA_LAPTOP_URL=ws://http--$LAPTOP_SPRITE--default.sprite.internal/desk --env LINDA_CLEAN=$CLEAN --env LINDA_DATA=/home/sprite/linda-data --http-port 8080 --dir /home/sprite/linda >/dev/null && sleep 2 && curl -fsS --retry 5 --retry-delay 1 --retry-all-errors localhost:8080/ok"

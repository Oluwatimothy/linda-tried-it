#!/bin/bash
# Everything, in the right order: the laptop, a clean checkpoint of it, then her home,
# told which checkpoint is the clean one. Usage: ops/deploy.sh
set -euo pipefail; cd "$(dirname "$0")"
CLEAN=$(./laptop.sh | tee /dev/stderr | grep -o '"checkpoint": *"v[0-9]*"' | grep -o 'v[0-9]*' | tail -1)
[ -n "$CLEAN" ] || { echo "The laptop didn't save. Nothing else was touched."; exit 1; }
./home.sh >/dev/null && ./start.sh "$CLEAN" && echo && echo "Live, with $CLEAN as the clean laptop."

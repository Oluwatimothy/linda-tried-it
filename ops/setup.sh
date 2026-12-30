#!/bin/bash
# Linda from nothing: two Sprites, what one may do to the other, her front door and her
# alarm clock. It's safe to run again. Usage: ops/setup.sh
set -euo pipefail; cd "$(dirname "$0")"; . ./names.sh
say() { printf '\n%s\n' "$*"; }

say "1. Two computers"
for s in "$HOME_SPRITE" "$LAPTOP_SPRITE"; do
  fly sprites info -o "$ORG" -s "$s" >/dev/null 2>&1 && echo "$s is already there" || fly sprites create -o "$ORG" "$s" --skip-console
done
fly sprites labels add -o "$ORG" "$TAG-home" "$HOME_SPRITE"
fly sprites labels add -o "$ORG" "$TAG-laptop" "$LAPTOP_SPRITE"

say "2. What her home may do: use the laptop's browser, and wipe the laptop. The laptop may do nothing to her home."
allow() { fly sprites grants get -o "$ORG" "$1" >/dev/null 2>&1 && echo "$1 is already there" || fly sprites grants create -o "$ORG" "$1" --service "$2" --source-label "$TAG-home" --target-label "$TAG-laptop" --description "$3"; }
allow "$TAG-uses-laptop" http "Linda's home may drive the laptop's browser"
allow "$TAG-wipes-laptop" sprite.restore "Linda's home may put the laptop back to its clean checkpoint"

say "3. Her front door"
fly sprites config update -o "$ORG" "$HOME_SPRITE" --url-auth public

say "4. The laptop, a clean checkpoint of it, then her home. The first time takes a few minutes."
./deploy.sh

say "5. Seven in the morning, Knoxville time, every day. Then back to sleep."
fly sprites automations create -o "$ORG" -s "$HOME_SPRITE" morning --cron '0 7 * * *' --timezone America/New_York --exec --timeout 30m --after sleep_if_woken -- curl -fsS -m 1700 -X POST http://127.0.0.1:8080/morning

say "She's in: $(address)"
echo "Next, connect Google Gemini in the Sprites dashboard, so she can think. The README says how."

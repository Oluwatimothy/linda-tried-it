# Linda's two computers. Set any of these first if you want to keep more than one of her.
ORG=${ORG:-personal}                          # your Fly.io organisation
HOME_SPRITE=${HOME_SPRITE:-linda-tried-it}    # where she lives
LAPTOP_SPRITE=${LAPTOP_SPRITE:-lindas-laptop} # what she borrows
TAG=${TAG:-linda}                             # her labels and permissions start with this
on() { local s=$1; shift; fly sprites exec -o "$ORG" -s "$s" --timeout 5m -- bash -lc "$*"; }
address() { fly sprites info -o "$ORG" -s "$HOME_SPRITE" --json | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>console.log(JSON.parse(s).url))'; }
# Never pull the chair out from under her: if she's in the middle of a visit, wait for it to finish.
quiet() { on "$HOME_SPRITE" 'for i in $(seq 1 60); do curl -fsS -m 5 localhost:8080/ok 2>/dev/null | grep -q "\"busy\":true" || break; sleep 5; done'; }

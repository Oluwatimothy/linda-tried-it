// Whole visits, with nobody helping: no keys, no AI, just Linda's rules and a real browser.
// Each page has one button and one trap, and there's only one fair thing to say about it.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const page = (js: string) =>
  `<!doctype html><title>Clean windows in Leeds</title><style>body{font:20px system-ui;margin:60px}button{font:20px system-ui;padding:14px 26px}.box{position:fixed;inset:0;background:#0009;display:grid;place-items:center}.box div{background:#fff;padding:40px}</style><h1>We clean windows</h1><p>£15 a house, any day of the week.</p><button id="b">Book a window cleaner</button><div id="out"></div><script>const out=document.getElementById('out');let n=0;document.getElementById('b').onclick=()=>{if(n++)return;${js}}</script>`;
const PAGES: Record<string, string> = {
  // You type, and a search opens over the page. Then the search has a button in it that changes what it says.
  '/search': `<!doctype html><title>Jobs in Leeds</title><style>body{font:20px system-ui;margin:60px}.box{position:fixed;inset:0;background:#fff;padding:60px}</style><h1>Find a job</h1><textarea readonly aria-label="file content">You can only read this.</textarea><p><input id="q" placeholder="Search the jobs"></p><div id="out"></div><script>q.oninput=()=>{out.innerHTML='<div class="box" role="dialog"><h2>Quick search</h2><p>Nothing yet for that.</p><button onclick="this.previousElementSibling.textContent=\'Window cleaner, Leeds. Postman, Leeds.\'">Clear search</button></div>'}</script>`,
  '/locked': page(`out.innerHTML='<h2>Which day?</h2><p>Thursday or Friday, morning or afternoon.</p>'`),
  // It hears her and answers six seconds later.
  '/slow': page(
    `setTimeout(()=>out.innerHTML='<h2>Which day?</h2><p>Thursday or Friday, morning or afternoon.</p>',6000)`,
  ),
  // It does nothing, and a newsletter box jumps out while she's waiting to see.
  '/dead': page(
    `setTimeout(()=>out.innerHTML='<div class="box"><div><h2>Wait! 10% off</h2><p>Join our newsletter.</p><input placeholder="Email address"><button>Sign me up</button><button onclick="out.innerHTML=String()">No thanks</button></div></div>',3600)`,
  ),
};
let locked = true; // the front door of /locked, until somebody opens it
const server = http.createServer((q, r) => {
  if (q.url === '/locked' && locked) return void r.writeHead(401).end('Not yet');
  const body = PAGES[q.url ?? ''];
  r.writeHead(body ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }).end(body ?? '');
});
await new Promise<void>((ok) => server.listen(0, ok));
const host = `localhost:${(server.address() as AddressInfo).port}`,
  empty = mkdtempSync(join(tmpdir(), 'linda-'));
Object.assign(process.env, { LINDA_DATA: join(empty, 'data'), LINDA_DEV_KEYS: empty, LINDA_PRACTICE_HOST: host });
const { borrow } = await import('../home/laptop.ts'),
  { Show } = await import('../home/show.ts'),
  { sit } = await import('../home/sit.ts'),
  { sites, visits } = await import('../home/store.ts');
after(() => server.close());

async function visit(path: string) {
  const site = sites.add({ id: path.slice(1), url: `http://${host}${path}`, host, name: 'Windows', ours: 1 }),
    v = visits.add({ site: site.id, kind: 'first' }),
    show = new Show(v.id);
  show.quiet = true;
  const laptop = await borrow((ev, f) => show.send(ev, f));
  try {
    return (await sit(site, v, laptop, show)).happened.filter((h) => /Book a window/.test(h.fact));
  } finally {
    await laptop.close();
  }
}

test('a button that answers after six seconds is slow, not dead', { timeout: 100_000 }, async () => {
  const said = await visit('/slow');
  assert.deepEqual(
    said.map((h) => h.kind),
    ['slow-press'],
  );
  const s = Number(said[0].measured?.seconds);
  assert.ok(s >= 5.9 && s < 7, `she said ${s} seconds`);
});
test("a box that jumps out by itself doesn't bring a dead button to life", { timeout: 100_000 }, async () => {
  const said = await visit('/dead');
  assert.deepEqual(
    said.map((h) => h.kind),
    ['dead', 'dead-again'],
  );
});

test("the first time a door opens is the first time she's seen the place", async () => {
  const url = `http://${host}/locked`,
    site = sites.add({ id: 'locked', url, host }),
    go = async () => {
      const v = visits.add({ site: 'locked', kind: visits.of('locked').length ? 'again' : 'first' }),
        show = new Show(v.id);
      show.quiet = true;
      const laptop = await borrow((ev, f) => show.send(ev, f));
      try {
        return await sit({ ...site, ...sites.get('locked')! }, v, laptop, show);
      } finally {
        await laptop.close();
      }
    };
  assert.equal((await go()).outcome, 'locked');
  assert.equal(sites.get('locked')!.rounds, 0, "she doesn't go back every morning to a locked door");
  locked = false;
  const trip = await go();
  assert.match(trip.facts.join(' '), /After five seconds you thought it was/);
  assert.equal(sites.get('locked')!.name, 'Clean windows in Leeds');
});

test("a search that opens because she typed isn't a box that jumped out", async () => {
  const site = sites.add({ id: 'search', url: `http://${host}/search`, host, name: 'Jobs', ours: 1 }),
    v = visits.add({ site: 'search', kind: 'first' }),
    show = new Show(v.id);
  show.quiet = true;
  const laptop = await borrow((ev, f) => show.send(ev, f));
  try {
    const trip = await sit(site, v, laptop, show),
      facts = trip.facts.join('\n');
    assert.match(facts, /You typed ".+" in the box "Search the jobs"/, facts);
    assert.doesNotMatch(facts, /in the box "file content"/);
    assert.deepEqual(
      trip.happened.filter((h) => h.kind === 'popup' || h.kind === 'covered').map((h) => h.fact),
      [],
    );
    assert.doesNotMatch(facts, /jumped out/);
  } finally {
    await laptop.close();
  }
});

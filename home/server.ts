// Linda's front door. Serves the pages, keeps the queue, and runs one visit at a time.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { promisify } from 'node:util';
import { WebSocketServer } from 'ws';
import * as box from './box.ts';
import { borrow, rouse, type Laptop } from './laptop.ts';
import { restoreUsage, today, usage, visitsLeft } from './mind.ts';
import { card, diary, front, how, HOME, paper, reel, room, rules, sorry, type Exam } from './pages.ts';
import { place, tidyUrl } from './safety.ts';
import { Show, sleep } from './show.ts';
import { sit } from './sit.ts';
import {
  DATA,
  folder,
  newId,
  notes,
  read,
  save,
  sites,
  tidyFilms,
  visits,
  type Site,
  type Visit,
  type VisitKind,
} from './store.ts';
import { speak } from './voice.ts';
import { plantsitter } from '../plantsitter/site.ts';

const PORT = +(process.env.PORT ?? 8080),
  run = promisify(execFile),
  ON_SPRITE = existsSync('/.sprite/api.sock'),
  CLEAN = process.env.LINDA_CLEAN ?? '',
  LONGEST = 4.5 * 60e3;
const OWN = new URL(HOME).host;
restoreUsage(notes.get<any>('usage')?.used ?? {}, notes.get<any>('usage')?.day ?? '');
visits.tidy();

// ---- one at a time, please ------------------------------------------------------------
interface Job {
  site: Site;
  visit: Visit;
  show: Show;
  who: string;
  finished: Promise<void>;
  end: () => void;
}
const line: Job[] = [];
let now: Job | null = null;
const find = (id: string) => (now?.visit.id === id ? now : line.find((j) => j.visit.id === id));
const tellQueue = () => line.forEach((j, i) => j.show.send({ ev: 'queue', ahead: i + (now ? 1 : 0) }));
function join(site: Site, kind: VisitKind, who: string): Job {
  const waiting = [now, ...line].find((j) => j && j.site.id === site.id && !j.show.over);
  if (waiting) return waiting;
  const visit = visits.add({ site: site.id, kind });
  let end = () => {};
  const finished = new Promise<void>((r) => {
    end = r;
  });
  const job: Job = { site, visit, show: new Show(visit.id), who, finished, end };
  line.push(job);
  tellQueue();
  void pump();
  return job;
}
let pumping = false;
async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    while ((now = line.shift() ?? null)) {
      tellQueue();
      await one(now).catch((e) => console.error('visit went wrong:', e));
      now.end();
      now = null;
      tellQueue();
    }
  } finally {
    pumping = false;
    now = null;
  }
}
let clean: Promise<boolean>,
  filing: Promise<unknown> = Promise.resolve();
/** Every website gets a laptop nobody has used. */
const wipe = async (): Promise<boolean> => {
  if (!ON_SPRITE || !CLEAN) return true;
  for (let i = 1; i <= 3; i++) {
    try {
      await rouse();
      await run('sprite-env', ['sprite', 'restore', process.env.LINDA_LAPTOP ?? 'lindas-laptop', CLEAN], {
        timeout: 25000,
      });
      return true;
    } catch (e: any) {
      console.error('could not wipe the laptop:', String(e.stderr || e.message).slice(0, 200));
      await sleep(1500 * i);
    }
  }
  return false;
};
clean = wipe(); // she's only just got up, and she doesn't know who had it last
const awake = (on: boolean) => {
  if (ON_SPRITE) execFile('sprite-env', on ? ['keep-awake', '--for', '6m'] : ['keep-awake', '--release'], () => {});
};

async function one(job: Job) {
  const { site, visit, show } = job;
  let laptop: Laptop | null = null;
  awake(true);
  // A tab that was closed while waiting shouldn't cost anybody a turn.
  if (job.who !== 'linda' && !show.audience) {
    for (let i = 0; i < 24 && !show.audience; i++) await sleep(250);
    if (!show.audience) {
      console.log('nobody watching, skipped', visit.id);
      return;
    }
  }
  // If it couldn't be wiped after the last website, it gets wiped before this one or she doesn't go.
  const ready = (await clean) || (await (clean = wipe()));
  show.t0 = Date.now();
  show.events.length = 0;
  try {
    if (!ready) throw new Error('the laptop is still dirty');
    laptop = await borrow((ev, frame) => show.send(ev, frame));
    const late = new Promise<never>((_, no) =>
      setTimeout(() => no(new Error('that took far too long')), LONGEST).unref(),
    );
    await Promise.race([sit({ ...site, ...sites.get(site.id)! }, visit, laptop, show), late]);
    const x = visits.get(visit.id)!,
      s = sites.get(site.id)!;
    await laptop
      .print({ html: card(s, x), as: 'jpeg', w: 1200, h: 630 })
      .then((b) => save(visit.id, 'card.jpg', b))
      .catch((e) => console.warn('no card:', String(e).slice(0, 120)));
    const pdf = await laptop.print({ html: paper(s, x), as: 'pdf' }).catch(() => null);
    if (pdf) {
      save(visit.id, 'page.pdf', pdf);
      filing = box
        .file(s, x, pdf)
        .then((id) => {
          if (id) console.log('filed in Box', id);
        })
        .catch((e) => console.warn('not filed:', String(e).slice(0, 160)));
    }
    console.log(
      `${new Date().toISOString()} ${visit.kind} ${site.id} ${x.outcome} ${x.patience} ${Math.round((x.lasted ?? 0) / 1000)}s writer=${x.writer} left=${visitsLeft()}`,
    );
  } catch (e) {
    console.error('visit failed:', site.id, String((e as Error).message ?? e).slice(0, 300));
    show.over = true;
    show.send({
      ev: 'sorry',
      says: 'Something went wrong at my end, not yours.',
      more: 'My laptop gave up. Nothing has been written down. Go back and send me again.',
    });
    visits.set(visit.id, { started: 1 });
  } finally {
    await laptop?.close().catch(() => {});
    clean = wipe();
    tidyFilms();
    visits.tidy();
    setTimeout(() => {
      if (!now && !line.length) awake(false);
    }, 25000).unref();
  }
}

// ---- not wearing her out ----------------------------------------------------------------
const lately = new Map<string, number[]>();
const mayI = (who: string): string | null => {
  const t = Date.now(),
    l = (lately.get(who) ?? []).filter((x) => t - x < 24 * 3600e3);
  lately.set(who, l);
  if (visitsLeft() < 4)
    return "I've done all I can for one day, hon. I start fresh at three in the morning, Knoxville time. You can still read my diaries.";
  if (line.length >= 8) return "There's a queue out of the door. Give me ten minutes, hon.";
  if (l.filter((x) => t - x < 3600e3).length >= 10 || l.length >= 30)
    return "You've kept me busy. Let me sit down for an hour.";
  l.push(t);
  return null;
};

// ---- pages --------------------------------------------------------------------------------
type R = { code?: number; type?: string; body: string | Buffer; head?: Record<string, string> };
const html = (body: string, code = 200): R => ({
  code,
  body,
  type: 'text/html; charset=utf-8',
  head: {
    'cache-control': 'no-store',
    'content-security-policy':
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' ws: wss:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'referrer-policy': 'no-referrer',
  },
});
const json = (o: unknown, code = 200): R => ({
  code,
  body: JSON.stringify(o),
  type: 'application/json',
  head: { 'cache-control': 'no-store' },
});
const nope = () =>
  html(
    sorry(
      'There’s nothing here.',
      'I looked in the cupboard and behind the fern. Whatever was at this address, it isn’t now.',
    ),
    404,
  );
const TYPES: Record<string, string> = {
  css: 'text/css',
  js: 'text/javascript',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  jpg: 'image/jpeg',
  mp3: 'audio/mpeg',
  json: 'application/json',
  pdf: 'application/pdf',
};
const WEB = new URL('./web/', import.meta.url).pathname,
  KEEP = { 'cache-control': 'public, max-age=31536000, immutable' };
const film = () => {
  const id = notes.get<string>('film'),
    v = id ? visits.get(id) : null,
    s = v && sites.get(v.site);
  return v?.diary && s ? { visit: v, site: s } : null;
};
const proof = () => {
  const id = notes.get<string>('proof') ?? notes.get<string>('film'),
    v = id ? visits.get(id) : null,
    s = v && sites.get(v.site);
  return v?.diary && s ? { visit: v, site: s } : null;
};
const practiceOf = (s: Site) =>
  s.id.startsWith('plantsitter-') ? { fixed: !!notes.get<{ fixed: boolean }>(`practice:${s.id}`)?.fixed } : undefined;

async function get(path: string, q: URLSearchParams, req: IncomingMessage): Promise<R> {
  let m: RegExpExecArray | null;
  if (path === '/') return html(front({ shown: sites.shown(), film: film(), proof: proof(), reel: existsSync(REEL) }));
  if (path === '/film') return existsSync(REEL) ? html(reel()) : nope();
  if (path === '/rules') return html(rules());
  if (path === '/how') return html(how(notes.get<Exam>('exam'), { visits: visits.total() }));
  if (path === '/ok')
    return json({ ok: true, busy: !!now, waiting: line.length, left: visitsLeft(), used: usage(), day: today() });
  if ((m = /^\/a\/((?:fonts\/)?[\w.-]+)$/.exec(path)) && !m[1].includes('..')) {
    const b = await readFile(WEB + m[1]).catch(() => null);
    return b
      ? {
          body: b,
          type: TYPES[m[1].split('.').pop()!] ?? 'application/octet-stream',
          head: q.has('v') || m[1].startsWith('fonts/') ? KEEP : { 'cache-control': 'public, max-age=300' },
        }
      : nope();
  }
  if ((m = /^\/w\/([a-z0-9]{9})$/.exec(path))) {
    const j = find(m[1]),
      v = visits.get(m[1]),
      s = v && sites.get(v.site);
    if (!v || !s)
      return html(
        sorry('That visit is over.', 'It didn’t leave anything behind. You can send me again from the kitchen.'),
        404,
      );
    if (!j && !v.ended)
      return html(sorry('That visit never finished.', 'My laptop gave up on it. Send me again from the kitchen.'), 410);
    return html(room({ visit: v, site: s, over: !j }));
  }
  if ((m = /^\/d\/([a-z0-9-]{3,40})$/.exec(path))) {
    const s = sites.get(m[1]),
      all = s ? visits.of(s.id) : [];
    if (!s || !all.length) return nope();
    const x = all.find((y) => String(y.n) === q.get('v')) ?? all.at(-1)!;
    return html(diary({ site: s, all, now: x, practice: practiceOf(s) }));
  }
  if ((m = /^\/film\/([a-z0-9]{9})$/.exec(path))) {
    const b = read(m[1], 'film.json');
    return b ? { body: b, type: 'application/json', head: { 'cache-control': 'public, max-age=3600' } } : json({}, 404);
  }
  if ((m = /^\/photo\/([a-z0-9]{9})\/([a-z]{0,6}\d{0,5}\.(?:jpg|mp3))$/.exec(path))) {
    const b = read(m[1], m[2]);
    return b ? { body: b, type: TYPES[m[2].split('.')[1]], head: KEEP } : { code: 404, body: '' };
  }
  if ((m = /^\/card\/([a-z0-9]{9})\.jpg$/.exec(path)) || path === '/card.jpg') {
    const b = (m && read(m[1], 'card.jpg')) || (await readFile(WEB + 'card.jpg').catch(() => null));
    return b
      ? { body: b, type: 'image/jpeg', head: { 'cache-control': 'public, max-age=3600' } }
      : { code: 404, body: '' };
  }
  if ((m = /^\/paper\/([a-z0-9]{9})\.pdf$/.exec(path))) {
    const b = (await box.fetchPaper(m[1]).catch(() => null)) ?? read(m[1], 'page.pdf');
    return b
      ? {
          body: b,
          type: 'application/pdf',
          head: {
            'content-disposition': `inline; filename="linda-${m[1]}.pdf"`,
            'cache-control': 'private, max-age=600',
          },
        }
      : nope();
  }
  if ((m = /^\/read\/([a-z0-9]{9})$/.exec(path))) {
    const v = visits.get(m[1]);
    if (!v?.diary) return { code: 404, body: '' };
    const had = read(m[1], 'read.mp3');
    if (had) return { body: had, type: 'audio/mpeg', head: KEEP };
    const s = await speak(`${v.diary.heading}. ${v.diary.entry.join(' ')} ${v.diary.again}`, false, 20000, 1500);
    if (!s) return { code: 503, body: '' };
    save(m[1], 'read.mp3', s.mp3);
    return { body: s.mp3, type: 'audio/mpeg', head: KEEP };
  }
  if ((m = /^\/plantsitter\/(plantsitter-[a-z0-9]{5})(\/.*)?$/.exec(path))) {
    const s = sites.get(m[1]);
    if (!s) return nope();
    if (!m[2]) return { code: 302, body: '', head: { location: `${path}/` } };
    const p = plantsitter(`/plantsitter/${m[1]}`, m[2], q, !!practiceOf(s)?.fixed);
    if (p.wait) await sleep(p.wait);
    return { code: p.status, body: p.html, type: 'text/html; charset=utf-8', head: { 'cache-control': 'no-store' } };
  }
  if (path === '/robots.txt')
    return { body: 'User-agent: *\nDisallow: /w/\nDisallow: /d/\nDisallow: /plantsitter/\n', type: 'text/plain' };
  void req;
  return nope();
}
const newPractice = () => {
  const id = `plantsitter-${newId(5)}`;
  return sites.add({
    id,
    url: `${HOME}/plantsitter/${id}/`,
    host: 'plantsitter',
    name: 'Plantsitter',
    ours: 1,
    want: 'get someone to water my fern on Saturday',
  });
};

async function post(path: string, body: any, who: string, req: IncomingMessage): Promise<R> {
  if (path === '/morning') return local(req) ? json(await morning()) : nope();
  if (/LindaTriedIt/.test(req.headers['user-agent'] ?? ''))
    return json({ says: "I'm already here, hon. I can't send myself." });
  if (path === '/send') {
    const url = tidyUrl(String(body.url ?? ''));
    if (!url)
      return json({
        says: /localhost|127\.0\.0|192\.168/.test(String(body.url))
          ? 'That one only opens in your house, hon. I need an address that works from mine.'
          : "That isn't an address I can open. It should look like yourwebsite.com.",
      });
    const bare = !/^\s*<?[a-z][a-z0-9+.-]*:\/\//i.test(String(body.url)),
      known =
        sites.byUrl(url) ??
        sites.byUrl(url.endsWith('/') ? url.slice(0, -1) : `${url}/`) ??
        (bare ? sites.byUrl(url.replace(/^https/, 'http')) : undefined);
    if (known && visits.last(known.id)) return json({ to: `/d/${known.id}` });
    const no = mayI(who);
    if (no) return json({ says: no });
    const s = known ?? sites.add({ url, host: new URL(url).host.replace(/^www\./, '') });
    if (bare) notes.set(`bare:${s.id}`, true);
    return json({ to: `/w/${join(s, 'first', who).visit.id}` });
  }
  if (path === '/practice') {
    const no = mayI(who);
    if (no) {
      const f = film();
      return json(f ? { to: `/w/${f.visit.id}` } : { says: no });
    }
    return json({ to: `/w/${join(newPractice(), 'first', who).visit.id}` });
  }
  const m = /^\/again\/([a-z0-9-]{3,40})$/.exec(path);
  if (m) {
    const s = sites.get(m[1]),
      last = s && visits.last(s.id);
    if (!s || !last) return json({ says: "I don't remember that one." });
    const p = practiceOf(s);
    if (!p && Date.now() - last.started < 150e3 && !(now?.site.id === s.id))
      return json({ says: "I've only just got back. Give me a couple of minutes." });
    if (s.status === 'quit' && body.how !== 'please')
      return json({ says: 'I said goodbye, and I meant it. You could ask me nicely.' });
    const no = mayI(who);
    if (no) return json({ says: no });
    if (p && (body.how === 'fix' || body.how === 'please')) notes.set(`practice:${s.id}`, { fixed: true });
    return json({ to: `/w/${join(s, s.status === 'quit' ? 'winback' : 'again', who).visit.id}` });
  }
  return nope();
}

// ---- every morning at seven ------------------------------------------------------------------
async function morning() {
  const extra = await box.inTray().catch((e) => {
    console.warn('in-tray:', String(e).slice(0, 120));
    return [] as string[];
  });
  for (const url of extra) {
    if (sites.byUrl(url)) continue;
    sites.add({ url, host: new URL(url).host.replace(/^www\./, ''), rounds: 7 });
  }
  const did: string[] = [];
  for (const s of sites.due()) {
    if (s.rounds > 0 && visitsLeft() < 25) continue; // people who are here now come first. She'll go tomorrow instead
    const last = visits.last(s.id);
    if (last && Date.now() - last.started < 8 * 3600e3) continue;
    const j = join(s, last ? 'morning' : 'first', 'linda');
    await j.finished;
    did.push(s.id);
    if (s.rounds > 0) sites.set(s.id, { rounds: s.rounds - 1 });
  }
  await Promise.all([clean, filing]); // the alarm sends her back to bed the moment this returns
  console.log('morning rounds:', did.join(', ') || 'nowhere to be');
  return { did };
}

// ---- the plumbing ------------------------------------------------------------------------------
const local = (req: IncomingMessage) =>
  /^(::ffff:)?127\.|^::1$/.test(req.socket.remoteAddress ?? '') &&
  !req.headers['x-forwarded-for'] &&
  !req.headers['fly-client-ip'];
const whois = (req: IncomingMessage) =>
  String(req.headers['fly-client-ip'] ?? String(req.headers['x-forwarded-for'] ?? '').split(',')[0] ?? '').trim() ||
  req.socket.remoteAddress ||
  'somebody';
const reply = (req: IncomingMessage, res: ServerResponse, r: R) => {
  let b = typeof r.body === 'string' ? Buffer.from(r.body) : r.body;
  const h: Record<string, string> = {
    'content-type': r.type ?? 'text/plain',
    'x-content-type-options': 'nosniff',
    ...r.head,
  };
  if (
    b.length > 900 &&
    /text|json|svg|javascript/.test(h['content-type']) &&
    /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
  ) {
    b = gzipSync(b, { level: 6 });
    h['content-encoding'] = 'gzip';
    h.vary = 'accept-encoding';
  }
  res.writeHead(r.code ?? 200, { ...h, 'content-length': String(b.length) });
  res.end(req.method === 'HEAD' ? undefined : b);
};
/** The film, in pieces: phones ask for a bit at a time and won't play it otherwise. */
const REEL = `${DATA}/film.mp4`;
function roll(req: IncomingMessage, res: ServerResponse, file: string, type: string) {
  const size = statSync(file, { throwIfNoEntry: false })?.size;
  if (!size) return reply(req, res, { code: 404, body: '' });
  const ask = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? ''),
    some = !!ask && !!(ask[1] || ask[2]),
    from = !some ? 0 : ask![1] ? +ask![1] : Math.max(0, size - +ask![2]),
    to = some && ask![1] && ask![2] ? Math.min(+ask![2], size - 1) : size - 1;
  if (from > to) {
    res.writeHead(416, { 'content-range': `bytes */${size}` });
    return res.end();
  }
  res.writeHead(some ? 206 : 200, {
    'content-type': type,
    'content-length': String(to - from + 1),
    'accept-ranges': 'bytes',
    'cache-control': 'public, max-age=3600',
    'x-content-type-options': 'nosniff',
    ...(some && { 'content-range': `bytes ${from}-${to}/${size}` }),
  });
  if (req.method === 'HEAD') return res.end();
  const s = createReadStream(file, { start: from, end: to });
  s.on('error', () => res.destroy());
  res.on('close', () => s.destroy());
  s.pipe(res);
}
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url ?? '/', 'http://x'),
      path = decodeURIComponent(u.pathname).replace(/(.)\/$/, (s, a) => (/^\/plantsitter\//.test(u.pathname) ? s : a));
    if ((req.method === 'GET' || req.method === 'HEAD') && path === '/film.mp4')
      return roll(req, res, REEL, 'video/mp4');
    if ((req.method === 'GET' || req.method === 'HEAD') && path === '/film.jpg')
      return roll(req, res, REEL.replace('.mp4', '.jpg'), 'image/jpeg');
    if (req.method === 'GET' || req.method === 'HEAD') return reply(req, res, await get(path, u.searchParams, req));
    if (req.method !== 'POST') return reply(req, res, { code: 405, body: '' });
    const from = req.headers.origin;
    if (from && new URL(from).host !== req.headers.host && new URL(from).host !== OWN)
      return reply(req, res, { code: 403, body: '' });
    let raw = '';
    for await (const c of req) {
      raw += c;
      if (raw.length > 5000) return reply(req, res, { code: 413, body: '' });
    }
    const isForm = /urlencoded/.test(req.headers['content-type'] ?? ''),
      body = isForm ? Object.fromEntries(new URLSearchParams(raw)) : raw ? JSON.parse(raw) : {},
      r = await post(path, body, whois(req), req);
    if (isForm && r.type === 'application/json') {
      const o = JSON.parse(String(r.body));
      return reply(
        req,
        res,
        o.to ? { code: 303, body: '', head: { location: o.to } } : html(sorry('Not that one.', o.says)),
      );
    } // works without scripts too
    reply(req, res, r);
  } catch (e) {
    console.error(req.method, req.url, String(e).slice(0, 300));
    if (!res.headersSent)
      reply(req, res, html(sorry('Something fell over.', 'It was me this time, not you. Try that again.'), 500));
  }
});
const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 1024 });
server.on('upgrade', (req, socket, head) => {
  const m = /^\/live\/([a-z0-9]{9})$/.exec(new URL(req.url ?? '/', 'http://x').pathname);
  if (!m) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => {
    const j = find(m[1]);
    if (!j) {
      ws.close(4004, 'over');
      return;
    }
    const off = j.show.watch((ev, frame) => {
      if (ws.readyState !== ws.OPEN || (frame && ws.bufferedAmount > 1.2e6)) return;
      const { voice, ...e } = ev as { voice?: Buffer };
      if (voice) (e as any).voiced = true;
      ws.send(JSON.stringify(e));
      const b = frame ?? voice;
      if (b) ws.send(b);
    });
    const beat = setInterval(() => ws.ping(), 20000);
    ws.on('close', () => {
      clearInterval(beat);
      off();
    });
    ws.on('error', () => ws.close());
  });
});
server.keepAliveTimeout = 65000;
server.listen(PORT, '0.0.0.0', () => console.log(`Linda is at home, port ${PORT}`));
process.on('unhandledRejection', (e) => console.error('loose end:', String(e).slice(0, 300)));
void place;
void folder;

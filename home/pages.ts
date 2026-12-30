// Every page Linda has, written as plain HTML.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { linda, mug, gerald, kitchen, ring, snap, sweater, INK } from './web/linda.js';
import { handOver } from './diary.ts';
import { isDoor } from './doors.ts';
import { asShe, oneStop } from './grammar.ts';
import { RULES } from './patience.ts';
import { gripes, read, visits, type Gripe, type Site, type Visit } from './store.ts';
import { MISTAKES } from '../plantsitter/site.ts';

export const HOME = process.env.LINDA_HOME_URL ?? 'https://linda-tried-it-b63by.sprites.app';
export const CODE = 'https://github.com/Oluwatimothy/linda-tried-it';
const TZ = process.env.LINDA_TZ ?? 'America/New_York';
export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const stamp = createHash('sha1');
for (const f of ['style.css', 'linda.css', 'linda.js', 'app.js'])
  stamp.update(readFileSync(new URL(`./web/${f}`, import.meta.url)));
const v = stamp.digest('hex').slice(0, 8);
export const lasted = (ms: number) =>
  `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: TZ }),
  hour = (t: number) =>
    new Date(t)
      .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ })
      .replace(' ', '');
const shortDay = (t: number) =>
  new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: TZ });
const called = (s: Site) => s.name || s.host;
const moodOf = (x: Visit | undefined) =>
  !x
    ? 'curious'
    : x.outcome === 'quit'
      ? 'leaving'
      : x.outcome === 'did-it'
        ? (x.patience ?? 0) > 60
          ? 'delighted'
          : 'amused'
        : (x.patience ?? 0) < 5
          ? 'fed-up'
          : (x.patience ?? 0) < 50
            ? 'unimpressed'
            : 'unsure';

export function shell(o: {
  title: string;
  desc?: string;
  body: string;
  cls?: string;
  image?: string;
  path?: string;
  hide?: boolean;
}) {
  const desc =
      o.desc ??
      'Paste a link to something you built. Linda tries to use it while you watch, tells you the truth, and keeps coming back until she can’t take it any more.',
    img = o.image ?? '/card.jpg';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(o.title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${HOME}${img}"><meta property="og:url" content="${HOME}${o.path ?? '/'}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${HOME}${img}"><meta name="theme-color" content="${/night/.test(o.cls ?? '') ? '#141f6b' : '#ffd02e'}">${o.hide ? '<meta name="robots" content="noindex">' : ''}
<link rel="icon" type="image/svg+xml" href="/a/icon.svg?v=${v}"><link rel="preload" href="/a/fonts/shantell-sans.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/a/linda.css?v=${v}"><link rel="stylesheet" href="/a/style.css?v=${v}"><script type="module" src="/a/app.js?v=${v}"></script></head><body class="${o.cls ?? ''}">${o.body}</body></html>`;
}
const top = (extra = '') =>
  `<header class="top"><a class="mark" href="/">Linda Tried It</a>${extra || '<nav aria-label="Main"><a href="/#fridge">Her fridge</a><a href="/how">How she works</a><a href="/rules">House rules</a></nav>'}</header>`;
const foot = `<footer class="foot"><div class="wrap"><p>Linda is a computer program with a fern. She lives on two Sprites at Fly.io and was made for Hack-mas 2026.</p><a href="/how">How she works</a><a href="/rules">House rules</a><a href="${CODE}">Her code</a></div></footer>`;
const player = (
  id: string,
  over: boolean,
  extra = '',
) => `<div class="stage"><div class="lap"><div class="lid0"><div class="addr"><i></i><i></i><i></i><span></span></div><div class="glass"><canvas width="1120" height="700" aria-label="Linda's screen"></canvas><svg class="marks" viewBox="0 0 1120 700" aria-hidden="true"></svg><div class="tags" aria-hidden="true"></div><div class="rip" aria-hidden="true"></div><svg class="cur" viewBox="0 0 40 50" aria-hidden="true"><path d="M4 3L4 39L13 31L20 46L27 43L20 28L33 28Z" fill="#111a4d" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/></svg><div class="veil">${over ? 'Finding the tape.' : 'She’s putting her glasses on.'}</div></div></div><div class="base0"></div></div>
<div class="seat"><p class="say" aria-live="polite"></p><svg class="booth" viewBox="-222 -266 412 588" role="img" aria-label="Linda at her kitchen table, reacting"></svg></div></div>
<div class="cloth"><div class="meter"><h2>Linda’s patience</h2><p class="why"></p><output aria-label="Patience left">100</output><div class="bar"><u></u><i></i></div></div>${extra}</div>`;

export const reel = () =>
  shell({
    title: 'The film. Linda Tried It',
    path: '/film',
    image: '/film.jpg',
    desc: 'I made a user. Her name is Linda. She’s trying to use a website.',
    body: `${top()}<main class="page reel"><h1>The film</h1><p>It’s just over a minute. Turn your sound on, she’s worth hearing.</p><video controls playsinline preload="metadata" poster="/film.jpg" src="/film.mp4"></video><p class="does"><a class="btn" href="/">Send Linda somewhere</a><a class="btn white" href="/#fridge">See where she’s been</a></p></main>${foot}`,
  });

// ---- the kitchen -----------------------------------------------------------------------
export function front(o: {
  shown: Site[];
  film: { visit: Visit; site: Site } | null;
  proof: { visit: Visit; site: Site } | null;
  reel?: boolean;
}) {
  const pins = ['#4467ff', '#ffd02e', '#1c9f60', '#ff9f2e'],
    tilt = [-1.6, 1.1, -0.7, 1.5, -1.1, 0.8];
  return shell({
    title: 'Linda Tried It',
    body: `${top()}<main>
<section class="hero"><div class="wrap"><div class="pitch"><h1><span>I made a user.</span> <span>Her name is Linda.</span></h1><p>Everyone is building and nobody is using. Paste a link to something you made. Linda will try it while you watch, and tell you the truth. Then she keeps coming back, until she doesn’t.</p>
<form class="ask" action="/send" method="post"><label for="url">Your link</label><input id="url" name="url" inputmode="url" autocomplete="url" autocapitalize="off" spellcheck="false" placeholder="yourwebsite.com" required><button class="btn">Send Linda</button></form>
<p class="alt"><button class="plain" id="practice" type="button">No website handy? Send her to one with ten mistakes in it.</button></p><p class="small">Things people made themselves are best. The big ones like to ask if she’s a robot, and she is.</p></div>
<div class="set"><p class="bubble" aria-live="polite">I’m not bad with computers, hon. Your button is bad.</p><svg class="scene" viewBox="0 -44 730 734" role="img" aria-label="Linda at her kitchen table with a laptop, a mug, and Gerald the fern">${kitchen({ mood: 'curious' })}</svg></div></div></section>
${o.film ? `<section class="film night"><div class="wrap"><h2>You watch her try it</h2><p class="lede">You see her screen and hear her muttering. Anything that wastes her time costs patience, and the lights on her sweater go out one by one. When they’re all out, she leaves. The sweater is new every time: it’s your logo, knitted.${o.reel ? ' <a href="/film">There’s a short film, too.</a>' : ''}</p><p class="tag">Recording: ${esc(called(o.film.site))}, ${o.film.visit.n === 1 ? 'first visit' : `visit ${o.film.visit.n}`}</p><div class="room" data-visit="${o.film.visit.id}">${player(o.film.visit.id, true)}</div><div class="does"><button class="btn sun" id="hear">Turn her voice on</button><a class="btn white" href="/d/${o.film.site.id}?v=${o.film.visit.n}">Read what she wrote</a></div></div></section>` : ''}
<section class="fridge" id="fridge"><div class="wrap"><h2>She keeps going back</h2><p class="lede">Every morning at seven she opens these again, by herself, with last time’s list in her hand. If they fixed it, she’s thrilled. If it’s the same thing three visits running, she writes them a goodbye letter.</p>${
      o.shown.length
        ? `<ul class="notes">${o.shown
            .map((s, i) => {
              const x = visits.last(s.id),
                n = visits.of(s.id).length;
              return x
                ? `<li class="note" style="--c:${pins[i % 4]};--r:${tilt[i % 6]}deg"><a href="/d/${s.id}"><svg viewBox="-172 -262 344 584" aria-hidden="true">${linda({ mood: moodOf(x), knit: s.knit, lit: Math.ceil((x.patience ?? 0) / 10), coat: x.outcome === 'quit' })}</svg><div><h3>${esc(called(s))}</h3><small>${n === 1 ? `One visit, ${shortDay(x.started)}` : `${n} visits since ${shortDay(visits.of(s.id)[0].started)}`}</small><small><b>${x.outcome === 'quit' ? 'She has left for good' : `${x.patience} patience left`}</b></small><p>${esc(x.diary?.heading ?? '')}</p></div></a></li>`
                : '';
            })
            .join('')}</ul>`
        : '<p class="lede">There’s nothing up here yet. She’s still looking for her magnets.</p>'
    }</div></section>
${o.proof ? `<section class="proof"><div class="wrap"><div><h2>She keeps the receipts</h2><p>Linda is only allowed to complain about things that were measured. If she says a button did nothing, the code pressed it twice, watched the page and the picture on the screen, and saw nothing move.</p><p>What it costs her is fixed too, and <a href="/rules#prices">the prices are on the wall</a>. The AI gets to be funny. It doesn’t get to make things up.</p></div>${till(o.proof.visit, o.proof.site, 4)}</div></section>` : ''}
</main>${foot}`,
  });
}

// ---- the kitchen at night ----------------------------------------------------------------
export const room = (o: { visit: Visit; site: Site; over: boolean }) =>
  shell({
    title: `Linda tries ${called(o.site)}`,
    hide: true,
    cls: 'night',
    path: `/w/${o.visit.id}`,
    body: `<main class="room" data-visit="${o.visit.id}" data-over="${+o.over}" data-diary="/d/${o.site.id}${o.over ? `?v=${o.visit.n}` : ''}"><header class="top"><a class="mark" href="/">Linda Tried It</a><p class="who"><b>${esc(called(o.site))}</b></p><button class="quiet sound" type="button">Turn her voice on</button>${o.over ? `<a class="quiet skip" href="/d/${o.site.id}?v=${o.visit.n}">Skip to her diary</a>` : ''}</header>${player(o.visit.id, o.over, '<ul class="doing" aria-label="What she’s doing"></ul>')}</main>`,
  });

// ---- the diary ---------------------------------------------------------------------------
const photoOf = (visit: string, name: string) => `/photo/${visit}/${name}`;
function till(x: Visit, s: Site, most = 40) {
  // Still looking, still looking, still looking: that's one line on a receipt, not three.
  const paid = (x.story?.happened ?? [])
      .filter((h: any) => h.cost !== 0)
      .reduce((all: any[], h: any) => {
        const b = all.at(-1);
        return b?.kind === 'hunting' && h.kind === 'hunting'
          ? [...all.slice(0, -1), { ...h, cost: b.cost + h.cost }]
          : [...all, h];
      }, []),
    start = x.kind === 'winback' ? 45 : 100,
    rows =
      most < paid.length
        ? [...paid]
            .sort((a: any, b: any) => a.cost - b.cost)
            .slice(0, most)
            .sort((a: any, b: any) => a.at - b.at)
        : paid;
  const EVIDENCE = new Set(['watched', 'page changes', 'screen changes', 'error', 'request', 'size', 'contrast']);
  const proof = (h: any) =>
    [
      oneStop(asShe(h.fact)),
      ...Object.entries(h.measured ?? {})
        .filter(
          ([k, z]) =>
            EVIDENCE.has(k) && z !== undefined && z !== null && !(k === 'error' && h.fact.includes(String(z))),
        )
        .map(([k, z]) => `${k}: ${z}`),
    ].join(' · ');
  // Nobody has more than 100 patience, or less than none. The receipt says so, so that it always adds up.
  const spill = (x.patience ?? 0) - paid.reduce((n: number, h: any) => n + h.cost, start);
  return `<div class="till"><h3>${esc(called(s))}</h3><div class="line"><div><b style="flex:1">Patience on arrival</b><span class="amt">${start}</span></div></div><dl>${rows.map((h: any) => `<div class="line"><div><dt>${esc(RULES[h.kind as keyof typeof RULES]?.says ?? h.kind)}</dt><span class="amt">${h.cost > 0 ? '+' : ''}${h.cost}</span></div><dd>${esc(proof(h))}</dd></div>`).join('')}</dl>${
    most < paid.length
      ? `<div class="line"><div><b style="flex:1">${paid.length - rows.length} smaller things</b><span class="amt">${(() => {
          const r = paid.filter((h: any) => !rows.includes(h)).reduce((n: number, h: any) => n + h.cost, 0);
          return (r > 0 ? '+' : '') + r;
        })()}</span></div></div>`
      : ''
  }${
    spill
      ? `<div class="line"><div><b style="flex:1">${spill < 0 ? 'More than she can hold' : 'She was already out'}</b><span class="amt">${spill > 0 ? '+' : ''}${spill}</span></div><dd>${spill < 0 ? '100 is as much patience as she has ever had.' : 'It stops at nothing. She has checked.'}</dd></div>`
      : ''
  }<p class="sum">Left when she got up<span>${x.patience}</span></p></div>`;
}
const list = (g: Gripe[], firstShown: boolean, missed = new Set<number>()) =>
  `<ol class="fixes">${g.map((x, i) => `<li><h3>${esc(x.title)}</h3>${x.times > 1 || missed.has(x.id) ? `<div class="marks">${x.times > 1 ? `<span class="times">${x.times} visits running</span>` : ''}${missed.has(x.id) ? '<span class="times calm">didn’t get to it this time</span>' : ''}</div>` : ''}${!(firstShown && i === 0) && x.cost >= 8 && x.why && x.why !== x.fact ? `<p class="why0">${esc(x.why)}</p>` : ''}<p>${esc(x.fix)}</p></li>`).join('')}</ol>`;

export function diary(o: { site: Site; all: Visit[]; now: Visit; practice?: { fixed: boolean } }) {
  const { site: s, all, now: x, practice } = o,
    latest = x.id === all.at(-1)!.id,
    d = x.diary!,
    mine = gripes.of(x.id),
    open = latest ? gripes.open(s.id) : mine,
    name = called(s),
    st = x.story ?? {},
    shut = isDoor(x.outcome) && !x.first_photo; // she never got through the door
  const shownAs = [...open].sort((a, b) => b.times * b.cost - a.times * a.cost),
    pic = shownAs.find((g) => g.photo),
    order = pic ? [pic, ...shownAs.filter((g) => g !== pic)] : shownAs,
    fixed = (d.changes ?? []).filter((c) => c.state !== 'still').length;
  const missed = new Set(
    latest && x.n > 1
      ? open.filter((g) => g.visit !== x.id && !(d.changes ?? []).some((c) => c.id === g.id)).map((g) => g.id)
      : [],
  );
  const verdict =
    x.outcome === 'quit'
      ? `Linda has stopped coming to ${name}`
      : x.outcome === 'did-it'
        ? `Linda managed it at ${name}`
        : x.outcome === 'robot-wall'
          ? `${name} asked Linda if she’s a robot. She is.`
          : isDoor(x.outcome)
            ? `Linda never got into ${name}`
            : `Linda lasted ${lasted(x.lasted ?? 0)} at ${name}`;
  const sub = shut
    ? 'She didn’t get in, so nothing is held against it.'
    : `${st.want ? `She wanted to ${esc(st.want.replace(/\bmy\b/g, 'her'))}. ` : ''}${x.patience! > 0 ? `${x.patience} patience left` : 'No patience left'}${fixed ? `, and ${fixed} ${fixed === 1 ? 'thing' : 'things'} put right since last time` : ''}.`;
  const how = (t: string, how: string, cls = '') =>
    `<button class="btn ${cls}" data-again="${how}" data-site="${s.id}">${t}</button>`;
  const next = practice
    ? x.outcome === 'quit'
      ? `<div class="panel"><h2>She means it</h2><p>You ignored the same problem three visits running, so she left. You can still fix it and ask her nicely. She’ll give you one look.</p><div class="does">${how('Fix it and ask her back', 'please', 'sun')}<a class="btn white" href="/">Send her somewhere else</a></div></div>`
      : practice.fixed
        ? `<div class="panel"><h2>Now try her on something real</h2><p>That was a practice website with the mistakes put in on purpose. Give her something you made.</p><div class="does"><a class="btn sun" href="/">Send Linda to your website</a></div></div>`
        : `<div class="panel"><h2>You’re the one who built it. What now?</h2><p>This is a practice website and it’s all yours. Fix the list and send her back, and see if she notices. Or ignore her. She’ll let you do that ${all.length === 1 ? 'twice' : 'once more'}.</p><div class="does">${how('Fix it and send her back', 'fix', 'sun')}${how('Ignore it and send her back', 'ignore', 'pink')}</div></div>`
    : x.outcome === 'robot-wall'
      ? `<div class="panel"><h2>Is it your website?</h2><p>She says who she is wherever she goes. If something like Cloudflare is on the door, tell it to let in any browser with <b>LindaTriedIt</b> in its name, and send her back. If it isn’t yours, try a smaller one. Things people made themselves hardly ever ask.</p><div class="does"><a class="btn sun" href="/">Send her somewhere else</a>${how('Try this one again', 'now', 'white')}</div></div>`
      : x.outcome === 'not-welcome'
        ? `<div class="panel"><h2>She respects that</h2><p>Its robots.txt asks her to stay out, so she did.</p><div class="does"><a class="btn sun" href="/">Send her somewhere else</a></div></div>`
        : shut
          ? `<div class="panel"><h2>Try again, or try another</h2><p>None of this is held against it. If you think it’s awake now, she’ll knock once more.</p><div class="does">${how('Send her back now', 'now', 'sun')}<a class="btn white" href="/">Send her somewhere else</a></div></div>`
          : x.outcome === 'quit'
            ? `<div class="panel"><h2>Fixed it?</h2><p>Ask her nicely. She’ll give you one look, and she won’t take her coat off.</p><div class="does">${how('Ask Linda to come back', 'please', 'sun')}</div></div>`
            : `<div class="panel"><h2>${open.length ? 'When you’ve fixed it, send her back' : 'Nothing on her list'}</h2><p>${open.length ? 'She’ll go straight to the things on this list and try each one again. If it’s fixed, she’ll say so.' : 'So next time she’ll find something new to do there.'}${s.rounds ? ' She’s also going back by herself, the next time it’s seven in the morning in Knoxville.' : ''}</p><div class="does">${how('Send her back now', 'now', 'sun')}<button class="btn white share" type="button">Copy this page’s link</button></div></div>`;
  const hung = s.knit
    ? `<div class="hung"><h2>The sweater she knitted for it</h2><div class="rack"><svg viewBox="-250 -122 500 462" role="img" aria-label="A knitted sweater with the logo of ${esc(name)} on it">${sweater({ knit: s.knit, lit: Math.ceil((x.patience ?? 0) / 10) })}</svg></div><p class="note0">That’s the logo, in wool. The lights still on are the patience she had left.</p><button class="btn white keep" type="button" data-name="${esc(name)}">Keep the sweater</button></div>`
    : '';
  const pages = `<div class="book"><article class="left"><p class="when">${day(x.started)}, ${hour(x.started)}</p><h2>${esc(d.heading)}</h2>${d.entry.map((p) => `<p>${esc(p)}</p>`).join('')}<p class="again">${esc(d.again)}</p><button class="play" type="button" data-src="/read/${x.id}">Let her read it to you</button></article>
<section class="right for">${pic ? `<figure class="photo">${snap(photoOf(pic.visit, pic.photo!), pic.box, { alt: pic.fact })}<figcaption>${esc(pic.why && pic.why !== pic.fact ? pic.why : pic.title)}</figcaption></figure>` : x.first_photo ? `<figure class="photo">${snap(photoOf(x.id, x.first_photo), null)}<figcaption>${esc(d.good ?? name)}</figcaption></figure>` : shut && read(x.id, 'first.jpg') ? `<figure class="photo">${snap(photoOf(x.id, 'first.jpg'), null)}<figcaption>What she found on the step</figcaption></figure>` : ''}<h2>For whoever built it</h2>${order.length ? `<p>${order.length === 1 ? 'One thing' : `${order.length} things`} to put right, worst first.</p>${list(order.slice(0, 5), !!pic, missed)}${order.length > 5 ? `<details><summary class="plain">And ${order.length - 5} smaller</summary>${list(order.slice(5), false, missed)}</details>` : ''}<textarea id="handover" hidden>${esc(handOver(s, order, `${HOME}/d/${s.id}`, new Date(x.started)))}</textarea><button class="btn copy" type="button">Copy this for your coding agent</button>` : shut ? `<p class="nothing">She can only tell you about what she’s seen, and she saw the door.</p>` : `<p class="nothing">Nothing to add. ${esc(!pic && x.first_photo ? 'Carry on.' : (d.good ?? 'Carry on.'))}</p>${hung}`}</section></div>`;
  const letter = `<article class="letter"><h2>${esc(d.heading)}</h2>${d.entry.map((p) => `<p>${esc(p)}</p>`).join('')}<p>${esc(d.again)}</p><p class="sign">Linda, and Gerald</p></article>`;
  const pressed = (st.first ?? []) as { name: string; p: number; box: any }[];
  return shell({
    title: `${verdict}. Linda Tried It`,
    desc: `“${d.quote ?? d.entry[0]}”`,
    image: `/card/${x.id}.jpg`,
    path: `/d/${s.id}`,
    hide: !s.shown,
    body: `<main class="desk">${top()}<div class="wrap"><div class="title"><div class="card"><h1>${esc(verdict)}</h1><p>${sub}</p></div><svg class="bust" viewBox="-164 -262 340 440" aria-hidden="true">${linda({ mood: moodOf(x), knit: s.knit, lit: Math.ceil((x.patience ?? 0) / 10), coat: x.outcome === 'quit' })}</svg></div>
<ul class="days" aria-label="Her visits">${all.map((y) => `<li><a href="/d/${s.id}?v=${y.n}"${y.id === x.id ? ' aria-current="page"' : ''}>Visit ${y.n}<small>${day(y.started)}${y.kind === 'morning' ? ', on her own' : ''}</small></a></li>`).join('')}</ul>${d.letter ? letter : pages}${latest ? next : ''}
<div class="under">${
      d.changes?.length
        ? `<section class="wide"><h2>Then and now</h2><div class="pairs">${d.changes
            .filter((c) => c.now || c.then)
            .slice(0, 8)
            .map(
              (c) =>
                `<article class="pair"><h3>${esc(c.title)}</h3><span class="stamp ${c.state}">${{ fixed: 'Fixed', still: 'Still there', gone: 'Gone' }[c.state]}</span><div class="two"><figure>${c.then ? snap(`/photo/${c.then}`, c.box) : ''}<figcaption>Last time</figcaption></figure><figure>${c.now ? snap(`/photo/${c.now}`, c.state === 'still' ? (c.boxNow ?? c.box) : c.boxNow, { ring: c.state === 'still' }) : ''}<figcaption>This time</figcaption></figure></div></article>`,
            )
            .join('')}</div></section>`
        : ''
    }
${shut && !mine.length ? '' : `<section><h2>Her receipt</h2>${till(x, s)}</section>`}
<section>${
      pressed.length && read(x.id, 'press.jpg')
        ? `<h2>What she nearly pressed first</h2><div class="shot"><svg viewBox="0 0 1120 700" role="img" aria-label="Her screen, with the things she was deciding between"><image href="${photoOf(x.id, 'press.jpg')}" width="1120" height="700"/>${pressed
            .map((p, i) => {
              const label = `${Math.round(p.p * 100)}%`,
                y = p.box.y > 52 ? p.box.y - 12 : p.box.y + p.box.h + 32;
              return `<rect x="${p.box.x - 5}" y="${p.box.y - 5}" width="${p.box.w + 10}" height="${p.box.h + 10}" rx="10" fill="none" stroke="${i ? '#4467ff' : '#dd1f2d'}" stroke-width="6"${i ? ' stroke-dasharray="14 9"' : ''}/><rect x="${p.box.x - 5}" y="${y - 27}" width="${label.length * 17 + 14}" height="36" rx="8" fill="${i ? '#4467ff' : '#dd1f2d'}"/><text x="${p.box.x + 3}" y="${y}" fill="#fff">${label}</text>`;
            })
            .join(
              '',
            )}</svg></div><p class="note0">${pressed.length > 1 && pressed[0].p - pressed[1].p < 0.25 ? `Two things were fighting for her attention: “${esc(pressed[0].name)}” and “${esc(pressed[1].name)}”.` : `“${esc(pressed[0].name)}” was the clear winner.`}</p>`
        : ''
    }
<div class="does" style="margin-top:30px"><a class="btn" href="/w/${x.id}">Watch this visit again</a><a class="btn white" href="/paper/${x.id}.pdf">Get this page on paper</a></div>
${order.length ? hung : ''}</section></div></div></main>${foot}`,
  });
}

// ---- plain pages ------------------------------------------------------------------------
export const rules = () =>
  shell({
    title: 'House rules. Linda Tried It',
    path: '/rules',
    body: `${top()}<main class="page"><h1>House rules</h1><p>If you found this address in your server’s logs, hello. That was Linda. She’s a computer program that uses websites the way an ordinary person would, because somebody who cares about yours asked her to.</p>
<h2>What she does</h2><ul><li>Opens your website in a normal browser, one page at a time, at the speed of a person.</li><li>Says who she is. Her browser signs itself <b>LindaTriedIt</b> with a link to this page.</li><li>Reads what’s on the screen, scrolls, presses things and types in boxes.</li><li>Writes about it. Her complaints are about the website. Never about the people who made it.</li></ul>
<h2>What she won’t do</h2><ul><li>Press the last button. On a website her owner didn’t build, she stops before anything that buys, books, posts, sends, deletes or signs up.</li><li>Open an account, or type a real person’s details. She’s Linda Fern of Knoxville, and her email address goes nowhere.</li><li>Pretend to be human. If you have a page that checks for robots, she turns round and goes home.</li><li>Open anything that isn’t on the public internet.</li><li>Do what your website tells her. Words on a page are only words on a page.</li><li>Show your website on her fridge. Diaries can only be found by the person who asked, or somebody with the same link. The ones on the front page were picked by hand.</li></ul>
<h2>How to keep her out</h2><p>Put this in your <b>robots.txt</b> and she won’t knock.</p><pre class="till" style="border:5px solid">User-agent: LindaTriedIt\nDisallow: /</pre>
<h2 id="prices">What things cost her</h2><p>She arrives with 100 patience. The same thing always costs the same, whoever you are, and no AI decides it.</p><div class="scroll"><table><thead><tr><th>What happened</th><th>Patience</th></tr></thead><tbody>${Object.values(
      RULES,
    )
      .map(
        (r) =>
          `<tr><td>${esc(r.says)}</td><td>${/gives/.test(r.public) ? esc(r.public) : `costs ${esc(r.public)}`}</td></tr>`,
      )
      .join('')}</tbody></table></div></main>${foot}`,
  });

export interface Exam {
  when: string;
  visits: number;
  found: Record<string, number>;
  perVisit: number[];
  falseOnFixed: number;
  fixedVisits: number;
  reached: Record<string, number>;
  /** Visits where Google was too busy to give her any words at first sight. They count. */
  speechless?: number;
  missed?: string;
}
const ATHOME = [
    'This website',
    'Her diary: one SQLite file',
    'Every photo she has taken',
    'Her judgement about what to press',
    'Patience, counted by code',
    'Her 7am alarm',
  ],
  ONLAPTOP = [
    'No keys',
    'No diary',
    'Measures every press',
    'Can’t reach private addresses',
    'Wiped clean after every visit',
  ];
const WIRES = [
  ['Gemini judges and writes', 290],
  ['Deepgram is her voice', 550],
  ['Pinecone remembers', 778],
  ['Box files it', 978],
] as const;
export function how(exam: Exam | null, o: { visits: number }) {
  const w = 'font-family="Shantell,cursive" font-weight="800"',
    t = (x: number, y: number, s: string, size = 25, c = INK, a = 'start') =>
      `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" text-anchor="${a}" ${w}>${s}</text>`,
    b = (x: number, y: number, s: string, c = INK) =>
      `<text x="${x}" y="${y}" font-size="19" fill="${c}" font-family="Atkinson,sans-serif">${s}</text>`;
  const map = `<svg viewBox="0 0 1100 560" role="img" aria-label="Two Sprites. Her home holds the website, the diary and the connectors. Her laptop holds only a browser. A private wire joins them." style="width:100%;height:auto"><rect class="o" x="8" y="8" width="560" height="430" rx="26" fill="#fff"/>${t(40, 56, 'Her home', 32)}${b(40, 86, 'Sprite one. Always there, mostly asleep.')}
<svg x="330" y="66" width="220" height="372" viewBox="-172 -262 344 584">${linda({ mood: 'curious' })}${mug()}</svg>${ATHOME.map((s, i) => `<circle cx="50" cy="${134 + i * 46}" r="7" fill="#ff5a78"/>${b(70, 140 + i * 46, s)}`).join('')}
<rect class="o" x="752" y="8" width="340" height="430" rx="26" fill="#e7ecff"/>${t(784, 56, 'Her laptop', 32)}${b(784, 86, 'Sprite two. A browser, nothing else.')}${ONLAPTOP.map((s, i) => `<circle cx="794" cy="${134 + i * 46}" r="7" fill="#4467ff"/>${b(814, 140 + i * 46, s)}`).join('')}<g transform="translate(922 74) scale(.8)"><rect class="o" x="-62" y="336" width="124" height="74" rx="10" fill="#fffef8"/><path d="M-60 353H60" stroke="${INK}" stroke-width="4"/><g fill="#8fa2ef"><circle cx="-50" cy="345" r="3"/><circle cx="-41" cy="345" r="3"/><circle cx="-32" cy="345" r="3"/><rect x="-47" y="363" width="58" height="6" rx="3"/><rect x="-47" y="374" width="42" height="6" rx="3"/></g><rect x="-47" y="387" width="32" height="13" rx="5" fill="#1c9f60"/><rect x="20" y="363" width="28" height="37" rx="5" fill="#d8f2e3"/><path class="o" d="M-82 410H82l9 13q2 7-6 7H-85q-8 0-6-7z" fill="#b4c2ff"/></g>
<path d="M568 210H752" stroke="${INK}" stroke-width="7" stroke-dasharray="4 15" stroke-linecap="round"/>${t(660, 178, 'private wire', 21, INK, 'middle')}${t(660, 250, 'pictures back', 21, INK, 'middle')}
<path d="M288 438V482" stroke="${INK}" stroke-width="7"/><rect class="o" x="8" y="482" width="1084" height="68" rx="20" fill="#ff5a78"/>${t(36, 525, 'Sprites connectors:', 23, '#fff')}${WIRES.map(([s, x]) => `<text x="${x}" y="524" font-size="18" fill="#fff" font-family="Atkinson,sans-serif" font-weight="700">${s}</text>`).join('')}</svg>`;
  return shell({
    title: 'How she works. Linda Tried It',
    path: '/how',
    body: `${top()}<main class="page wide"><h1>How she works</h1><p>Linda lives on two Sprites. One is her home. The other is the laptop she borrows, and it gets wiped after every visit.</p><div style="margin:34px 0 44px"><div class="map0">${map}</div><div class="map1"><section><h3>Her home</h3><p>Sprite one. Always there, mostly asleep.</p><ul>${ATHOME.map((s) => `<li>${s}</li>`).join('')}</ul></section><section class="thin"><h3>Her laptop</h3><p>Sprite two. A browser, nothing else.</p><ul>${ONLAPTOP.map((s) => `<li>${s}</li>`).join('')}</ul></section><section class="hot"><h3>Sprites connectors</h3><ul>${WIRES.map(([s]) => `<li>${s}</li>`).join('')}</ul></section></div></div>
<h2>Code watches. Then she’s allowed to talk.</h2><p>When she presses a button, code on the laptop checks that the press landed on it, then watches the page and the picture on the screen. If nothing happens she presses it again, and keeps watching until more than eight seconds after the first press. If it answers late, she takes the complaint back and charges for the wait instead. Slow and dead are different problems. Every complaint comes with a photo, a measurement and a fixed price.</p><p>A decision model looks at her screen and gives odds for what an ordinary person would press next. Those are the percentages you see. A language model writes her lines, and every line is held up against the screen and the facts before she says it. If it isn’t true, she keeps it to herself.</p>
<h2>Why a Sprite, and not a server</h2><ul><li><b>She has to come back.</b> Her diary, her photos and the cookies each website gave her sit on her own disk. She’s asleep almost all day and costs next to nothing.</li><li><b>She gets herself up.</b> A Sprite automation wakes her at seven. She does her rounds and goes back to sleep.</li><li><b>She opens strangers’ websites.</b> That happens on the laptop, which has no keys and nothing to steal. One checkpoint, and it’s a clean laptop again in about two seconds.</li><li><b>There are no keys to leak.</b> Every service she uses goes through a Sprites connector. The code has never seen a key.</li></ul>
<h2>Her exam</h2>${exam ? `<p>Plantsitter is a small website with ten mistakes put in on purpose, and a switch that takes them all out. We sent her to both. She was marked by code, not by us.</p><div class="scroll"><table><thead><tr><th>Mistake</th><th>Caught</th></tr></thead><tbody>${MISTAKES.map((m) => `<tr><td>${esc(m.what)}</td><td>${exam.reached[m.id] ? `${exam.found[m.id] ?? 0} of ${exam.reached[m.id]}` : 'She’d left by then'}</td></tr>`).join('')}</tbody></table></div><p style="margin-top:1em">That’s ${exam.visits} visits, and “of” counts only the ones where she got as far as that page. ${(exam.found.vague ?? 0) < (exam.reached.vague ?? 0) ? 'If she guesses right what it’s for, she doesn’t complain that it’s vague. ' : ''}${exam.speechless ? `${exam.speechless === 1 ? 'Once' : `${exam.speechless} times`} Google was too busy to give her any words at first sight. That counts against her too. ` : ''}On the repaired version, over ${exam.fixedVisits} visits, she made <b>${exam.falseOnFixed === 0 ? 'no false complaints' : `${exam.falseOnFixed} false complaint${exam.falseOnFixed === 1 ? '' : 's'}`}</b>. Last sat on ${esc(exam.when)}.</p>` : '<p>She’s sitting it. The marks will be here when they’re in.</p>'}
<h2>What she can’t do</h2><ul><li>She can’t get past “I’m not a robot”. She is one, and she won’t tick the box.</li><li>She doesn’t open accounts, so she can’t see what’s behind a sign-in.</li><li>She uses a computer, not a phone.</li><li>She takes one website at a time. If there’s a queue, you’ll see it.</li><li>She’s one person. If Linda struggles with something, that’s a clue, not a verdict.</li></ul><p style="margin-top:2em"><a class="btn" href="${CODE}">Read her code</a></p></main>${foot}`,
  });
}
export const sorry = (h: string, p: string) =>
  shell({
    title: `${h} Linda Tried It`,
    hide: true,
    body: `${top()}<main class="sorry"><div><h1>${esc(h)}</h1><p>${esc(p)}</p><a class="btn" href="/">Back to the kitchen</a></div><svg viewBox="-172 -262 344 540">${linda({ mood: 'unsure' })}${mug()}</svg></main>${foot}`,
  });

// ---- things that leave the house: the picture for sharing, and the page on paper ------------
const FONTS = [
  ['Shantell', 'shantell-sans', '300 800'],
  ['Atkinson', 'atkinson-hyperlegible-400', '400'],
  ['Atkinson', 'atkinson-hyperlegible-700', '700'],
  ['Pen', 'nanum-pen-script-400', '400'],
]
  .map(
    ([f, n, w]) =>
      `@font-face{font-family:${f};font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(new URL(`./web/fonts/${n}.woff2`, import.meta.url)).toString('base64')}) format("woff2")}`,
  )
  .join('');
const LOOKS = readFileSync(new URL('./web/linda.css', import.meta.url), 'utf8').replace(/animation:[^;}]+/g, '');
export const card = (s: Site | null, x: Visit | null) => {
  const quote =
    x?.diary?.quote ??
    x?.diary?.entry
      ?.join(' ')
      .split(/(?<=[.!?])\s+/)
      .filter((q) => q.length > 30 && q.length < 120)
      .sort((a, b) => Math.abs(72 - a.length) - Math.abs(72 - b.length))[0] ??
    'Paste a link. She’ll try it while you watch, and tell you the truth.';
  const big =
    !x || !s
      ? 'I made a user. Her name is Linda.'
      : x.outcome === 'quit'
        ? 'Linda has stopped coming.'
        : x.outcome === 'did-it'
          ? 'Linda managed it.'
          : x.outcome === 'robot-wall'
            ? 'They asked Linda if she’s a robot. She is.'
            : isDoor(x.outcome)
              ? 'Linda never got in.'
              : `Linda lasted ${lasted(x.lasted ?? 0)}.`;
  return `<!doctype html><meta charset="utf-8"><style>${FONTS}${LOOKS}*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#ffd02e;color:${INK};overflow:hidden;position:relative;font-family:Atkinson}h1{font:800 ${big.length > 24 ? 74 : 94}px/1.02 Shantell;letter-spacing:-.02em;margin:0}p{margin:0}.l{position:absolute;left:58px;top:54px;width:660px}.q{font:47px/50px Pen;margin-top:26px}.s{font:700 29px Atkinson;margin-bottom:16px}.b{position:absolute;left:0;right:0;bottom:0;height:84px;border-top:8px solid ${INK};background:#fff repeating-linear-gradient(90deg,#4467ff80 0 26px,#0000 26px 52px)}.b::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(#4467ff80 0 26px,#0000 26px 52px)}.w{position:absolute;right:44px;bottom:78px;width:336px}.m{position:absolute;left:58px;bottom:24px;background:${INK};color:#fff;font:800 27px Shantell;padding:9px 20px;border-radius:12px;z-index:2}</style><div class="l">${s ? `<p class="s">${esc(called(s))}</p>` : ''}<h1>${big}</h1><p class="q">${s ? `“${esc(quote)}”` : esc(quote)}</p></div><svg class="w" viewBox="-172 -262 344 540" style="overflow:visible">${linda({ mood: moodOf(x ?? undefined), knit: s?.knit, lit: x ? Math.ceil((x.patience ?? 0) / 10) : 10, coat: x?.outcome === 'quit' })}</svg><div class="b"></div><div class="m">Linda Tried It</div>`;
};
export function paper(s: Site, x: Visit) {
  const d = x.diary!,
    g = gripes.of(x.id),
    pic = g.find((y) => y.photo),
    jpg = pic ? read(pic.visit, pic.photo!) : x.first_photo ? read(x.id, x.first_photo) : null,
    src = jpg ? `data:image/jpeg;base64,${jpg.toString('base64')}` : '';
  return `<!doctype html><meta charset="utf-8"><style>${FONTS}${LOOKS}@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:${INK};font:15px/1.45 Atkinson}.p{padding:44px 54px;min-height:296mm;background:#fffef8;position:relative}h1{font:800 34px/1.1 Shantell;margin:0}h2{font:800 21px/1.2 Shantell;margin:22px 0 4px}.t{display:flex;align-items:end;gap:20px;border-bottom:6px solid ${INK};padding-bottom:0}.t div{flex:1;padding-bottom:16px}.t svg{width:118px;margin-bottom:-3px}.h{font:27px/32px Pen;margin:20px 0 0}.h p{margin:0 0 13px}.r{color:#dd1f2d}figure{margin:0 0 0 24px;float:right;width:290px;border:3px solid ${INK};padding:8px 8px 3px;background:#fff;transform:rotate(1.4deg)}figcaption{font:22px/24px Pen;color:#dd1f2d;padding:4px 2px}.snap{width:100%;height:auto;display:block}ol{margin:6px 0 0;padding-left:20px}li{padding:4px 0;break-inside:avoid}small{color:#46529a}</style><div class="p"><div class="t"><div><small>${day(x.started)}, visit ${x.n} to ${esc(s.host)}</small><h1>${esc(d.heading)}</h1></div><svg viewBox="-128 -262 256 400">${linda({ mood: moodOf(x), knit: s.knit, lit: Math.ceil((x.patience ?? 0) / 10) })}</svg></div><div class="h">${src ? `<figure>${snap(src, pic?.box ?? null)}<figcaption>${esc(pic?.why ?? '')}</figcaption></figure>` : ''}${d.entry.map((p) => `<p>${esc(p)}</p>`).join('')}<p class="r">${esc(d.again)}</p></div>${g.length ? `<h2>For whoever built it</h2><ol>${g.map((y) => `<li><b>${esc(y.title)}.</b> ${esc(y.fix)}<br><small>${esc(oneStop(asShe(y.fact)))}</small></li>`).join('')}</ol>` : ''}<p style="margin-top:20px"><small>Patience left: ${x.patience} of 100. ${HOME}/d/${s.id}</small></p></div>`;
}
export { ring, gerald };

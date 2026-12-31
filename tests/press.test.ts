// The most important test here. Linda only complains when a press did nothing, so
// this page has a button for every way a press can do something that's easy to miss.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';

const PAGE = `<!doctype html><title>Buttons</title><style>body{margin:0;font:18px sans-serif;padding:20px}button,a,label{display:inline-block;margin:6px;padding:8px 14px}#over{position:fixed;left:0;bottom:0;width:300px;height:90px;background:#ccc}#under{position:fixed;left:40px;bottom:20px}#spin{width:20px;height:20px;background:red;animation:s 1s linear infinite}@keyframes s{to{transform:rotate(360deg)}}canvas{display:block}</style>
<div id=spin></div><span id=clock>0</span><script>setInterval(()=>{clock.textContent=Date.now()},200)</script>
<button>Dead</button><button onclick="undefinedThing()">Dead with an error</button><button onclick="this.style.background='pink'">Only changes itself</button><a href="#">Goes to hash</a><a href="#nowhere">Goes to missing anchor</a>
<button onclick="setTimeout(()=>{out.textContent='Here it is'},1500)">Slow but works</button><button onclick="out.textContent='done'">Writes a word</button><button onclick="box.hidden=!box.hidden">Hides a box</button><button onclick="navigator.clipboard.writeText('x').catch(()=>{})">Copies</button><button onclick="alert('hello')">Says hello</button>
<button onclick="g.fillStyle='green';g.fillRect(0,0,300,60)">Paints a canvas</button><a href="#far">Jumps down</a><a href="/two">Next page</a><a href="/missing">Broken page</a><a href="/two?tab" target=_blank>New tab</a><a href="mailto:a@b.co">Email us</a><button onclick="field.focus()">Focuses a box</button><button disabled>Greyed out</button>
<label><input type=radio name=r checked>Already picked</label><label><input type=checkbox>Tick me</label><button onclick="fetch('/slow').then(r=>r.text()).then(t=>{out.textContent=t})">Asks the server</button><button onclick="setTimeout(()=>{cover.hidden=false},0)" id=cv>Opens a cover</button>
<p id=out>Nothing yet</p><div id=box style="background:#def;height:40px">A box</div><canvas id=c width=300 height=60></canvas><input id=field placeholder="Your name"><script>g=c.getContext('2d')</script>
<button id=under>Underneath</button><div id=over>Something on top</div><div id=cover role=dialog hidden style="position:fixed;inset:0;background:#fffc">Surprise</div><div style="height:1600px"></div><h2 id=far>Far down</h2>`;
// The way websites were made in 1996: one page holding two others.
const FRAMES: Record<string, string> = {
  // A clock that changes width, so everything beside it keeps shifting. It mustn't be taken for an answer.
  '/ticking':
    "<title>Ticking</title><p style='font:22px sans-serif'><span id=k>1</span> <button onclick=\"setTimeout(()=>{o.textContent='Here it is'},1500)\">Slow beside a clock</button> <button onclick=\"this.textContent='Copied'\">Changes its own words</button></p><p id=o>Nothing yet</p><script>setInterval(()=>{k.textContent=k.textContent==='1'?'88888':'1'},640)</script>",
  '/late':
    '<title>Late</title><button onclick="setTimeout(()=>{o.textContent=\'Sorry, I was asleep\'},5000)">Answers late</button> <button>Never answers</button><p id=o>Nothing yet</p>',
  '/hello': '<title>Hi</title><h1>Hello</h1>',
  '/box-only': '<title>Ask</title><input placeholder="Ask me anything">',
  '/nothing': '<title>App</title><div id="root"></div>',
  '/waiting': '<title>App</title><div id="root">Loading…</div>',
  '/robot':
    '<title>One more step</title><h1>Before you continue</h1><p>This page checks to see if it is really you.</p><div class="g-recaptcha" style="width:304px;height:78px;background:#eee">I am not a robot</div>',
  '/robot-form':
    '<title>Contact</title><h1>Write to us</h1><p>We read everything.</p><input placeholder="Your message"><div class="g-recaptcha" style="width:304px;height:78px;background:#eee"></div><button>Send</button>',
  '/robot-talk':
    '<title>About me</title><h1>I am not a robot</h1><p>I am a person who makes robots. Are you a robot? Just a moment, and I will show you one.</p>',
  '/fetching':
    "<title>Games</title><h1>Games</h1><p id=l>Loading games…</p><script>setTimeout(()=>{l.textContent='Forty-five games'},2200)</script>",
  '/frames':
    '<html><head><title>Frames</title></head><frameset cols="260,*"><frame src="/side" name="side"><frame src="/main1" name="main"></frameset></html>',
  '/side':
    '<body><h3>The side</h3><p><a href="/main2" target="main">Open the other one</a></p><button>Dead in a frame</button><p><button onclick="w.textContent=\'Oh, hello there\'">Speaks up</button></p><p id=w>Nothing yet</p></body>',
  '/main1':
    '<body><h1>First room</h1><p>Some words in the first room, and quite a few of them.</p><div style="height:2000px"></div><p>The bottom</p></body>',
  '/main2': '<body><h1>Second room</h1><p>Different words in the second room altogether.</p></body>',
};
let server: Server,
  port = 0;
const desks: any[] = [];
before(async () => {
  server = createServer(async (q, r) => {
    if (FRAMES[q.url ?? '']) {
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      r.end(FRAMES[q.url!]);
      return;
    }
    if (q.url === '/missing') {
      r.writeHead(404);
      r.end('not here, sorry about that');
      return;
    }
    if (q.url === '/slow') await new Promise((k) => setTimeout(k, 3200));
    r.writeHead(200, { 'content-type': q.url === '/slow' ? 'text/plain' : 'text/html' });
    r.end(
      q.url === '/slow'
        ? 'The server answered'
        : q.url?.startsWith('/two')
          ? '<title>Two</title><h1>The second page</h1><p>Some words on it.</p>'
          : PAGE,
    );
  }).listen(0);
  port = (server.address() as any).port;
  process.env.LINDA_PRACTICE_HOST = `localhost:${port}`;
  const { Desk } = await import('../laptop/desk.ts');
  await Promise.all(
    [0, 1].map(async (n) => {
      desks[n] = new Desk(() => {});
      assert.ok((await desks[n].open({ url: `http://localhost:${port}/` })).ok);
    }),
  );
});
after(async () => {
  await Promise.all(desks.map((d) => d?.close()));
  server?.close();
});

const EXPECT: [string, string[]][] = [
  ['Dead', ['nothing']],
  ['Dead with an error', ['nothing']],
  ['Only changes itself', ['nothing']],
  ['Goes to hash', ['nothing', 'scrolled']],
  ['Goes to missing anchor', ['nothing']],
  ['Slow but works', ['changed']],
  ['Writes a word', ['changed']],
  ['Hides a box', ['changed']],
  ['Copies', ['copied']],
  ['Says hello', ['said']],
  ['Paints a canvas', ['changed']],
  ['Focuses a box', ['focused', 'changed']],
  ['Tick me', ['changed']],
  ['Asks the server', ['changed']],
  ['Email us', ['app']],
  ['Jumps down', ['scrolled']],
];
// Two browsers side by side, half the buttons each.
describe('what a press did', { concurrency: 2 }, () => {
  for (const n of [0, 1])
    describe(`browser ${n + 1}`, { concurrency: 1 }, () => {
      for (const [name, kinds] of EXPECT.filter((_, k) => k % 2 === n))
        test(`"${name}" is ${kinds.join(' or ')}`, async () => {
          const l = await desks[n].look(),
            i = l.things.findIndex((t: any) => t.name === name);
          assert.ok(i >= 0, 'she can see it');
          const r = await desks[n].press(i);
          assert.ok(
            kinds.includes(r.kind),
            `got ${r.kind}: ${JSON.stringify({ ms: r.ms, squares: r.squares, structural: r.structural })}`,
          );
          if (name === 'Dead with an error') assert.match(r.errors[0], /undefinedThing/);
          if (name === 'Slow but works') assert.ok(r.ms > 1300 && r.ms < 2600, `timed at ${r.ms}`);
          if (name === 'Hides a box') assert.ok(r.ms < 900, `timed at ${r.ms}`);
        });
      const desk = () => desks[n];
      if (n === 0) {
        test('a page asking for proof is spotted, and a page that only talks about robots is not', async () => {
          const at = async (p: string) => {
            await desk().go({ url: `http://localhost:${port}${p}` });
            return desk().look();
          };
          const a = await at('/robot'),
            b = await at('/robot-form'),
            c = await at('/robot-talk');
          assert.deepEqual([a.wall, !!a.robots], [true, true]);
          assert.deepEqual([b.wall, !!b.robots], [false, true]);
          assert.deepEqual([c.wall, !!c.robots], [false, false]);
          await desk().go({ url: `http://localhost:${port}/` });
        });
        test('she knows a page is still fetching things, and when it has finished', async () => {
          await desk().go({ url: `http://localhost:${port}/fetching` });
          assert.equal((await desk().look()).loading, 'Loading games…');
          await new Promise((r) => setTimeout(r, 2300));
          assert.equal((await desk().look()).loading, undefined);
          await desk().go({ url: `http://localhost:${port}/` });
        });
        test('things that are already on, or greyed out, are marked so she never blames them', async () => {
          const l = await desk().look(),
            by = (n: string) => l.things.find((t: any) => t.name === n);
          assert.equal(by('Already picked').here, true);
          assert.equal(by('Greyed out').off, true);
        });
        test('a button with something lying on it is covered, not dead', async () => {
          const l = await desk().look(),
            r = await desk().press(l.things.findIndex((t: any) => t.name === 'Underneath'));
          assert.match(r.coveredBy ?? '', /on top/i);
        });
      } else {
        test('a button that answers five seconds later is slow, not dead, and she gets the time right', async () => {
          await desk().go({ url: `http://localhost:${port}/late` });
          const at = async (n: string) => (await desk().look()).things.findIndex((t: any) => t.name === n);
          assert.equal((await desk().press(await at('Answers late'))).kind, 'nothing', 'not a word at first');
          const r = await desk().more(6200);
          assert.equal(r.kind, 'changed');
          assert.ok(r.ms > 4800 && r.ms < 5400, `timed at ${r.ms}`);
          assert.equal((await desk().press(await at('Never answers'))).kind, 'nothing');
          assert.equal((await desk().more(1500)).kind, 'nothing', 'and a dead one stays dead');
        });
        test('a clock that pushes everything about is not mistaken for an answer', async () => {
          await desk().go({ url: `http://localhost:${port}/ticking` });
          await new Promise((r) => setTimeout(r, 1800)); // long enough for anybody to see it's a clock
          const l = await desk().look(),
            r = await desk().press(l.things.findIndex((t: any) => t.name === 'Slow beside a clock'));
          assert.equal(r.kind, 'changed');
          assert.ok(r.ms > 1400 && r.ms < 2300, `timed at ${r.ms}`);
          const own = (await desk().look()).things.findIndex((t: any) => t.name === 'Changes its own words');
          assert.equal((await desk().press(own)).kind, 'changed', 'a button that says "Copied" has answered');
        });
        test('a link opens a page, a broken link says so, and a new tab is noticed', async () => {
          await desk().go({ url: `http://localhost:${port}/` });
          const go = async (n: string) => {
            const l = await desk().look();
            return desk().press(l.things.findIndex((t: any) => t.name === n));
          };
          let r = await go('Next page');
          assert.equal(r.kind, 'new-page', JSON.stringify(r).slice(0, 300));
          assert.match(r.url, /\/two$/);
          await desk().back();
          r = await go('Broken page');
          assert.equal(r.status, 404, JSON.stringify(r).slice(0, 300));
          await desk().back();
          r = await go('New tab');
          assert.equal(r.kind, 'new-tab', JSON.stringify(r).slice(0, 300));
          assert.equal((await desk().back()).how, 'closed-tab');
        });
        test('she can see and press what is inside a frame', async () => {
          await desk().go({ url: `http://localhost:${port}/frames` });
          const at = async (n: string) => {
            const l = await desk().look();
            return { l, i: l.things.findIndex((t: any) => t.name === n) };
          };
          let { l, i } = await at('Dead in a frame');
          assert.equal(l.blank, false);
          assert.match(l.words, /first room/);
          assert.ok(
            l.things.every((t: any) => t.box.x < 260),
            'the boxes are where they are on the glass',
          );
          assert.ok(l.scroll.max > 500, 'and the big frame can be scrolled');
          assert.equal((await desk().press(i)).kind, 'nothing');
          ({ i } = await at('Speaks up'));
          assert.equal((await desk().press(i)).kind, 'changed');
          ({ i } = await at('Open the other one'));
          assert.equal((await desk().press(i)).kind, 'changed');
          assert.match((await desk().look()).words, /second room/);
        });
      }
    });

  test('a website that never got https opens if you left the https out, and not if you put it in', async () => {
    const { Desk } = await import('../laptop/desk.ts');
    for (const bare of [true, false]) {
      const d = new Desk(() => {});
      desks.push(d);
      const o = await d.open({ url: `https://localhost:${port}/two`, bare });
      assert.equal(o.ok, bare, JSON.stringify(o));
      assert.equal(!o.problem, bare);
      assert.equal(o.url.startsWith('http:'), bare);
      assert.equal(!!o.plain, bare);
    }
  });

  test('a small page is not an empty page', async () => {
    const { Desk } = await import('../laptop/desk.ts');
    const d = new Desk(() => {});
    desks.push(d);
    for (const [path, blank] of [
      ['/hello', false],
      ['/box-only', false],
      ['/nothing', true],
      ['/waiting', true],
    ] as const) {
      const url = `http://localhost:${port}${path}`,
        o = path === '/hello' ? await d.open({ url }) : await d.go({ url });
      assert.equal((await d.look()).blank, blank, path);
      if (!blank) assert.ok(o.ms.paint < 4000, `${path} took ${o.ms.paint} ms to show something`);
    }
  });
});

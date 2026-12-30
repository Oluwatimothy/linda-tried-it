// The browser's side. One player draws a visit, whether it's happening now or was recorded.
import { linda, mug, gerald, ring, INK } from '/a/linda.js';
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  V = { w: 1120, h: 700 };
const el = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstChild;
};
const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const toast = (t) => {
  $('.toast')?.remove();
  const e = el(`<div class="toast" role="status">${esc(t)}</div>`);
  document.body.append(e);
  setTimeout(() => e.remove(), 3600);
};
const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private window */
    }
  },
};

// ---- her voice ------------------------------------------------------------------
let ac = null,
  sound = store.get('sound') !== 'off';
const unlock = () => {
  try {
    ac ??= new AudioContext();
    if (ac.state === 'suspended') ac.resume();
  } catch {
    /* no sound here */
  }
};
for (const t of ['pointerdown', 'keydown']) addEventListener(t, unlock, { capture: true, passive: true });
async function utter(bytes, open) {
  if (!ac || ac.state !== 'running') return null;
  const b = await ac.decodeAudioData(bytes.slice(0)),
    s = ac.createBufferSource(),
    a = ac.createAnalyser(),
    d = new Uint8Array(256);
  a.fftSize = 512;
  s.buffer = b;
  s.connect(a).connect(ac.destination);
  s.start();
  let on = true;
  s.onended = () => {
    on = false;
  };
  (function f() {
    if (!on) return open(0);
    a.getByteTimeDomainData(d);
    let m = 0;
    for (const v of d) m = Math.max(m, Math.abs(v - 128));
    open(Math.min(1, m / 62));
    requestAnimationFrame(f);
  })();
  return {
    stop: () => {
      on = false;
      try {
        s.stop();
      } catch {
        /* over already */
      }
    },
    ms: b.duration * 1000,
  };
}

// ---- small signs of life ------------------------------------------------------------
function alive(root) {
  const blink = () => {
    const l = $('.linda', root);
    if (!root.isConnected) return;
    if (l) {
      l.classList.add('blink');
      setTimeout(() => l.classList.remove('blink'), 110);
      if (Math.random() < 0.2)
        setTimeout(() => {
          l.classList.add('blink');
          setTimeout(() => l.classList.remove('blink'), 100);
        }, 230);
    }
    setTimeout(blink, 1900 + Math.random() * 4200);
  };
  if (!calm) setTimeout(blink, 1200);
}
const lookAt = (root, dx, dy) => {
  const l = $('.linda', root);
  if (l) {
    l.style.setProperty('--lx', `${dx.toFixed(1)}px`);
    l.style.setProperty('--ly', `${dy.toFixed(1)}px`);
  }
};

const BOOTH = (o) =>
  `<g class="chair"><path class="o" d="M-104 344V96C-104 60 104 60 104 96V344" fill="#8a4b22"/><path d="M-62 116V344M-20 108V344M22 108V344M64 116V344" stroke="${INK}" stroke-width="6"/><path class="o" d="M-112 170H112V206H-112Z" fill="#a85f2e"/></g><g class="left" transform="translate(20 268) rotate(-6)"><path class="o" d="M-46-40H46V46H-46Z" fill="#ffd02e"/><text text-anchor="middle" y="0" font-family="Pen,cursive" font-size="38" fill="${INK}">Nope.</text><text text-anchor="middle" y="29" font-family="Pen,cursive" font-size="29" fill="${INK}">Linda</text></g><g class="sitter">${linda(o)}<g class="cup">${mug(o.knit?.wool)}</g></g><g class="pot">${gerald(-158, 262, 0.92)}</g>`;

// ---- the player --------------------------------------------------------------------
class Room {
  constructor(root, o = {}) {
    this.root = root;
    this.o = o;
    this.ctx = $('canvas', root).getContext('2d', { alpha: false });
    this.mood = 'curious';
    this.lit = 10;
    this.knit = null;
    this.last = 0;
    this.talking = 0;
    this.over = false;
    this.booth = $('.booth', root);
    this.marks = $('.marks', root);
    this.tags = $('.tags', root);
    this.cur = $('.cur', root);
    this.dress();
    alive(root);
    lookAt(this.booth, -8, 1);
  }
  dress() {
    this.booth.innerHTML = BOOTH({ mood: this.mood, knit: this.knit, lit: this.lit });
  }
  feel(m) {
    this.mood = m;
    const l = $('.linda', this.booth);
    if (l) l.dataset.m = m;
    if (m === 'startled' && !calm) {
      this.booth.classList.remove('hop');
      void this.booth.getBoundingClientRect();
      this.booth.classList.add('hop');
    }
  }
  open(v) {
    $('.linda', this.booth)?.style.setProperty('--open', v.toFixed(2));
  }
  veil(html) {
    const v = $('.veil', this.root);
    v.innerHTML = html ?? '';
    v.hidden = !html;
  }

  async on(e, bytes) {
    switch (e.ev) {
      case 'hello':
        this.name = e.site.name || e.site.host;
        this.host = e.site.host;
        $('.who', this.root).innerHTML =
          `<b>${esc(this.name)}</b> &nbsp;${e.kind === 'winback' ? 'One last look' : e.n === 1 ? 'First visit' : `Visit ${e.n}`}`;
        this.patience(e.patience, 0);
        if (e.knit) {
          this.knit = e.knit;
          this.dress();
        }
        $('.addr span', this.root).textContent = e.site.host;
        break;
      case 'queue':
        this.veil(
          e.ahead > 0
            ? `${e.ahead === 1 ? 'One website' : `${e.ahead} websites`} ahead of you.<small>Linda only does one at a time. She says that's how you do a thing properly. This page will start by itself.</small>`
            : `She's putting her glasses on.`,
        );
        break;
      case 'sweater':
        this.knit = e.knit;
        this.dress();
        this.feel(this.mood);
        break;
      case 'loading':
        $('.addr', this.root).classList.toggle('load', e.on);
        break;
      case 'at': {
        try {
          const u = new URL(e.url),
            q = u.pathname + u.hash;
          $('.addr span', this.root).textContent = /\/plantsitter\//.test(q)
            ? 'plantsitter' + q.replace(/^\/plantsitter\/[^/]+/, '').replace(/^\/$/, '')
            : u.host + (q === '/' ? '' : q);
        } catch {
          /* not an address */
        }
        this.clear();
        break;
      }
      case 'frame':
        this.veil();
        this.paint(e, bytes);
        break;
      case 'cursor':
        this.cur.style.transitionDuration = `${e.ms}ms`;
        this.cur.style.left = `${(e.x / V.w) * 100}%`;
        this.cur.style.top = `${(e.y / V.h) * 100}%`;
        lookAt(this.booth, -10 + (e.x / V.w) * 5, -3 + (e.y / V.h) * 8);
        break;
      case 'press': {
        const r = $('.rip', this.root);
        r.classList.remove('on');
        r.style.left = `${(e.x / V.w) * 100}%`;
        r.style.top = `${(e.y / V.h) * 100}%`;
        void r.offsetWidth;
        r.classList.add('on');
        this.tags.innerHTML = '';
        break;
      }
      case 'torn':
        this.tags.innerHTML = e.between
          .filter((b) => b.p >= 0.12)
          .map(
            (b, i) =>
              `<div class="maybe${i ? '' : ' best'}${b.box.y < 60 ? ' low' : ''}" style="left:${(b.box.x / V.w) * 100}%;top:${(b.box.y / V.h) * 100}%;width:${(b.box.w / V.w) * 100}%;height:${(b.box.h / V.h) * 100}%"><b>${Math.round(b.p * 100)}%</b></div>`,
          )
          .join('');
        clearTimeout(this.tt);
        this.tt = setTimeout(() => {
          this.tags.innerHTML = '';
        }, 4200);
        break;
      case 'patience': {
        // several things can cost her at once, so take them one by one
        if (e.old) {
          this.patience(e.now, 0, e.says);
          break;
        }
        const wait = Math.max(0, (this.paid ?? 0) - performance.now());
        this.paid = performance.now() + wait + 620;
        setTimeout(() => this.patience(e.now, e.by, e.says, e.box), wait);
        break;
      }
      case 'say':
        this.say(e, bytes);
        break;
      case 'guess':
        if (!e.now) this.doing(`She thinks: ${e.guess.replace(/\.$/, '')}`);
        if (e.want) this.doing(`${e.now ?? 'She wants to'} ${e.want.replace(/\bmy\b/g, 'her')}`);
        break;
      case 'log':
        this.doing(e.text);
        break;
      case 'checked': {
        const n = this.list?.find((x) => x.id === e.id);
        if (n && e.state !== 'unsure') this.doing(`${n.title}: ${e.state === 'still' ? 'still there' : e.state}`);
        break;
      }
      case 'phase':
        this.phase(e);
        break;
      case 'sorry':
        this.veil(`${esc(e.says)}<small>${esc(e.more || '')}</small>`);
        this.o.sorry?.(e);
        break;
      case 'done':
        this.over = true;
        this.o.done?.(e);
        break;
    }
  }
  phase(e) {
    if (e.phase === 'opening') this.veil('Opening it now.');
    if (e.phase === 'checking') {
      this.list = e.list;
      if (e.list.length)
        this.doing(`${e.list.length} ${e.list.length === 1 ? 'thing' : 'things'} on her list from last time`);
    }
    if (e.phase === 'leaving') {
      this.tags.innerHTML = '';
      this.lasted = e.lasted;
      if (e.outcome === 'left' || e.outcome === 'quit') {
        this.feel('leaving');
        setTimeout(
          () => {
            this.booth.classList.add('gone');
            if (e.outcome === 'quit') $('.pot', this.booth).style.opacity = 0;
          },
          this.o.quick ? 900 : 2500,
        );
      }
    }
    if (e.phase === 'writing') this.o.writing?.(e);
  }
  clear() {
    this.marks.innerHTML = '';
  }
  async paint(e, bytes) {
    const n = (this.fn = e.n);
    try {
      const b =
        bytes instanceof ImageBitmap ? bytes : await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
      if (n >= (this.drawn ?? 0) || this.o.quick) {
        this.drawn = n;
        this.ctx.drawImage(b, 0, 0, V.w, V.h);
      }
    } catch {
      /* half a picture */
    }
  }
  patience(now, by = 0, says = '', box = null) {
    const b = $('.bar i', this.root),
      u = $('.bar u', this.root);
    b.style.width = u.style.width = `${now}%`;
    b.className = now > 55 ? '' : now > 25 ? 'mid' : 'low';
    $('.meter output', this.root).textContent = now;
    const why = $('.why', this.root);
    why.className = `why${by > 0 ? ' up' : ''}`;
    why.innerHTML = says
      ? `${esc(says)}${by ? ` <b>${by > 0 ? '+' : ''}${by}</b>` : ''}`
      : 'Fresh coffee, full patience.';
    this.lit = Math.ceil(now / 10);
    $$('.bulb', this.booth).forEach((x, i) => x.classList.toggle('on', i < this.lit));
    this.booth.style.setProperty('--droop', (1 - now / 100).toFixed(2));
    if (by < 0 && box && box.w * box.h < V.w * V.h * 0.8) {
      this.marks.innerHTML = `<path class="ring" pathLength="1" d="${ring(box)}" fill="none" stroke="#dd1f2d" stroke-width="7" stroke-linecap="round"/>`;
      clearTimeout(this.mt);
      this.mt = setTimeout(() => this.clear(), 2900);
    }
    if (by < 0) {
      const x = box ? Math.min(82, Math.max(4, ((box.x + box.w * 0.7) / V.w) * 100)) : 44,
        y = box && box.h < V.h * 0.8 ? Math.min(82, Math.max(6, ((box.y + box.h * 0.5) / V.h) * 100)) : 40,
        f = el(`<span class="fee" style="left:${x}%;top:${y}%">${by}</span>`);
      $('.glass', this.root).append(f);
      setTimeout(() => f.remove(), 2700);
    }
  }
  doing(t) {
    const u = $('.doing', this.root);
    if (!u) return;
    u.append(el(`<li>${esc(t)}</li>`));
    while (u.children.length > 4) u.firstChild.remove();
  }
  async say(e, bytes) {
    this.spoke = { e, bytes };
    const s = $('.say', this.root),
      l = $('.linda', this.booth),
      me = ++this.talking;
    s.textContent = e.line;
    if (e.mood) this.feel(e.mood);
    this.voice?.stop();
    this.voice = null;
    l?.classList.add('talk');
    const heard =
      sound && !this.o.mute && bytes
        ? await utter(bytes, (v) => {
            if (me === this.talking) this.open(v);
          }).catch(() => null)
        : null;
    if (me !== this.talking) return heard?.stop();
    this.voice = heard;
    if (!heard) {
      const t0 = performance.now();
      const f = () => {
        if (me !== this.talking || performance.now() - t0 > Math.min(e.ms - 300, 700 + e.line.length * 42)) return;
        const t = (performance.now() - t0) / 1000;
        this.open(Math.max(0, Math.sin(t * 19) * 0.5 + Math.sin(t * 31) * 0.3 + 0.15));
        requestAnimationFrame(f);
      };
      f();
    }
    setTimeout(
      () => {
        if (me === this.talking) $('.linda', this.booth)?.classList.remove('talk');
      },
      heard ? heard.ms : Math.min(e.ms - 300, 700 + e.line.length * 42),
    );
    clearTimeout(this.st);
    this.st = setTimeout(() => {
      if (me === this.talking) s.textContent = '';
    }, e.ms + 3400);
  }
  hush() {
    this.talking++;
    this.voice?.stop();
  }
  /** Somebody has just turned her voice on. She says it again, so they can hear that it worked. */
  async again() {
    const x = this.spoke;
    if (!x) return;
    const bytes =
      x.bytes ??
      (x.e.sound
        ? await fetch(`/photo/${this.root.dataset.visit}/${x.e.sound}`)
            .then((r) => (r.ok ? r.arrayBuffer() : null))
            .catch(() => null)
        : null);
    if (bytes && this.spoke === x) void this.say(x.e, bytes);
  }
}

// ---- watching it live ------------------------------------------------------------------
function live(room, id) {
  let tries = 0;
  const go = () => {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live/${id}`);
    ws.binaryType = 'arraybuffer';
    let next = null;
    ws.onmessage = ({ data }) => {
      tries = 0;
      if (typeof data === 'string') {
        const e = JSON.parse(data);
        if (e.ev === 'frame' || e.voiced) {
          next = e;
          return;
        }
        if (e.old && /^(say|torn|press|cursor|log|checked)$/.test(e.ev)) return;
        void room.on(e);
      } else if (next) {
        const e = next;
        next = null;
        if (!(e.old && e.ev === 'say')) void room.on(e, data);
      }
    };
    ws.onclose = (c) => {
      if (room.over || !room.root.isConnected) return;
      if (c.code === 4004) {
        location.reload();
        return;
      }
      if (tries++ < 6) setTimeout(go, 700 * tries);
      else
        room.veil(
          'The line went dead.<small>Try reloading the page. If the visit has finished, her diary will be here.</small>',
        );
    };
  };
  go();
}
// ---- watching a recording ---------------------------------------------------------------
async function replay(room, id, o = {}) {
  const film = await fetch(`/film/${id}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('no film')))),
    got = new Map();
  const fetchFor = (e) => {
    const k = e.ev === 'frame' ? `f${e.n}.jpg` : e.sound;
    if (!k || got.has(k)) return;
    got.set(
      k,
      fetch(`/photo/${id}/${k}`)
        .then(async (r) => (e.ev === 'frame' ? createImageBitmap(await r.blob()) : r.arrayBuffer()))
        .catch(() => null),
    );
  };
  const end = film.findIndex((e) => e.ev === 'phase' && e.phase === 'writing'),
    events = film.slice(0, end < 0 ? film.length : end + 1),
    wants = events.filter((e) => e.ev === 'frame' || e.sound);
  let stop = false,
    i = 0,
    w = 0,
    t0 = performance.now(),
    late = 0;
  const step = async () => {
    if (stop || !room.root.isConnected) return;
    if (o.paused?.()) {
      late = late || performance.now();
      setTimeout(step, 200);
      return;
    }
    if (late) {
      t0 += performance.now() - late;
      late = 0;
    }
    const now = performance.now() - t0;
    while (w < wants.length && wants[w].t < now + 7000) {
      const e = wants[w++];
      if (e.ev === 'frame' || !room.o.mute) fetchFor(e);
    }
    while (i < events.length && events[i].t <= now) {
      const e = events[i++],
        k = e.ev === 'frame' ? `f${e.n}.jpg` : e.sound;
      if (e.sound && !room.o.mute) fetchFor(e);
      const b = k && got.has(k) ? await got.get(k) : null;
      if (k) got.delete(k);
      if (e.ev === 'frame' && !b) continue;
      void room.on(e, b);
    }
    if (i < events.length) setTimeout(step, calm ? 120 : 33);
    else o.end?.();
  };
  void step();
  return () => {
    stop = true;
    room.hush();
  };
}

// ---- pages -------------------------------------------------------------------------------
const goTo = async (to) => {
  // change rooms without leaving the page, so her voice is allowed to follow
  try {
    const html = await fetch(to).then((r) => r.text()),
      d = new DOMParser().parseFromString(html, 'text/html');
    document.title = d.title;
    document.body.replaceWith(d.body);
    history.pushState({}, '', to);
    scrollTo(0, 0);
    start();
  } catch {
    location.href = to;
  }
};
addEventListener('popstate', () => location.reload());
const send = async (path, body) => {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  return r.json().catch(() => ({ says: "I couldn't hear that. Try again?" }));
};

function front() {
  const scene = $('.scene'),
    bubble = $('.bubble'),
    f = $('.ask'),
    u = $('input', f);
  alive(scene);
  const say = (t, m) => {
    bubble.textContent = t;
    if (m) $('.linda', scene).dataset.m = m;
    const l = $('.linda', scene);
    l.classList.add('talk');
    const t0 = performance.now();
    (function g() {
      const k = (performance.now() - t0) / 1000;
      if (k > 0.5 + t.length * 0.035) return l.classList.remove('talk');
      l.style.setProperty('--open', Math.max(0, Math.sin(k * 19) * 0.5 + 0.3).toFixed(2));
      requestAnimationFrame(g);
    })();
  };
  addEventListener(
    'pointermove',
    (e) => {
      if (!scene.isConnected) return;
      const b = scene.getBoundingClientRect(),
        dx = e.clientX - b.left - b.width * 0.51,
        dy = e.clientY - b.top - b.height * 0.36,
        l = Math.hypot(dx, dy) || 1,
        k = Math.min(1, l / 170);
      lookAt(scene, (dx / l) * 10 * k, (dy / l) * 8 * k);
    },
    { passive: true },
  );
  let said = '';
  const once = (t, m) => {
    if (said !== t) {
      said = t;
      say(t, m);
    }
  };
  u.addEventListener('focus', () => {
    if (!u.value) once('Go on, then. What did you make?', 'curious');
  });
  u.addEventListener('input', () => {
    const v = u.value.trim();
    if (/localhost|127\.0\.0/.test(v)) once('That one only opens in your house, hon.', 'amused');
    else if (/fly\.io/.test(v)) once('Oh, I know them. Nice birds.', 'pleased');
    else if (/^\S+\.\S{2,}/.test(v)) once('Did you make that? Let me at it.', 'pleased');
  });
  let busy = false;
  const post = async (path, body, b) => {
    if (busy) return;
    busy = true;
    unlock();
    b.disabled = true;
    say('Let me get my glasses on.', 'pleased');
    const r = await send(path, body);
    busy = false;
    b.disabled = false;
    if (r.to) return goTo(r.to);
    say(r.says || 'Something went wrong back there. Try me again.', 'unsure');
    u.focus();
  };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    void post('/send', { url: u.value }, $('.btn', f));
  });
  $('#practice').addEventListener('click', (e) => void post('/practice', {}, e.currentTarget));
  const film = $('.film .room');
  if (film) {
    let seen = false;
    const room = new Room(film, { mute: true, quick: true }),
      still = new Image();
    room.veil('');
    still.onload = () => {
      if (!room.drawn) room.ctx.drawImage(still, 0, 0, V.w, V.h);
    };
    still.src = `/photo/${film.dataset.visit}/first.jpg`;
    const run = async () => {
      room.booth.classList.remove('gone');
      $('.pot', room.booth).style.opacity = 1;
      room.drawn = 0;
      await replay(room, film.dataset.visit, { paused: () => !seen, end: () => setTimeout(run, 4500) }).catch(() =>
        film.closest('.film').remove(),
      );
    };
    new IntersectionObserver(
      ([x]) => {
        seen = x.isIntersecting;
      },
      { threshold: 0.25 },
    ).observe(film);
    void run();
    $('#hear').addEventListener('click', (e) => {
      unlock();
      room.o.mute = !room.o.mute;
      e.currentTarget.textContent = room.o.mute ? 'Turn her voice on' : 'Turn her voice off';
      if (room.o.mute) room.hush();
      else setTimeout(() => void room.again(), 90);
    });
  }
}

function watch() {
  const root = $('.room'),
    id = root.dataset.visit,
    over = root.dataset.over === '1',
    diary = root.dataset.diary;
  let leaf = null,
    stop = null;
  const finish = (e, now) => {
    if (now) return goTo(diary);
    if (!leaf) writing();
    leaf.querySelector('h2').textContent = "She's done.";
    leaf.querySelector('p').textContent = 'The ink is still wet.';
    leaf.querySelector('.btns').hidden = false;
    leaf.querySelector('.btn').focus();
    setTimeout(() => {
      if (leaf?.isConnected && !document.hidden) goTo(diary);
    }, 6500);
  };
  const writing = () => {
    if (leaf) return;
    leaf = el(
      `<div class="after"><div class="leaf"><h2>${room.lasted ? `Linda lasted ${clock(room.lasted)}.` : 'Linda is writing.'}</h2><p>${['Now she is writing it all down', 'She has found her good pen'][(Math.random() * 2) | 0]}<span class="pen">&nbsp;</span></p><div class="btns" hidden><a class="btn" href="${diary}">Read her diary</a></div></div></div>`,
    );
    root.append(leaf);
    leaf.querySelector('a').addEventListener('click', (e) => {
      e.preventDefault();
      goTo(diary);
    });
  };
  const room = new Room(root, {
    writing: () => {
      if (!over) setTimeout(writing, 700);
    },
    done: (e) => finish(e),
    sorry: () => {
      root.querySelector('.skip')?.remove();
    },
  });
  const b = $('.sound'),
    label = () => {
      b.textContent = !sound
        ? 'Turn her voice on'
        : ac?.state === 'running'
          ? 'Turn her voice off'
          : 'Turn her voice on';
    };
  label();
  setTimeout(label, 500);
  b.addEventListener('click', () => {
    unlock();
    const on = b.textContent.endsWith('on');
    sound = on;
    store.set('sound', on ? 'on' : 'off');
    if (!on) room.hush();
    else setTimeout(() => void room.again(), 90);
    setTimeout(label, 60);
  });
  $('.skip')?.addEventListener('click', (e) => {
    e.preventDefault();
    stop?.();
    room.hush();
    room.over = true;
    goTo(diary);
  });
  if (over)
    replay(room, id, { end: () => finish({}) })
      .then((s) => {
        stop = s;
      })
      .catch(() => goTo(diary));
  else live(room, id);
}

function diaryPage() {
  alive(document.body);
  addEventListener(
    'pointermove',
    (e) => {
      const s = $('.bust');
      if (!s) return;
      const b = s.getBoundingClientRect(),
        dx = e.clientX - b.left - b.width / 2,
        dy = e.clientY - b.top - b.height * 0.45,
        l = Math.hypot(dx, dy) || 1,
        k = Math.min(1, l / 120);
      lookAt(s, (dx / l) * 9 * k, (dy / l) * 7 * k);
    },
    { passive: true },
  );
  $('.days a[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  $('.copy')?.addEventListener('click', async (e) => {
    const b = e.currentTarget,
      was = b.textContent;
    let ok = true;
    try {
      await navigator.clipboard.writeText($('#handover').value);
    } catch {
      ok = false;
    }
    b.textContent = ok ? 'Copied. Go and fix it, hon.' : 'Your browser said no';
    setTimeout(() => {
      b.textContent = was;
    }, 2600);
  });
  $('.keep')?.addEventListener('click', async (e) => {
    // a picture of it, to wear on the internet
    const b = e.currentTarget,
      s = $('.rack svg').cloneNode(true);
    s.setAttribute('width', 1200);
    s.setAttribute('height', 1109);
    s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const css = [...document.styleSheets]
      .flatMap((x) => {
        try {
          return [...x.cssRules];
        } catch {
          return [];
        }
      })
      .map((r) => r.cssText)
      .filter((t) => /^\.(o|bulb|glow|lights|glass)\b/.test(t))
      .join('')
      .replace(/animation:[^;}]+;?/g, '');
    s.insertAdjacentHTML(
      'afterbegin',
      `<style>${css}</style><rect x="-250" y="-122" width="500" height="462" fill="#ffd02e"/>`,
    );
    const i = new Image();
    i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(s))}`;
    try {
      await i.decode();
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = 1109;
      const g = c.getContext('2d');
      g.drawImage(i, 0, 0, 1200, 1109);
      // Whoever sees this out in the world should know who knitted it.
      g.fillStyle = '#1b2a86';
      g.font = '800 44px Shantell';
      g.fillText('Knitted by Linda', 44, 78);
      g.font = '400 24px Atkinson';
      g.fillText(location.host, 46, 114);
      const file = await new Promise((yes, no) =>
          c.toBlob((f) => (f ? yes(f) : no(new Error('no picture'))), 'image/png'),
        ),
        a = el('<a hidden></a>');
      a.href = URL.createObjectURL(file); // a link with the whole picture in it is too long for some browsers to save
      a.download = `${b.dataset.name.replace(/[^\w-]+/g, '-').toLowerCase()}-sweater-by-linda.png`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      toast('It’s yours. Wear it to a meeting.');
    } catch {
      toast('It wouldn’t come off the hanger. Try a screenshot.');
    }
  });
  $('.share')?.addEventListener('click', async () => {
    const d = { title: document.title, text: $('meta[name=description]')?.content, url: location.href };
    try {
      if (navigator.share && /Mobi|Android/.test(navigator.userAgent)) await navigator.share(d);
      else {
        await navigator.clipboard.writeText(location.href);
        toast('Link copied.');
      }
    } catch {
      /* changed their mind */
    }
  });
  let audio = null;
  $('.play')?.addEventListener('click', (e) => {
    const b = e.currentTarget,
      l = $('.bust .linda');
    if (audio) {
      audio.pause();
      audio = null;
      b.textContent = 'Let her read it to you';
      l?.classList.remove('talk');
      return;
    }
    b.textContent = 'She is finding her page';
    audio = new Audio(b.dataset.src);
    audio.onplaying = () => {
      b.textContent = 'Stop her';
      l?.classList.add('talk');
      const f = () => {
        if (!audio || audio.paused) return;
        const t = audio.currentTime;
        l?.style.setProperty('--open', Math.max(0, Math.sin(t * 19) * 0.5 + Math.sin(t * 7) * 0.3 + 0.1).toFixed(2));
        requestAnimationFrame(f);
      };
      f();
    };
    audio.onended = audio.onerror = () => {
      audio = null;
      b.textContent = 'Let her read it to you';
      l?.classList.remove('talk');
    };
    void audio.play().catch(() => audio?.onerror?.());
  });
  for (const b of $$('[data-again]'))
    b.addEventListener('click', async () => {
      unlock();
      b.disabled = true;
      const r = await send(`/again/${b.dataset.site}`, { how: b.dataset.again });
      b.disabled = false;
      if (r.to) goTo(r.to);
      else toast(r.says || 'Not now, hon.');
    });
}
function start() {
  if ($('.hero')) front();
  else if ($('.room')) watch();
  else if ($('.desk')) diaryPage();
  else alive(document.body);
}
start();

// Linda's eyes. This runs inside every page she opens and only ever measures.
// There is no AI in this file: if Linda says a button did nothing, it is because
// this code watched the page and saw nothing happen.
(() => {
  if (window.__linda) return;

  const W = () => innerWidth,
    H = () => innerHeight;
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  // ---- things worth remembering from the very first moment -----------------
  const seen = { lcp: 0, fcp: 0, cls: 0, jolt: null, asked: [], sound: null, copied: 0 };
  const born = performance.now();
  let lastInput = 0;
  const watch = (type, fn) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true });
    } catch {
      /* not supported */
    }
  };
  watch('largest-contentful-paint', (e) => {
    seen.lcp = Math.round(e.startTime);
  });
  watch('paint', (e) => {
    if (e.name === 'first-contentful-paint') seen.fcp = Math.round(e.startTime);
  });
  watch('layout-shift', (e) => {
    if (e.hadRecentInput || performance.now() - lastInput < 700) return;
    seen.cls += e.value;
    if (e.value > 0.08 && (!seen.jolt || e.value > seen.jolt.size))
      seen.jolt = { size: +e.value.toFixed(3), at: Math.round(e.startTime) };
  });
  const ask = (what) => {
    if (!seen.asked.some((a) => a.what === what))
      seen.asked.push({ what, at: Math.round(performance.now()), touched: lastInput > 0 });
  };
  // hooks.js sits in the page itself and only leaves notes here. These eyes live in
  // a separate world, so a website can't see them, break them or lie to them.
  document.addEventListener(
    'linda-note',
    (e) => {
      if (e.detail === 'copied') seen.copied++;
      else ask(String(e.detail));
    },
    true,
  );
  document.addEventListener(
    'copy',
    () => {
      seen.copied++;
    },
    true,
  );
  document.addEventListener(
    'playing',
    (e) => {
      const m = e.target;
      if (m && !m.muted && m.volume > 0 && performance.now() - lastInput > 1500 && !seen.sound)
        seen.sound = { at: Math.round(performance.now()), tag: m.tagName.toLowerCase() };
    },
    true,
  );
  for (const t of ['pointerdown', 'keydown'])
    addEventListener(
      t,
      (e) => {
        if (e.isTrusted) lastInput = performance.now();
      },
      true,
    );

  // ---- what is on the page --------------------------------------------------
  const style = (el) => getComputedStyle(el);
  // Some pages are made of other pages. If the website owns what's inside a frame, she looks
  // through it as if it weren't there. If somebody else does, it's only a picture to her.
  const FRAME = /^I?FRAME$/,
    inside = (f) => {
      try {
        return f.contentDocument?.body ? f.contentDocument : null;
      } catch {
        return null;
      }
    };
  // "Prove you're not a robot." She is one, so she has to know when a page is asking,
  // and she never looks inside those boxes, let alone presses anything in them.
  const PROVE =
      /^https?:\/\/([^/]*\.)?(google\.com\/recaptcha|recaptcha\.net\/|hcaptcha\.com\/|challenges\.cloudflare\.com\/|arkoselabs\.com\/|funcaptcha\.com\/|captcha-delivery\.com\/)/i,
    ASKING =
      /verify(ing)? (that )?you are (a )?human|checking (your browser|if the site connection is secure)|unusual traffic from your|enable javascript and cookies to continue/i;
  const rooms = (d = document, out = [], deep = 0) => {
    out.push(d);
    if (deep < 3)
      d.querySelectorAll('iframe,frame').forEach((f) => {
        if (PROVE.test(f.src)) return;
        const n = inside(f),
          r = n && f.getBoundingClientRect();
        if (n && r.width > 40 && r.height > 20) rooms(n, out, deep + 1);
      });
    return out;
  };
  const each = (sel) => rooms().flatMap((d) => [...d.querySelectorAll(sel)]);
  /** Where something is on the glass, however many frames deep it is. */
  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    let w = el.ownerDocument.defaultView,
      x = 0,
      y = 0;
    while (w && w !== window && w.frameElement) {
      const f = w.frameElement,
        b = f.getBoundingClientRect();
      x += b.left + f.clientLeft;
      y += b.top + f.clientTop;
      w = w.parent;
    }
    return x || y ? new DOMRect(r.x + x, r.y + y, r.width, r.height) : r;
  };
  const visible = (el) => {
    if (!el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (el.checkVisibility)
      return el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
    const s = style(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05;
  };
  const inView = (r) => r.bottom > 6 && r.right > 6 && r.top < H() - 6 && r.left < W() - 6;
  const box = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });

  const deepFromPoint = (x, y) => {
    let el = document.elementFromPoint(x, y);
    for (let deep = 0; el && deep < 9; deep++) {
      let inner = null;
      if (el.shadowRoot) inner = el.shadowRoot.elementFromPoint(x, y);
      else if (FRAME.test(el.tagName) && inside(el)) {
        const b = el.getBoundingClientRect();
        x -= b.left + el.clientLeft;
        y -= b.top + el.clientTop;
        inner = inside(el).elementFromPoint(x, y);
      }
      if (!inner || inner === el) break;
      el = inner;
    }
    return el;
  };
  const within = (a, b) => {
    for (
      let n = b;
      n;
      n = n.parentNode || n.host || (n.defaultView && n.defaultView !== window ? n.defaultView.frameElement : null)
    )
      if (n === a) return true;
    return false;
  };

  const labelOf = (el) => {
    const byId = el.getAttribute('aria-labelledby');
    if (byId) {
      const t = clean(
        byId
          .split(/\s+/)
          .map((i) => el.ownerDocument.getElementById(i)?.innerText || '')
          .join(' '),
      );
      if (t) return t;
    }
    const aria = clean(el.getAttribute('aria-label'));
    if (aria) return aria;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      if (/^(submit|button|reset)$/.test(el.type)) return clean(el.value) || 'button';
      const l = el.labels && el.labels[0] ? clean(el.labels[0].innerText) : '';
      const near = !l && !el.placeholder ? clean(el.closest('div,p,fieldset,td')?.innerText || '') : '';
      return (
        l ||
        clean(el.placeholder) ||
        clean(el.title) ||
        cut(near, 40) ||
        clean(el.name).replace(/[_-]+/g, ' ') ||
        (el.tagName === 'TEXTAREA' || el.type === 'text' ? 'a box with no name on it' : el.type) ||
        'a box with no name on it'
      );
    }
    const t = clean(el.innerText || el.textContent);
    if (t) return t;
    const img = el.querySelector('img[alt],svg[aria-label],svg title');
    return clean(img?.alt || img?.getAttribute?.('aria-label') || img?.textContent || el.title || '') || '';
  };

  const INTERACTIVE =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=menuitem],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=option],[role=combobox],[onclick],[contenteditable=""],[contenteditable=true]';
  const all = (root, sel, out = []) => {
    root.querySelectorAll(sel).forEach((e) => out.push(e));
    root.querySelectorAll('*').forEach((e) => {
      if (e.shadowRoot) all(e.shadowRoot, sel, out);
    });
    return out;
  };

  let els = [];
  const kindOf = (el) => {
    const role = el.getAttribute('role'),
      tag = el.tagName;
    if (tag === 'SELECT') return 'list';
    if (tag === 'TEXTAREA' || el.isContentEditable) return 'box';
    if (tag === 'INPUT') {
      if (/^(submit|button|reset|image)$/.test(el.type)) return 'button';
      if (/^(checkbox|radio)$/.test(el.type)) return 'tick';
      if (el.type === 'file') return 'file';
      return 'box';
    }
    if (role === 'combobox') return 'box';
    if (role === 'checkbox' || role === 'switch' || role === 'radio') return 'tick';
    if (tag === 'A' || role === 'link') return 'link';
    return 'button';
  };

  function things() {
    const found = [],
      taken = new Set();
    const list = rooms().flatMap((d) => all(d, INTERACTIVE));
    // Plenty of modern buttons are just a <div> with a hand cursor. Count those too.
    if (list.length < 400)
      each('div,span,li,img,article,section').forEach((e) => {
        if (e.childElementCount > 12) return;
        const s = style(e);
        if (s.cursor !== 'pointer') return;
        if (e.parentElement && style(e.parentElement).cursor === 'pointer') return;
        if (e.closest(INTERACTIVE) || e.querySelector(INTERACTIVE)) return;
        list.push(e);
      });
    for (const el of list) {
      if (taken.has(el) || !visible(el)) continue;
      const r = rectOf(el);
      const name = cut(labelOf(el), 90),
        kind = kindOf(el);
      if (!name && kind !== 'box') continue;
      // GitHub shows you a file inside a box you can't type in. Typing there anyway sets off its shortcuts.
      if (kind === 'box' && (el.readOnly || el.getAttribute('aria-readonly') === 'true')) continue;
      const view = inView(r);
      const cx = Math.min(Math.max(r.left + r.width / 2, 2), W() - 2),
        cy = Math.min(Math.max(r.top + r.height / 2, 2), H() - 2);
      let covered = false;
      if (view) {
        const hit = deepFromPoint(cx, cy);
        covered =
          !!hit && !within(el, hit) && !within(hit, el) && !(el.labels && [...el.labels].some((l) => within(l, hit)));
      }
      taken.add(el);
      const s = style(el);
      found.push({
        el,
        name,
        kind,
        view,
        covered,
        box: box(r),
        off: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
        here:
          /^(true|page|step|location)$/.test(el.getAttribute('aria-current') || '') ||
          el.getAttribute('aria-selected') === 'true' ||
          el.getAttribute('aria-pressed') === 'true' ||
          (el.type === 'radio' && el.checked) ||
          (el.getAttribute('role') === 'radio' && el.getAttribute('aria-checked') === 'true') ||
          undefined,
        size: Math.round(parseFloat(s.fontSize)),
        bold: +s.fontWeight >= 600,
        loud:
          (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') ||
          s.backgroundImage !== 'none',
        href: el.tagName === 'A' ? el.href : undefined,
        type: el.tagName === 'INPUT' ? el.type : undefined,
        value: /^(box|list)$/.test(kind) ? cut(String(el.value ?? ''), 60) : undefined,
        checked: kind === 'tick' ? !!(el.checked ?? el.getAttribute('aria-checked') === 'true') : undefined,
        required: el.required || el.getAttribute('aria-required') === 'true' || undefined,
        inForm: !!el.form || !!el.closest('form') || undefined,
        options: el.tagName === 'SELECT' ? [...el.options].slice(0, 14).map((o) => cut(clean(o.text), 40)) : undefined,
        method: el.form ? (el.form.getAttribute('method') || 'get').toLowerCase() : undefined,
      });
    }
    // The same link is often there twice (picture and words). Keep the wordier one.
    const byHref = new Map(),
      out = [];
    for (const f of found) {
      const key = f.href && f.view ? f.href + '|' + Math.round(f.box.y / 60) : null;
      if (key && byHref.has(key)) {
        const o = byHref.get(key);
        if (f.name.length > o.name.length && f.name.length < 60) ((out[out.indexOf(o)] = f), byHref.set(key, f));
        continue;
      }
      if (key) byHref.set(key, f);
      out.push(f);
    }
    return out;
  }

  // ---- things lying on top of the page --------------------------------------
  const COOKIE = /cookie|consent|gdpr|privacy (preferences|choices)|accept all/i;
  function inTheWay() {
    const tops = new Map(),
      cols = 9,
      rows = 7;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const hit = deepFromPoint(((i + 0.5) * W()) / cols, ((j + 0.5) * H()) / rows);
        let top = null;
        for (let n = hit; n && n !== document.documentElement; n = n.parentElement || n.getRootNode?.().host) {
          if (n === document.body) break;
          const s = style(n);
          if (s.position === 'fixed' || n.matches?.('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]'))
            top = n;
        }
        if (top) tops.set(top, (tops.get(top) || 0) + 1);
      }
    const out = [];
    for (const [el, hits] of tops) {
      const r = rectOf(el),
        share = hits / (cols * rows);
      const words = clean(el.innerText);
      const strip = r.height < 110 && r.top < 8 && !COOKIE.test(words); // an ordinary sticky header
      const side = r.width < W() * 0.3 && r.height > H() * 0.6; // an ordinary side menu
      if (strip || side || !words || share < 0.03) continue;
      const modal =
        el.matches('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]') ||
        !!el.querySelector('[role=dialog],[aria-modal=true],dialog[open]');
      const kind = COOKIE.test(words)
        ? 'cookies'
        : /chat|how can (i|we) help|message us/i.test(words) && share < 0.25
          ? 'chat'
          : modal || share > 0.22
            ? 'popup'
            : 'bar';
      out.push({ kind, share: +share.toFixed(2), words: cut(words, 220), box: box(r), el });
    }
    return out.sort((a, b) => b.share - a.share);
  }

  // ---- can an ordinary person read it? --------------------------------------
  const rgb = (c) => {
    const m = /rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/.exec(c);
    return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
  };
  const lum = ([r, g, b]) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => {
    const x = lum(a),
      y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const behind = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const s = style(n);
      if (s.backgroundImage !== 'none') return null; // can't be sure, so say nothing
      const c = rgb(s.backgroundColor);
      if (c && c[3] > 0.98) return c;
      if (c && c[3] > 0.02) return null;
    }
    return [255, 255, 255, 1];
  };
  /** Every bit of text there is, room by room. */
  const texts = () => {
    const walks = rooms().map((d) => d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT));
    return () => {
      while (walks.length) {
        const n = walks[0].nextNode();
        if (n) return n;
        walks.shift();
      }
      return null;
    };
  };
  function hardToRead() {
    const out = [],
      next = texts();
    let n,
      looked = 0;
    while ((n = next()) && looked < 900) {
      const words = clean(n.nodeValue);
      if (words.length < 12) continue;
      const el = n.parentElement;
      if (!el || !visible(el)) continue;
      const r = rectOf(el);
      if (!inView(r)) continue;
      looked++;
      const s = style(el),
        size = parseFloat(s.fontSize),
        fg = rgb(s.color),
        bg = behind(el);
      const ratio = fg && fg[3] > 0.9 && bg ? +contrast(fg, bg).toFixed(1) : null;
      const pale = ratio !== null && ratio < 2.6,
        tiny = size < 10.5;
      if (!pale && !tiny) continue;
      out.push({
        words: cut(words, 80),
        size: +size.toFixed(1),
        ratio,
        pale,
        tiny,
        box: box(r),
        legal: /©|terms|privacy|all rights/i.test(words),
      });
    }
    return out.sort((a, b) => a.legal - b.legal || (a.ratio ?? 9) - (b.ratio ?? 9)).slice(0, 6);
  }

  const words = (skip) => {
    const out = [],
      next = texts();
    let n,
      len = 0;
    while ((n = next()) && len < 2400) {
      const t = clean(n.nodeValue);
      if (!t) continue;
      const el = n.parentElement;
      if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || !visible(el) || skip?.(el)) continue;
      const range = n.ownerDocument.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect(),
        a = el.getBoundingClientRect(),
        b = a.width || a.height ? rectOf(el) : a;
      if (!inView(new DOMRect(r.x + b.x - a.x, r.y + b.y - a.y, r.width, r.height))) continue;
      out.push(t);
      len += t.length;
    }
    return out.join('\n');
  };

  /** Where the page is asking for proof that nobody here is a robot, if it is. */
  const doorman = () => {
    const asks = each('iframe,#px-captcha,.g-recaptcha,.h-captcha,.cf-turnstile').find((el) => {
      if (/^(BUTTON|INPUT)$/.test(el.tagName) || /size=invisible/.test(el.src || '') || !visible(el)) return false;
      if (el.tagName === 'IFRAME' && !PROVE.test(el.src)) return false;
      const r = rectOf(el);
      return r.width > 60 && r.height > 40 && inView(r);
    });
    return asks ? box(rectOf(asks)) : null;
  };

  // "Loading…" is not a page yet. If part of the screen is still saying so, this is what it says.
  // Some pages show grey bars instead of words while they wait. That comes back as an empty string.
  const WAIT =
    /^(loading|fetching|please wait|one moment|just a (moment|sec|second))\b[^.…]{0,40}(…|\.{2,3})$|^(loading|please wait)$/i;
  const loading = () => {
    const next = texts();
    let n,
      looked = 0;
    while ((n = next()) && looked < 700) {
      const t = clean(n.nodeValue);
      if (!t) continue;
      looked++;
      if (t.length < 60 && WAIT.test(t) && visible(n.parentElement) && inView(rectOf(n.parentElement))) return t;
    }
    const bars = each('[class*=skeleton i],[class*=shimmer i]').filter(
      (el) => visible(el) && inView(rectOf(el)) && !clean(el.innerText),
    );
    return bars.length > 2 ? '' : undefined;
  };

  let cross = null;
  const complaints = () => {
    // the page telling her off
    const out = [];
    cross = null;
    rooms()
      .flatMap((d) =>
        all(
          d,
          '[role=alert],[aria-live=assertive],[aria-invalid=true],.error,.error-message,.invalid-feedback,[class*="error" i]',
        ),
      )
      .forEach((e) => {
        if (!visible(e) || !inView(rectOf(e))) return;
        const t = clean(e.innerText || e.validationMessage);
        if (t && t.length < 220 && !out.includes(t)) {
          out.push(t);
          cross ||= box(rectOf(e));
        }
      });
    return out.slice(0, 4);
  };

  const brokenPictures = () =>
    each('img')
      .filter(
        (i) =>
          i.complete &&
          i.naturalWidth === 0 &&
          i.src &&
          visible(i) &&
          inView(rectOf(i)) &&
          i.getBoundingClientRect().width > 24,
      )
      .slice(0, 5)
      .map((i) => ({ src: i.currentSrc || i.src, alt: clean(i.alt), box: box(rectOf(i)) }));

  /** If one frame is most of the page, that's the one she scrolls. */
  const roller = () => {
    for (const d of rooms().slice(1)) {
      const w = d.defaultView,
        r = w.frameElement.getBoundingClientRect();
      if (
        w.parent === window &&
        r.width * r.height > W() * H() * 0.4 &&
        d.documentElement.scrollHeight > w.innerHeight + 24
      )
        return w;
    }
    return null;
  };
  // "Hello world" isn't much, but it isn't nothing. A word that only says to wait is.
  const ONLY_WAIT = /^((now )?loading|please wait|wait|one moment|just a moment|starting|initiali[sz]ing)?[\s.…]*$/i;
  const nothingIn = (d) =>
    ONLY_WAIT.test(clean(d.body?.innerText)) &&
    !d.querySelector('canvas,video,img,svg,object,embed') &&
    ![...d.querySelectorAll('input,textarea,select,button')].some(visible) &&
    ![...d.querySelectorAll('iframe,frame')].some((f) => !inside(f) && visible(f));
  function look() {
    const t = things();
    els = t.map((x) => x.el);
    const over = inTheWay(),
      roll = roller();
    const nav = performance.getEntriesByType('navigation')[0],
      read = words(),
      robots = doorman();
    return {
      url: location.href,
      title: clean(document.title),
      about: clean(document.querySelector('meta[name=description],meta[property="og:description"]')?.content),
      heading: cut(clean(each('h1,h2').find((h) => visible(h))?.innerText), 160),
      lang: document.documentElement.lang || '',
      view: { w: W(), h: H() },
      scroll: {
        y: Math.round(scrollY + (roll?.scrollY ?? 0)),
        max: Math.max(
          0,
          Math.round(document.documentElement.scrollHeight - H()),
          roll ? Math.round(roll.document.documentElement.scrollHeight - roll.innerHeight) : 0,
        ),
      },
      sideways: document.documentElement.scrollWidth > W() + 12,
      things: t.map(({ el, ...x }, i) => ({ i, ...x })),
      inTheWay: over.map(({ el, ...x }) => ({
        ...x,
        holds: t
          .map((q, i) => (within(el, q.el) ? i : -1))
          .filter((i) => i >= 0)
          .slice(0, 12),
      })),
      hardToRead: hardToRead(),
      brokenPictures: brokenPictures(),
      complaints: complaints(),
      crossAt: cross,
      words: read,
      loading: loading(),
      robots,
      // The whole page is that question, and there is nothing else on it.
      wall:
        read.replace(/https?:\/\/\S+/g, '').length < 1200 &&
        (ASKING.test(`${document.title} ${read}`) || (!!robots && !t.some((x) => x.kind === 'box'))),
      password: each('input[type=password]').length > 0,
      timing: {
        fcp: seen.fcp,
        lcp: seen.lcp,
        dom: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
        first: nav ? Math.round(nav.responseStart) : 0,
        cls: +seen.cls.toFixed(3),
        jolt: seen.jolt,
      },
      age: Math.round(performance.now()),
      born: Math.round(performance.timeOrigin),
      asked: seen.asked,
      sound: seen.sound,
      blank: document.body ? rooms().every(nothingIn) : true,
      canvas: each('canvas').some((c) => {
        const r = c.getBoundingClientRect();
        return r.width * r.height > W() * H() * 0.35;
      }),
    };
  }

  // ---- did pressing it do anything? -----------------------------------------
  // Pages twitch on their own (carousels, clocks). First she watches what moves
  // without her, then presses, and only counts what is new.
  let noise = new WeakSet(),
    twitchy = new Set(),
    log = null,
    obs = null,
    before = null;
  // Clocks and countdowns give themselves away in time: one small spot keeps changing while nobody is touching anything.
  const ticks = new WeakMap(),
    clocks = new Set();
  new MutationObserver((l) => {
    const now = performance.now();
    if (lastInput && now - lastInput < 2500) return; // that might be an answer to something she did
    for (const el of new Set(l.map((m) => (m.target.nodeType === 1 ? m.target : m.target.parentElement)))) {
      if (!el || clocks.has(el)) continue;
      const k = ticks.get(el) ?? { n: 0, at: -999 };
      if (now - k.at > 150) {
        k.n++;
        k.at = now;
      }
      ticks.set(el, k);
      if (k.n >= 3 && clean(el.textContent).length < 60) clocks.add(el);
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
  const meaningful = (m) => {
    const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
    if (!t || noise.has(t)) return false;
    if (m.type === 'childList') {
      const nodes = [...m.addedNodes, ...m.removedNodes].filter(
        (n) =>
          (n.nodeType === 1 && !/^(SCRIPT|STYLE|LINK|META|IFRAME|NOSCRIPT)$/.test(n.tagName)) ||
          (n.nodeType === 3 && clean(n.nodeValue)),
      );
      return nodes.length > 0 && t !== document.head && !within(document.head, t);
    }
    if (m.type === 'characterData') return true;
    return /^(class|style|hidden|open|aria-expanded|aria-hidden|aria-selected|aria-checked|aria-pressed|disabled|value|src|data-state)$/.test(
      m.attributeName || '',
    );
  };
  const listen = (fn) => {
    obs?.disconnect();
    obs = new MutationObserver((l) => l.forEach(fn));
    for (const d of rooms()) obs.observe(d, { subtree: true, childList: true, characterData: true, attributes: true });
  };
  const calm = (ms) =>
    new Promise((r) => {
      twitchy = new Set();
      listen((m) => {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (t) {
          noise.add(t);
          twitchy.add(t);
        }
      });
      setTimeout(r, ms);
    });
  // Where the things that move by themselves are. A clock's minutes are as restless as its
  // seconds, they only haven't had their turn yet.
  const restless = () => {
    const out = [],
      add = (el) => {
        if (!el || !el.getBoundingClientRect || !visible(el)) return;
        const r = rectOf(el);
        if (inView(r) && r.width * r.height < W() * H() * 0.25) out.push(box(r));
      };
    twitchy.forEach(add);
    try {
      for (const a of rooms().flatMap((d) => d.getAnimations()))
        if (a.playState === 'running') add(a.effect && a.effect.target);
    } catch {
      /* no animations to ask about */
    }
    return out.slice(0, 60);
  };
  /** The words on the glass, leaving out anything that was already changing by itself. */
  const settled = () => {
    const busy = [...twitchy].filter((t) => clean(t.textContent).length < 120);
    return words((el) => busy.some((t) => within(t, el)));
  };
  const picture = () => ({
    y: Math.round(scrollY + (roller()?.scrollY ?? 0)),
    url: location.href,
    active: document.activeElement,
    copied: seen.copied,
    open: each('dialog[open],details[open],[aria-expanded=true]').length,
    ticks:
      each('input:checked,[aria-checked=true],[aria-pressed=true],[aria-selected=true]').length +
      '|' +
      each('input[type=radio]').findIndex((x) => x.checked),
    values: each('input,textarea')
      .map((i) => i.value)
      .join('\u0001').length,
  });
  let aim = null,
    landed = null;
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.isTrusted && aim) {
        const t = e.composedPath()[0];
        landed = within(aim, t) || within(t, aim) || !!(aim.labels && [...aim.labels].some((l) => within(l, t)));
      }
    },
    true,
  );
  async function mark(i) {
    noise = new WeakSet();
    await calm(350);
    for (const el of clocks) {
      if (!el.isConnected) continue;
      noise.add(el);
      twitchy.add(el);
    }
    const moving = restless();
    log = { structural: 0, soft: 0, at: 0, textual: [] };
    before = { ...picture(), read: settled() };
    stood = standing();
    const self = els[i];
    aim = self;
    landed = null;
    const w = self?.ownerDocument.defaultView;
    if (w && w !== window && !w.__lindaHeard) {
      w.__lindaHeard = true;
      w.addEventListener(
        'pointerdown',
        (e) => {
          if (e.isTrusted) lastInput = performance.now();
        },
        true,
      );
    }
    listen((m) => {
      if (!meaningful(m)) return;
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      // A button changing its own colour when pressed is not the page doing something.
      const own =
        self &&
        (within(self, t) || within(t, self)) &&
        m.type === 'attributes' &&
        /^(class|style)$/.test(m.attributeName);
      if (own) {
        log.soft++;
        return;
      }
      if (m.type === 'attributes' && !visible(t)) {
        log.soft++;
        return;
      }
      log.structural++;
      log.at ||= performance.now();
      if (log.textual.length < 6)
        for (const n of m.addedNodes || []) {
          const s = clean(n.innerText || n.nodeValue || '');
          if (s) log.textual.push(cut(s, 90));
        }
    });
    return moving;
  }
  // When a clock's digits get wider, everything beside it moves over by a pixel. On the glass
  // that looks like a whole row changing, so she notes where things stood and sees who was nudged.
  let stood = new Map();
  const standing = () => {
    const at = new Map();
    for (const el of each('body *')) {
      if (at.size > 900) break;
      if (el.childElementCount && !/^(BUTTON|A|LABEL)$/.test(el.tagName)) continue;
      const r = rectOf(el);
      if (r.width > 2 && r.height > 2 && inView(r)) at.set(el, r);
    }
    return at;
  };
  function nudged() {
    const out = [];
    for (const [el, was] of stood) {
      if (!el.isConnected) continue;
      const r = rectOf(el),
        by = Math.max(Math.abs(r.x - was.x), Math.abs(r.y - was.y));
      if (by > 4) return []; // that's a real move
      if (by > 0.01 && out.length < 120) out.push(box(r));
    }
    return out;
  }
  /** That was only the page twitching. Start counting again. */
  function forget() {
    if (log) log.structural = log.soft = log.at = 0;
    return true;
  }
  // She can ask again later without pressing again: this keeps watching until the next press.
  function changes(done = true) {
    if (!log || !before) return { gone: true };
    const now = picture(),
      a = now.active;
    return {
      structural: log.structural,
      soft: log.soft,
      ago: log.at ? Math.round(performance.now() - log.at) : 0,
      // Different words where she can read them, even right beside a clock, where the glass can't be trusted.
      reworded: done && log.structural > 0 && Math.abs(now.y - before.y) < 2 && settled() !== before.read,
      added: log.textual,
      landed,
      scrolled: Math.abs(now.y - before.y) > 24,
      address: now.url !== before.url,
      copied: now.copied > before.copied,
      opened: now.open !== before.open,
      typed: now.values !== before.values,
      ticked: now.ticks !== before.ticks,
      focus: a !== before.active && !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName),
    };
  }

  // ---- finding the same thing again tomorrow --------------------------------
  const path = (el) => {
    const bits = [];
    for (let n = el; n && n.nodeType === 1 && bits.length < 6; n = n.parentElement) {
      if (n.id && /^[A-Za-z][\w-]*$/.test(n.id) && document.querySelectorAll('#' + CSS.escape(n.id)).length === 1) {
        bits.unshift('#' + n.id);
        break;
      }
      const same = n.parentElement ? [...n.parentElement.children].filter((c) => c.tagName === n.tagName) : [];
      bits.unshift(n.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : ''));
    }
    return bits.join(' > ');
  };
  const describe = (i) => {
    const el = els[i];
    return el
      ? {
          name: cut(labelOf(el), 90),
          kind: kindOf(el),
          css: path(el),
          tag: el.tagName.toLowerCase(),
          href: el.href || undefined,
        }
      : null;
  };
  function refind(d) {
    const t = things();
    els = t.map((x) => x.el);
    const low = (s) => clean(s).toLowerCase();
    let i = t.findIndex((x) => low(x.name) === low(d.name) && x.kind === d.kind);
    if (i < 0) i = t.findIndex((x) => low(x.name) === low(d.name));
    if (i < 0 && d.css) {
      try {
        const el = document.querySelector(d.css);
        i = els.indexOf(el);
      } catch {
        /* old path no longer valid */
      }
    }
    return i;
  }

  const fields = () => {
    // every form she can see, and what it wants from her
    const boxes = things().filter((t) => /^(box|list|tick|file)$/.test(t.kind));
    const is = (t, re) => re.test(`${t.name} ${t.type} ${t.el.name} ${t.el.autocomplete} ${t.el.id}`);
    return {
      count: boxes.length,
      required: boxes.filter((b) => b.required).length,
      email: boxes.some((b) => is(b, /e-?mail/i)),
      phone: boxes.some((b) => is(b, /phone|mobile|\btel\b/i)),
      card: boxes.some((b) => is(b, /card.?number|cc-number|cvc|cvv/i)),
      password: boxes.some((b) => b.type === 'password'),
    };
  };

  const place = (i) => {
    // bring it into view and say exactly where to press
    const el = els[i];
    if (!el || !el.isConnected) return null;
    let r = rectOf(el);
    if (r.top < 60 || r.bottom > H() - 40) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      r = rectOf(el);
    }
    const pts = [
      [0.5, 0.5],
      [0.3, 0.5],
      [0.7, 0.5],
      [0.5, 0.25],
      [0.5, 0.75],
      [0.15, 0.5],
      [0.85, 0.5],
    ];
    let by = null;
    for (const [fx, fy] of pts) {
      const x = r.left + r.width * fx,
        y = r.top + r.height * fy;
      if (x < 1 || y < 1 || x > W() - 1 || y > H() - 1) continue;
      const hit = deepFromPoint(x, y);
      if (hit && (within(el, hit) || within(hit, el) || (el.labels && [...el.labels].some((l) => within(l, hit)))))
        return { x: Math.round(x), y: Math.round(y), box: box(r) };
      by = hit;
    }
    return {
      x: Math.round(r.left + r.width / 2),
      y: Math.round(r.top + r.height / 2),
      box: box(r),
      coveredBy: by ? cut(clean(by.innerText) || by.tagName.toLowerCase(), 80) : 'something',
    };
  };

  const quiet = (gap, max) =>
    new Promise((done) => {
      // resolves when the page stops changing
      let last = performance.now();
      const start = last,
        busy = new Map();
      // Something that keeps changing in the same spot is a clock, not a page still arriving.
      const o = new MutationObserver((l) => {
        const n = performance.now();
        for (const t of new Set(l.map((m) => m.target))) {
          const b = busy.get(t);
          if (!b) {
            busy.set(t, { from: n, times: 1 });
            last = n;
          } else if (++b.times < 4 || n - b.from < 900) last = n;
        }
      });
      for (const d of rooms()) o.observe(d, { subtree: true, childList: true, attributes: true, characterData: true });
      const t = setInterval(() => {
        const n = performance.now();
        if (n - last > gap || n - start > max) {
          clearInterval(t);
          o.disconnect();
          done(Math.round(n - start));
        }
      }, 60);
    });

  // ---- was it put right? -----------------------------------------------------
  const reread = (some) => {
    // find words that were hard to read last time and measure them again
    const want = clean(some).replace(/…$/, '').slice(0, 60).toLowerCase(),
      next = texts();
    let n;
    while ((n = next())) {
      if (!clean(n.nodeValue).toLowerCase().startsWith(want)) continue;
      const el = n.parentElement;
      if (!el || !visible(el)) continue;
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const s = style(el),
        size = parseFloat(s.fontSize),
        fg = rgb(s.color),
        bg = behind(el),
        ratio = fg && fg[3] > 0.9 && bg ? +contrast(fg, bg).toFixed(1) : null;
      return {
        found: true,
        size: +size.toFixed(1),
        ratio,
        hard: (ratio !== null && ratio < 2.6) || size < 10.5,
        box: box(rectOf(el)),
      };
    }
    return { found: false };
  };
  const missing = (srcs) => {
    // are the pictures that didn't turn up here now?
    const mine = each('img').filter(
        (i) => srcs.includes(cut(i.currentSrc || i.src, 120)) || srcs.includes(i.currentSrc || i.src),
      ),
      bad = mine.find((i) => i.complete && i.naturalWidth === 0);
    if (bad) {
      bad.scrollIntoView({ block: 'center', behavior: 'instant' });
      return { still: true, box: box(rectOf(bad)) };
    }
    return { still: false, any: each('img').some((i) => i.complete && i.naturalWidth === 0 && visible(i)) };
  };

  const badge = () => {
    // the best little picture of itself the website offers
    const all = [
      ...document.querySelectorAll('link[rel~="icon" i],link[rel="shortcut icon" i],link[rel^="apple-touch-icon" i]'),
    ].filter((l) => l.href && /^(https?|data):/.test(l.href));
    const score = (l) =>
      (/apple/i.test(l.rel) ? 60 : 0) +
      (/svg/i.test(l.type + l.href) ? 80 : 0) +
      Math.min(64, parseInt(l.getAttribute('sizes') || '16', 10) || 16) / 2;
    return all.sort((a, b) => score(b) - score(a))[0]?.href || location.origin + '/favicon.ico';
  };

  Object.defineProperty(window, '__linda', {
    value: Object.freeze({
      look,
      mark,
      changes,
      forget,
      nudged,
      describe,
      refind,
      place,
      fields,
      quiet,
      badge,
      reread,
      missing,
      born,
      el: (i) => els[i],
    }),
    enumerable: false,
  });
})();

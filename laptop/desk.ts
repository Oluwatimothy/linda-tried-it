// Linda's hands. One browser, one visit, and an honest record of what each
// press actually did.
import {
  chromium,
  type Browser,
  type BrowserContext,
  type CDPSession,
  type Dialog,
  type Page,
  type Request,
} from 'playwright-core';
import { readFileSync } from 'node:fs';
import { changed, fresh, paintOver, under, COLS, ROWS, type Grid } from './pixels.ts';
import { startGatekeeper, publicAddress, type Gatekeeper } from './gatekeeper.ts';
import type { Look, Opened, Pressed, PressKind, ThingRef } from './types.ts';

const EYES = readFileSync(new URL('./eyes.js', import.meta.url), 'utf8');
const HOOKS = readFileSync(new URL('./hooks.js', import.meta.url), 'utf8');
const HOME = process.env.LINDA_HOME_URL ?? 'https://linda-tried-it-b63by.sprites.app';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const within = <T>(ms: number, p: Promise<T>, what: string) => {
  let t: NodeJS.Timeout;
  return Promise.race([
    p,
    new Promise<never>((_, no) => {
      t = setTimeout(() => no(new Error(`${what} took too long`)), ms);
    }),
  ]).finally(() => clearTimeout(t));
};
const COUNTING =
  /google-analytics|googletagmanager|doubleclick|segment\.(io|com)|mixpanel|amplitude|posthog|plausible|sentry|hotjar|clarity\.ms|facebook\.(com|net)\/tr|cloudflareinsights|intercom|datadog|vitals|\/(collect|beacon|track|events?|telemetry|metrics|log)s?(\?|$)/i;
const TURNED_AWAY = /just a moment|attention required|are you a robot|access denied|security check|request blocked/i;

/** Did the address really change? "#top" is the same page. "#/settings" is a different one. */
const turned = (a: string, b: string) => {
  const x = new URL(a),
    y = new URL(b);
  return x.origin + x.pathname + x.search !== y.origin + y.pathname + y.search || /^#!?\//.test(y.hash);
};

export type Push = (ev: Record<string, unknown>, frame?: Buffer) => void;
interface Signals {
  navigated: boolean;
  status: number;
  popup: Page | null;
  download: string;
  said: string;
  chooser: boolean;
  pending: Set<Request>;
  asked: number;
  errors: string[];
  failed: string[];
}
const quietSignals = (): Signals => ({
  navigated: false,
  status: 0,
  popup: null,
  download: '',
  said: '',
  chooser: false,
  pending: new Set(),
  asked: 0,
  errors: [],
  failed: [],
});

export class Desk {
  view = { w: 1120, h: 700 };
  private browser?: Browser;
  private ctx?: BrowserContext;
  private page!: Page;
  private cdp!: CDPSession;
  private gate?: Gatekeeper;
  private world = 0;
  private frame = '';
  private sig = quietSignals();
  private mouse = { x: 560, y: 350 };
  private tabs: Page[] = [];
  private lastFrame = 0;
  private last?: {
    sig: Signals;
    from: string;
    t0: number;
    box: Pressed['box'];
    coveredBy?: string;
    ref: ThingRef;
    b: Buffer;
    noise: Grid;
    wide: Grid;
    still: boolean;
    cameAt?: number; // when something slid over the page while she was reaching to press again
  };
  private born = Date.now();
  private push: Push;
  constructor(push: Push) {
    this.push = push;
  }

  // ---- opening up -------------------------------------------------------------
  async open(o: {
    url: string;
    bare?: boolean; // they left out the https
    storage?: unknown;
    view?: { w: number; h: number };
  }): Promise<Opened> {
    this.born = Date.now();
    if (o.view) this.view = o.view;
    const u = new URL(o.url);
    const base: Opened = { ok: false, url: o.url, status: 0, ms: { first: 0, paint: 0, ready: 0 }, redirected: false };
    if (u.host !== process.env.LINDA_PRACTICE_HOST && !(await publicAddress(u.hostname)))
      return { ...base, problem: 'no-such-place' };
    this.gate = await startGatekeeper();
    await this.wake(o.storage);

    if (await this.unwelcome(u)) return { ...base, problem: 'not-welcome' };
    let t0 = Date.now();
    this.push({ ev: 'loading', on: true, url: o.url });
    try {
      const res = await this.page.goto(o.url, { waitUntil: 'commit', timeout: 22000 }).catch(async (e) => {
        // The oldest websites never got https. Leave it out and a browser tries both, so she does too.
        if (!o.bare || u.protocol !== 'https:' || /TIMED_OUT|Timeout|NAME_NOT_RESOLVED|download/i.test(String(e)))
          throw e;
        // The browser is about to put up its own error page, and that would knock the second try over.
        await this.page.waitForURL(/^chrome-error:/, { timeout: 2500, waitUntil: 'commit' }).catch(() => {});
        await this.page.waitForTimeout(200);
        base.plain = true;
        t0 = Date.now();
        return this.page.goto(o.url.replace(/^https/, 'http'), { waitUntil: 'commit', timeout: 22000 }).catch(() => {
          base.plain = undefined;
          throw e; // neither way worked, and the first answer is the one worth telling them about
        });
      });
      base.status = res?.status() ?? 0;
      base.ms.first = Date.now() - t0;
      if (res?.headers()['cf-mitigated']) base.problem = 'robot-wall';
    } catch (e) {
      this.push({ ev: 'loading', on: false });
      const m = String(e);
      return {
        ...base,
        problem: /TIMED_OUT|Timeout/i.test(m)
          ? 'too-slow'
          : /CERT|SSL/i.test(m)
            ? 'not-safe'
            : /NAME_NOT_RESOLVED|TUNNEL|ERR_PROXY/i.test(m)
              ? 'no-such-place'
              : /download/i.test(m)
                ? 'download'
                : 'would-not-open',
      };
    }
    await this.untilPainted(t0, 14000);
    base.ms.paint = Date.now() - t0;
    await this.settle(700, 7000);
    base.ms.ready = Date.now() - t0;
    this.push({ ev: 'loading', on: false });
    const look = await this.look();
    if (
      !base.problem &&
      (look.wall || ([401, 403, 429, 503].includes(base.status) && TURNED_AWAY.test(`${look.title} ${look.words}`)))
    )
      base.problem = 'robot-wall';
    else if (!base.problem && base.status === 401) base.problem = 'locked';
    else if (!base.problem && base.status >= 400) base.problem = 'broken';
    return {
      ...base,
      ok: !base.problem,
      url: this.page.url(),
      redirected: new URL(this.page.url()).host.replace(/^www\./, '') !== u.host.replace(/^www\./, ''),
    };
  }

  /** Once in a while a browser starts and then just sits there. Give it a few seconds, then get another. */
  private async wake(storage: unknown): Promise<void> {
    for (let i = 1; ; i++) {
      let b: Browser | undefined,
        late = false;
      try {
        const [ctx, page] = await within(
          6000 + i * 2000,
          (async () => {
            b = await this.launch();
            if (late) {
              void b.close();
              throw new Error('too late');
            }
            const c = await this.newPerson(b, storage);
            await c.addInitScript(HOOKS);
            return [c, await c.newPage()] as const;
          })(),
          'waking the browser',
        );
        this.browser = b;
        this.ctx = ctx;
        ctx.on('page', (p) => {
          if (p !== this.page) this.sig.popup = p;
        });
        return await this.sitAt(page);
      } catch (e) {
        late = true;
        console.warn('laptop:', String(e));
        void b?.close().catch(() => {});
        this.tabs = [];
        if (i >= 3) throw e;
      }
    }
  }
  private launch() {
    return chromium.launch({
      timeout: 9000,
      headless: true,
      chromiumSandbox: process.env.LINDA_NO_SANDBOX !== '1',
      channel: process.env.LINDA_CHROME || undefined,
      proxy: { server: `http://127.0.0.1:${this.gate!.port}` },
      args: [
        '--disable-quic',
        '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
        '--autoplay-policy=no-user-gesture-required',
        '--mute-audio',
        '--hide-scrollbars=false',
        '--disable-features=Translate,HttpsUpgrades,HttpsFirstBalancedMode,HttpsFirstBalancedModeAutoEnable',
      ],
    });
  }
  private newPerson(b: Browser, storage: unknown) {
    const v = b.version().split('.')[0];
    return b.newContext({
      viewport: { width: this.view.w, height: this.view.h },
      locale: 'en-US',
      timezoneId: 'America/New_York',
      serviceWorkers: 'block',
      storageState: (storage as never) ?? undefined,
      colorScheme: 'light',
      // She says who she is. Anyone reading their logs can see it was Linda, and look her up.
      userAgent: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36 LindaTriedIt/1.0 (+${HOME}/rules)`,
    });
  }

  /** Has anybody asked, by name, for Linda to stay away? */
  private async unwelcome(u: URL) {
    try {
      const r = await this.ctx!.request.get(`${u.origin}/robots.txt`, { timeout: 2500, maxRedirects: 2 });
      if (!r.ok()) return false;
      let mine = false,
        naming = false;
      for (const l of (await r.text()).slice(0, 40000).split('\n')) {
        const [k, ...rest] = l.replace(/#.*/, '').split(':'),
          v = rest.join(':').trim();
        if (!v && !/^disallow$/i.test(k.trim())) continue;
        if (/^\s*user-agent$/i.test(k)) {
          if (!naming) mine = false;
          naming = true;
          if (/^lindatriedit$/i.test(v)) mine = true;
        } else {
          naming = false;
          if (mine && /^\s*disallow$/i.test(k) && v && (u.pathname + u.search).startsWith(v.replace(/\*.*$/, '')))
            return true;
        }
      }
    } catch {
      /* no rules to read */
    }
    return false;
  }

  /** Typing a new address into the same browser. Used when she goes back to check on something. */
  async go(o: { url: string }): Promise<Opened> {
    const base: Opened = { ok: false, url: o.url, status: 0, ms: { first: 0, paint: 0, ready: 0 }, redirected: false },
      t0 = Date.now();
    if (new URL(o.url).host !== process.env.LINDA_PRACTICE_HOST && !(await publicAddress(new URL(o.url).hostname)))
      return { ...base, problem: 'no-such-place' };
    this.sig = quietSignals();
    this.push({ ev: 'loading', on: true, url: o.url });
    try {
      const r = await this.page.goto(o.url, { waitUntil: 'commit', timeout: 15000 });
      base.status = r?.status() ?? 0;
      base.ms.first = Date.now() - t0;
    } catch (e) {
      this.push({ ev: 'loading', on: false });
      return { ...base, problem: /Timeout/i.test(String(e)) ? 'too-slow' : 'would-not-open' };
    }
    await this.untilPainted(t0, 10000);
    base.ms.paint = Date.now() - t0;
    await this.settle(550, 4500);
    base.ms.ready = Date.now() - t0;
    this.push({ ev: 'loading', on: false });
    return { ...base, ok: base.status < 400, url: this.page.url(), problem: base.status >= 400 ? 'broken' : undefined };
  }

  /** Move to a tab: start watching it and start sending pictures of it. */
  private async sitAt(p: Page) {
    if (this.cdp) await this.cdp.send('Page.stopScreencast').catch(() => {});
    this.page = p;
    if (!this.tabs.includes(p)) this.tabs.push(p);
    const cdp = (this.cdp = await p.context().newCDPSession(p));
    this.world = 0;
    cdp.on('Runtime.executionContextCreated', ({ context: c }) => {
      if (c.name === 'linda' && c.auxData?.frameId === this.frame) this.world = c.id;
    });
    cdp.on('Runtime.executionContextsCleared', () => {
      this.world = 0;
    });
    cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
      if (this.cdp !== cdp) return;
      const now = Date.now(),
        wait = Math.max(0, 230 - (now - this.lastFrame));
      this.lastFrame = now + wait;
      this.push({ ev: 'frame' }, Buffer.from(data, 'base64'));
      setTimeout(() => cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}), wait);
    });
    await cdp.send('Page.enable');
    this.frame = (await cdp.send('Page.getFrameTree')).frameTree.frame.id;
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: EYES, worldName: 'linda' });
    await cdp.send('Runtime.enable');
    p.on('request', (r) => {
      if (COUNTING.test(r.url())) return;
      if (r.isNavigationRequest() && r.frame() === p.mainFrame()) this.sig.navigated = true;
      if (/^(fetch|xhr|document|script)$/.test(r.resourceType())) {
        this.sig.pending.add(r);
        this.sig.asked++;
      }
    });
    const over = (r: Request) => {
      this.sig.pending.delete(r);
    };
    p.on('requestfinished', over);
    p.on('requestfailed', (r) => {
      over(r);
      if (
        !COUNTING.test(r.url()) &&
        /^(fetch|xhr|script|document)$/.test(r.resourceType()) &&
        !/ABORTED/.test(r.failure()?.errorText ?? '')
      )
        this.sig.failed.push(`${r.method()} ${r.url().slice(0, 140)} (${r.failure()?.errorText})`);
    });
    p.on('response', (r) => {
      const q = r.request();
      if (q.isNavigationRequest() && q.frame() === p.mainFrame()) this.sig.status = r.status();
      else if (r.status() >= 400 && /^(fetch|xhr)$/.test(q.resourceType()) && !COUNTING.test(r.url()))
        this.sig.failed.push(`${q.method()} ${r.url().slice(0, 140)} answered ${r.status()}`);
    });
    p.on('download', (d) => {
      this.sig.download = d.suggestedFilename();
      d.cancel().catch(() => {});
    });
    p.on('filechooser', () => {
      this.sig.chooser = true;
    });
    p.on('pageerror', (e) => {
      if (this.sig.errors.length < 5) this.sig.errors.push(String(e.message).split('\n')[0].slice(0, 160));
    });
    p.on('dialog', (d: Dialog) => {
      if (d.type() !== 'beforeunload') this.sig.said = `${d.type()}: ${d.message().slice(0, 200)}`;
      (d.type() === 'beforeunload' || d.type() === 'alert' ? d.accept() : d.dismiss()).catch(() => {});
    });
    p.on('framenavigated', (f) => {
      if (f === p.mainFrame() && this.page === p) this.push({ ev: 'at', url: p.url() });
    });
    p.on('crash', () => this.push({ ev: 'crash' }));
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 52,
      maxWidth: this.view.w,
      maxHeight: this.view.h,
      everyNthFrame: 1,
    });
  }

  // ---- looking ----------------------------------------------------------------
  private async eye<T>(call: string, tries = 3): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        if (!this.world) {
          const w = await this.cdp.send('Page.createIsolatedWorld', { frameId: this.frame, worldName: 'linda' });
          this.world = w.executionContextId;
          await this.cdp.send('Runtime.evaluate', { expression: EYES, contextId: this.world });
        }
        const r = await within(
          12000,
          this.cdp.send('Runtime.evaluate', {
            expression: `__linda.${call}`,
            contextId: this.world,
            returnByValue: true,
            awaitPromise: true,
          }),
          'looking',
        );
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value as T;
      } catch (e) {
        this.world = 0;
        if (i >= tries - 1) throw e;
        await sleep(180);
      }
    }
  }
  look() {
    return this.eye<Look>('look()');
  }
  describe(i: number) {
    return this.eye<ThingRef | null>(`describe(${i | 0})`);
  }
  refind(d: ThingRef) {
    return this.eye<number>(`refind(${JSON.stringify(d)})`);
  }
  reread(words: string) {
    return this.eye<{ found: boolean; hard?: boolean; size?: number; ratio?: number | null; box?: Pressed['box'] }>(
      `reread(${JSON.stringify(words)})`,
    );
  }
  missing(srcs: string[]) {
    return this.eye<{ still: boolean; any?: boolean; box?: Pressed['box'] }>(`missing(${JSON.stringify(srcs)})`);
  }
  fields() {
    return this.eye<Record<string, unknown>>('fields()');
  }
  async photo(quality = 74) {
    return this.page.screenshot({ type: 'jpeg', quality, timeout: 9000, animations: 'allow', caret: 'initial' });
  }
  /** A quick glance: the screen without the bits a person couldn't read. */
  async glance(skip: { x: number; y: number; w: number; h: number }[]) {
    const g = await this.glass();
    return skip.length ? paintOver(g, skip) : g;
  }
  private async glass() {
    return Buffer.from(
      (await this.cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data,
      'base64',
    );
  }

  private async untilPainted(t0: number, max: number) {
    while (Date.now() - t0 < max) {
      const s = await this.eye<{ timing: { fcp: number }; blank: boolean }>('look()', 1).catch(() => null);
      if (s && !s.blank) return true;
      await sleep(150);
    }
    return false;
  }
  private async settle(gap: number, max: number) {
    const t = Date.now();
    await this.page.waitForLoadState('domcontentloaded', { timeout: max }).catch(() => {});
    await this.eye(`quiet(${gap}, ${Math.max(400, max - (Date.now() - t))})`, 2).catch(() => {});
  }

  // ---- doing --------------------------------------------------------------------
  private async moveTo(x: number, y: number) {
    const far = Math.hypot(x - this.mouse.x, y - this.mouse.y),
      ms = Math.round(Math.min(620, 220 + far * 0.55));
    this.push({ ev: 'cursor', x, y, ms });
    const steps = Math.max(4, Math.round(ms / 45)),
      a = this.mouse;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps,
        k = t * t * (3 - 2 * t);
      await this.page.mouse.move(a.x + (x - a.x) * k, a.y + (y - a.y) * k);
      await sleep(ms / steps);
    }
    this.mouse = { x, y };
  }

  async press(i: number): Promise<Pressed> {
    const ref = await this.describe(i);
    const spot = await this.eye<{ x: number; y: number; box: Pressed['box']; coveredBy?: string } | null>(
      `place(${i | 0})`,
    );
    if (!spot || !ref) return { kind: 'gone', ms: 0 };
    if (ref.href && !/^(https?|javascript|about|blob):/i.test(ref.href)) {
      await this.moveTo(spot.x, spot.y);
      return { kind: 'app', ms: 0, ref, box: spot.box, words: ref.href.split(':')[0] };
    }
    await this.moveTo(spot.x, spot.y);
    await sleep(120);
    const a = await this.glass();
    const moving = await this.eye<{ x: number; y: number; w: number; h: number }[]>(`mark(${i | 0})`); // watches quietly for a moment to learn the page's own twitching
    const b = await this.glass(),
      noise = changed(a, b),
      wide = under(noise, this.view, Array.isArray(moving) ? moving : []),
      still = !wide.some(Boolean);
    // Pages move while you reach for them. Look once more before the finger comes down.
    const now = await this.eye<typeof spot>(`place(${i | 0})`).catch(() => null);
    if (!now || (now.coveredBy && !spot.coveredBy)) {
      if (this.last) this.last.cameAt ??= Date.now(); // it may turn out to be the last press answering
      return { kind: 'missed', ms: 0, ref, box: spot.box, coveredBy: now?.coveredBy };
    }
    if (Math.hypot(now.x - spot.x, now.y - spot.y) > 3) await this.moveTo(now.x, now.y);
    Object.assign(spot, now);
    this.sig = quietSignals();
    this.last = {
      sig: this.sig,
      from: this.page.url(),
      t0: Date.now(),
      box: spot.box,
      coveredBy: spot.coveredBy,
      ref,
      b,
      noise,
      wide,
      still,
    };
    this.push({ ev: 'press', x: spot.x, y: spot.y });
    await this.page.mouse.down();
    await sleep(60);
    await this.page.mouse.up();
    return this.watch(2300);
  }

  /** Keep watching whatever she pressed last, without pressing it again. Some buttons hear you and answer much later. */
  async more(ms: number): Promise<Pressed> {
    return this.last ? this.watch(Date.now() - this.last.t0 + ms) : { kind: 'gone', ms: 0 };
  }

  /** What did that press do? "Nothing" is only an answer once the whole time is up. */
  private async watch(most: number): Promise<Pressed> {
    for (;;) {
      const r = await this.lookOut(most);
      if (r.kind !== 'nothing' || (r.since ?? 0) >= most) return r;
      await this.eye('forget()', 1).catch(() => {}); // the page twitched, and it wasn't an answer
    }
  }
  /** Watch until something happens or `most` milliseconds have gone by since the finger came down. */
  private async lookOut(most: number): Promise<Pressed> {
    const { sig, from, t0, box, coveredBy, ref, b, noise, wide, still } = this.last!,
      start = Date.now() - t0;
    let first = 0,
      glimpse = 0,
      peeked = start > 1000 ? 0 : t0;
    let c: Record<string, any> = {};
    while (Date.now() - t0 < Math.max(9500, most + 2000)) {
      await sleep(90);
      if (sig.download || sig.chooser || sig.popup) break;
      if (sig.navigated) break;
      c = await this.eye<Record<string, unknown>>('changes(false)', 1).catch(() => ({ gone: true }));
      if (c.gone) {
        if (sig.navigated) break;
        continue;
      }
      if (c.structural || c.scrolled || c.address || c.copied || c.opened || c.focus || c.ticked || sig.said) {
        first ||= Math.max(1, Date.now() - t0 - (c.ago ?? 0));
        await this.eye('quiet(380, 2600)', 1).catch(() => {});
        if (!sig.pending.size || Date.now() - t0 > 6000) break;
      }
      // Some things change on the glass without the page's code saying much. Check the glass too.
      if (!first && Date.now() - peeked > (c.soft ? 180 : 520)) {
        const g = await this.glass().catch(() => null);
        peeked = Date.now();
        if (g && fresh(changed(b, g), wide, this.view, box) >= 1) {
          glimpse ||= Date.now() - t0;
          // On a page with a clock or a spinner one look can be fooled: a digit gets wider and
          // everything beside it shifts. There she keeps watching for the page's own answer.
          if (still) {
            first = glimpse;
            await this.eye('quiet(300, 1800)', 1).catch(() => {});
            if (!sig.pending.size) break;
          }
        }
      }
      if (Date.now() - t0 > most && !sig.pending.size) break;
    }
    const done = async (kind: PressKind, extra: Partial<Pressed> = {}): Promise<Pressed> => ({
      kind,
      ms: Math.min(first || glimpse || Date.now() - t0, (this.last?.cameAt ?? Infinity) - t0),
      since: Date.now() - t0,
      ref,
      box,
      coveredBy,
      errors: sig.errors,
      failed: sig.failed.slice(0, 4),
      url: this.page.url(),
      ...extra,
    });

    if (sig.download) return done('download', { words: sig.download });
    if (sig.chooser) return done('files');
    if (sig.popup) {
      const p = sig.popup;
      await p.waitForLoadState('domcontentloaded', { timeout: 9000 }).catch(() => {});
      first = Date.now() - t0;
      const keep = this.sig;
      await this.sitAt(p);
      this.sig = keep;
      await this.untilPainted(Date.now(), 5000);
      await this.settle(500, 3500);
      return done('new-tab', { status: sig.status, url: p.url() });
    }
    if (sig.navigated) {
      this.push({ ev: 'loading', on: true });
      await this.page.waitForLoadState('commit' as never, { timeout: 9000 }).catch(() => {});
      await this.untilPainted(Date.now(), 9000);
      first = Date.now() - t0;
      const l = await this.look().catch(() => null);
      if (l?.timing.fcp) first = Math.max(1, Math.min(first, l.born + l.timing.fcp - t0)); // when it really appeared, even if she looked later
      await this.settle(550, 5000);
      this.push({ ev: 'loading', on: false });
      if (this.page.url() !== from || sig.status) return done('new-page', { status: sig.status });
    }
    c = await this.eye<Record<string, unknown>>('changes(true)', 1).catch(() => c);
    // If the page's own code changed too, any new difference counts. If only the glass did, it has to be away from the clocks and spinners.
    const after = changed(b, await this.glass());
    let squares = fresh(after, c.structural ? noise : wide, this.view, box);
    if (squares && !c.structural && !still) {
      const n = await this.eye<{ x: number; y: number; w: number; h: number }[]>('nudged()', 1).catch(() => []);
      if (n.length) squares = fresh(after, under(wide, this.view, n), this.view, box);
    }
    const restless = noise.reduce((n, v) => n + v, 0) / (COLS * ROWS);
    const extra: Partial<Pressed> = {
      squares,
      restless: +restless.toFixed(2),
      added: c.added,
      structural: c.structural,
    };
    if (sig.said) return done('said', { ...extra, words: sig.said });
    if (c.address && turned(from, this.page.url())) return done('new-page', extra);
    if (c.scrolled) return done('scrolled', extra);
    if (c.copied) return done('copied', extra);
    if (squares >= 1 || c.reworded || c.ticked || c.opened || (c.structural && restless > 0.4))
      return done('changed', extra);
    if (c.focus) return done('focused', extra);
    if (c.landed === false) return done('missed', extra); // something slid in the way at the last moment
    // The page's code twitched but the glass did not, or neither did. To a person, that is nothing.
    return done('nothing', extra);
  }

  async write(i: number, text: string) {
    const spot = await this.eye<{ x: number; y: number; box: Pressed['box']; coveredBy?: string } | null>(
      `place(${i | 0})`,
    );
    if (!spot) return { ok: false, value: '' };
    await this.moveTo(spot.x, spot.y);
    this.push({ ev: 'press', x: spot.x, y: spot.y });
    await this.page.mouse.click(spot.x, spot.y);
    await this.page.keyboard.press('ControlOrMeta+A').catch(() => {});
    this.sig = quietSignals();
    await this.page.keyboard.type(text.slice(0, 160), { delay: Math.min(38, 1500 / Math.max(1, text.length)) });
    await sleep(140);
    const value = await this.eye<string>(`el(${i | 0})?.value ?? __linda.el(${i | 0})?.innerText ?? ''`).catch(
      () => '',
    );
    return { ok: value.trim().length > 0, value, box: spot.box };
  }
  async choose(i: number, option: number) {
    const spot = await this.eye<{ x: number; y: number } | null>(`place(${i | 0})`);
    if (!spot) return { ok: false };
    await this.moveTo(spot.x, spot.y);
    const ok = await this.eye<boolean>(
      `el(${i | 0}) && (() => { const e = __linda.el(${i | 0}); e.selectedIndex = ${option | 0}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`,
    ).catch(() => false);
    await sleep(250);
    return { ok };
  }
  async enter() {
    this.sig = quietSignals();
    await this.page.keyboard.press('Enter');
    await sleep(300);
    if (this.sig.navigated) await this.untilPainted(Date.now(), 8000);
    await this.settle(500, 4000);
    return { url: this.page.url(), status: this.sig.status };
  }

  async scroll(dir: 1 | -1) {
    const from = await this.glass(),
      y = (await this.eye<Look>('look()')).scroll.y;
    if (this.mouse.x > this.view.w * 0.9 || this.mouse.y < 90)
      await this.moveTo(this.view.w * 0.55, this.view.h * 0.55);
    for (let i = 0; i < 9; i++) {
      await this.page.mouse.wheel(0, dir * this.view.h * 0.082);
      await sleep(42);
    }
    await sleep(320);
    const now = (await this.eye<Look>('look()')).scroll.y;
    return {
      moved: Math.abs(now - y) > 8 || changed(from, await this.glass()).reduce((n, v) => n + v, 0) > COLS * ROWS * 0.12,
      y: now,
    };
  }

  /** For drawings, maps and games: drag across the middle, and if that does nothing, try the keys. */
  async play() {
    const a = await this.glass();
    await sleep(260);
    const b = await this.glass(),
      noise = changed(a, b),
      { w, h } = this.view;
    await this.moveTo(w * 0.4, h * 0.44);
    this.push({ ev: 'press', x: w * 0.4, y: h * 0.44 });
    await this.page.mouse.down();
    await sleep(70);
    await this.moveTo(w * 0.6, h * 0.66);
    await this.page.mouse.up();
    await sleep(420);
    const dragged = fresh(changed(b, await this.glass()), noise, this.view);
    if (dragged > 1) return { squares: dragged, how: 'dragged' };
    const c = await this.glass();
    for (const k of ['Enter', 'Space', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'Space', 'ArrowLeft']) {
      await this.page.keyboard.down(k);
      await sleep(230);
      await this.page.keyboard.up(k);
      await sleep(80);
    }
    return { squares: fresh(changed(c, await this.glass()), noise, this.view), how: 'keys' };
  }

  /** The website's little badge, so Linda can wear it. Loaded by itself, with none of her cookies. */
  async badge(): Promise<{ png: string; from: string } | null> {
    const from = await this.eye<string>(`badge()`).catch(() => '');
    if (!from) return null;
    const c = await this.browser!.newContext({ viewport: { width: 176, height: 176 }, javaScriptEnabled: false }),
      p = await c.newPage();
    try {
      await p.setContent(
        `<body style="margin:0;background:transparent"><img src="${from.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" style="display:block;width:176px;height:176px;object-fit:contain">`,
        { waitUntil: 'load', timeout: 5000 },
      );
      return {
        png: (await p.screenshot({ type: 'png', omitBackground: true, timeout: 4000 })).toString('base64'),
        from,
      };
    } catch {
      return null;
    } finally {
      await c.close().catch(() => {});
    }
  }

  async back() {
    if (this.tabs.length > 1) {
      const t = this.tabs.pop()!;
      await this.sitAt(this.tabs[this.tabs.length - 1]);
      await t.close().catch(() => {});
      await this.page.bringToFront().catch(() => {});
      this.push({ ev: 'at', url: this.page.url() });
      await sleep(300);
      return { url: this.page.url(), how: 'closed-tab' };
    }
    this.sig = quietSignals();
    await this.page.goBack({ waitUntil: 'commit', timeout: 8000 }).catch(() => {});
    await this.untilPainted(Date.now(), 5000);
    await this.settle(400, 3000);
    return { url: this.page.url(), how: 'back' };
  }
  async wait(ms: number) {
    await sleep(Math.min(ms, 6000));
    return {};
  }

  // ---- packing up ----------------------------------------------------------------
  /** Everything the site left in her browser, so it can know her when she comes back. */
  async storage() {
    return this.ctx!.storageState({ indexedDB: true } as never).catch(() => this.ctx!.storageState());
  }
  traffic() {
    return { bytes: this.gate?.bytes ?? 0, refused: this.gate?.refused ?? [] };
  }
  /** Print or photograph something written at home (never a visited page). */
  async print(o: { html: string; as: 'pdf' | 'jpeg' | 'png'; w?: number; h?: number }) {
    const c = await this.browser!.newContext({
        viewport: { width: o.w ?? 1200, height: o.h ?? 630 },
        javaScriptEnabled: false,
      }),
      p = await c.newPage();
    try {
      await p.setContent(o.html, { waitUntil: 'networkidle', timeout: 12000 }).catch(() => {});
      return o.as === 'pdf'
        ? await p.pdf({ format: 'A4', printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } })
        : await p.screenshot({ type: o.as, quality: o.as === 'jpeg' ? 86 : undefined });
    } finally {
      await c.close();
    }
  }
  async close() {
    await this.browser?.close().catch(() => {});
    this.gate?.close();
    this.browser = undefined;
    return {};
  }
}

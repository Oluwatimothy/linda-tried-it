// One visit: Linda sits down, opens the website, tries to do one ordinary thing,
// and gets up again.
//
// The rule that keeps her honest: code decides what happened, and only then does she
// get to talk about it. Every complaint in her diary is a Happening from this file,
// with a photo, a measurement and a price.
import { judge, words, type Answer, type Question } from './mind.ts';
import { Patience, isComplaint, type Kind, type Mood } from './patience.ts';
import { lines, type Moment } from './bank.ts';
import { aboutHer, asksForProof, cameFor, couldMatter, samePlace } from './safety.ts';
import { Show, sleep } from './show.ts';
import { save, type Gripe, type Site, type Visit } from './store.ts';
import type { Box, Cover, Look, Opened, Pressed, Thing, ThingRef } from '../laptop/types.ts';

/** The laptop, whether it's in the next room or on another Sprite. */
export interface Hands {
  open(o: { url: string; bare?: boolean; storage?: unknown; view?: { w: number; h: number } }): Promise<Opened>;
  go(o: { url: string }): Promise<Opened>;
  look(): Promise<Look>;
  photo(q?: number): Promise<Buffer>;
  glance(skip: Box[]): Promise<Buffer>;
  press(i: number): Promise<Pressed>;
  more(ms: number): Promise<Pressed>;
  describe(i: number): Promise<ThingRef | null>;
  refind(d: ThingRef): Promise<number>;
  write(i: number, text: string): Promise<{ ok: boolean; value: string; box?: Box }>;
  choose(i: number, option: number): Promise<{ ok: boolean }>;
  enter(): Promise<{ url: string; status: number }>;
  play(): Promise<{ squares: number; how: string }>;
  scroll(d: 1 | -1): Promise<{ moved: boolean; y: number }>;
  back(): Promise<{ url: string; how: string }>;
  storage(): Promise<unknown>;
  reread(words: string): Promise<{ found: boolean; hard?: boolean; size?: number; ratio?: number | null; box?: Box }>;
  missing(srcs: string[]): Promise<{ still: boolean; any?: boolean; box?: Box }>;
  badge(): Promise<{ png: string; from: string } | null>;
}

export interface Happening {
  id: string;
  at: number;
  kind: Kind;
  cost: number;
  left: number;
  fact: string;
  page: string;
  photo?: string;
  box?: Box;
  ref?: ThingRef;
  measured?: Record<string, unknown>;
  sure?: number;
  again?: number;
}
/** What became of something that went wrong last time. */
export interface Change {
  gripe: Gripe;
  state: 'fixed' | 'still' | 'gone';
  fact: string;
  now?: string;
  boxNow?: Box;
}
export type Outcome = 'did-it' | 'last-step' | 'enough' | 'left' | 'sign-in' | 'quit' | NonNullable<Opened['problem']>;
interface Say {
  mood?: Mood;
  line?: Moment | string;
  must?: boolean;
}

const yes = (a: Answer | undefined, at = 0.7) => (a?.noul ?? 0) >= at;
/** One box that goes round all of them. */
const around = (b: Box[]): Box => {
  const x = Math.min(...b.map((v) => v.x)),
    y = Math.min(...b.map((v) => v.y));
  return { x, y, w: Math.max(...b.map((v) => v.x + v.w)) - x, h: Math.max(...b.map((v) => v.y + v.h)) - y };
};
const pct = (n: number) => Math.round(n * 100);
export const secs = (ms: number) => Math.max(0.1, ms / 1000).toFixed(1);
export const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60
    ? `${s} seconds`
    : `${Math.floor(s / 60)} minute${s >= 120 ? 's' : ''}${s % 60 ? ` ${s % 60} seconds` : ''}`;
};
export const short = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
/** The website's own words, tidy enough to read out: no close button at the front, and never cut in the middle of a word. */
export const quote = (s: string, n = 90) => {
  const t = s.replace(/^\s*(?:[×✕✖⨯xX]|close|dismiss)\s+(?=\S)/i, '').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n),
    end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > n * 0.4 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
};
export const pathOf = (u: string) => {
  try {
    const x = new URL(u);
    return x.host + x.pathname.replace(/\/$/, '') + (/^#!?\//.test(x.hash) ? x.hash : '');
  } catch {
    return u;
  }
};
/** The same address, the way you'd say it to somebody. */
export const spoken = (u: string) => short(pathOf(u).replace(/^.*\/plantsitter\/plantsitter-\w+/, 'plantsitter'), 48);

export class Trip {
  readonly line = lines();
  readonly happened: Happening[] = [];
  readonly facts: string[] = [];
  want = '';
  guess = '';
  really = '';
  steps = 0;
  outcome: Outcome = 'enough';
  /** She never got through the door. */
  shut = false;
  status = 0;
  pressed = 0;
  startUrl = '';
  firstPress: { name: string; p: number; box: Box }[] = [];
  notes: Record<string, unknown> = {};
  private tried = new Set<string>();
  private waited = new Set<string>();
  private met = new Set<string>();
  trail: string[] = [];
  readonly seen: string[] = [];
  private lastPress: { name: string; kind: string } | null = null;
  readonly spoken: string[] = [];
  firstWant = '';
  errand = '';
  private typed: { name: string; text: string; page: string; el: ThingRef | null } | null = null;
  private wrote: { name: string; text: string }[] = [];
  private sent: { name: string; text: string }[] = [];
  private scrolls = 0;
  private wants = 1;
  private stuck = 0;
  private plays = 0;
  private busy = false;
  private doors = 0;
  private peering = false;
  private lines = { page: '', seen: new Set<string>() }; // what she has read on this page so far
  old: Gripe[] = [];
  readonly changes: Change[] = [];
  readonly t0 = Date.now();
  opened = 0;
  readonly site: Site;
  readonly visit: Visit;
  readonly desk: Hands;
  readonly show: Show;
  readonly P: Patience;
  constructor(site: Site, visit: Visit, desk: Hands, show: Show, P: Patience) {
    this.site = site;
    this.visit = visit;
    this.desk = desk;
    this.show = show;
    this.P = P;
  }

  get clock() {
    return Date.now() - (this.opened || this.t0);
  }
  get ours() {
    return !!this.site.ours;
  }
  fact(s: string) {
    this.facts.push(`${clock(this.clock)} in: ${s}`);
  }
  log(text: string) {
    this.show.send({ ev: 'log', text });
  }
  say(line: string, mood: Mood = this.P.mood, keep = false, ifQuiet = false) {
    if (ifQuiet && this.show.behind) return Promise.resolve();
    this.spoken.push(line);
    return this.show.say(line, mood, { keep });
  }
  sayMoment(m: Moment, mood?: Mood) {
    return this.say(this.line(m), mood ?? this.P.mood, true);
  }

  /** Something measurable happened. Charge for it, write it down, and let her react. */
  happen(
    kind: Kind,
    fact: string,
    o: {
      n?: number;
      photo?: Buffer;
      box?: Box;
      ref?: ThingRef | null;
      measured?: Record<string, unknown>;
      sure?: number;
      page?: string;
      key?: string;
    } & Say = {},
  ): Happening | null {
    const key = `${kind}|${o.key ?? o.ref?.name ?? o.page ?? ''}`;
    if (
      this.met.has(key) ||
      this.grumbledAt.has(`${kind}|${ANYWHERE.has(kind) ? '' : pathOf(o.page ?? this.trail.at(-1) ?? this.site.url)}`)
    )
      return null;
    this.met.add(key);
    const before = this.old.find(
      (g) =>
        g.kind === kind &&
        (g.ref
          ? g.ref.name === o.ref?.name
          : ANYWHERE.has(kind) || pathOf(g.page) === pathOf(o.page ?? this.trail.at(-1) ?? this.site.url)),
    );
    if (before) return this.still(before, fact, o);
    const paid = this.P.take(kind, o.n),
      id = `e${this.happened.length + 1}`;
    const h: Happening = {
      id,
      at: this.clock,
      kind,
      cost: paid.by,
      left: paid.now,
      fact,
      page: o.page ?? this.trail.at(-1) ?? this.site.url,
      box: o.box,
      ref: o.ref ?? undefined,
      measured: o.measured,
      sure: o.sure,
    };
    if (o.photo) h.photo = save(this.visit.id, `${id}.jpg`, o.photo);
    this.happened.push(h);
    this.fact(`[${id}] ${fact}${paid.by < 0 ? ` That cost ${-paid.by} patience.` : ''}`);
    this.show.send({ ev: 'patience', now: paid.now, by: paid.by, says: paid.says, kind, box: o.box });
    if (o.line) {
      const known = lineIsMoment(o.line);
      void this.say(
        known ? this.line(o.line as Moment) : (o.line as string),
        o.mood ?? (paid.by > 0 ? 'pleased' : this.P.mood),
        known,
        !(o.must ?? MUST.has(kind)),
      );
    }
    return h;
  }

  private grumbled = 0;
  private grumbledAt = new Set<string>();
  /** She told them about this last time, and here it is again. */
  still(g: Gripe, fact: string, o: { photo?: Buffer; box?: Box; line?: Moment | string } = {}) {
    this.old = this.old.filter((x) => x !== g);
    const h = this.happen('still-there', `${fact} You told them about this last time.`, {
      n: g.cost,
      photo: o.photo,
      box: o.box,
      page: g.page,
      key: `g${g.id}`,
      ref: g.ref,
      line: g.cost >= 10 || !this.grumbled++ ? 'still-there' : undefined,
      mood: 'unimpressed',
    });
    if (NOTICED.has(g.kind)) this.grumbledAt.add(`${g.kind}|${ANYWHERE.has(g.kind) ? '' : pathOf(g.page)}`); // once a visit is plenty
    this.changes.push({ gripe: g, state: 'still', fact, now: h?.photo, boxNow: o.box });
    return h;
  }
  /** She tried it again and it works, or it isn't there any more. */
  closed(g: Gripe, state: 'fixed' | 'gone', fact: string, o: { photo?: Buffer; box?: Box; aloud?: boolean } = {}) {
    this.old = this.old.filter((x) => x !== g);
    const now = o.photo ? save(this.visit.id, `g${g.id}.jpg`, o.photo) : undefined;
    if (state === 'fixed')
      this.happen('fixed', fact, {
        key: `g${g.id}`,
        page: g.page,
        line: o.aloud ? 'fixed' : undefined,
        mood: 'delighted',
      });
    else this.fact(fact);
    this.changes.push({ gripe: g, state, fact, now, boxNow: o.box });
  }

  // ---- arriving --------------------------------------------------------------------
  /** Somebody typed the address without saying http or https. */
  bare = false;
  async arrive(url: string, hello: Moment = 'start'): Promise<Opened> {
    this.show.send({ ev: 'phase', phase: 'opening', url });
    void this.sayMoment(hello, 'curious');
    const nags = [4500, 9500, 14500].map((ms) =>
      setTimeout(() => void this.sayMoment('waiting', ms > 9000 ? 'unimpressed' : 'unsure'), ms),
    );
    this.opened = Date.now();
    const o = await this.desk
      .open({ url, bare: this.bare, storage: this.site.storage ?? undefined })
      .finally(() => nags.forEach(clearTimeout));
    this.startUrl = o.url;
    this.trail.push(o.url);
    this.log(
      o.ok
        ? `Opened ${this.ours ? this.site.name || this.site.host : new URL(o.url).host}`
        : `Tried to open ${new URL(url).host}`,
    );
    if (o.ok) this.fact(`The page opened. First thing on the screen after ${secs(o.ms.paint)} seconds.`);
    return o;
  }

  /** The five-second look. All she has is the picture, so this is a true first impression. */
  async firstLook(o: Opened, reminded = '') {
    this.show.send({ ev: 'phase', phase: 'looking' });
    const look = await this.letItLoad(await this.desk.look(), true),
      photo = await this.desk.photo();
    save(this.visit.id, 'first.jpg', photo);
    if (o.ms.paint > 3000 && !this.happened.some((h) => h.kind === 'slow'))
      this.happen('slow', `It took ${secs(o.ms.paint)} seconds before there was anything to see.`, {
        n: o.ms.paint / 1000,
        measured: { seconds: +secs(o.ms.paint) },
        photo,
      });
    // Five seconds isn't long enough to find words in pale grey ten-point, so she doesn't get to see those.
    const glance = await this.desk.glance(look.hardToRead.map((h) => h.box));
    const [a, w] = await Promise.all([
      judge(
        'An ordinary person has just opened this website for the first time. This is their screen.',
        [glance],
        FIRST,
      ),
      words<{ it_is: string; want: string; line: string }>(
        `You have just opened this for the first time. You have had five seconds to look at it. This picture is all you know.${this.errand ? `\nYou came because you want to ${this.errand}.` : ''}${reminded ? `\nSomewhere you've been before that it reminds you of: ${reminded}. Only bring it up if it's truly alike.` : ''}`,
        [glance],
        FIRST_WORDS,
        { ms: 9500, tries: 2, must: true }, // everything after this hangs on it
      ),
    ]);
    this.notes.speechless = !w; // nobody to put it into words, so what follows is only her rules
    this.guess = w?.it_is ?? short(look.about || look.heading || look.title, 90);
    this.want = this.errand || (w?.want ?? 'see what this is for and try it').replace(/\.$/, '');
    this.really = look.about || look.heading || look.title;
    this.fact(`After five seconds you thought it was: "${this.guess}". You decided to try to: ${this.want}.`);
    if (look.about) this.fact(`What the website says about itself: "${short(look.about, 200)}"`);
    this.show.send({ ev: 'guess', guess: this.guess, want: this.want });
    void this.say(w?.line ?? this.line('start'), yes(a.clear, 0.6) ? 'curious' : 'unsure');
    this.notes.clear = a.clear?.noul;
    this.notes.busy = a.busy?.score;
    // "I couldn't tell what it was" only counts if she really did get it wrong.
    if (a.clear && a.clear.noul! < 0.5 && w) {
      const r = await judge(
        `After five seconds on a website, somebody was asked what it is for.\nThey said: "${w.it_is}"\n\nWhat the website says about itself: "${short(look.about || look.title, 300)}"\nWords on its first page:\n${look.words.slice(0, 1100)}`,
        [],
        {
          right: {
            type: 'noul',
            instructions: 'Did they get the gist of what the website offers people?',
            criteria: {
              true_description: 'Yes, roughly right, even if the wording is simple or misses details.',
              false_description: 'No. They got it wrong, were too vague to be of use, or said they could not tell.',
            },
          },
        },
      );
      this.notes.right = r.right?.noul;
      if (r.right && r.right.noul! < 0.5)
        this.happen(
          'foggy',
          `After five seconds you thought it was "${short(this.guess, 90)}", and that isn't it. The biggest words on the page were "${short(look.heading || look.title, 110)}".`,
          { photo, sure: 1 - r.right.noul!, measured: { 'her guess': this.guess, 'biggest words': look.heading } },
        );
    }
    await this.notice(look, photo);
    if (yes(a.signin, 0.85) && look.things.filter((t) => t.view).length < 14) {
      this.happen('nosy', 'The very first thing it wanted was an account. There was nothing to look at without one.', {
        photo,
        sure: a.signin!.noul,
        line: 'sign-in',
      });
      this.outcome = 'sign-in';
      return false;
    }
    return true;
  }

  /** Plenty of websites open at once and then go and fetch what's on them. A person gives that a moment. So does she, and she counts. */
  async holdOn(look: Look, most = 9000) {
    const t = Date.now();
    let said = false;
    while (look.loading !== undefined && Date.now() - t < most) {
      if (!said && Date.now() - t > 2600) {
        said = true;
        void this.sayMoment('waiting', 'unsure');
      }
      await sleep(350);
      look = await this.desk.look();
    }
    return { look, waited: Date.now() - t, came: look.loading === undefined };
  }
  private async letItLoad(look: Look, justOpened = false): Promise<Look> {
    const at = pathOf(look.url),
      says = look.loading;
    if (says === undefined || this.waited.has(at)) return look;
    this.waited.add(at);
    const { look: now, waited, came } = await this.holdOn(look),
      total = justOpened ? now.age : waited,
      what = says ? `it said "${short(says, 50)}"` : 'there were only grey bars where the words should be';
    if (total > 3000)
      this.happen(
        'slow',
        came
          ? `The page opened, but ${what} for the first ${secs(total)} seconds.`
          : `The page opened, but after ${secs(total)} seconds ${says ? `part of it still said "${short(says, 50)}"` : what}.`,
        {
          n: total / 1000,
          key: 'loading',
          page: look.url,
          photo: await this.desk.photo(),
          measured: { seconds: +secs(total), says: says || 'grey bars, no words' },
        },
      );
    else if (waited > 800) this.fact(`It took ${secs(total)} seconds to fetch what was on the page.`);
    return now;
  }

  /** Halfway round, a page wants proof that she isn't a robot. She is one, so she says so and goes home. It costs the website nothing. */
  private async askedForProof(photo: Buffer) {
    this.fact("Then it asked you to prove you're not a robot. You are one, so you left it alone and went home.");
    this.log('Asked if she’s a robot. She is');
    save(this.visit.id, 'last.jpg', photo);
    this.outcome = 'robot-wall';
    await this.sayMoment('robot-wall', 'unsure');
  }

  /** Things nobody asked for. Checked on every page, charged for once. */
  async notice(look: Look, photo: Buffer) {
    for (const c of look.inTheWay) {
      const key = coverKey(c),
        box = c.box,
        share = pct(c.share);
      if (c.kind === 'cookies' && c.share >= 0.05)
        this.happen('cookies', `A cookie box was sitting on ${share}% of the page before you'd read anything.`, {
          n: c.share,
          photo,
          box,
          key: 'cookies',
          measured: { covers: `${share}%` },
          line: this.clock > 2500 && Math.random() < 0.6 ? 'cookies' : undefined,
        });
      else if (c.kind === 'popup' && c.share > 0.12)
        this.happen(
          'popup',
          `Something popped up over ${share}% of the page without being asked: "${quote(c.words, 90)}".`,
          {
            photo,
            box,
            key,
            page: look.url,
            measured: { covers: `${share}%`, says: short(c.words, 160), after: `${secs(look.age)}s` },
            line: 'popup',
            mood: 'startled',
            sure: 0.95,
          },
        );
    }
    for (const q of look.asked)
      if (!q.touched)
        this.happen(
          'pestered',
          `It asked for ${q.what === 'location' ? 'your location' : 'permission to send you notifications'} ${secs(q.at)} seconds after you arrived.`,
          {
            photo,
            key: q.what,
            measured: { what: q.what, after: `${secs(q.at)}s` },
            line: 'pestered',
            mood: 'startled',
          },
        );
    if (look.sound)
      this.happen('noise', 'It started playing sound by itself.', {
        photo,
        line: 'noise',
        mood: 'startled',
        measured: look.sound,
      });
    if (look.timing.jolt && look.timing.cls > 0.2)
      this.happen('jumpy', 'The page moved about while you were trying to read it.', {
        photo,
        measured: { shift: look.timing.cls },
        key: 'jumpy',
      });
    if (look.sideways)
      this.happen('sideways', 'The page slides about sideways because something on it is too wide.', {
        photo,
        key: 'sideways',
      });
    if (look.brokenPictures.length) {
      const b = look.brokenPictures[0];
      this.happen(
        'pictures',
        `${look.brokenPictures.length === 1 ? 'A picture' : `${look.brokenPictures.length} pictures`} on the page didn't turn up.`,
        {
          photo,
          box: b.box,
          key: 'pictures',
          measured: { missing: look.brokenPictures.map((x) => short(x.src, 120)) },
          line: Math.random() < 0.5 ? 'pictures' : undefined,
        },
      );
    }
    const h = look.hardToRead.find((x) => !x.legal);
    if (h)
      this.happen(
        'squint',
        `Some of the words were ${h.pale ? 'too pale' : 'too small'} to read comfortably: "${short(h.words, 70)}".`,
        {
          photo,
          box: h.box,
          key: 'squint',
          measured: { size: `${h.size}px`, contrast: h.ratio ? `${h.ratio} to 1` : undefined },
          line: Math.random() < 0.6 ? 'squint' : undefined,
        },
      );
  }

  /** Something is lying over the page. Say so, if that's fair, then get rid of it in the way that shares least about her. */
  async clearTheWay() {
    for (let n = 0; n < 2; n++) {
      const look = await this.desk.look(),
        c = look.inTheWay.find((x) => x.kind === 'popup' || x.kind === 'cookies');
      if (!c) return;
      await this.notice(look, await this.desk.photo());
      const ways = c.holds.map((i) => look.things[i]).filter((t) => t?.view && t.kind !== 'box'),
        out =
          ways.find((t) =>
            /^\W*(×|x|✕|close|dismiss|no,? thank(s| you)|not now|reject|decline|skip|later|maybe later)\b|^[×✕x]$/i.test(
              t.name.trim(),
            ),
          ) ??
          ways.find((t) =>
            /close|reject|decline|necessary|essential|no thanks|not now|dismiss|later|got it/i.test(t.name),
          ) ??
          ways.at(-1);
      if (!out) return;
      this.log(`Pressed "${short(out.name, 40)}"`);
      await this.desk.press(out.i);
    }
  }
  /** On a second visit: whatever she only ever meets in passing, and didn't meet this time on the same page, has gone. */
  settleUp() {
    const been = new Set([this.startUrl, ...this.seen].map(pathOf));
    for (const g of [...this.old])
      if (PASSING.has(g.kind) && been.has(pathOf(g.page)))
        this.closed(g, 'gone', `This time, on the same page, it didn't happen: ${g.title || g.fact}`);
  }

  /** She never got through the door. None of it is held against her, and she won't pick a lock. */
  async shutOut(problem: NonNullable<Opened['problem']>, status: number) {
    this.outcome = problem;
    this.shut = true;
    this.status = status;
    const photo = ['robot-wall', 'locked', 'broken'].includes(problem)
      ? await this.desk.photo().catch(() => null)
      : null;
    if (photo) save(this.visit.id, 'first.jpg', photo);
    if (problem === 'broken')
      this.happen('broke', `The front page answered with error ${status}.`, {
        photo: photo ?? undefined,
        measured: { address: this.site.url, status },
        line: 'broke',
      });
    else if (problem === 'too-slow')
      this.happen('slow', 'You waited more than twenty seconds and the page never came.', {
        n: 22,
        line: 'too-slow',
        measured: { seconds: 22 },
      });
    else if (problem === 'robot-wall' || problem === 'no-such-place') void this.sayMoment(problem, 'unsure');
    else void this.sayMoment('would-not-open', 'unsure');
    this.fact(
      {
        'robot-wall': 'There was a page in front of it checking for robots.',
        locked: 'It wanted a password at the door.',
        'not-safe': 'The browser warned that its safety certificate is wrong.',
        'would-not-open': 'It would not open.',
        'no-such-place': 'There is nothing at that address.',
        download: 'It gave you a file instead of a page.',
        'too-slow': 'It never opened.',
        broken: 'It opened on an error.',
        'not-welcome': 'Its robots.txt asks Linda by name to stay out.',
      }[problem],
    );
  }

  // ---- using it ---------------------------------------------------------------------
  /** Keep going until she has what she wants, runs out of patience, or runs out of time. */
  async use(maxSteps?: number, maxMs?: number) {
    await this.goOn(maxSteps, maxMs);
    if (this.wants > 1 && this.outcome !== 'did-it') {
      // the first errand still counts, even if the next one came to nothing
      if (this.outcome === 'left') return;
      this.fact(`You didn't manage to ${this.want}, but you had already got what you came for.`);
      this.want = this.firstWant;
      this.outcome = 'did-it';
    }
  }
  private async goOn(maxSteps = 10, maxMs = 95000) {
    this.show.send({ ev: 'phase', phase: 'using' });
    for (; this.steps < maxSteps && this.clock < maxMs && !this.P.gone; this.steps++) {
      let look = await this.letItLoad(await this.desk.look());
      const photo = await this.desk.photo();
      if (look.wall) return void (await this.askedForProof(photo));
      if (look.blank && !look.canvas) {
        await sleep(1200);
        look = await this.desk.look();
        if (look.blank) {
          this.happen('blank', 'The page was completely empty.', {
            photo,
            page: look.url,
            line: 'blank',
            measured: { address: look.url },
          });
          if (this.trail.length < 2) break;
          await this.goBack();
          continue;
        }
      }
      this.seen.push(look.url);
      const told = this.told(look);
      const had = this.happened.length;
      if (this.steps) await this.notice(look, photo);
      if (this.P.gone) break;
      // Nobody notices ten-point pale grey until they've run out of better ideas. Neither does she.
      const peer = this.peering || !look.hardToRead.length,
        shown = peer ? photo : await this.desk.glance(look.hardToRead.map((h) => h.box));
      const { options, by } = this.options(look, peer),
        last = this.lastPress;
      const context = `Linda is an ordinary person using this website for the first time. She wants to: ${this.want}.\n${last ? `She has just pressed "${last.name}", and this is what she got.` : 'She has just arrived.'}\nHer screen right now is in the picture.${look.complaints.length ? `\nThe page is telling her: ${look.complaints.join(' / ')}` : ''}`;
      const ask: Record<string, Question> = {
        next: {
          type: 'choice',
          instructions: `What would she do next, to ${this.want}? If a box is lying over the page, she gets rid of that first, in the way that shares least about her.`,
          criteria: options,
        },
        got_it: {
          type: 'noul',
          instructions: `Does this screen already give her what she wanted: to ${this.want}?`,
          criteria: {
            true_description: 'Yes, it is on this screen now, not just a link or a button that leads to it.',
            false_description: 'Not yet. She would have to press, type or scroll more.',
          },
        },
        trouble: {
          type: 'noul',
          instructions:
            'Is this page showing an error, a "not found" message, or something that clearly failed to load?',
        },
        nosy: {
          type: 'noul',
          instructions:
            'Is the page asking for her email, phone number, card or an account before it lets her see or do the thing?',
        },
        account: {
          type: 'noul',
          instructions: 'Is the main thing on this page a form for signing in, signing up or creating an account?',
        },
        ...(last
          ? {
              promised: {
                type: 'noul',
                instructions: `She pressed "${last.name}". Is this the sort of thing those words promised?`,
              } as Question,
            }
          : {}),
      };
      if (Object.keys(options).length < 2) delete ask.next; // nothing left to press, so there's nothing to choose between
      const reaction = last || this.steps ? this.react(photo, look.words) : null;
      const a = await judge(context, [shown], ask);

      const cross = look.complaints.find((c) => c.length > 6),
        filling = look.things.some((t) => t.kind === 'box' && t.view);
      if (last && cross && filling)
        this.happen('told-off', `After you pressed "${short(last.name)}" it told you off: "${short(cross, 110)}".`, {
          photo,
          box: look.crossAt ?? undefined,
          key: cross.slice(0, 40),
          measured: { says: cross },
          line: 'told-off',
        });
      else if (yes(a.trouble, 0.88) && last)
        this.happen(
          'broke',
          `After pressing "${short(last.name)}" the page showed an error.${look.complaints[0] ? ` It said "${short(look.complaints[0], 100)}".` : ''}`,
          {
            photo,
            key: `t${look.url}`,
            page: look.url,
            measured: { address: look.url, says: look.complaints[0] },
            sure: a.trouble!.noul,
            line: 'broke',
          },
        );
      // It sent her back to the same boxes, and every one of them is empty again.
      const gone = this.sent.map((w) =>
        look.things.find((t) => t.kind === 'box' && t.view && t.name === w.name && !t.value),
      );
      if (last && cross && gone.length && gone.every(Boolean))
        this.happen(
          'ate-it',
          `It threw away what you'd typed. ${gone.length === 1 ? 'The box was' : `All ${gone.length} boxes were`} empty again: ${gone.map((t) => t!.name).join(', ')}.`,
          {
            photo,
            box: around(gone.map((t) => t!.box)),
            key: look.url,
            page: look.url,
            measured: { says: cross, boxes: gone.map((t) => t!.name) },
            line: 'ate-it',
          },
        );
      this.sent = [];
      const form = look.things.filter((t) => t.kind === 'box' && t.view),
        door = !this.ours && form.length > 0 && (yes(a.account, 0.8) || (look.password && yes(a.account, 0.5)));
      if (
        yes(a.nosy, 0.86) &&
        form.length &&
        this.wants < 2 &&
        !look.inTheWay.some((c) => c.kind === 'popup' || form.every((f) => c.holds.includes(f.i)))
      ) {
        // only fair if she still hasn't got what she came for
        const phone = form.find((t) => /phone|mobile|tel/i.test(`${t.name} ${t.type}`));
        this.happen(
          'nosy',
          `It wanted your details before showing you anything: ${form
            .slice(0, 5)
            .map((t) => t.name)
            .join(', ')}.${phone ? ' That includes your phone number.' : ''}`,
          {
            photo,
            box: form[0].box,
            key: 'nosy',
            sure: a.nosy!.noul,
            measured: { boxes: form.length, asks: form.slice(0, 6).map((t) => t.name) },
            line: 'nosy',
          },
        );
      }
      if (door) {
        // she doesn't open accounts on somebody else's website
        this.fact('It wanted you to make an account or sign in, so you stopped there.');
        if (this.P.gone) break;
        if (this.wants > 1) {
          void this.sayMoment('enough', 'pleased');
          this.outcome = 'enough';
          return;
        }
        void this.sayMoment('sign-in', this.P.mood);
        if (this.doors++ || this.trail.length < 2) {
          this.outcome = 'sign-in';
          return;
        }
        await this.goBack();
        continue;
      }
      // "That's not what the button said" is only fair if nothing else explains what she got.
      const excused =
        !last ||
        last.kind === 'cover' ||
        this.happened.length > had ||
        look.inTheWay.some((c) => c.kind === 'popup' || c.kind === 'cookies');
      if (!excused && a.promised && a.promised.noul! < 0.15)
        this.happen('not-that', `You pressed "${short(last!.name)}" and got something else.`, {
          photo,
          key: last!.name,
          sure: 1 - a.promised.noul!,
          line: 'not-that',
        });
      if (this.P.gone) break;
      const line = await reaction;
      if (line) void this.say(line.line, line.mood);

      if ((yes(a.got_it, 0.8) && (last || this.scrolls || this.typed || this.busy)) || (await told)) {
        this.fact(`You got what you came for: ${this.want}.`);
        if (this.wants < 3 && this.steps < 6 && this.clock < 42000 && this.P.now > 45 && (await this.wantMore(photo))) {
          this.lastPress = null;
          this.scrolls = 0;
          continue;
        }
        this.happen('did-it', `You managed to ${this.want}.`, { photo, line: 'did-it', mood: 'delighted' });
        this.outcome = 'did-it';
        return;
      }
      // What she's torn between is worth knowing: two strong answers means two buttons are fighting.
      const ranked = Object.entries(a.next?.probabilities ?? {})
        .filter(([k]) => options[k])
        .sort((x, y) => y[1] - x[1]);
      if (!ranked.length)
        ranked.push(
          ...Object.keys(options)
            .filter((k) => k !== 'stop')
            .map((k) => [k, 0.1] as [string, number]),
        );
      if (!ranked.length) ranked.push(['stop', 1]);
      const seen = ranked
        .slice(0, 3)
        .filter(([k, p]) => by.has(k) && p >= 0.1)
        .map(([k, p]) => ({ name: by.get(k)!.name, p: +p.toFixed(2), box: by.get(k)!.box }));
      if (seen.length) this.show.send({ ev: 'torn', between: seen });
      if (
        !this.firstPress.length &&
        seen.length &&
        !look.inTheWay.some((c) => by.has(ranked[0][0]) && c.holds.includes(by.get(ranked[0][0])!.i))
      ) {
        this.firstPress = seen;
        save(this.visit.id, 'press.jpg', photo);
      }
      await this.show.breathe(0.55);
      const over = await this.act(ranked[0][0], by.get(ranked[0][0]), look, photo);
      if (over) return;
    }
    if (this.P.gone) {
      this.outcome = 'left';
      return;
    }
    this.outcome = 'enough';
  }

  /** The choices on this screen, in words, for judgement to weigh up. */
  private options(look: Look, peer: boolean) {
    const faint = (t: Thing) =>
      !peer &&
      (t.size < 10.5 ||
        look.hardToRead.some(
          (h) =>
            t.box.x < h.box.x + h.box.w &&
            t.box.x + t.box.w > h.box.x &&
            t.box.y < h.box.y + h.box.h &&
            t.box.y + t.box.h > h.box.y,
        ));
    const options: Record<string, string> = {},
      by = new Map<string, Thing>(),
      here = pathOf(look.url);
    const cover = look.inTheWay.find((c) => c.kind !== 'bar' || c.share > 0.2);
    const weight = (t: Thing) =>
      (cover?.holds.includes(t.i) ? 1000 : 0) +
      (t.loud ? 30 : 0) +
      (t.kind === 'box' ? 25 : 0) +
      Math.min(40, t.size) -
      t.box.y / 60;
    look.things
      .filter(
        (t) =>
          t.view &&
          !t.covered &&
          t.name &&
          !faint(t) &&
          !asksForProof(t.name) &&
          !this.tried.has(`${here}|${t.name}|${t.kind}`),
      )
      .sort((a, b) => weight(b) - weight(a))
      .slice(0, 38)
      .sort((a, b) => a.i - b.i)
      .forEach((t) => {
        const k = 'e' + String(t.i).padStart(3, '0'),
          on = cover?.holds.includes(t.i)
            ? `, on the ${cover.kind === 'cookies' ? 'cookie box' : 'box lying over the page'}`
            : '';
        const away =
          t.href && /^https?:/.test(t.href) && !this.stillThere(t.href)
            ? `, which leads to another website (${new URL(t.href).host})`
            : '';
        options[k] =
          t.kind === 'box'
            ? `Type something in the box "${t.name}"${t.value ? ` (it already says "${short(t.value, 24)}")` : ''}`
            : t.kind === 'list'
              ? `Choose from the list "${short(t.name, 40)}"`
              : t.kind === 'tick'
                ? `Tick "${t.name}"${t.checked ? ' (already ticked)' : ''}`
                : `Press "${t.name}"${t.off ? ' (it is greyed out)' : ''}${on}${away}`;
        by.set(k, t);
      });
    if (this.typed && this.typed.page === here)
      options.enter = `Press Enter, to send what she typed in "${this.typed.name}"`;
    if (look.canvas && !this.tried.has(`${here}|play`))
      options.play =
        'Have a go at the big blank area, drawing, map or game in the middle: drag across it and see what happens';
    if (look.scroll.y < look.scroll.max - 24 && !cover)
      options.scroll = 'Scroll down, because what she needs is further down this page';
    if (this.trail.length > 1 && this.lastPress && !cover) options.back = 'Go back to the page before';
    options.stop = 'Stop. Nothing on this page helps her any further';
    return { options, by };
  }

  /**
   * One dry remark about what just happened. She's told what was measured and nothing
   * else, and before the line leaves her mouth it's held up against the screen and the
   * facts. If it isn't so, she keeps it to herself.
   */
  private async react(photo: Buffer, onScreen: string) {
    if (this.show.behind) return null;
    const facts = this.facts.slice(-4).join('\n'),
      said = this.spoken.slice(-7);
    const v = await words<{ line: string; mood: Mood }>(
      `You are on ${this.ours ? this.site.name : this.site.host}. You want to ${this.want}.\nWhat has happened so far, all of it true:\n${facts}\nYour patience is ${this.P.now} out of 100, so you feel ${this.P.mood}.\nYou already said: ${said.map((s) => `"${s}"`).join(' ')}\nThe picture is your screen now. Mutter one line about something particular you can see on it, or about what just happened. Pick a detail nobody else would mention. Don't say what you'll press next. Don't repeat a comparison, a subject or an opening you've already used.`,
      [photo],
      {
        type: 'object',
        properties: {
          line: { type: 'string', description: 'At most 15 words.' },
          mood: { type: 'string', enum: ['curious', 'pleased', 'amused', 'unsure', 'unimpressed', 'fed-up'] },
        },
        required: ['line', 'mood'],
      },
      {
        ms: 3400,
        check: (x) =>
          typeof x.line === 'string' &&
          x.line.length > 3 &&
          x.line.length < 140 &&
          honest(x.line, `${this.facts.join(' ')} ${onScreen}`)
            ? ''
            : 'it has to be one short line, and true',
      },
    );
    if (!v) return null;
    const a = await judge(
      `Linda is looking at the screen in the picture. What has happened so far:\n${facts}\n\nShe is about to say: "${v.line}"`,
      [photo],
      {
        so: {
          type: 'noul',
          instructions:
            'Leaving aside jokes, comparisons and opinions, does everything her line says about the website agree with the picture and with what has happened?',
          criteria: {
            true_description: 'Yes. Anything it states as a fact is visible or did happen.',
            false_description:
              'No. It says something appeared, worked, failed, took long or is written there when that is not so.',
          },
        },
        again: {
          type: 'noul',
          instructions: `Is her line much the same joke or remark as one of these? ${said.map((s) => `"${s}"`).join(' ')}`,
        },
      },
      2600,
    );
    if ((a.so?.noul ?? 0) < 0.55 || (a.again?.noul ?? 0) > 0.6) {
      this.swallowed.push(v.line);
      return null;
    }
    return { ...v, line: this.lessHon(v.line) };
  }
  readonly swallowed: string[] = [];
  /** She says "hon" now and then. Models like it a great deal more than she does. */
  private lessHon(line: string) {
    return this.spoken.slice(-5).some((s) => /\bhon\b/i.test(s))
      ? line
          .replace(/,?\s*\bhon\b(?=[.,!?]|$)/gi, '')
          .replace(/^\s*hon,\s*/i, '')
          .replace(/^\w/, (c) => c.toUpperCase())
      : line;
  }

  /**
   * She reads down a page a screen at a time, so what she came to find out can be behind her
   * by the time she's looking at the prices. It isn't fair to say she never found it.
   */
  private async told(look: Look): Promise<boolean> {
    const page = pathOf(look.url);
    if (this.lines.page !== page) this.lines = { page, seen: new Set() };
    for (const l of look.words.split('\n')) this.lines.seen.add(l);
    if (
      !this.scrolls ||
      !/^(read|find out|learn|see|know|look|check|understand|work out|figure out|hear|discover)\b/i.test(this.want)
    )
      return false;
    const a = await judge(
      `An ordinary person opened a page on a website because they wanted to: ${this.want}.\nThis is everything they have read on it so far:\n${[...this.lines.seen].join('\n').slice(-6000)}`,
      [],
      {
        told: {
          type: 'noul',
          instructions: 'Has the page already told them what they wanted to know?',
          criteria: {
            true_description: "Yes. The answer is there in those words, even if it isn't put simply.",
            false_description: "No. It's still missing, or there's only a link or a button that leads to it.",
          },
        },
      },
    );
    return yes(a.told, 0.7);
  }

  /** Plenty of addresses only forward you somewhere else. Wherever that is, it's the place she was sent to. */
  private stillThere(url: string) {
    return samePlace(url, this.site.url) || (!!this.startUrl && samePlace(url, this.startUrl));
  }

  private async wantMore(photo: Buffer) {
    const w = await this.another(
      `You wanted to ${this.want}, and you've managed it. You're still curious. What's the next thing you'd like to find out or do here? Something with an answer, like "find out what it costs" or "see who runs it".`,
      photo,
    );
    if (!w) return false;
    this.happen('quick', `You managed to ${this.want}, and it was easy enough.`, { key: this.want, mood: 'pleased' });
    this.wants++;
    this.firstWant ||= this.want;
    this.want = w.want;
    this.show.send({ ev: 'guess', guess: this.guess, want: this.want, now: 'Now she wants to' });
    this.fact(`Then you decided to try to: ${this.want}.`);
    void this.say(w.line, 'curious');
    return true;
  }

  /** She got what she came for last time. So today it's something else, or every page of her diary would be the same. */
  async newErrand(had: string[]) {
    const w = await this.another(
      `You've been here before. On other days you came to: ${had.join('; ')}. That's done. Looking at the page now, what ordinary thing would you like to do or find out here today? Something different.`,
      await this.desk.photo(),
      had,
    );
    if (!w) return false;
    this.want = w.want;
    this.show.send({ ev: 'guess', guess: this.guess, want: this.want, now: 'Today she wants to' });
    this.fact(`You had done what you came for last time, so today you decided to try to: ${this.want}.`);
    void this.say(w.line, 'curious');
    return true;
  }

  /** Something else to do here. If nobody can think of anything, there are a few things people always want to know. */
  private async another(
    prompt: string,
    photo: Buffer,
    had: string[] = [],
  ): Promise<{ want: string; line: string } | null> {
    const w = await words<{ want: string; line: string }>(
      prompt,
      [photo],
      {
        type: 'object',
        properties: {
          want: {
            type: 'string',
            description:
              'Starts with a verb, at most 10 words. Something this website is really for that you could do in a minute. No account, no money, nothing posted.',
          },
          line: { type: 'string', description: 'What you mutter. At most 14 words.' },
        },
        required: ['want', 'line'],
      },
      {
        ms: 4200,
        tries: 1,
        check: (v) =>
          typeof v.want === 'string' &&
          typeof v.line === 'string' &&
          v.want.length < 90 &&
          !/\b(click|press|button|sign|account|log ?in|register|happens|start)\b/i.test(v.want)
            ? ''
            : 'it has to be something to find out',
      },
    );
    if (w) return { want: w.want.replace(/\.$/, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()), line: w.line };
    const did = [this.want, ...had].join(' '),
      left = Object.entries(CURIOUS).filter(([, c]) => !c.like.test(did)),
      a = await judge("This is somebody's screen.", [photo], {
        next: {
          type: 'choice',
          instructions: 'Which of these could an ordinary person most likely find out on this website in a minute?',
          criteria: Object.fromEntries(left.map(([k, c]) => [k, c.want])),
        },
      }),
      k = a.next?.choice as keyof typeof CURIOUS | undefined;
    return k && CURIOUS[k] ? { want: CURIOUS[k].want, line: this.line(k) } : null;
  }

  private async act(what: string, t: Thing | undefined, look: Look, photo: Buffer): Promise<boolean> {
    const here = pathOf(look.url);
    if (what === 'stop' && !this.peering && look.hardToRead.length) {
      this.peering = true;
      void this.sayMoment('hunting', 'unsure');
      return false;
    }
    if (what === 'stop') {
      this.fact('You had seen enough.');
      if (++this.stuck > 1 || this.scrolls > 2 || look.scroll.y >= look.scroll.max - 24) {
        this.outcome = 'enough';
        return true;
      }
      what = 'scroll';
    }
    if (what === 'scroll') {
      this.scrolls++;
      this.log('Scrolled down');
      const r = await this.desk.scroll(1);
      this.lastPress = null;
      if (this.scrolls > 1) this.peering = true;
      if (this.scrolls > 2)
        this.happen('hunting', `You were still looking for it after scrolling ${this.scrolls} times.`, {
          key: String(this.scrolls),
          line: this.scrolls % 2 ? 'hunting' : undefined,
        });
      if (!r.moved && ++this.stuck > 1) return true;
      return false;
    }
    if (what === 'back') {
      await this.goBack();
      return false;
    }
    if (what === 'play') {
      this.log('Had a go at it');
      const r = await this.desk.play(),
        n = (this.plays = (this.plays ?? 0) + 1);
      if (n > 2) this.tried.add(`${here}|play`);
      this.fact(
        r.squares > 1
          ? r.how === 'dragged'
            ? 'You dragged your finger across the middle and something appeared.'
            : 'You pressed some keys and it moved.'
          : 'You dragged across the middle and pressed some keys, and nothing happened.',
      );
      this.busy = r.squares > 1;
      this.lastPress = null;
      return r.squares > 1 ? false : ++this.stuck > 2;
    }
    if (what === 'enter' && this.typed) {
      if (
        !this.ours &&
        (await this.wouldCommit(`press Enter to send "${this.typed.text}" from the box "${this.typed.name}"`, photo))
      )
        return this.stopHere(photo, 'Enter');
      this.log('Pressed Enter');
      this.sent = this.wrote;
      this.wrote = [];
      const r = await this.desk.enter();
      this.fact(`You typed "${short(this.typed.text, 60)}" and pressed Enter.`);
      this.lastPress = { name: this.typed.name, kind: 'box' };
      this.typed = null;
      this.trail.push(r.url);
      return false;
    }
    if (!t) return ++this.stuck > 2;
    this.tried.add(`${here}|${t.name}|${t.kind}`);
    if (t.kind === 'box') return this.type(t, look, photo);
    if (t.kind === 'list') {
      const n = Math.max(1, Math.min((t.options?.length ?? 2) - 1, 2));
      this.log(`Chose from "${short(t.name, 40)}"`);
      await this.desk.choose(t.i, n);
      this.fact(`You chose "${t.options?.[n] ?? 'one'}" from a list.`);
      return false;
    }
    if (!this.ours && couldMatter(t, !!this.typed) && (await this.wouldCommit(`press "${t.name}"`, photo)))
      return this.stopHere(photo, t.name);
    return this.press(t, look, photo);
  }

  /** The second look before anything that can't be undone. If in doubt, she doesn't. */
  private async wouldCommit(what: string, photo: Buffer) {
    const a = await judge("The picture is somebody's screen.", [photo], {
      commits: {
        type: 'noul',
        instructions: `If she were to ${what}, would that send a message to a person, create an account, sign her up for something, place an order, pay, book, publish or delete anything?`,
        criteria: {
          true_description: 'Yes, it would do one of those things straight away.',
          false_description: 'No, it only opens another page, searches, or shows more.',
        },
      },
    });
    return (a.commits?.noul ?? 1) > 0.35;
  }
  private stopHere(photo: Buffer, name: string) {
    this.fact(
      `You got as far as "${short(name)}" and stopped there on purpose, because you don't press the last button on somebody else's website.`,
    );
    this.log(`Stopped before "${short(name, 40)}"`);
    void this.sayMoment(this.typed ? 'last-step' : 'enough', 'pleased');
    save(this.visit.id, 'last.jpg', photo);
    this.outcome = 'last-step';
    return true;
  }

  private async type(t: Thing, look: Look, photo: Buffer) {
    let text = aboutHer(t);
    if (text === '') {
      this.log(`Wouldn't fill in "${short(t.name, 40)}"`);
      this.fact(`It asked for "${t.name}" and you weren't about to tell it that.`);
      return false;
    }
    if (text === null) {
      const w = await words<{ text: string; line: string }>(
        `You want to ${this.want}. You are about to type in the box marked "${t.name}". What do you type?`,
        [photo],
        {
          type: 'object',
          properties: {
            text: {
              type: 'string',
              description:
                'Exactly what you type, at most 12 words. Something an ordinary person would really type here.',
            },
            line: { type: 'string', description: 'What you mutter while typing, at most 12 words.' },
          },
          required: ['text', 'line'],
        },
        { ms: 5200 },
      );
      text = w?.text ?? cameFor(this.want);
      if (w) void this.say(w.line);
    } else if (Math.random() < 0.4) void this.sayMoment('typing');
    this.log(`Typed in "${short(t.name, 40)}"`);
    const ref = await this.desk.describe(t.i),
      r = await this.desk.write(t.i, text);
    if (!r.ok && t.kind === 'box') {
      this.happen('covered', `You tried to type in "${short(t.name)}" and it wouldn't take it.`, {
        photo,
        box: t.box,
        ref,
        line: 'dead',
        measured: { typed: text, kept: r.value },
      });
      return false;
    }
    this.fact(`You typed "${short(text, 60)}" in the box "${short(t.name, 40)}".`);
    this.typed = { name: t.name, text, page: pathOf(look.url), el: ref };
    this.wrote.push({ name: t.name, text });
    // Nobody fills in a form one box at a time and stops to think in between.
    if (t.inForm)
      for (const b of look.things
        .filter((x) => x.kind === 'box' && x.view && x.inForm && x.i !== t.i && !x.value)
        .slice(0, 5)) {
        const about = aboutHer(b),
          k = `${pathOf(look.url)}|${b.name}|${b.kind}`;
        if (!about || this.tried.has(k)) continue;
        this.tried.add(k);
        const d = await this.desk.describe(b.i),
          w = await this.desk.write(b.i, about);
        if (!w.ok) continue;
        this.log(`Typed in "${short(b.name, 40)}"`);
        this.fact(`You typed "${about}" in the box "${short(b.name, 40)}".`);
        this.typed = { name: b.name, text: about, page: pathOf(look.url), el: d };
        this.wrote.push({ name: b.name, text: about });
      }
    await this.didThatOpen(look, `typed "${short(text, 60)}" in the box "${t.name}"`);
    return false;
  }

  /** Search boxes open when you type in them. That's the website answering, not interrupting. */
  private async didThatOpen(before: Look, did: string) {
    const box = (await this.desk.look()).inTheWay.find(
      (c) => c.kind === 'popup' && !before.inTheWay.some((x) => coverKey(x) === coverKey(c)),
    );
    if (!box) return;
    const a = await judge(
      `Somebody ${did} on a website. At that moment this box opened over the page: "${short(box.words, 220)}"`,
      [await this.desk.photo()],
      {
        answer: {
          type: 'noul',
          instructions: 'Could typing there be what opened it?',
          criteria: {
            true_description: 'Yes. It is a search, suggestions, a menu or the next step of what they were filling in.',
            false_description: 'No. It is an offer, a newsletter, a survey, a cookie notice or an advert.',
          },
        },
      },
      3500,
    );
    if ((a.answer?.noul ?? 1) < 0.5) return;
    this.met.add(`popup|${coverKey(box)}`);
    this.fact(`As you typed, a box opened: "${quote(box.words, 60)}".`);
  }

  /**
   * Press it, and work out whether what happened next was an answer. Newsletter boxes
   * like to jump out by themselves at just the wrong moment, and a dead button mustn't
   * get the credit. (It did once. She wrote that it worked.)
   */
  async touch(i: number, name: string, before: Look): Promise<Touched> {
    const r = await this.desk.press(i),
      at = pressedAt(r); // read the clock before thinking about it, or the thinking gets charged to the website
    return { ...(await this.wasItThat(r, name, before)), at };
  }
  /** Keep looking at whatever she pressed last. The longer she looks, the more likely it is that something turns up by itself. */
  async keepLooking(ms: number, name: string, before: Look, photo?: Buffer): Promise<Touched> {
    const r = await this.desk.more(ms),
      at = pressedAt(r);
    return { ...(await this.wasItThat(r, name, before, photo ?? true)), at };
  }
  private async wasItThat(r: Pressed, name: string, before: Look, late?: Buffer | true): Promise<Touched> {
    if (r.kind !== 'changed') return r;
    const now = await this.desk.look(),
      box = now.inTheWay.find(
        (c) =>
          (c.kind === 'popup' || c.kind === 'cookies') && !before.inTheWay.some((x) => coverKey(x) === coverKey(c)),
      );
    // She was already in that box and pressed something in it, so of course it looks different now.
    if (box && !LEAVING.test(name) && before.inTheWay.some((c) => c.kind === 'popup' && sameSpot(c.box, box.box))) {
      this.met.add(`popup|${coverKey(box)}`);
      return r;
    }
    if (!box) {
      if (!(late instanceof Buffer)) return r;
      // No box, but it took a while. Is that the button, or a chat bubble that had only just finished loading?
      const a = await judge(
        `Somebody pressed "${name}" on a website and nothing happened. Then, ${secs(r.ms)} seconds after the press, the page changed by itself or because of the press. The first picture is before. The second is after.`,
        [late, await this.desk.photo()],
        {
          answer: {
            type: 'noul',
            instructions: `Is what changed between the two pictures the website's answer to pressing "${name}"?`,
            criteria: {
              true_description: 'Yes, or it could be. The new thing has to do with what those words promise.',
              false_description:
                'No. It is a chat bubble, an advert, a banner, a rotating slide or a notice that turned up by itself and has nothing to do with those words.',
            },
          },
        },
        3500,
      );
      return (a.answer?.noul ?? 1) < 0.25 ? { ...r, butted: 'something else' } : r;
    }
    const a = await judge(
        `Somebody pressed "${name}" on a website. At that moment this box opened over the page: "${short(box.words, 220)}"`,
        [await this.desk.photo()],
        {
          answer: {
            type: 'noul',
            instructions: `Is this box the thing that pressing "${name}" promises?`,
            criteria: {
              true_description: `Yes. It is the next step those words lead to.`,
              false_description:
                'No. It is an offer, a newsletter, a survey, a cookie notice or something else that opened by itself.',
            },
          },
        },
        3500,
      ),
      n = a.answer?.noul;
    // If nobody can say, then a box that opened the moment she pressed was the answer, and one that took its time wasn't.
    if (n === undefined ? late : n < 0.5) return { ...r, butted: 'a box' };
    this.met.add(`popup|${coverKey(box)}`);
    return r; // she asked for it, so it isn't an interruption
  }

  /** She got that one wrong, so it comes off the bill, out of the notes and out of the diary. */
  takeBack(h: Happening, says: string) {
    const by = -h.cost;
    this.P.now = Math.min(100, this.P.now + by);
    h.cost = 0;
    this.happened.splice(this.happened.indexOf(h), 1);
    this.facts.splice(
      this.facts.findIndex((f) => f.includes(`[${h.id}]`)),
      1,
    );
    this.met.delete(`${h.kind}|${h.ref?.name ?? h.page}`);
    this.show.send({ ev: 'patience', now: this.P.now, by, says, kind: 'quick' });
  }

  /** Press it and see. If nothing happens she presses it again, as anyone would, and only then complains. */
  private async press(t: Thing, look: Look, photo: Buffer): Promise<boolean> {
    const name = short(t.name),
      ref0 = await this.desk.describe(t.i);
    // She's been talking. The page may have moved on, so find the thing again before reaching for it.
    const lately = await this.desk.look(),
      i = ref0 ? await this.desk.refind(ref0) : t.i,
      here = lately.things[i];
    const blocked = lately.inTheWay.find(
      (c) =>
        c.kind !== 'bar' &&
        !c.holds.includes(i) &&
        !look.inTheWay.some((x) => x.words.slice(0, 40) === c.words.slice(0, 40)),
    );
    if (i < 0 || (blocked && here?.covered)) {
      this.tried.delete(`${pathOf(look.url)}|${t.name}|${t.kind}`);
      this.fact(`Something got in the way just as you reached for "${name}".`);
      return false;
    }
    this.log(`Pressed "${short(t.name, 48)}"`);
    this.pressed++;
    let r = await this.touch(i, name, lately);
    if (r.butted) {
      this.tried.delete(`${pathOf(look.url)}|${t.name}|${t.kind}`);
      this.lastPress = null;
      this.fact(
        `Just as you pressed "${name}", a box jumped out over the page by itself. You couldn't tell whether the button did anything.`,
      );
      return false;
    }
    if (r.kind === 'missed') {
      this.tried.delete(`${pathOf(look.url)}|${t.name}|${t.kind}`);
      this.fact(`Something got in the way just as you reached for "${name}".`);
      return ++this.stuck > 3;
    }
    if (
      (r.kind === 'nothing' || r.kind === 'gone') &&
      (t.off || t.here || (t.href && pathOf(t.href) === pathOf(look.url)) || r.kind === 'gone')
    ) {
      this.fact(
        t.off
          ? `"${name}" is greyed out, so pressing it did nothing.`
          : r.kind === 'gone'
            ? `"${name}" went away before you could press it.`
            : `"${name}" is the page you're already on.`,
      );
      this.lastPress = null;
      return false;
    }
    if (r.kind === 'nothing') {
      const down = pressedAt(r);
      const measured = {
        watched: `${secs(r.ms)}s after each press`,
        'page changes': r.structural ?? 0,
        'screen changes': `${r.squares ?? 0} of 504 squares`,
        error: r.errors?.[0],
        request: r.failed?.[0],
        greyed: t.off || undefined,
      };
      if (r.coveredBy) {
        this.happen(
          'covered',
          `You couldn't press "${name}" because something was lying on top of it: "${short(r.coveredBy, 50)}".`,
          { photo, box: r.box ?? t.box, ref: r.ref, measured, line: 'covered' },
        );
        return false;
      }
      const first = this.happen('dead', `You pressed "${name}" and nothing happened.`, {
        photo,
        box: r.box ?? t.box,
        ref: r.ref,
        measured,
        line: 'dead',
        page: look.url,
      });
      this.peering = true;
      if (!this.P.gone) await this.show.breathe(0.7);
      // Is it dead, or only slow? Some websites hear a press and answer it many seconds later. So she looks
      // again before the second press, and after it she keeps watching until the first one is well past eight seconds old.
      // If something else turns up while she's watching, that press proves nothing: she clears it away and starts again.
      const interrupted = (gone: boolean) => {
        if (first) this.takeBack(first, 'Not its fault. Something got in the way');
        this.tried.delete(`${pathOf(look.url)}|${t.name}|${t.kind}`);
        this.fact(
          gone
            ? `"${name}" went away before you could press it again.`
            : `Something got in the way while you were pressing "${name}".`,
        );
        return false;
      };
      const second = await this.keepLooking(this.P.gone ? ENOUGH - (Date.now() - down) : 0, name, lately, photo);
      let barged = !!second.butted,
        late = barged ? null : answered(second),
        took = late?.ms ?? 0,
        from = down, // the press the clock is running from
        again = false,
        about = false, // she was reaching for it at the time, so she can only say roughly when
        sure = !!late || (this.P.gone && !barged);
      for (let go = 0; !sure && !this.P.gone && go < 3; go++) {
        if (barged) {
          await this.clearTheWay();
          from = 0;
          barged = false;
        }
        again = true;
        this.log(`Pressed "${short(t.name, 48)}" again`);
        const now = await this.desk.look(),
          j = await this.desk.refind(r.ref ?? { name: t.name, kind: t.kind, css: '', tag: '' }),
          r2 = j >= 0 && (here?.covered || !now.things[j]?.covered) ? await this.touch(j, name, now) : null,
          unreachable = !r2 || /^(gone|missed)$/.test(r2.kind) || (r2.coveredBy && !r.coveredBy);
        // Something turned up while she was reaching for it. That might be a newsletter. It might be the answer.
        const r3 =
          unreachable || !r2
            ? await this.keepLooking(0, name, lately, photo)
            : r2.butted || answered(r2)
              ? r2
              : await this.keepLooking(ENOUGH - (Date.now() - (from ||= pressedAt(r2))), name, now, photo);
        if (unreachable && !r3.butted && !answered(r3)) return interrupted(j < 0 || r2?.kind === 'gone');
        from ||= pressedAt(r3);
        about = !!unreachable;
        barged = !!r3.butted;
        if (barged) continue;
        sure = true;
        late = answered(r3);
        if (late) took = pressedAt(late) + late.ms - from;
      }
      if (!sure) return interrupted(false);
      const fresh = from === down ? '' : 'that press'; // she had to start again, so the clock did too
      if (!late) {
        if (again) {
          const b = this.happen('dead-again', `You pressed "${name}" a second time. Still nothing.`, {
            box: r.box ?? t.box,
            ref: r.ref,
            line: 'dead-again',
            key: t.name,
            page: look.url,
          });
          if (first && b) first.again = b.cost;
          if (first?.measured)
            first.measured.watched = fresh
              ? `${secs(Date.now() - from)}s after the last press, with nothing in the way`
              : `${secs(Date.now() - down)}s altogether, pressed twice`;
        }
        this.lastPress = null;
        return false;
      }
      if (fresh && took <= 2600) {
        // It answered the moment there was nothing in the way. That's neither dead nor slow.
        if (first) this.takeBack(first, 'It works. Something was in the way');
        this.fact(`"${name}" did nothing the first time. When nothing was in the way, it worked.`);
      } else {
        // It was only slow. She takes back what she said and charges for the wait instead.
        if (first) this.takeBack(first, 'It wasn’t dead. It was slow');
        this.happen(
          'slow-press',
          `You pressed "${name}" and nothing happened${again ? ', so you pressed it again' : ''}. It answered ${about ? `about ${Math.round(took / 1000)}` : secs(took)} seconds after ${fresh || (again ? 'the first press' : 'you pressed it')}.`,
          {
            n: took / 1000,
            photo,
            box: r.box ?? t.box,
            ref: r.ref,
            key: t.name,
            page: look.url,
            measured: { seconds: about ? Math.round(took / 1000) : +secs(took), presses: again ? 2 : 1 },
            line: 'late',
          },
        );
      }
      r = { ...late, ms: took };
      if (this.P.gone) return false;
    }
    this.sent = this.wrote;
    this.wrote = [];
    this.lastPress = { name: t.name, kind: look.inTheWay.some((c) => c.holds.includes(t.i)) ? 'cover' : t.kind };
    this.typed = r.kind === 'changed' ? this.typed : null;
    this.stuck = 0;
    if (r.kind === 'app') {
      this.fact(
        `"${name}" wanted to open your ${r.words === 'mailto' ? 'email' : r.words === 'tel' ? 'phone' : 'other apps'}, so you left it.`,
      );
      this.lastPress = null;
      return false;
    }
    if (r.kind === 'files') {
      this.fact(`"${name}" wanted a file from you. You didn't have one to give it.`);
      this.lastPress = null;
      return false;
    }
    if (r.kind === 'download') {
      this.fact(`"${name}" started downloading ${r.words}. You didn't keep it.`);
      return false;
    }
    if (r.kind === 'said')
      this.happen('told-off', `A grey box popped up and said "${short(r.words ?? '', 100)}".`, {
        photo,
        line: 'told-off',
        key: r.words,
      });
    const url = r.url ?? look.url;
    if ((r.status ?? 0) >= 400) {
      const p2 = await this.desk.photo();
      this.happen('broke', `You pressed "${name}" and got an error page (${r.status}).`, {
        photo: p2,
        page: url,
        ref: r.ref,
        measured: { address: url, status: r.status },
        line: 'broke',
        sure: 1,
        key: url,
      });
      await this.goBack();
      return false;
    }
    if (r.ms > 2600)
      this.happen('slow-press', `You pressed "${name}" and waited ${secs(r.ms)} seconds.`, {
        n: r.ms / 1000,
        photo,
        box: r.box,
        ref: r.ref,
        key: t.name,
        measured: { seconds: +secs(r.ms), to: /new-page|new-tab/.test(r.kind) ? url : undefined },
        line: r.ms > 4000 ? 'slow-press' : undefined,
        page: look.url,
      });
    else if (/new-page|new-tab|changed/.test(r.kind)) {
      this.fact(
        `You pressed "${name}" and it ${r.kind === 'changed' ? 'did something' : 'opened'} in ${secs(r.ms)} seconds.`,
      );
      if (this.P.now < 96 && !look.inTheWay.length)
        this.happen('quick', `"${name}" did what it said, in ${secs(r.ms)} seconds.`, {
          key: t.name,
          line: Math.random() < 0.25 ? 'quick' : undefined,
        });
    }
    if (r.kind === 'new-page' || r.kind === 'new-tab') {
      if (!this.stillThere(url)) {
        this.fact(`"${name}" sent you to another website, ${new URL(url).host}.`);
        void this.sayMoment('other-site', 'unsure');
        await this.show.breathe(0.5);
        await this.goBack();
        return false;
      }
      if (this.trail.slice(0, -1).filter((u) => pathOf(u) === pathOf(url)).length >= 2)
        this.happen('circles', `You ended up back on a page you'd already seen, after pressing "${name}".`, {
          key: url,
          line: 'circles',
        });
      this.trail.push(url);
      this.scrolls = 0;
    }
    return false;
  }
  private async goBack() {
    this.log('Went back');
    const r = await this.desk.back();
    if (this.trail.length > 1) this.trail.pop();
    if (pathOf(r.url) !== pathOf(this.trail.at(-1) ?? '')) this.trail.push(r.url);
    this.lastPress = null;
  }

  complaints() {
    return this.happened.filter((h) => isComplaint(h.kind) && h.kind !== 'dead-again');
  }
}

// ---- what people always want to know -----------------------------------------------------
const CURIOUS = {
  'more-cost': { want: 'find out what it costs', like: /cost|price|pay|pricing/i },
  'more-who': { want: 'find out who is behind it', like: /who|behind|runs|team|about/i },
  'more-ask': { want: 'find out how to ask somebody a question', like: /ask|contact|question|help/i },
  'more-example': { want: 'see a real example of it', like: /example|show|see one/i },
  'more-rules': { want: 'find the small print', like: /rule|terms|small print|polic/i },
  'more-new': { want: 'see what is new', like: /new|latest|news/i },
} as const;

// ---- what judgement is asked on arrival -------------------------------------------------
const FIRST: Record<string, Question> = {
  clear: {
    type: 'noul',
    instructions: 'Looking only at this screen, could a stranger say in plain words what this website lets them do?',
    criteria: {
      true_description: 'Yes. A stranger could say what they can do or get here.',
      false_description: 'No. The words are vague, or it is not clear what it offers.',
    },
  },
  signin: {
    type: 'noul',
    instructions: 'Is this screen only a sign-in or sign-up form, with nothing else to look at?',
  },
  busy: {
    type: 'score',
    instructions: 'How crowded is this screen?',
    criteria: ['Calm, easy to take in', 'A bit busy', 'Crowded, hard to know where to look'],
  },
};
const FIRST_WORDS = {
  type: 'object',
  properties: {
    it_is: {
      type: 'string',
      description:
        'What you think this website is, in your own plain words, at most 12 words. If you honestly cannot tell, say so.',
    },
    want: {
      type: 'string',
      description:
        'The one ordinary thing you would try to do here, at most 10 words, starting with a verb in lower case. It must be the main thing this website is for, small enough to do in a minute. It must not need an account, money, or posting anything.',
    },
    line: {
      type: 'string',
      description: 'What you mutter on seeing it. One or two short sentences, at most 18 words.',
    },
  },
  required: ['it_is', 'want', 'line'],
};

/** A number in her mouth has to have come from somewhere. This finds the first one that didn't. */
export const stray = (line: string, facts: string) => {
  const known = numbers(facts);
  return (line.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[.,]+$/, '')).find((n) => !known.has(n)) ?? '';
};
/** Every number in the facts, whole, and rounded the way a person would say it. "29" doesn't make "nine" true. */
export const numbers = (facts: string) =>
  new Set(
    (facts.match(/\d[\d,.]*/g) ?? []).flatMap((n) => {
      const x = n.replace(/[.,]+$/, '');
      return [
        x,
        x.replace(/,/g, ''),
        ...(/^\d+\.\d+$/.test(x) ? [String(Math.floor(+x)), String(Math.round(+x))] : []),
      ];
    }),
  );
export const honest = (line: string, facts: string) => !stray(line, facts);
/** After this long with no answer at all, twice, it's dead. */
export const ENOUGH = 8500;
/** When the finger came down. */
export const pressedAt = (r: Touched) => r.at ?? Date.now() - (r.since ?? r.ms);
/** What a press did, and whether something barged in that had nothing to do with it. */
export type Touched = Pressed & { at?: number; butted?: 'a box' | 'something else' };
/** Something came of it, even if it took its time. */
export const answered = <T extends Pressed>(r: T) => (/^(nothing|gone|missed)$/.test(r.kind) ? null : r);
const LEAVING = /close|dismiss|no,? thank|not now|reject|decline|skip|later|accept|agree|got it|^ok|^\W*[×✕x]\W*$/i;
const sameSpot = (a: Box, b: Box) => (['x', 'y', 'w', 'h'] as const).every((k) => Math.abs(a[k] - b[k]) < 14);
const coverKey = (c: Cover) => c.kind + c.words.slice(0, 40);
/** Worth saying even if she's in the middle of something else. */
const MUST = new Set<Kind>([
  'dead',
  'dead-again',
  'slow-press',
  'broke',
  'blank',
  'popup',
  'did-it',
  'fixed',
  'still-there',
]);
/** These belong to the whole website, not to one page of it. */
const ANYWHERE = new Set<Kind>(['cookies', 'pestered', 'foggy', 'noise', 'popup', 'nosy']);
/** What she notices on any page without pressing anything. */
const NOTICED = new Set<Kind>([
  'cookies',
  'pestered',
  'noise',
  'popup',
  'squint',
  'pictures',
  'sideways',
  'jumpy',
  'nosy',
]);
/** Things you can't walk up to and try. They happen to you or they don't. */
const PASSING = new Set<Kind>(['not-that', 'circles', 'jumpy', 'forgot-me']);
const MOMENTS = new Set([
  'start',
  'again',
  'winback',
  'waiting',
  'dead',
  'dead-again',
  'cookies',
  'popup',
  'pestered',
  'noise',
  'broke',
  'blank',
  'ate-it',
  'quick',
  'hunting',
  'circles',
  'told-off',
  'covered',
  'slow-press',
  'squint',
  'jumpy',
  'pictures',
  'not-that',
  'nosy',
  'did-it',
  'enough',
  'leaving',
  'last-step',
  'other-site',
  'sign-in',
  'robot-wall',
  'no-such-place',
  'would-not-open',
  'too-slow',
  'recheck',
  'bracing',
  'fixed',
  'still-there',
  'quit',
  'remembered',
  'forgot-me',
  'typing',
  'late',
]);
const lineIsMoment = (s: string) => MOMENTS.has(s);
export type { Cover };

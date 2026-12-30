// The live show. Everything that happens on a visit passes through here: it goes to
// whoever is watching, and it's kept so the same visit can be watched again later.
import { save } from './store.ts';
import { readingTime, speak } from './voice.ts';
import type { Mood } from './patience.ts';

export type Watcher = (ev: Record<string, unknown>, frame?: Buffer) => void;

export class Show {
  readonly id: string;
  t0 = Date.now();
  over = false;
  events: Record<string, unknown>[] = [];
  lastFrame: { n: number; jpg: Buffer } | null = null;
  private frames = 0;
  private kept = 0;
  private keptAt = -9999;
  private lines = 0;
  private until = 0;
  private began = 0;
  private waiting = 0;
  private epoch = 0;
  private watchers = new Set<Watcher>();
  private queue: Promise<unknown> = Promise.resolve();
  quiet = false;
  constructor(id: string) {
    this.id = id;
  }

  send(ev: Record<string, unknown>, frame?: Buffer) {
    const t = Date.now() - this.t0;
    if (frame) {
      const n = ++this.frames;
      this.lastFrame = { n, jpg: frame };
      if (t - this.keptAt > 380 && this.kept < 170) {
        this.kept++;
        this.keptAt = t;
        save(this.id, `f${n}.jpg`, frame);
        this.events.push({ t, ev: 'frame', n });
      }
      for (const w of this.watchers) w({ t, ev: 'frame', n }, frame);
      return;
    }
    const full = { t, ...ev },
      { voice: _, ...rest } = full as Record<string, unknown>;
    this.events.push(rest);
    for (const w of this.watchers) w(full);
  }

  /** Linda says something. Lines never talk over each other. */
  say(line: string, mood: Mood, o: { keep?: boolean; ifQuiet?: boolean } = {}) {
    if (!line || (o.ifQuiet && this.waiting > 0)) return this.queue; // a remark that can wait is a remark that can go
    this.waiting++;
    const mine = this.epoch;
    const voice = this.quiet ? Promise.resolve(null) : speak(line, o.keep); // start on the voice at once
    this.queue = this.queue.then(async () => {
      const wait = this.until - Date.now();
      if (wait > 0) await sleep(wait);
      if (mine !== this.epoch) {
        this.waiting--;
        return;
      }
      const v = await voice,
        ms = (v?.ms ?? readingTime(line)) + 260;
      const sound = v ? save(this.id, `s${++this.lines}.mp3`, v.mp3) : undefined;
      this.waiting--;
      this.began = Date.now();
      this.until = this.began + ms;
      this.send({ ev: 'say', line, mood, ms, sound, voice: v?.mp3 });
    });
    return this.queue;
  }
  /** Never mind what she was about to say. */
  hush() {
    this.epoch++;
  }
  /** Has she got more to say than she's had time for? */
  get behind() {
    return this.waiting > 0 || this.until - Date.now() > 2500;
  }
  /** Wait until she's said most of what she's saying, so her hands don't run ahead of her mouth. */
  async breathe(share = 0.6) {
    await this.queue;
    const left = this.began + (this.until - this.began) * share - Date.now();
    if (left > 0) await sleep(left);
  }

  watch(w: Watcher) {
    for (const e of this.events) if (e.ev !== 'frame' && e.ev !== 'cursor') w({ ...e, old: true }); // catch up
    if (this.lastFrame) w({ t: Date.now() - this.t0, ev: 'frame', n: this.lastFrame.n }, this.lastFrame.jpg);
    w({ t: Date.now() - this.t0, ev: 'caught-up' });
    this.watchers.add(w);
    return () => this.watchers.delete(w);
  }
  get audience() {
    return this.watchers.size;
  }
  finish(extra: Record<string, unknown> = {}) {
    this.over = true;
    this.send({ ev: 'done', ...extra });
    save(this.id, 'film.json', JSON.stringify(this.events));
  }
}
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

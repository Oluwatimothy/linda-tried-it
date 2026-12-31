// Linda's judgement and Linda's words.
//
// Judgement: Google's Decisions API. It looks at her screen and answers fixed
//   questions with a probability ("is something covering the page?" 0.96). It can't
//   ramble and it can't make things up, so this is what the code acts on.
// Words: a small, quick language model that only ever gets told what was measured.
//
// The free models get busy. So nothing here waits for one: the next model starts if
// the first is slow, the first good answer wins, and there is always a written line
// to fall back on.
import { reach } from './gateway.ts';
import { LINDA, VOICE } from './linda.ts';

export type Question =
  | { type: 'noul'; instructions: string; criteria?: { true_description: string; false_description: string } }
  | { type: 'choice'; instructions: string; criteria: Record<string, string> }
  | { type: 'score'; instructions: string; criteria: string[] };
export interface Answer {
  noul?: number;
  choice?: string;
  score?: number;
  probabilities?: Record<string, number>;
  confidence: number;
}

// ---- not asking for more than the free plan allows ---------------------------
const LIMITS: Record<string, { minute: number; day: number }> = {
  'gemini-3.1-flash-lite': { minute: 14, day: 490 },
  'gemini-3.5-flash-lite': { minute: 14, day: 490 },
  'gemini-3.6-flash': { minute: 4, day: 19 },
  'gemini-3-flash-preview': { minute: 4, day: 19 },
  'gemini-3.8-flash': { minute: 4, day: 19 },
  'gemini-4-hydrogen': { minute: 4, day: 19 },
  'gemini-helium': { minute: 4, day: 19 },
  'gemini-decision-2': { minute: 190, day: 9800 },
  'gemini-decision-1': { minute: 190, day: 9800 },
};
interface Use {
  day: string;
  today: number;
  recent: number[];
  restUntil: number;
}
const used = new Map<string, Use>();
const pacificDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); // Google's day turns over at midnight there
const use = (m: string) => {
  const day = pacificDay();
  let u = used.get(m);
  if (!u || u.day !== day) used.set(m, (u = { day, today: 0, recent: [], restUntil: 0 }));
  u.recent = u.recent.filter((t) => Date.now() - t < 60000);
  return u;
};
const free = (m: string) => {
  const l = LIMITS[m];
  if (!l) return false;
  const u = use(m);
  return Date.now() > u.restUntil && u.today < l.day && u.recent.length < l.minute;
};
const leftToday = (m: string) => use(m).today < LIMITS[m].day;
/** Google was busy a moment ago, or she's been asking a lot this minute. Wait until it's worth asking again. */
const rested = async (m: string, s: AbortSignal) => {
  while (!free(m)) {
    if (s.aborted || !leftToday(m)) throw new Error(`${m} is resting`);
    await new Promise((r) => setTimeout(r, 150));
  }
};
const spend = (m: string) => {
  const u = use(m);
  u.today++;
  u.recent.push(Date.now());
};
export const usage = () => Object.fromEntries([...used.keys()].map((m) => [m, use(m).today])); // asked afresh, so yesterday's never counts as today's
export const restoreUsage = (o: Record<string, number>, day: string) => {
  if (day === pacificDay()) for (const [m, n] of Object.entries(o)) use(m).today = n;
};
export const today = pacificDay;
/** How many more visits today's free allowance could carry, roughly. */
export const visitsLeft = () =>
  Math.floor(
    ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'].reduce((n, m) => n + LIMITS[m].day - use(m).today, 0) / 14,
  );

async function call(model: string, path: string, body: unknown, ms: number, signal?: AbortSignal) {
  spend(model);
  const r = await reach('gemini', path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    ms,
    signal,
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = String(j.error?.message ?? r.status);
    if (r.status === 502 || r.status === 504) use(model).today--; // that one never got as far as Google
    // Google knows better than her own meter how much is left today: other things may be using the same key.
    if (r.status === 429 && /per ?day/i.test(JSON.stringify(j)))
      use(model).today = Math.max(use(model).today, LIMITS[model].day);
    use(model).restUntil = Date.now() + (r.status === 429 ? 20e3 : r.status === 503 ? 8e3 : 3e3);
    throw new Error(`${model} ${r.status} ${m.slice(0, 120)}`);
  }
  return j;
}

/** Start one, start the next if it dawdles or fails, keep the first good answer. */
export async function race<T>(
  runs: { after: number; run: (s: AbortSignal) => Promise<T> }[],
  giveUp: number,
): Promise<T | null> {
  const stop = new AbortController();
  return new Promise<T | null>((done) => {
    let next = 0,
      live = 0,
      over = false;
    const timers: NodeJS.Timeout[] = [];
    const end = (v: T | null) => {
      if (over) return;
      over = true;
      timers.forEach(clearTimeout);
      stop.abort();
      done(v);
    };
    const go = () => {
      if (over || next >= runs.length) {
        if (!over && !live) end(null);
        return;
      }
      const r = runs[next++];
      live++;
      if (next < runs.length) timers.push(setTimeout(go, runs[next].after));
      r.run(stop.signal).then(end, () => {
        live--;
        if (!over) {
          if (next < runs.length) go();
          else if (!live) end(null);
        }
      });
    };
    timers.push(setTimeout(() => end(null), giveUp));
    go();
  });
}

/** Busy now isn't busy in two seconds, so ask again, unless there's no longer any need. */
export const keepAsking = async <T>(
  run: (s: AbortSignal) => Promise<T>,
  s: AbortSignal,
  tries: number,
  needed = () => true,
  pause = 1900,
): Promise<T> => {
  try {
    return await run(s);
  } catch (e) {
    if (s.aborted || !tries || !needed() || !/ (50[0234]|429) /.test(String(e))) throw e;
    await new Promise((r) => setTimeout(r, pause));
    if (s.aborted) throw e; // somebody else answered while we were waiting
    return keepAsking(run, s, tries - 1, needed, pause * 1.15);
  }
};

const mime = (b: Buffer) => (b[0] === 0x89 ? 'image/png' : 'image/jpeg');

// ---- judgement ----------------------------------------------------------------
export async function judge(
  text: string,
  photos: Buffer[],
  questions: Record<string, Question>,
  ms = 6500,
): Promise<Record<string, Answer>> {
  const input = [
    { type: 'text', text },
    ...photos.map((p) => ({ type: 'image', data: p.toString('base64'), mime_type: mime(p), resolution: 'low' })),
  ];
  const ask = (model: string) => (s: AbortSignal) =>
    call(model, '/v1beta/decisions', { model, input, questions }, ms, s).then((j) => {
      if (!j.answers) throw new Error('no answers');
      return j.answers as Record<string, Answer>;
    });
  const models = ['gemini-decision-2', 'gemini-decision-1'].filter(free);
  return (
    (await race(
      models.map((m, i) => ({
        after: i ? 2600 : 0,
        run: (s: AbortSignal) => keepAsking(ask(m), s, 5, undefined, 700),
      })),
      ms,
    )) ?? {}
  );
}

// ---- words ----------------------------------------------------------------------
const QUICK = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'];
const GOOD = process.env.LINDA_WRITERS?.split(',') ?? [
  'gemini-helium',
  'gemini-3-flash-preview',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];
const SLOWEST = 'gemini-4-hydrogen'; // half a minute for one line: fine for a diary, no use at the front door
type Think = 'minimal' | 'low' | 'high';
/** `check` hands back what's wrong with an answer, in words, or nothing if it will do. */
type Check = (v: any) => string | false;
interface Ask {
  prompt: string;
  photos?: Buffer[];
  schema: object;
  think: Think;
  most: number;
  ms: number;
  check?: Check;
  mend?: boolean;
}

const ask = (model: string, o: Ask) => async (s: AbortSignal) => {
  const parts = [
    ...(o.photos ?? []).map((p) => ({ inlineData: { mimeType: mime(p), data: p.toString('base64') } })),
    { text: o.prompt },
  ];
  const turn = async (contents: object[]) => {
    const j = await call(
      model,
      `/v1beta/models/${model}:generateContent`,
      {
        systemInstruction: { parts: [{ text: `${LINDA}\n\n${VOICE}` }] },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: o.schema,
          temperature: 1,
          maxOutputTokens: o.most,
          thinkingConfig: { thinkingLevel: o.think },
        },
      },
      o.ms,
      s,
    );
    const raw = (j.candidates?.[0]?.content?.parts ?? [])
        .filter((p: any) => !p.thought)
        .map((p: any) => p.text)
        .join(''),
      v = JSON.parse(raw);
    return { raw, v, wrong: o.check?.(v) || '' };
  };
  let t = await turn([{ role: 'user', parts }]);
  if (t.wrong && o.mend && !s.aborted && free(model)) {
    // a whole page is worth mending. A passing remark isn't
    console.warn(`writer: ${model} has something to mend: ${t.wrong}`);
    t = await turn([
      { role: 'user', parts },
      { role: 'model', parts: [{ text: t.raw }] },
      {
        role: 'user',
        parts: [
          {
            text: `One thing is wrong with that: ${t.wrong}. Write it out again with that put right and everything else left as it is.`,
          },
        ],
      },
    ]);
  }
  if (t.wrong) throw new Error(`refused: ${t.wrong}`);
  return t.v;
};

/**
 * A line or two, quickly. If the first model dawdles the other one starts. A passing
 * remark can be skipped, but some things can't (`must`): then a resting writer is waited
 * for, and the better ones are asked as well.
 */
export async function words<T>(
  prompt: string,
  photos: Buffer[],
  schema: object,
  o: { ms?: number; think?: Think; most?: number; tries?: number; check?: Check; must?: boolean } = {},
): Promise<T | null> {
  const ms = o.ms ?? 4200,
    a: Ask = { prompt, photos, schema, think: o.think ?? 'minimal', most: o.most ?? 400, ms, check: o.check },
    slower: Ask = { ...a, think: 'low', most: Math.max(a.most, 1500) }, // the better writers can't be told not to think
    why: string[] = [];
  const turn = (m: string, tries: number) => async (s: AbortSignal) => {
    try {
      await rested(m, s);
      return (await keepAsking(
        ask(m, QUICK.includes(m) ? a : slower) as (s: AbortSignal) => Promise<T>,
        s,
        tries,
      )) as T;
    } catch (e) {
      why.push(String((e as Error).message ?? e).slice(0, 110));
      throw e;
    }
  };
  const quick = o.must ? QUICK.filter(leftToday) : QUICK.filter(free),
    others = o.must
      ? [...GOOD]
          .reverse()
          .filter((m) => m !== SLOWEST && free(m))
          .slice(0, 2)
      : [];
  const got = await race(
    [
      ...quick.map((m, i) => ({ after: i ? 1700 : 0, run: turn(m, o.tries ?? 0) })),
      ...others.map((m) => ({ after: 1500, run: turn(m, 0) })),
    ],
    ms,
  );
  if (!got && o.must) console.warn('no words:', why.join(' | ') || `nobody answered in ${ms} ms`);
  return got;
}

/**
 * A whole page. The best writers are free, so they're often busy. A quick one who thinks
 * hard writes a spare page at the same time, and it's only used if nobody better has
 * finished by the time it's needed. On her own morning rounds nobody is waiting, so the
 * good ones get as long as they like.
 */
export async function compose<T>(
  prompt: string,
  schema: object,
  check: Check,
  o: { patient?: boolean; enough?: number } = {},
): Promise<{ page: T; by: string } | null> {
  const enough = o.patient ? 100e3 : (o.enough ?? 13e3),
    giveUp = o.patient ? 170e3 : enough + 13e3,
    good = GOOD.filter(free).slice(0, o.patient ? 4 : 2),
    spare = [...QUICK].reverse().filter(free),
    t0 = Date.now(),
    stop = new AbortController();
  const plan = [
    ...good.map((m, i) => ({ m, at: i * (o.patient ? 25e3 : 2500), spare: false })),
    ...spare.map((m, i) => ({ m, at: (o.patient ? 60e3 : 0) + i * 9e3, spare: true })),
  ];
  return new Promise((done) => {
    let kept: { page: T; by: string } | null = null,
      left = plan.length,
      over = false;
    const timers: NodeJS.Timeout[] = [];
    const end = (v: { page: T; by: string } | null) => {
      if (over) return;
      over = true;
      timers.forEach(clearTimeout);
      stop.abort();
      done(v);
    };
    for (const x of plan)
      timers.push(
        setTimeout(() => {
          if (x.spare && x.at && kept) {
            left--;
            return;
          }
          keepAsking(
            ask(x.m, {
              prompt,
              schema,
              think: x.spare ? 'high' : 'low',
              most: x.spare ? 6000 : 3000,
              ms: giveUp,
              check,
              mend: true,
            }),
            stop.signal,
            8,
            () => !over && !(x.spare && kept),
          )
            .then(
              (page) => {
                const got = { page: page as T, by: x.m };
                if (!x.spare || Date.now() - t0 > enough) end(got);
                else kept ??= got;
              },
              (e) => {
                if (!over) console.warn('writer:', x.m, String((e as Error).message).slice(0, 170));
              },
            )
            .finally(() => {
              if (!--left) end(kept);
            });
        }, x.at),
      );
    timers.push(
      setTimeout(() => {
        if (kept) end(kept);
      }, enough),
      setTimeout(() => end(kept), giveUp),
    );
    if (!plan.length) end(null);
  });
}

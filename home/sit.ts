// One whole visit, from putting her glasses on to closing the diary.
import { goBack, lastStraw } from './again.ts';
import { writeUp } from './diary.ts';
import { knit } from './knit.ts';
import { remember, remind } from './memory.ts';
import { today, usage } from './mind.ts';
import { Patience } from './patience.ts';
import { canMend, isDoor } from './doors.ts';
import { Trip, clock, pathOf, short, type Hands, type Outcome } from './visit.ts';
import { gripes, notes, save, sites, visits, type Gripe, type Site, type Visit } from './store.ts';
import type { Show } from './show.ts';

const START = { first: 100, again: 100, morning: 100, winback: 45 } as const;
const HOW: Partial<Record<Outcome, string>> = {
  'did-it': 'you got what you came for',
  left: 'you ran out of patience',
  'sign-in': 'they wanted an account before you could see anything',
  enough: 'you never quite got what you came for',
  'last-step': 'you got nearly all the way',
};

/**
 * She goes back to everywhere she's sent, the next two mornings. That makes three visits,
 * and three is how many it takes to earn the letter. There's no sense going back to a door
 * that was never going to open, and practice websites are for playing with.
 */
const MORNINGS = 2;
const mornings = (site: Site, visit: Visit, trip: Trip) => {
  const fixable = !isDoor(trip.outcome) || canMend(trip.outcome);
  if (visit.n === 1 && !site.rounds && fixable && trip.outcome !== 'sign-in' && !site.id.startsWith('plantsitter-'))
    sites.set(site.id, { rounds: (site.rounds = MORNINGS) });
  return trip.outcome !== 'quit' && (site.rounds < 0 || site.rounds > (visit.kind === 'morning' ? 1 : 0));
};

export async function sit(site: Site, visit: Visit, desk: Hands, show: Show): Promise<Trip> {
  const trip = new Trip(site, visit, desk, show, new Patience(START[visit.kind])),
    before = visits.last(site.id),
    first = visit.n === 1,
    // If it never opened before, this is the first time she's seen it, whatever number visit it is.
    fresh =
      first ||
      (visits.of(site.id).every((v) => v.id === visit.id || isDoor(v.outcome)) && !gripes.open(site.id).length);
  if (site.ours && site.want) trip.errand = site.want;
  show.send({
    ev: 'hello',
    site: { id: site.id, host: site.host, name: site.name, url: site.url },
    n: visit.n,
    kind: visit.kind,
    patience: trip.P.now,
    knit: site.knit,
  });
  if (!fresh) {
    trip.want = site.want ?? 'see what is new';
    trip.guess = site.guess ?? '';
  }
  trip.bare = !!notes.get(`bare:${site.id}`);
  const o = await trip.arrive(site.url, visit.kind === 'winback' ? 'winback' : first ? 'start' : 'again');
  if (o.ok && o.plain) sites.set(site.id, { url: (site.url = site.url.replace(/^https/, 'http')) }); // so that's its address from now on
  let straw: Gripe | null = null,
    reminded = '',
    about = '';

  if (!o.ok) await trip.shutOut(o.problem!, o.status);
  else {
    const dressed =
      first || !site.knit
        ? desk
            .badge()
            .catch(() => null)
            .then((b) => {
              const k = knit(b ? Buffer.from(b.png, 'base64') : null, site.host);
              sites.set(site.id, { knit: k });
              site.knit = k;
              show.send({ ev: 'sweater', knit: k });
            })
        : null;
    if (fresh) {
      if (!first) trip.fact('It let you in this time. The other times you never got through the door.');
      const l = await desk.look();
      about = `${l.title}. ${l.about}. ${l.heading}. ${l.words.slice(0, 500)}`;
      if (!site.name) {
        site.name = short(l.title.split(/\s[|·–—:-]\s/)[0] || site.host, 40);
        sites.set(site.id, { name: site.name });
      }
      reminded = await remind(about, site.host);
      if (await trip.firstLook(o, reminded)) await trip.use();
    } else {
      const old = gripes.open(site.id);
      save(visit.id, 'first.jpg', await desk.photo());
      trip.fact(
        `You came back to see whether anything had changed.${old.length ? '' : ' You had no complaints about it last time.'}`,
      );
      await goBack(trip, o, old, visit.kind === 'winback');
      straw = lastStraw(trip);
      const better = trip.changes.some((c) => c.state !== 'still'),
        sulk = visit.kind === 'winback' && !better && old.length > 0;
      if (straw || sulk) {
        trip.outcome = 'quit';
        straw ??= old[0];
      } else if (!trip.P.gone) {
        if (pathOf((await desk.look()).url) !== pathOf(trip.startUrl)) {
          await desk.go({ url: site.url });
          trip.trail.push(site.url);
        }
        if (
          before?.outcome !== 'did-it' ||
          site.id.startsWith('plantsitter') ||
          !(await trip.newErrand(visits.of(site.id).flatMap((v) => v.story?.want ?? [])))
        )
          trip.fact(`Then you tried again to ${trip.want}.`);
        await trip.use(7, trip.clock + 55000);
      } else trip.outcome = 'left';
    }
    await Promise.race([dressed, new Promise((r) => setTimeout(r, 1500))]);
  }

  if (!first) trip.settleUp();

  // Getting up.
  const lasted = trip.clock;
  show.send({ ev: 'phase', phase: 'leaving', outcome: trip.outcome, lasted, patience: trip.P.now });
  if (trip.outcome === 'quit') {
    show.hush();
    void trip.sayMoment('quit', 'leaving');
  } else if (trip.outcome === 'left') {
    show.hush();
    void trip.sayMoment('leaving', 'leaving');
  } else if (trip.outcome === 'enough') void trip.sayMoment('enough', trip.P.mood);
  const storage = o.ok ? await desk.storage().catch(() => null) : null;
  await show.breathe(0.9);

  show.send({ ev: 'phase', phase: 'writing' });
  const since = before
    ? `The last time was ${ago(Date.now() - before.started)}, and it ended like this: ${HOW[before.outcome as Outcome] ?? 'nothing much came of it'}.`
    : '';
  const tomorrow = mornings(site, visit, trip);
  const w = await writeUp(trip, { n: visit.n, kind: visit.kind, straw, since, reminded, tomorrow });

  // Filing.
  for (const h of trip.complaints().filter((x) => x.kind !== 'still-there')) {
    const n = w.notes.find((x) => x.event === h.id)!;
    gripes.add({
      site: site.id,
      visit: visit.id,
      event: h.id,
      kind: h.kind,
      title: n.title,
      why: n.why,
      fix: n.fix,
      fact: h.fact,
      page: h.page,
      ref: h.ref ?? null,
      photo: h.photo ?? null,
      box: h.box ?? null,
      cost: -h.cost - (h.again ?? 0),
      measured: h.measured ?? null,
      sure: h.sure ?? null,
    });
  }
  for (const c of trip.changes)
    gripes.set(c.gripe.id, c.state === 'still' ? { times: c.gripe.times + 1 } : { state: c.state, closed: visit.id });
  visits.set(visit.id, {
    ended: Date.now(),
    lasted,
    patience: trip.P.now,
    outcome: trip.outcome,
    diary: w.diary,
    writer: w.writer,
    closing: trip.spoken.at(-1),
    first_photo: o.ok ? 'first.jpg' : null,
    story: {
      facts: trip.facts,
      happened: trip.happened,
      notes: w.notes,
      guess: trip.guess,
      want: trip.want,
      about: trip.really,
      first: trip.firstPress,
      steps: trip.steps,
      status: o.status,
      opened: o.ms,
      said: trip.spoken,
    },
  });
  sites.set(site.id, {
    status: trip.outcome === 'quit' ? 'quit' : 'visiting',
    seen: Date.now(),
    ...(first ? { guess: trip.guess, want: trip.firstWant || trip.want } : {}),
    ...(storage ? { storage } : {}),
  });
  notes.set('usage', { day: today(), used: usage() });
  if (first && o.ok && about && !site.id.startsWith('plantsitter'))
    void remember(site.id, site.host, about, {
      sort: `a place that is ${short(
        trip.guess
          .replace(/^(it('s| is|looks like)?|this is)\s+/i, '')
          .replace(/\.$/, '')
          .replace(/^(A|An|The|Some|Somewhere)\b/, (w) => w.toLowerCase()),
        90,
      )}`,
      went: HOW[trip.outcome] ?? 'nothing much came of it',
    });
  show.finish({ site: site.id, visit: visit.id, outcome: trip.outcome, lasted, patience: trip.P.now });
  return trip;
}
const ago = (ms: number) => {
  const h = ms / 3600e3;
  return h < 1.5
    ? 'earlier today'
    : h < 20
      ? 'this morning or last night'
      : h < 36
        ? 'yesterday'
        : `${Math.round(h / 24)} days ago`;
};
export { clock };

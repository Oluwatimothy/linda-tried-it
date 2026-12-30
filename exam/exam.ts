// Linda's exam. She's sent to Plantsitter as it is (ten mistakes) and to the repaired
// version (none). Then this file, not an AI, marks what she complained about.
//
//   node exam/exam.ts broken 1     one visit to the broken one
//   node exam/exam.ts fixed 1      one visit to the repaired one
//   node exam/exam.ts marks        add everything up
//
// It needs a public address for Plantsitter (LINDA_HOME_URL), because the laptop
// won't open private ones, or LINDA_PRACTICE_HOST when developing.
import { MISTAKES } from '../plantsitter/site.ts';
import { isComplaint, type Kind } from '../home/patience.ts';
import { borrow } from '../home/laptop.ts';
import { Show } from '../home/show.ts';
import { sit } from '../home/sit.ts';
import { newId, notes, sites, visits } from '../home/store.ts';
import { restoreUsage, visitsLeft } from '../home/mind.ts';

const HOME = process.env.LINDA_HOME_URL ?? 'https://linda-tried-it-b63by.sprites.app',
  [what = 'marks', times = '1'] = process.argv.slice(2);
interface Paper {
  fixed: boolean;
  visit: string;
  kinds: Kind[];
  pages: string[];
  complaints: string[];
  /** Google was too busy to give her any words at first sight. It still counts: it could happen to you. */
  speechless: boolean;
  at: number;
}
const papers = () => notes.get<Paper[]>('papers') ?? [];
const spent = notes.get<any>('usage');
if (spent) restoreUsage(spent.used, spent.day); // her exam comes out of the same free allowance as everybody's visits

async function attempt(fixed: boolean) {
  const id = `plantsitter-${newId(5)}`,
    site = sites.add({
      id,
      url: `${HOME}/plantsitter/${id}/`,
      host: 'plantsitter',
      name: 'Plantsitter',
      ours: 1,
      want: 'get someone to water my fern on Saturday',
    });
  notes.set(`practice:${id}`, { fixed });
  const visit = visits.add({ site: id, kind: 'first' }),
    show = new Show(visit.id);
  show.quiet = process.env.VOICE !== '1';
  const laptop = await borrow((ev, f) => show.send(ev, f));
  try {
    const trip = await sit(site, visit, laptop, show);
    if (trip.notes.speechless && visitsLeft() < 1) {
      console.log("Today's free allowance ran out in the middle of this one, so it doesn't count. Try again tomorrow.");
      process.exitCode = 1;
      return false;
    }
    const bad = trip.happened.filter((h) => isComplaint(h.kind));
    const paper: Paper = {
      fixed,
      visit: visit.id,
      kinds: bad.map((h) => h.kind),
      pages: [...new Set(trip.seen)],
      complaints: bad.map((h) => `${h.kind}: ${h.fact}`),
      speechless: !!trip.notes.speechless,
      at: Date.now(),
    };
    notes.set('papers', [...papers(), paper]);
    console.log(
      JSON.stringify({
        fixed,
        visit: visit.id,
        outcome: trip.outcome,
        patience: trip.P.now,
        kinds: paper.kinds,
        pages: paper.pages.map((p) => p.replace(/^.*plantsitter-\w+/, '')),
      }),
    );
    if (fixed) for (const c of paper.complaints) console.log('  FALSE COMPLAINT', c);
  } finally {
    await laptop.close();
  }
}
/** Where you'd have to go to meet each mistake. She can't be marked down for a page she never reached. */
const WHERE: Record<string, RegExp> = { pricing: /\/pricing/, slow: /\/find/, picture: /\/find/, nosy: /\/book/ };
function marks() {
  const all = papers(),
    broken = all.filter((p) => !p.fixed),
    good = all.filter((p) => p.fixed),
    found: Record<string, number> = {},
    reached: Record<string, number> = {};
  for (const m of MISTAKES) {
    const met = broken.filter((p) => !WHERE[m.id] || p.pages.some((u) => WHERE[m.id].test(u)));
    reached[m.id] = met.length;
    found[m.id] = met.filter((p) => p.kinds.some((k) => (m.kinds as readonly string[]).includes(k))).length;
  }
  const exam = {
    when: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    visits: broken.length,
    found,
    reached,
    perVisit: broken.map(
      (p) => MISTAKES.filter((m) => p.kinds.some((k) => (m.kinds as readonly string[]).includes(k))).length,
    ),
    falseOnFixed: good.reduce((n, p) => n + p.kinds.length, 0),
    fixedVisits: good.length,
    speechless: all.filter((p) => p.speechless).length,
  };
  notes.set('exam', exam);
  console.log(JSON.stringify(exam, null, 1));
}
if (what === 'marks') marks();
else for (let i = 0; i < +times; i++) if ((await attempt(what === 'fixed')) === false) break;
process.exit();

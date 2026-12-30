// The owner's notebook. Linda belongs to somebody, and this is how that somebody tells
// her where to go every morning and what may be shown on the fridge.
//
//   node home/owner.ts                              what's in the notebook
//   node home/owner.ts round <url|site> [mornings]  put a place on her rounds (-1, the default, is every morning)
//   node home/owner.ts fridge <site> [order]        show it to everybody (0 takes it down)
//   node home/owner.ts ours <site> "<errand>"       a place the owner built: she may press the last button there
//   node home/owner.ts name <site> "<name>"         what to call it
//   node home/owner.ts film <visit>                 the recording on the front page
//   node home/owner.ts proof <visit>                the receipt on the front page
//   node home/owner.ts practice <site> fixed|broken flip the switch on a practice website
//   node home/owner.ts forget <site>                as if she'd never been (copies already in Box stay in Box)
import { notes, sites, visits, newId } from './store.ts';
import { tidyUrl } from './safety.ts';
import { HOME } from './pages.ts';
import { forget } from './memory.ts';

const [what = 'list', a = '', b = ''] = process.argv.slice(2);
const site = (x: string) => {
  if (x === 'plantsitter') {
    const id = `plantsitter-${newId(5)}`;
    return sites.add({
      id,
      url: `${HOME}/plantsitter/${id}/`,
      host: 'plantsitter',
      name: 'Plantsitter',
      ours: 1,
      want: 'get someone to water my fern on Saturday',
    });
  }
  const url = tidyUrl(x),
    s =
      sites.get(x) ??
      (url ? (sites.byUrl(url) ?? sites.add({ url, host: new URL(url).host.replace(/^www\./, '') })) : null);
  if (!s) {
    console.error('no such place:', x);
    process.exit(1);
  }
  return s;
};
if (what === 'round') {
  const s = site(a);
  sites.set(s.id, { rounds: +(b || -1) });
  console.log(s.id, 'is on her rounds');
} else if (what === 'fridge') {
  const s = site(a);
  sites.set(s.id, { shown: +(b || 1) });
  console.log(s.id, +(b || 1) ? 'is on the fridge' : 'came down');
} else if (what === 'ours') {
  const s = site(a);
  sites.set(s.id, { ours: 1, want: b || null });
  console.log(s.id, 'is ours');
} else if (what === 'name') {
  const s = site(a);
  sites.set(s.id, { name: b });
  console.log(s.id, 'is called', b);
} else if (what === 'practice') {
  const s = site(a);
  notes.set(`practice:${s.id}`, { fixed: b === 'fixed' });
  console.log(s.id, 'is', b);
} else if (what === 'forget') {
  const s = sites.get(a);
  if (!s) {
    console.error('no such place:', a);
    process.exit(1);
  }
  sites.forget(s.id);
  console.log(s.id, 'is forgotten,', (await forget(s.id)) ? 'and so is the feeling of it' : 'though not by Pinecone');
} else if (what === 'film' || what === 'proof') {
  if (!visits.get(a)?.diary) {
    console.error('no such visit');
    process.exit(1);
  }
  notes.set(what, a);
  console.log(what, a);
} else
  for (const s of new Map([...sites.shown(), ...sites.due()].map((x) => [x.id, x])).values())
    console.log(
      s.id.padEnd(26),
      s.host.padEnd(22),
      `fridge ${s.shown}`,
      `rounds ${s.rounds}`,
      s.status,
      visits
        .of(s.id)
        .map((v) => `${v.n}:${v.id}:${v.outcome}:${v.patience}:${v.writer}`)
        .join(' '),
    );

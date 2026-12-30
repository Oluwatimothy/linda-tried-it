// The diary. A model writes it, but only from the list of things that were measured,
// and this file marks its homework: every problem has to be a real one, every number
// has to be in the facts, and if it can't manage that, the plain version is used.
import { compose, judge, words } from './mind.ts';
import { RULES, isComplaint, type Kind } from './patience.ts';
import { clock, numbers, short, stray, type Happening, type Trip } from './visit.ts';
import { atTheDoor, isDoor } from './doors.ts';
import { oneStop } from './grammar.ts';
import { plainPage } from './plain.ts';
import type { Diary, Gripe } from './store.ts';

export interface Note {
  event: string;
  title: string;
  why: string;
  fix: string;
}
export interface Written {
  diary: Diary;
  notes: Note[];
  writer: string;
}

const OFFICE =
  /\b(UI|UX|CTA|user experience|interface|landing page|hero section|modal|onboarding|functionality|seamless|intuitive|responsive design|call to action|navigation menu|as an AI|language model)\b/i;
const PAGES = [
  `Somebody worked hard on this one, you can tell. I needed a hotel for my sister's birthday and it asked me how I would like to feel. I would like to feel like I have a hotel.

The big orange button does nothing. I am not bad with computers. That button is bad. I found the real way in at the very bottom, in letters the size of ants, and after that it was lovely. A room with a balcony, two clicks.

I closed the lid on a good note. Whoever made the second half should have a word with whoever made the first.`,
  `It calls itself a second brain. I have had the first one for sixty-six years and it still knows where the scissors are. All I wanted was a shopping list.

It gave me a tour instead. Seven little boxes, each one pointing at a thing I had not asked about, like a new teacher showing you the building when you only came to fix the clock. When it finally let go of my arm I pressed New, and a clean white page opened, and I wrote eggs.

Eggs stayed. I will say that for it. I closed the lid and went out and bought them.`,
];
const LETTER = `I have been to see you three times now, and three times the Save button has looked me in the eye and done nothing. I don't think you are bad people. I think nobody told you. So I am telling you.

The soup page was lovely. I made the soup. I wrote the recipe on the back of an envelope, because your button wouldn't keep it, and the envelope has never once let me down.

I am going to cook from the envelope now. I hope somebody presses that button for you one day and something happens. I would have liked to see it.`;
const HOW = `What makes your writing good: plain short sentences, one after another. You say what the thing said, and then what you'd have said back. You leave things out. Pick the three or four moments that mattered and let the rest go. A comparison now and then, never two in a row, and never one that explains itself. You don't sum up and you don't sigh. The last sentence is something you did, or will do, not something you learned.`;
const ONES =
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
      ' ',
    ),
  TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' '),
  COUNTED = new RegExp(
    `\\b((?:${TENS.slice(2).join('|')})(?:-(?:${ONES.slice(1, 10).join('|')}))?|${ONES.slice(3).join('|')})\\s+(times|seconds|minutes|boxes|pictures|pages|buttons|visits|scrolls|clicks|links)\\b`,
    'gi',
  );
const inFigures = (w: string) => {
  const [a, b] = w.toLowerCase().split('-'),
    t = TENS.indexOf(a);
  return t > 1 ? t * 10 + (b ? ONES.indexOf(b) : 0) : ONES.indexOf(a);
};
/** "Three times" is a claim. So is "sixteen seconds". They have to be in the facts too, though "about forty seconds" is fair when it was thirty-eight. */
const uncounted = (text: string, facts: string) => {
  const known = numbers(facts),
    near = [...known].map(Number).filter((n) => !Number.isNaN(n));
  return [...text.matchAll(COUNTED)].find((m) => {
    const n = inFigures(m[1]);
    if (known.has(String(n)) || new RegExp(`\\b${m[1]}\\s+${m[2]}`, 'i').test(facts)) return false;
    return !(/seconds/i.test(m[2]) && near.some((k) => Math.abs(k - n) <= (n % 10 ? 1 : 4)));
  })?.[0];
};
const sentences = (p: string) => p.split(/(?<=[.!?]["”]?)\s+/).filter((l) => l.length > 24);
/** The same sentence in two paragraphs. It happens when a writer asked for one paragraph hands back the whole page. */
export const twice = (p: string, others: string[]) => sentences(p).find((l) => others.some((o) => o.includes(l)));
/** Models Love A Heading Like This. She doesn't write that way. Names keep their capitals. */
export function plainCase(h: string, facts: string) {
  const w = h.split(' '),
    big = (x: string) => /^["“'‘]?[A-Z][a-z]/.test(x) || x === 'A';
  if (w.length < 3 || w.slice(1).filter(big).length < (w.length - 1) * 0.5) return h;
  const names = new Set([
      ...(facts.match(/(?<=[a-z,] )[A-Z][\w’'-]+/g) ?? []),
      'Gerald',
      'Linda',
      'Knoxville',
      'Tennessee',
      ...['British', 'American', 'English', 'French', 'German', 'Spanish', 'Italian', 'Google', 'Christmas'],
    ]),
    bare = (x: string) => x.replace(/^\W+|\W+$/g, '').replace(/[’']s$/, '');
  return [
    w[0],
    ...w.slice(1).map((x) => (big(x) && !names.has(bare(x)) ? x.replace(/[A-Z]/, (c) => c.toLowerCase()) : x)),
  ].join(' ');
}
/** And the place gets its own name, spelled the way it spells it. */
export const named = (h: string, name: string) =>
  /[A-Z]/.test(name) && name.length > 4
    ? h.split(new RegExp(`\\b${name.replace(/[^\w ]/g, '\\$&')}\\b`, 'i')).join(name)
    : h;
/** The line that goes on the picture people share: whichever would make a stranger smile without reading the rest. */
export async function bestLine(page: { entry: string[]; again: string; good?: string }) {
  const whole = [...page.entry, page.again, page.good ?? '']
      .flatMap((p) => p.split(/(?<=[.!?]"?)\s+(?=["A-Z])/))
      .filter((l) => l.length > 26 && l.length < 116 && (l.match(/"/g) ?? []).length % 2 === 0),
    known = whole.filter((l) => !/\bGerald\b|closed the lid|shut the/i.test(l)),
    lines = (known.length ? known : whole).slice(0, 14); // nobody out there has met Gerald
  if (lines.length < 2) return lines[0];
  const a = await judge(
    "Lines from a dry, funny woman's diary about using a website. One of them goes on a picture that people will share.",
    [],
    {
      line: {
        type: 'choice',
        instructions: 'Which one is the funniest that still makes sense to somebody who has read nothing else?',
        criteria: Object.fromEntries(lines.map((l, i) => [`l${i}`, l])),
      },
    },
    3500,
  );
  return a.line?.choice ? lines[+a.line.choice.slice(1)] : undefined;
}
/** What's wrong with a page she's written, in words, so whoever wrote it can put it right. */
/** Whether she's going back tomorrow isn't up to her mood, so her last line has to agree with her alarm clock. */
export const wavering = (again: string, tomorrow: boolean): string =>
  tomorrow
    ? /\b(next (week|month|year)|probably not|might|maybe|perhaps|(not|won['’]t) (be|come|go|coming|going) back|never|if I ever|some ?day|one day|no plans)\b/i.test(
        again,
      )
      ? 'you are going back there tomorrow morning, so say that and not that you might'
      : ''
    : /\btomorrow\b|\bin the morning\b/i.test(again)
      ? 'nobody has asked you to go back tomorrow, so leave tomorrow out'
      : '';
export function faults(text: string, facts: string): string {
  const seen = facts.toLowerCase(),
    office = [...text.matchAll(new RegExp(OFFICE, 'gi'))].map((m) => m[0]).find((w) => !seen.includes(w.toLowerCase()));
  if (office) return `you would never say "${office}"`;
  const score =
    /\b(\d+|[a-z]+-[a-z]+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|[a-z]+ty) (points? of )?patience\b/i.exec(
      text,
    )?.[0];
  if (score) return `take out "${score}", because nobody counts their own patience`;
  const day = /\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\b/i.exec(text)?.[0];
  if (day && !seen.includes(day.toLowerCase())) return `it wasn't ${day}, so take that out`;
  if (/\bGerald(?: and I)?\b[^.!?]{0,40}\b(?:water(?:s|ed|ing)?|our|his)\b[^.!?]{0,20}\bfern\b/i.test(text))
    return "Gerald is your fern, so he can't water one or have one";
  const n = stray(text, facts) || uncounted(text, facts);
  return n ? `"${n}" isn't in the facts, so take that number out` : '';
}

const ENDING: Record<string, string> = {
  'did-it': 'You got what you came for.',
  'last-step':
    "You got right to the end and stopped before the last button, because you don't press the last button on somebody else's website.",
  left: 'You ran out of patience and left.',
  enough: 'You had seen enough, so you closed the lid. You never quite got what you came for.',
  'sign-in':
    "It wouldn't let you see anything without an account, and you don't open accounts on other people's websites.",
  'robot-wall':
    "Then it asked you to prove you're not a robot. You are one, and you don't lie about it, so you went home without finishing.",
  quit: 'You are done with this website.',
};

export async function writeUp(
  trip: Trip,
  o: { n: number; kind: string; straw: Gripe | null; since: string; reminded: string; tomorrow: boolean },
): Promise<Written> {
  const problems = trip.complaints().sort((a, b) => a.cost - b.cost),
    top = problems.filter((h) => h.kind !== 'still-there').slice(0, 6),
    first = o.n === 1;
  const facts = [
      `Today is ${new Date(trip.visit.started).toLocaleString('en-US', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', timeZone: process.env.LINDA_TZ ?? 'America/New_York' })}.`,
      `The website is ${trip.site.host}. ${first ? 'It was your first time there.' : `This was visit number ${o.n}. ${o.since}`}`,
      ...trip.facts,
      `You were there for ${clock(trip.clock)}. You started with ${o.kind === 'winback' ? 45 : 100} patience and finished with ${trip.P.now}. ${ENDING[trip.outcome] ?? ''}`,
      ...(o.reminded ? [`It reminded you of ${o.reminded}.`] : []),
    ],
    all = facts.join('\n');
  if (trip.shut && isDoor(trip.outcome))
    return {
      notes: problems.map(plainNote),
      writer: 'her own hand',
      diary: atTheDoor(trip.outcome, trip.site.host, trip.status, o.n),
    };
  const letter = trip.outcome === 'quit',
    patient = o.kind === 'morning';
  const changes = trip.changes.map((c) => ({
    id: c.gripe.id,
    title: c.gripe.title || short(c.gripe.fact, 70),
    state: c.state,
    then: c.gripe.photo ? `${c.gripe.visit}/${c.gripe.photo}` : undefined,
    now: c.now ? `${trip.visit.id}/${c.now}` : undefined,
    box: c.gripe.box ?? undefined,
    boxNow: c.boxNow,
  }));

  const task = letter
    ? `Write your goodbye letter to whoever built ${trip.site.host}. You have told them about the same thing ${o.straw!.times + 1} visits running and it is still there: "${o.straw!.title || o.straw!.fact}". You are leaving for good, and you mean it. Talk to them: "you", not "the website". Be kind, dry and final. If something was good, say it. Don't scold and don't list everything that's wrong. Leave out the greeting and the signature.

${HOW}

A letter you once wrote to somebody else, so you know how you say goodbye. Don't borrow from it:
"${LETTER}"`
    : `Write today's page in your diary about ${trip.site.host}. First paragraph: what you thought it was, and what you wanted. Second: what happened when you tried${first ? '' : ", and what has or hasn't changed since last time"}. Third: how it ended. It's private, so be honest, and be funny in the way you are funny: by noticing things exactly. Use the exact words that were on the buttons. "Hon" at most once on the page, usually not at all. Don't begin with "I thought" or "I stopped by". Begin in the middle of things.

${HOW}

Two pages from last month, about other websites, so you know how you write. Don't borrow from them:
"${PAGES[0]}"

"${PAGES[1]}"`;
  // She doesn't need to hear the prices, only what happened.
  const heard = facts
      .map(
        (f) =>
          `- ${f
            .replace(/\[e\d+\] /, '')
            .replace(/ That cost \d+ patience\./, '')
            .replace(/You started with \d+ patience and finished with \d+\. /, '')}`,
      )
      .join('\n'),
    known = `${all} ${trip.guess} ${trip.want} thirty-one years sixty-six${o.tomorrow ? ' tomorrow at seven' : ''}`;
  type Page = { heading: string; entry: string[]; again: string; good: string };
  const write = () =>
    compose<Page>(
      `${task}\n\nEverything that happened, in order. All of it is true and nothing else happened:\n${heard}\n\nThings you have already said out loud, which you must not repeat: ${trip.spoken
        .slice(-14)
        .map((x) => `"${x}"`)
        .join(' ')}`,
      {
        type: 'object',
        required: ['moments', 'answers', 'entry', 'again', 'good', 'heading'],
        properties: {
          moments: {
            type: 'array',
            items: { type: 'string' },
            minItems: 3,
            maxItems: 4,
            description:
              'Before you write: the three or four moments that mattered, with the exact words from the screen.',
          },
          answers: {
            type: 'array',
            items: { type: 'string' },
            minItems: 3,
            maxItems: 4,
            description: "For each one, what you'd have said back to it, in your driest voice.",
          },
          entry: {
            type: 'array',
            items: { type: 'string' },
            minItems: 3,
            maxItems: 3,
            description: 'Three short paragraphs, 80 to 110 words altogether.',
          },
          again: {
            type: 'string',
            description: letter
              ? 'What would have to change for you to look in again, in one sentence.'
              : o.tomorrow
                ? 'You are going back there tomorrow morning, whatever you thought of it. Say so in your own way, and what you would like to find. One or two short sentences.'
                : 'You will only go back if somebody sends you. Say what you would like to find if they do. One or two short sentences.',
          },
          good: {
            type: 'string',
            description:
              'The one thing it did well, in one short sentence, only if what happened shows it. Otherwise an empty string.',
          },
          heading: {
            type: 'string',
            description: letter
              ? 'What you would write on the envelope, at most 6 words.'
              : 'What you would write at the top of the page, at most 7 words. Dry, and about this website only. Not just its name.',
          },
        },
      },
      (x) => {
        const n = Array.isArray(x.entry) ? x.entry.join(' ').split(/\s+/).length : 0;
        return x.entry?.length !== 3
          ? 'it has to be three paragraphs'
          : n < 45
            ? 'it is too short'
            : n > 190
              ? 'it is too long, keep it under 110 words'
              : x.entry.some((p, i) => twice(p, x.entry.slice(0, i)))
                ? 'you said the same thing in two paragraphs'
                : (!letter && wavering(x.again, o.tomorrow)) ||
                  faults([x.heading, ...x.entry, x.again, x.good].join(' '), known);
      },
      { patient },
    );

  // The notes for the builder are plain work, so a quick writer does them while the page is being written.
  const jotted = !top.length
    ? Promise.resolve(null)
    : words<{ notes: Note[] }>(
        `You tried ${trip.site.host}. You wanted to ${trip.want}. These things went wrong:\n${top.map((h) => `${h.id}: ${h.fact}${h.measured?.error ? ` (Behind the page, where you couldn't see it, the code said "${h.measured.error}".)` : ''}`).join('\n')}\n\nLeave one note for the builder about each of them.`,
        [],
        {
          type: 'object',
          required: ['notes'],
          properties: {
            notes: {
              type: 'array',
              items: {
                type: 'object',
                required: ['event', 'title', 'why', 'fix'],
                properties: {
                  event: { type: 'string', enum: top.map((h) => h.id) },
                  title: {
                    type: 'string',
                    description:
                      'What is wrong, stated plainly, at most 8 words. No joke here. If a button is involved, name it.',
                  },
                  why: {
                    type: 'string',
                    description:
                      'What it did to you, in your dry voice, one sentence of at most 18 words. Say something exact. No two notes may sound alike.',
                  },
                  fix: {
                    type: 'string',
                    description:
                      'What to change, one practical sentence of at most 24 words. Here you may use a technical word if it was in what you were told. Say what to do, never "check" or "ensure". Never invent a cause.',
                  },
                },
              },
            },
          },
        },
        {
          ms: 20000,
          think: 'low',
          most: 2200,
          tries: 4,
          check: (x) => (Array.isArray(x.notes) && x.notes.length ? '' : 'there are no notes'),
        },
      );

  // Read it back against the facts, paragraph by paragraph. A diary that makes things up is no use to anybody.
  const happened = `What really happened:\n${facts.join('\n')}`,
    TRUE = {
      true_description: 'Yes. The events in it did happen that way.',
      false_description:
        'No. It says something happened, or did not happen, that contradicts or is missing from the facts.',
    };
  const so = (x: string) => ({
    type: 'noul' as const,
    instructions: `Leaving aside jokes, comparisons, opinions and talk of her fern, is every event in this supported by what really happened? "${x}"`,
    criteria: TRUE,
  });
  const got = await write(),
    plain = plainPage({
      seed: trip.visit.id,
      host: trip.site.host,
      guess: trip.guess,
      want: trip.want,
      outcome: trip.outcome,
      first,
      happened: trip.complaints(),
      changes: trip.changes,
      straw: letter ? o.straw : null,
      gone: trip.P.gone,
      pressed: trip.pressed > 0,
      hunted: trip.happened.some((h) => h.kind === 'hunting'),
      tomorrow: o.tomorrow,
    }),
    v = got?.page;
  if (v) {
    const a = await judge(
      happened,
      [],
      { ...Object.fromEntries(v.entry.map((x, i) => [`p${i}`, so(x)])), ...(v.good ? { good: so(v.good) } : {}) },
      5000,
    );
    if ((a.good?.noul ?? 1) < 0.6) v.good = '';
    await Promise.all(
      v.entry.map(async (x, i) => {
        if ((a[`p${i}`]?.noul ?? 1) >= 0.4) return;
        console.warn(`writer: ${got!.by} made something up: ${x.slice(0, 160)}`);
        const w = await words<{ paragraph: string }>(
          `You wrote this in your diary about ${trip.site.host}, and part of it isn't what happened:\n"${x}"\n\nWrite only that paragraph again, about as long or shorter, keeping whatever was good in it and leaving out anything that isn't here:\n${heard}\n\nThe rest of the page stays as it is, so don't say any of this twice:\n${v.entry
            .filter((_, j) => j !== i)
            .map((y) => `"${y}"`)
            .join('\n')}`,
          [],
          { type: 'object', required: ['paragraph'], properties: { paragraph: { type: 'string' } } },
          {
            ms: 8000,
            think: 'low',
            most: 900,
            tries: 2,
            check: (y) =>
              typeof y.paragraph === 'string' && y.paragraph.length > 40
                ? twice(
                    y.paragraph,
                    v.entry.filter((_, j) => j !== i),
                  )
                  ? 'some of that is already on the page. Write only the one paragraph'
                  : y.paragraph.length > x.length * 1.7 + 60
                    ? 'it is too long'
                    : faults(y.paragraph, known)
                : 'it is too short',
          },
        );
        const b = w ? await judge(happened, [], { p: so(w.paragraph) }, 3500) : {};
        v.entry[i] = w && (b.p?.noul ?? 0) >= 0.4 ? w.paragraph : plain.entry[i];
      }),
    );
  }
  const jots = (await jotted)?.notes;

  // Somebody is going to act on the notes, so advice that guesses at a cause nobody saw is swapped for the plain kind.
  const mine = top.map((h) => ({ h, n: jots?.find((x) => x.event === h.id) })),
    checked = jots
      ? judge(
          'Notes about a website, each next to what was really observed.',
          [],
          Object.fromEntries(
            mine
              .filter((x) => x.n?.fix)
              .map(({ h, n }) => [
                h.id,
                {
                  type: 'noul' as const,
                  instructions: `Observed: ${h.fact}${h.measured ? ` (${JSON.stringify(h.measured).slice(0, 300)})` : ''}\nNote: "${n!.title}. ${n!.fix}"\nDoes the note say or assume anything about how the website works that was not observed?`,
                  criteria: {
                    true_description: 'Yes. It names a cause, a trigger or a detail that is not in what was observed.',
                    false_description: 'No. It only asks for the observed problem to be put right.',
                  },
                },
              ]),
          ),
          5000,
        )
      : {};
  const entry = v?.entry ?? plain.entry,
    again = v?.again ?? plain.again,
    [sound, quote]: [Record<string, { noul?: number }>, string | undefined] = await Promise.all([
      checked,
      bestLine({ entry, again, good: v?.good }),
    ]);
  const notes = mine.map(({ h, n }) =>
    n && n.title && n.fix && !OFFICE.test(n.why) && (sound[h.id]?.noul ?? 0) < 0.6
      ? { ...n, title: n.title.replace(/\.$/, '') }
      : { ...plainNote(h), ...(n?.why && !OFFICE.test(n.why) && !stray(n.why, all) ? { why: n.why } : {}) },
  );
  notes.push(...problems.filter((h) => !top.includes(h) && h.kind !== 'still-there').map(plainNote));
  return {
    notes,
    writer: got?.by ?? 'plain',
    diary: {
      heading: named(
        plainCase((v?.heading ?? plain.heading).replace(/\.$/, ''), `${all} called ${trip.site.name}`),
        trip.site.name,
      ),
      entry,
      again,
      quote,
      good: v?.good || undefined,
      letter: letter || undefined,
      changes: changes.length ? changes : undefined,
      reminded: o.reminded || undefined,
    },
  };
}

// ---- when no model can be had ----------------------------------------------------
const FIX: Partial<Record<Kind, string>> = {
  slow: 'Show something within three seconds, even if the rest arrives later.',
  'slow-press': "Answer the press straight away, even if it's only to show that something is on its way.",
  foggy: 'Say what people can do here in the first line, in words a neighbour would use.',
  cookies: 'Make it smaller, or leave it out if you only use the cookies you need.',
  popup: "Don't open anything over the page until somebody asks for it.",
  pestered: 'Ask for permission only after somebody presses something that needs it.',
  noise: 'Never start sound by itself.',
  jumpy: 'Leave room for pictures and boxes before they arrive, so nothing moves.',
  dead: 'Make the button do what it says, or take it away.',
  broke: 'Fix the error on this page, and show a way back if it happens again.',
  blank: 'Find out why this page is empty when it is opened directly.',
  nosy: 'Show the thing first and ask for details only when they are needed.',
  'not-that': 'Make the button say what it really does.',
  squint: 'Make these words bigger and darker.',
  circles: 'Take people somewhere new, or say why they are back.',
  'ate-it': 'Keep what people typed when something goes wrong.',
  'told-off': 'Say what is wrong and how to put it right, next to the box.',
  pictures: 'Put the missing picture back, or remove its frame.',
  sideways: 'Find the thing that is wider than the screen and let it shrink.',
  covered: 'Move whatever is lying on top of it.',
  'still-there': 'This is the same problem as last time. Please fix it before anything else.',
};
const TITLE: Partial<Record<Kind, string>> = {
  slow: 'The first page is slow to appear',
  foggy: "The first screen doesn't say what this is",
  cookies: 'A cookie box covers the page',
  popup: 'A box jumps out over the page',
  pestered: 'Asks for permission straight away',
  noise: 'Plays sound by itself',
  jumpy: 'The page moves while people read it',
  broke: 'A page shows an error',
  blank: 'A page comes up empty',
  nosy: 'Asks for details before showing anything',
  'not-that': 'A button leads somewhere unexpected',
  squint: 'Some words are too small or too pale',
  circles: 'People end up back where they started',
  'ate-it': 'The form empties itself after a mistake',
  'told-off': 'The form turns away what people type',
  pictures: "A picture doesn't load",
  sideways: 'The page slides sideways',
  'forgot-me': "It doesn't remember people",
};
const titleOf = (h: Happening) => {
  const n = h.ref?.name ? `"${short(h.ref.name, 40)}"` : '';
  return n && h.kind === 'dead'
    ? `${n} does nothing`
    : n && h.kind === 'covered'
      ? `${n} has something on top of it`
      : n && h.kind === 'slow-press'
        ? `${n} takes too long`
        : (TITLE[h.kind] ?? RULES[h.kind].says);
};
const plainNote = (h: Happening): Note => ({
  event: h.id,
  title: titleOf(h),
  why: h.fact,
  fix: FIX[h.kind] ?? 'Have a look at this one.',
});
/** The list a builder can hand straight to their coding assistant. Written by code, from measurements. */
export function handOver(site: { url: string; host: string }, open: Gripe[], link: string, when: Date) {
  if (!open.length) return '';
  const row = (k: string, v: unknown) =>
    v === undefined || v === null || v === '' ? '' : `   ${k}: ${Array.isArray(v) ? v.join(', ') : v}\n`;
  return `Linda, a user, tried ${site.url} on ${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} and reported ${open.length} problem${open.length === 1 ? '' : 's'}. Everything below was measured in a real browser.\n\n${open
    .map(
      (g, i) =>
        `${i + 1}. ${g.title}${g.times > 1 ? ` (${g.times} visits running)` : ''}\n${row('Page', g.page)}${row('Element', g.ref ? `${g.ref.kind} "${g.ref.name}"${g.ref.css ? `, ${g.ref.css}` : ''}` : '')}${row('What happened', oneStop(g.fact))}${Object.entries(
          g.measured ?? {},
        )
          .map(([k, v]) => row(`Measured, ${k}`, v))
          .join('')}${row('Suggestion', g.fix)}`,
    )
    .join('\n')}\nPlease fix these without changing anything else. Her diary: ${link}\n`;
}

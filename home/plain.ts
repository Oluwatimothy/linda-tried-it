// When every model is busy, Linda still keeps her diary. These are her own words, with
// the measured facts dropped in, so a visit never ends in an apology.
import { asI, oneStop } from './grammar.ts';
import type { Kind } from './patience.ts';
import type { Diary, Gripe } from './store.ts';
import type { Happening, Outcome } from './visit.ts';

const cut = (s: unknown, n = 70) => {
  const t = String(s ?? '');
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};
const TOLD: Partial<Record<Kind, (h: Happening, name: string) => string>> = {
  slow: (h) => `It took ${h.measured?.seconds ?? 'some'} seconds to show its face. I could have boiled an egg.`,
  'slow-press': (h, n) =>
    `I pressed ${n} and waited ${h.measured?.seconds} seconds. I have had faster service at the DMV.`,
  foggy: (h) =>
    `The biggest words said "${cut(h.measured?.['biggest words'], 90)}" I read them twice and I still couldn't tell you what they do there.`,
  cookies: () => 'There was a cookie box in the way before I had read a word. There always is.',
  popup: () => 'Something jumped out at me while I was reading. I closed it. It did not apologize.',
  pestered: (h) =>
    `It asked ${h.measured?.what === 'location' ? 'where I live' : 'to send me notifications'} before we had been introduced.`,
  noise: () => 'It started making noise by itself. Gerald did not care for that.',
  jumpy: () => 'The words moved while I was reading them. I held still. They did not.',
  dead: (h, n) =>
    h.again
      ? `I pressed ${n}. Nothing. I pressed it again, politely. Nothing again. That is a picture of a button.`
      : `I pressed ${n} and nothing happened.`,
  broke: () => 'One of the pages was just an error, sitting there with the door open.',
  blank: () => 'One page was empty. I have a drawer full of those.',
  nosy: () => 'It wanted my details before it had shown me a thing. I have had dates like that.',
  'not-that': (h, n) => `I pressed ${n} and got something else altogether.`,
  squint: () => 'The useful part was written in letters the size of ants, in a color you could call hopeful.',
  circles: () =>
    'I went round in a circle and ended up where I started, like a new substitute looking for room twelve.',
  'ate-it': () => 'Then it threw away everything I had typed and handed me the empty form again.',
  'told-off': (h) =>
    `I did what it asked and it told me off. It said "${cut(h.measured?.says, 90)}" I have filled in a great many forms and that is no way to talk to a person.`,
  pictures: () => "There was a gap where somebody's picture should have been.",
  sideways: () => 'The page slid about sideways, like a tray in a van.',
  covered: (h, n) => `I could see ${n}. I couldn't get to it, because something was lying on top.`,
  'still-there': () => 'Same as last time. I did write it down for them.',
};
const ENDED: Partial<Record<Outcome, string | string[]>> = {
  'did-it': [
    'And I got what I came for. I told Gerald, and he took it well.',
    "That was what I came for, so I took it and closed the lid. You don't hang about in a shop once you've paid.",
    'It worked, and I went and put the kettle on. That is the best thing I can say about a website.',
    'So that was that. I had set the whole morning aside for it, and now I have a morning.',
    "I got it done while my coffee was still hot. I don't know when that last happened.",
  ],
  'last-step': [
    "I got right to the end and stopped there, because I don't press the last button on somebody else's website. It was all going rather well.",
    "The last button was right there. I left it alone, because I don't press the last one on somebody else's website. I looked at it for a while, though.",
  ],
  left: [
    'That was the last of my patience. I closed the lid and watered Gerald, who has never once asked for my email.',
    'I closed the lid then. Not hard. Just all the way.',
    "I know when I'm not getting anywhere. I closed the lid and did the crossword, which was also difficult, but it meant to be.",
    'That was enough of that. I went and sorted the spoon drawer, and every spoon was where it said it would be.',
    'So I got up. Gerald needed turning toward the window, and that took no time at all.',
  ],
  enough: [
    'I had seen enough. I closed the lid and went to see about lunch.',
    "I had a good look round and I didn't find it. I closed the lid and went to see if the mail had come. It had.",
    'It may well be in there somewhere. I have a fern to see to.',
    'I gave it a fair go, and then I gave Gerald his water.',
  ],
  'sign-in':
    "It wouldn't show me anything without an account, and I don't open accounts on other people's websites. So we stood on either side of the door for a while, and then I went home.",
  'robot-wall': "Well, I am a robot, and I don't tell stories about it. So I left the little box alone and went home.",
};

const pick = (x: string | string[], seed: string) =>
  typeof x === 'string' ? x : x[[...seed].reduce((n, c) => n + c.charCodeAt(0), 0) % x.length];

export function plainPage(o: {
  seed: string;
  host: string;
  guess: string;
  want: string;
  outcome: Outcome;
  first: boolean;
  happened: Happening[];
  changes: { state: string }[];
  straw: Gripe | null;
  gone: boolean;
  pressed: boolean;
  hunted?: boolean;
  tomorrow?: boolean;
}): Diary {
  if (o.straw)
    return {
      heading: 'To whoever built this',
      entry: [
        `I have been to see you ${o.straw.times + 1} times now, and I have told you about the same thing every time. ${oneStop(asI(o.straw.fact))}`,
        "I don't think you are bad people. I think you are busy, or nobody passed on my note. I ran a front office. I know what happens to notes.",
        'I am going to water Gerald now, and I am not coming back. I hope somebody presses it one day and something happens.',
      ],
      again: 'If you fix that one thing, ask me nicely.',
      letter: true,
    };
  const worst = o.happened
      .filter((h) => TOLD[h.kind])
      .sort((a, b) => a.cost - b.cost)
      .filter((h, i, all) => all.findIndex((x) => x.kind === h.kind) === i)
      .slice(0, 3)
      .sort((a, b) => a.at - b.at),
    fixed = o.changes.filter((c) => c.state !== 'still').length,
    still = o.changes.length - fixed;
  const news = o.first
    ? ''
    : fixed && !still
      ? 'They have been busy. Everything on my list was put right. '
      : fixed
        ? `${fixed === 1 ? 'One thing' : 'Some things'} on my list had been put right, and ${still === 1 ? 'one had' : 'some had'} not. `
        : still
          ? 'Nobody had touched my list. '
          : '';
  return {
    heading: o.outcome === 'did-it' ? 'That went rather well' : o.first ? 'I went to have a look' : 'Back again',
    entry: [
      `${o.guess ? `At first glance I took it for this: ${o.guess.charAt(0).toLowerCase() + o.guess.slice(1).replace(/\.$/, '')}. ` : ''}${o.want ? `All I wanted was to ${o.want.replace(/\.$/, '')}.` : `I went to look at ${o.host}.`}`,
      news +
        (worst.length
          ? worst.map((h) => TOLD[h.kind]!(h, h.ref?.name ? `"${cut(h.ref.name, 40)}"` : 'it')).join(' ')
          : o.pressed
            ? 'Everything I pressed did what it said it would, which is rarer than you would think.'
            : o.hunted
              ? "I went a long way down that page, and what I wanted wasn't anywhere I looked."
              : 'Nothing on it got in my way, which is rarer than you would think.') +
        (o.outcome === 'robot-wall' ? " Then it asked me to prove I'm not a robot." : ''),
      pick(ENDED[o.outcome] ?? ENDED.enough!, o.seed),
    ],
    again: o.tomorrow
      ? o.gone
        ? "I'll be back in the morning. That leaves somebody all day to find a screwdriver."
        : o.outcome === 'did-it'
          ? "I'll look in again in the morning. I like a place that works."
          : "I'll look in again in the morning and see who read this."
      : o.gone
        ? 'Not today. Ask me again when somebody has been at it with a screwdriver.'
        : o.outcome === 'did-it'
          ? "I'll look in again. I like a place that works."
          : "I'll look in again and see who read this.",
  };
}

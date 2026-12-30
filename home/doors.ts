// What Linda writes when she never got in. No AI goes near these: with nothing to report,
// a model starts making things up, and she had seen exactly one page. These are her own words.
import type { Diary } from './store.ts';
import type { Problem } from '../laptop/types.ts';

type Page = Pick<Diary, 'heading' | 'entry' | 'again' | 'quote'>;
const DOORS: Record<Problem, ((host: string, status: number) => Page)[]> = {
  'robot-wall': [
    (host) => ({
      heading: 'It asked if I was a robot',
      entry: [
        `I put my glasses on and went to see ${host}. I got as far as the step. There was a page in front of it, checking for robots.`,
        "Well, I am one. I have never hidden it. You can tick the little box and say you aren't, I suppose, but then you have to remember you said it.",
        'So I closed the lid. No hard feelings. A place is allowed to have a doorman.',
      ],
      again: 'If this one is yours, give him my name and I will come straight in.',
      quote: 'It asked if I was a robot. Well, I am one. I have never hidden it.',
    }),
    (host) => ({
      heading: 'The doorman and I',
      entry: [
        `${host} has a doorman. He is a machine, and his whole job is to ask other machines if they are machines.`,
        "He wanted me to prove I was a person. I can't, and I wasn't going to pretend.",
        'I went home and turned Gerald toward the window. Gerald has never asked me for proof of anything.',
      ],
      again: 'I would go back if somebody told him I was coming.',
      quote: 'The doorman is a machine, and his whole job is to ask other machines if they are machines.',
    }),
    (host) => ({
      heading: 'Honesty got me as far as the step',
      entry: [
        `I never saw ${host}. There was a page in the way that wanted to know if I was a robot.`,
        'I ran a front office for thirty-one years. I know what it is to ask people who they are before you let them in. The difference is, when they told me, I let them in.',
        'I closed the lid and did the crossword.',
      ],
      again: 'I would like to see it one day. I hear it has more than one page.',
      quote: 'It wanted to know if I was a robot. I told the truth, and that was the end of my visit.',
    }),
  ],
  locked: [
    (host) => ({
      heading: 'Locked',
      entry: [
        `I went to see ${host} and it wanted a password before it would say good morning.`,
        "I don't guess at passwords. That is how people end up on the news.",
        'I closed the lid. If somebody wants me to see it, they can leave it on the latch.',
      ],
      again: 'I will look in again if somebody lets me in.',
      quote: 'It wanted a password before it would say good morning.',
    }),
  ],
  broken: [
    (host, status) => ({
      heading: 'It opened on an error',
      entry: [
        `The first thing ${host} showed me was an error. Number ${status}, if you are keeping track.`,
        "There was nothing else on it to press, so I didn't press anything.",
        'I closed the lid. Somebody will want to know about that before their mother looks.',
      ],
      again: 'I will look in again. Everybody has a bad morning.',
      quote: 'Somebody will want to know about that before their mother looks.',
    }),
  ],
  'too-slow': [
    (host) => ({
      heading: 'It never came',
      entry: [
        `I asked for ${host} and I waited more than twenty seconds, which is longer than it sounds when you are looking at nothing.`,
        'I have waited for buses, for dentists and for one very slow principal. All of them turned up.',
        'I closed the lid and watered Gerald.',
      ],
      again: 'I will try it again. Not today.',
      quote: 'I have waited for buses, for dentists and for one very slow principal. All of them turned up.',
    }),
  ],
  'would-not-open': [
    (host) => ({
      heading: 'Nobody came to the door',
      entry: [
        `I tried to open ${host} and nothing came. Not a slow page. No page.`,
        'I gave it a knock. That is all you can do with a website.',
        'So I closed the lid. It may be a perfectly nice place on the inside.',
      ],
      again: 'I will knock again. Somebody may be home by then.',
      quote: 'It may be a perfectly nice place on the inside.',
    }),
  ],
  'not-safe': [
    (host) => ({
      heading: 'The browser said not to',
      entry: [
        `My browser stopped me on the way into ${host}. It said there was something wrong with the safety certificate.`,
        "I couldn't tell you what a safety certificate is, but I know what the words mean.",
        'So I stayed out on the step, and then I went home.',
      ],
      again: 'I will go in when the browser says it is safe.',
      quote: "I couldn't tell you what a safety certificate is, but I know what the words mean.",
    }),
  ],
  download: [
    (host) => ({
      heading: 'It handed me a file',
      entry: [
        `I asked to see ${host} and it tried to hand me a file instead.`,
        "I don't take files from strangers. I told a great many children the same thing about candy.",
        'I left it where it was and closed the lid.',
      ],
      again: 'I will come back if there is a page to look at.',
      quote: "I don't take files from strangers. I told a great many children the same thing about candy.",
    }),
  ],
  'no-such-place': [
    (host) => ({
      heading: 'Nobody lives there',
      entry: [
        `There was nothing at ${host}. Not a bad website. No website.`,
        'It could be a typing mistake. It usually is.',
        'I closed the lid. Check the address, hon, and send me again.',
      ],
      again: 'Give me the right address and I will go.',
      quote: 'Not a bad website. No website.',
    }),
  ],
  'not-welcome': [
    (host) => ({
      heading: 'A sign with my name on it',
      entry: [
        `${host} has a sign up asking me, by name, not to come in.`,
        'That is fair. I would sooner be told at the door than halfway round.',
        "So I didn't go in. I haven't seen it, and I have nothing to say about it.",
      ],
      again: 'If they take the sign down, I will come by.',
      quote: 'I would sooner be told at the door than halfway round.',
    }),
  ],
};
/** The same visit always gets the same page. The next one gets a different one, if there is a different one. */
export function atTheDoor(problem: Problem, host: string, status: number, visit: number): Page {
  const all = DOORS[problem];
  return all[(visit + [...host].reduce((n, c) => n + c.charCodeAt(0), 0)) % all.length](host, status);
}
/** A door somebody could mend. The others are shut on purpose, or aren't there. */
export const canMend = (outcome: string) => ['broken', 'too-slow', 'would-not-open', 'not-safe'].includes(outcome);
export const isDoor = (outcome: string | null | undefined): outcome is Problem => !!outcome && outcome in DOORS;

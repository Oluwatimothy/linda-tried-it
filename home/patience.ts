// What costs Linda her patience, and how much.
// No AI touches these numbers. The same thing always costs the same.

export type Kind =
  | 'slow'
  | 'slow-press'
  | 'foggy'
  | 'cookies'
  | 'popup'
  | 'pestered'
  | 'noise'
  | 'jumpy'
  | 'dead'
  | 'dead-again'
  | 'broke'
  | 'blank'
  | 'nosy'
  | 'not-that'
  | 'squint'
  | 'hunting'
  | 'circles'
  | 'ate-it'
  | 'forgot-me'
  | 'told-off'
  | 'pictures'
  | 'sideways'
  | 'covered'
  | 'still-there'
  | 'quick'
  | 'did-it'
  | 'fixed'
  | 'remembered';

const clamp = (n: number, a: number, b: number) => Math.round(Math.max(a, Math.min(b, n)));

export const RULES: Record<Kind, { says: string; cost: (n?: number) => number; public: string }> = {
  slow: {
    says: 'Waiting for the page',
    public: '3 for every second after the first three, up to 24',
    cost: (s = 0) => -clamp((s - 3) * 3, 1, 24),
  },
  'slow-press': {
    says: 'Pressed it, then waited',
    public: '3 for every second after the first two, up to 20',
    cost: (s = 0) => -clamp((s - 2) * 3, 1, 20),
  },
  foggy: { says: "Can't tell what it's for", public: '8', cost: () => -8 },
  cookies: {
    says: 'Cookie box in the way',
    public: '3, or 6 if it covers a third of the page',
    cost: (share = 0) => (share > 0.33 ? -6 : -3),
  },
  popup: { says: 'Something jumped in the way', public: '10', cost: () => -10 },
  pestered: { says: 'Asked for permission before saying hello', public: '8', cost: () => -8 },
  noise: { says: 'Started making noise by itself', public: '12', cost: () => -12 },
  jumpy: { says: 'The page jumped about', public: '5', cost: () => -5 },
  dead: { says: 'Pressed it, nothing happened', public: '15', cost: () => -15 },
  'dead-again': { says: 'Pressed it again, still nothing', public: '20', cost: () => -20 },
  broke: { says: 'It broke', public: '22', cost: () => -22 },
  blank: { says: 'An empty page', public: '25', cost: () => -25 },
  nosy: { says: 'Wants her details first', public: '10', cost: () => -10 },
  'not-that': { says: "Not what the button said it'd be", public: '8', cost: () => -8 },
  squint: { says: 'Too small or too pale to read', public: '5', cost: () => -5 },
  hunting: { says: 'Hunting around', public: '4 each time, after the second scroll', cost: () => -4 },
  circles: { says: 'Back where she started', public: '8', cost: () => -8 },
  'ate-it': { says: 'It threw away what she typed', public: '22', cost: () => -22 },
  'forgot-me': { says: "Doesn't remember her", public: '10', cost: () => -10 },
  'told-off': { says: 'It told her off', public: '12', cost: () => -12 },
  pictures: { says: "Pictures that didn't turn up", public: '4', cost: () => -4 },
  sideways: { says: 'The page slides sideways', public: '3', cost: () => -3 },
  covered: { says: 'Something is lying on top of it', public: '12', cost: () => -12 },
  'still-there': {
    says: 'Same problem as last time',
    public: 'half as much again as last time',
    cost: (last = 10) => -clamp(last * 1.5, 6, 40),
  },
  quick: { says: 'It just worked', public: 'gives 4 back', cost: () => 4 },
  'did-it': { says: 'Got what she came for', public: 'gives 10 back', cost: () => 10 },
  fixed: { says: 'They fixed it', public: 'gives 15 back', cost: () => 15 },
  remembered: { says: 'It remembered her', public: 'gives 5 back', cost: () => 5 },
};

/** Things worth telling the person who built it. Praise and bookkeeping aren't. */
export const isComplaint = (k: Kind) => RULES[k].cost(5) < 0 && k !== 'hunting';

export class Patience {
  now: number;
  low = 100;
  constructor(start = 100) {
    this.now = start;
  }
  take(kind: Kind, n?: number) {
    const was = this.now,
      by = RULES[kind].cost(n);
    this.now = clamp(this.now + by, 0, 100);
    this.low = Math.min(this.low, this.now);
    return { by: this.now - was || by, now: this.now, says: RULES[kind].says };
  }
  get gone() {
    return this.now <= 0;
  }
  get mood(): Mood {
    return this.now > 78 ? 'curious' : this.now > 55 ? 'unsure' : this.now > 28 ? 'unimpressed' : 'fed-up';
  }
}
export type Mood =
  | 'curious'
  | 'pleased'
  | 'delighted'
  | 'unsure'
  | 'unimpressed'
  | 'fed-up'
  | 'startled'
  | 'amused'
  | 'leaving';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asI, asShe, oneStop } from '../home/grammar.ts';
import { faults, handOver, named, plainCase, twice, wavering } from '../home/diary.ts';
import { atTheDoor, isDoor } from '../home/doors.ts';
import { asksForProof, cameFor } from '../home/safety.ts';
import { plainPage } from '../home/plain.ts';
import { RULES, isComplaint, type Kind } from '../home/patience.ts';
import { everyLine } from '../home/bank.ts';
import { quote } from '../home/visit.ts';

test('facts turn into "she" and "I" without touching the website\'s own words', () => {
  for (const [you, she, i] of [
    [
      'You pressed "Get your sweater" and nothing happened.',
      'She pressed "Get your sweater" and nothing happened.',
      'I pressed "Get your sweater" and nothing happened.',
    ],
    ["It threw away what you'd typed.", "It threw away what she'd typed.", "It threw away what I'd typed."],
    [
      'After you pressed "Continue" it told you off: "You are wrong."',
      'After she pressed "Continue" it told her off: "You are wrong."',
      'After I pressed "Continue" it told me off: "You are wrong."',
    ],
    [
      'You had seen enough, so you closed the lid. You never quite got what you came for.',
      'She had seen enough, so she closed the lid. She never quite got what she came for.',
      'I had seen enough, so I closed the lid. I never quite got what I came for.',
    ],
    [
      'It wanted your details before showing you anything.',
      'It wanted her details before showing her anything.',
      'It wanted my details before showing me anything.',
    ],
    [
      'The page moved about while you were trying to read it.',
      'The page moved about while she was trying to read it.',
      'The page moved about while I was trying to read it.',
    ],
    ['Now you can tell what it is for.', 'Now she can tell what it is for.', 'Now I can tell what it is for.'],
    [
      'You managed to get someone to water my fern on Saturday.',
      'She managed to get someone to water her fern on Saturday.',
      'I managed to get someone to water my fern on Saturday.',
    ],
  ]) {
    assert.equal(asShe(you), she);
    assert.equal(asI(you), i);
  }
  assert.equal(oneStop('It said "Go away.".'), 'It said "Go away."');
  assert.equal(oneStop('It said "Go away". Fine.'), 'It said "Go away". Fine.');
});
test("a page is refused, with a reason, when it says something that isn't so", () => {
  const facts = 'Today is Tuesday, December 29. You waited 5.3 seconds. You pressed "UI kit". A third of the page.';
  assert.equal(faults('I waited five seconds for the UI kit on Tuesday.', `${facts} five seconds`), '');
  assert.match(faults('I had three patience left.', facts), /patience/);
  assert.match(faults('It has 847 partners.', facts), /847/);
  assert.match(faults('A Wednesday morning.', facts), /Wednesday/);
  assert.match(faults('The user experience was poor.', facts), /user experience/i);
  assert.match(faults('I pressed it nine times.', facts), /nine times/);
});
test('with no model at all she still writes a proper page, whatever went wrong', () => {
  const kinds = (Object.keys(RULES) as Kind[]).filter(isComplaint),
    happening = (kind: Kind, i: number) =>
      ({
        id: `e${i}`,
        at: i,
        kind,
        cost: -5 - i,
        left: 50,
        fact: 'You pressed "Go" and nothing happened.',
        page: 'https://a.co/',
        ref: { name: 'Go', kind: 'button', css: '', tag: 'a' },
        measured: { seconds: 4, says: 'No.', 'biggest words': 'Synergy.' },
      }) as any;
  for (const k of kinds)
    for (const outcome of [
      'did-it',
      'last-step',
      'enough',
      'left',
      'sign-in',
      'robot-wall',
      'broken',
      'locked',
      'too-slow',
    ] as const)
      for (const seed of ['a', 'b', 'c', 'd', 'e']) {
        const p = plainPage({
            seed,
            host: 'a.co',
            guess: 'A shop for hats.',
            want: 'buy a hat',
            outcome,
            first: true,
            happened: [happening(k, 1)],
            changes: [],
            straw: null,
            gone: outcome === 'left',
            pressed: true,
          }),
          all = [p.heading, ...p.entry, p.again].join(' ');
        assert.equal(p.entry.length, 3);
        assert.doesNotMatch(
          all,
          /undefined|\bme (closed|got|pressed|came)\b|\.\.|\byou (pressed|were|had|came|wanted|waited)\b/,
          `${k} ${outcome}: ${all}`,
        );
        assert.doesNotMatch(faults(p.entry[2], ''), /office|Gerald|number/, p.entry[2]);
      }
  const l = plainPage({
    seed: 'a',
    host: 'a.co',
    guess: '',
    want: '',
    outcome: 'quit',
    first: false,
    happened: [],
    changes: [],
    gone: false,
    pressed: false,
    straw: { times: 2, fact: 'You pressed "Go" and nothing happened.' } as any,
  });
  assert.match(l.entry[0], /3 times now/);
  assert.equal(l.letter, true);
});
test('the list for a coding agent has what an engineer needs', () => {
  const g = {
      title: '"Get started" does nothing',
      times: 2,
      page: 'https://a.co/',
      ref: { kind: 'button', name: 'Get started', css: 'main > button', tag: 'button' },
      fact: 'You pressed "Get started" and nothing happened.',
      measured: { error: 'startTrial is not defined', nothing: undefined },
      fix: 'Define startTrial.',
    } as any,
    t = handOver({ url: 'https://a.co/', host: 'a.co' }, [g], 'https://l/d/x', new Date('2026-12-29T12:00:00Z'));
  for (const bit of [
    '1 problem.',
    '(2 visits running)',
    'main > button',
    'startTrial is not defined',
    'Define startTrial.',
    'without changing anything else',
  ])
    assert.ok(t.includes(bit), bit);
  assert.doesNotMatch(t, /undefined|nothing: /);
});
test('none of her own lines break her own rules', () => {
  for (const l of everyLine()) {
    assert.equal(faults(l, 'one minute twice'), '', l);
    assert.doesNotMatch(l, /—|–|!.*!/, l);
  }
});
test('what a pop-up says is quoted cleanly', () => {
  assert.equal(
    quote(
      "× Wait! Don't leaf yet! Join 12,000 plant parents and get 5% off your first watering. Grow my inbox and more",
    ),
    "Wait! Don't leaf yet! Join 12,000 plant parents and get 5% off your first watering.",
  );
  assert.equal(quote('Close Subscribe to our newsletter'), 'Subscribe to our newsletter');
  assert.equal(quote('Xavier says hello'), 'Xavier says hello');
  assert.match(
    quote('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen'),
    / \w+…$/,
  );
});
test('headings are written the way she writes', () => {
  for (const [a, b] of [
    ['A Complicated Way To Water Plants', 'A complicated way to water plants'],
    ['An Intelligent Layer of Bother', 'An intelligent layer of bother'],
    ['Space Jam Is Still Open', 'Space Jam is still open'],
    ['Plantsitter has not changed its mind', 'Plantsitter has not changed its mind'],
    ['Gerald Gets His Saturday Back', 'Gerald gets his Saturday back'],
  ])
    assert.equal(plainCase(a, 'You wanted it on Saturday. called Space Jam'), b);
});
test('Gerald is a fern', () => {
  assert.match(
    faults('Gerald and I are going to water our own fern the old fashioned way.', ''),
    /Gerald is your fern/,
  );
  for (const fine of [
    'I closed the lid and went to water Gerald.',
    'I have a fern called Gerald and he listens.',
    'Gerald and I went out for some air.',
  ])
    assert.equal(faults(fine, ''), '');
});
test('a place gets its own name', () => {
  assert.equal(named('To the makers of plantsitter', 'Plantsitter'), 'To the makers of Plantsitter');
  assert.equal(named('A room with my name on it', "Linda's own website"), 'A room with my name on it');
});

test('a shut door gets a short true page, and nothing in it claims more than she saw', () => {
  const doors = [
    'robot-wall',
    'locked',
    'broken',
    'too-slow',
    'would-not-open',
    'not-safe',
    'download',
    'no-such-place',
    'not-welcome',
  ] as const;
  for (const d of doors)
    for (const n of [1, 2, 3]) {
      assert.ok(isDoor(d));
      const p = atTheDoor(d, 'a.co', 503, n),
        all = [p.heading, ...p.entry, p.again].join(' ');
      assert.equal(p.entry.length, 3);
      assert.match(all, /a\.co/);
      assert.doesNotMatch(all, /undefined|\bI pressed\b|\d+ seconds/, all);
      assert.equal(faults(all, 'error 503 thirty-one years, 20 seconds'), '', all);
      assert.ok(p.quote && p.quote.length < 116, p.quote);
    }
  assert.ok(!isDoor('did-it') && !isDoor(null) && !isDoor('left'));
});

test('a number in words has to be in the facts, and near enough is fair for seconds', () => {
  const facts = '13 seconds in: You had seen enough. You were there for 38 seconds. You scrolled 6 times.';
  assert.match(faults('I spent sixteen seconds in total on that site.', facts), /sixteen seconds/);
  assert.match(faults('I sat there for twenty-five seconds.', facts), /twenty-five seconds/);
  assert.match(faults('I pressed it eleven times.', facts), /eleven times/);
  assert.equal(faults('Thirteen seconds was plenty.', facts), '');
  assert.equal(faults('After forty seconds I had seen enough.', facts), '');
  assert.equal(faults('Six scrolls later, nobody was admitting to it. I went down six times.', facts), '');
});

test('a paragraph that hands back the rest of the page is caught', () => {
  const a = 'A name like that sounds like a catalog for porch swings.',
    b = 'Instead it threw up a gate right at the front door.';
  assert.ok(twice(`${a} ${b} I shut the lid.`, [a, b]));
  assert.equal(twice('I shut the lid and went to check the potatoes.', [a, b]), undefined);
});

test("she never presses anything that asks her to say she isn't a robot", () => {
  for (const n of ["I'm not a robot", 'I am not a robot', 'Verify you are human', 'Image challenge', 'reCAPTCHA'])
    assert.ok(asksForProof(n), n);
  for (const n of ['Meet the robots', 'Robot vacuum, $99', 'Take the challenge', 'Human resources'])
    assert.ok(!asksForProof(n), n);
});

test('when she cannot think what to type she types what she came for', () => {
  assert.equal(cameFor('find a recipe for peach cobbler'), 'recipe for peach cobbler');
  assert.equal(cameFor('look for the opening hours.'), 'opening hours');
  assert.equal(cameFor(''), 'fern');
});

test('a headline in capitals comes down to plain writing, small words too', () => {
  assert.equal(
    plainCase('Plantsitter Wants A British Telephone Number', 'called Plantsitter'),
    'Plantsitter wants a British telephone number',
  );
});
test('her last line agrees with her alarm clock', () => {
  for (const no of [
    'I might check next week. I would like to see a working button.',
    'Probably not. If I ever do, I would like to find an actual website.',
    'I will not be back.',
    'Maybe tomorrow.',
  ])
    assert.ok(wavering(no, true), no);
  assert.equal(wavering('I will be back in the morning. I would like to find the button awake.', true), '');
  assert.equal(wavering('Tomorrow at seven. I would like to find Dev still there.', true), '');
  assert.ok(wavering('I will be back tomorrow.', false));
  assert.equal(wavering('Send me again when the button works.', false), '');
  for (const outcome of ['did-it', 'left', 'enough'] as const)
    for (const gone of [true, false])
      for (const tomorrow of [true, false]) {
        const p = plainPage({
          seed: 'a',
          host: 'a.co',
          guess: '',
          want: 'buy a hat',
          outcome,
          first: true,
          happened: [],
          changes: [],
          straw: null,
          gone,
          pressed: false,
          hunted: true,
          tomorrow,
        });
        assert.equal(tomorrow ? wavering(p.again, true) : '', '', p.again);
        assert.doesNotMatch(p.entry.join(' '), /got in my way/);
      }
});

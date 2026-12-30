import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPublic, publicAddress } from '../laptop/gatekeeper.ts';
import { couldMatter, aboutHer, samePlace, tidyUrl } from '../home/safety.ts';
import { Patience, RULES } from '../home/patience.ts';
import { honest } from '../home/visit.ts';
import { keepAsking } from '../home/mind.ts';
import { knit, SIZE } from '../home/knit.ts';
import { MISTAKES, plantsitter } from '../plantsitter/site.ts';

const thing = (name: string, kind = 'button', more = {}) =>
  ({
    i: 0,
    name,
    kind,
    view: true,
    covered: false,
    box: { x: 0, y: 0, w: 1, h: 1 },
    off: false,
    size: 16,
    bold: false,
    loud: false,
    ...more,
  }) as any;
test('she can only be sent to the public internet', async () => {
  for (const ip of [
    '127.0.0.1',
    '10.0.0.4',
    '192.168.1.1',
    '172.16.0.9',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    'fc00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    'fdaa::3',
  ])
    assert.equal(isPublic(ip), false, ip);
  for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) assert.equal(isPublic(ip), true, ip);
  for (const h of ['localhost', 'sprite.internal', 'http--lindas-laptop--default.sprite.internal', '2130706433'])
    assert.equal(await publicAddress(h), null, h);
});
test('links are tidied, and things that are not links are refused', () => {
  assert.equal(tidyUrl('example.com'), 'https://example.com/');
  assert.equal(tidyUrl(' https://a.co/x?utm_source=z&b=1#top '), 'https://a.co/x?b=1');
  assert.equal(tidyUrl('app.dev/#/settings'), 'https://app.dev/#/settings');
  for (const bad of [
    '',
    'hello',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://user:pw@a.com',
    'ftp://a.com',
    'two words.com',
  ])
    assert.equal(tidyUrl(bad), null, bad);
});
test("she stops before the last button on other people's websites", () => {
  for (const n of [
    'Buy now',
    'Place order',
    'Sign up',
    'Create account',
    'Send message',
    'Subscribe',
    'Delete',
    'Book now',
    'Post',
    'Pay £20',
  ])
    assert.equal(couldMatter(thing(n), false), true, n);
  for (const n of ['Learn more', 'See pricing', 'Search', 'Add to cart', 'Reject cookies', 'Next', 'Menu'])
    assert.equal(couldMatter(thing(n), false), false, n);
});
test("she never types a card number, and never a real person's details", () => {
  assert.equal(aboutHer(thing('Card number', 'box')), '');
  assert.equal(aboutHer(thing('Email', 'box', { type: 'email' })), 'linda@example.com');
  assert.equal(aboutHer(thing('What are you looking for?', 'box')), null);
});
test('neighbours on shared hosts are different places', () => {
  assert.equal(samePlace('https://a.example.co.uk/', 'https://example.co.uk/x'), true);
  assert.equal(samePlace('https://alice.github.io/', 'https://bob.github.io/'), false);
});
test('the same thing always costs the same', () => {
  const a = new Patience(),
    b = new Patience();
  a.take('dead');
  b.take('dead');
  assert.equal(a.now, 85);
  assert.equal(b.now, 85);
  a.take('dead-again');
  assert.equal(a.now, 65);
  for (let i = 0; i < 9; i++) a.take('blank');
  assert.equal(a.now, 0);
  assert.equal(a.gone, true);
  assert.ok(Object.values(RULES).every((r) => r.says && r.public));
});
test('a number she did not get from the facts never leaves her mouth', () => {
  assert.equal(honest('It wants 847 partners to know.', 'We and our 847 partners'), true);
  assert.equal(honest('I waited 40 seconds.', 'waited 5.3 seconds'), false);
});
test('everybody gets a sweater, logo or not', () => {
  const k = knit(null, 'fly.io');
  assert.equal(k.cells.length, SIZE * SIZE);
  assert.ok(k.cells.filter(Boolean).length > 8);
  assert.match(k.wool, /^#/);
});
test('Plantsitter has its ten mistakes, and the switch takes them all out', () => {
  assert.equal(MISTAKES.length, 10);
  const q = new URLSearchParams(),
    bad = plantsitter('/p', '/', q, false).html,
    good = plantsitter('/p', '/', q, true).html;
  for (const sign of ['startTrial()', 'id="ck"', 'id="nl"', 'requestPermission', 'class="pale"', 'Reimagine']) {
    assert.ok(bad.includes(sign), sign);
    assert.ok(!good.includes(sign), `${sign} should be gone`);
  }
  assert.equal(plantsitter('/p', '/pricing', q, false).status, 500);
  assert.equal(plantsitter('/p', '/pricing', q, true).status, 200);
  assert.equal(plantsitter('/p', '/find', q, false).wait, 5000);
  assert.ok(!plantsitter('/p', '/find', q, true).wait);
});
test('a wobble on the line is worth asking again, a refusal is not', async () => {
  let n = 0;
  const s = new AbortController().signal,
    fails = (times: number, how: string) => {
      n = 0;
      return async () => {
        if (++n <= times) throw new Error(how);
        return 'ok';
      };
    };
  assert.equal(await keepAsking(fails(3, 'gemini-x 502 502'), s, 5, undefined, 1), 'ok');
  assert.equal(n, 4);
  await assert.rejects(keepAsking(fails(9, 'gemini-x 400 bad'), s, 5, undefined, 1));
  assert.equal(n, 1);
  await assert.rejects(keepAsking(fails(9, 'gemini-x 503 busy'), s, 2, undefined, 1));
  assert.equal(n, 3);
});

// Google's free models get busy. None of these touch the network: Google is played by a function.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const keys = mkdtempSync(join(tmpdir(), 'linda-keys-'));
writeFileSync(join(keys, 'gemini'), 'not-a-key');
process.env.LINDA_DEV_KEYS = keys;
const { words, usage } = await import('../home/mind.ts');

let asked: string[] = [],
  google: (model: string, nth: number) => { status: number; body: object };
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const model = /models\/([^:]+):/.exec(String(url))![1];
  asked.push(model);
  // The real one refuses this, so the pretend one does too.
  if (!model.includes('lite') && /"thinkingLevel":"minimal"/.test(String(init.body)))
    return new Response(JSON.stringify({ error: { message: 'Thinking level MINIMAL is not supported' } }), {
      status: 400,
    });
  const { status, body } = google(model, asked.filter((m) => m === model).length);
  return new Response(JSON.stringify(body), { status });
}) as typeof fetch;
const said = (line: string) => ({
  status: 200,
  body: { candidates: [{ content: { parts: [{ text: JSON.stringify({ line }) }] } }] },
});
const busy = { status: 503, body: { error: { message: 'The model is overloaded.' } } };
const enough = { status: 429, body: { error: { message: 'Quota exceeded: requests per day' } } };

test('a passing remark is skipped when both quick writers are busy, but a first look never is', async () => {
  google = (m) => (m.includes('lite') ? busy : said('A plant shop, I think.'));
  asked = [];
  assert.equal(await words('hello', [], {}, { ms: 3000 }), null);
  assert.ok(asked.every((m) => m.includes('lite')));
  // straight after, with both of them resting
  const w = await words<{ line: string }>('hello', [], {}, { ms: 9500, tries: 2, must: true });
  assert.equal(w?.line, 'A plant shop, I think.');
  assert.ok(asked.some((m) => !m.includes('lite')));
});

test('a writer who was busy a moment ago is waited for', async () => {
  google = (m) => (m === 'gemini-3.1-flash-lite' ? said('Better late.') : busy);
  await new Promise((r) => setTimeout(r, 100));
  const w = await words<{ line: string }>('hello', [], {}, { ms: 9500, tries: 2, must: true });
  assert.equal(w?.line, 'Better late.');
});

test('when Google says a writer is finished for the day, nobody waits for them', async () => {
  google = () => enough;
  await new Promise((r) => setTimeout(r, 8200)); // let them all wake up
  assert.equal(await words('hello', [], {}, { ms: 9500, must: true }), null);
  assert.ok(usage()['gemini-3.1-flash-lite'] >= 490);
  const t = Date.now();
  assert.equal(await words('hello', [], {}, { ms: 9500, must: true }), null);
  assert.ok(Date.now() - t < 6000, `she waited ${Date.now() - t} ms for nobody`);
});

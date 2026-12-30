// Linda's voice, from Deepgram. Lines she says often are kept on disk, so they play
// at once and are only ever paid for one time.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { reach } from './gateway.ts';
import { DATA } from './store.ts';

const VOICE = process.env.LINDA_VOICE ?? 'aura-2-janus-en',
  KEPT = `${DATA}/voice`;
mkdirSync(KEPT, { recursive: true });
export interface Spoken {
  mp3: Buffer;
  ms: number;
}
const length = (b: Buffer) => Math.round((b.length * 8) / 48); // 48 kbit/s, so size tells us the time
/** Roughly how long the line takes to read, for when there's no sound. */
export const readingTime = (line: string) => Math.min(5200, 900 + line.length * 52);

export async function speak(line: string, keep = false, ms = 4500, most = 400): Promise<Spoken | null> {
  const text = line
    .replace(/https?:\/\/\S+/g, 'that address')
    .replace(/["“”*_#<>]/g, '')
    .replace(/\bhon\b/g, 'hun')
    .trim();
  if (!text) return null;
  const file = `${KEPT}/${createHash('sha1')
    .update(VOICE + text)
    .digest('hex')
    .slice(0, 20)}.mp3`;
  if (existsSync(file)) {
    const mp3 = readFileSync(file);
    return { mp3, ms: length(mp3) };
  }
  try {
    const ask = () =>
      reach('deepgram', `/v1/speak?model=${VOICE}&encoding=mp3&bit_rate=48000`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, most) }),
        ms,
      });
    let r = await ask();
    if (r.status === 429 || r.status >= 500) {
      await new Promise((go) => setTimeout(go, 500));
      r = await ask();
    } // clears her throat and tries again
    if (!r.ok) throw new Error(`deepgram ${r.status}`);
    const mp3 = Buffer.from(await r.arrayBuffer());
    if (mp3.length < 800) return null;
    if (keep) writeFileSync(file, mp3);
    return { mp3, ms: length(mp3) };
  } catch (e) {
    console.warn('no voice:', String(e).slice(0, 120));
    return null;
  }
}

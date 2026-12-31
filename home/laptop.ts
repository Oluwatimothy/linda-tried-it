// Picking up the laptop from the other Sprite. Opening this connection wakes it and
// closing it lets it go back to sleep, so it only costs anything while she's using it.
import WebSocket from 'ws';
import type { Hands } from './visit.ts';

export type Laptop = Hands & {
  close(): Promise<unknown>;
  print(o: { html: string; as: 'pdf' | 'jpeg' | 'png'; w?: number; h?: number }): Promise<Buffer>;
  traffic(): Promise<{ bytes: number; refused: string[] }>;
};
type Push = (ev: Record<string, unknown>, frame?: Buffer) => void;
const WHERE = process.env.LINDA_LAPTOP_URL; // e.g. ws://http--lindas-laptop--default.sprite.internal/desk

/** Wakes the laptop and waits until it answers. Wiping one that's fast asleep jams it for minutes. */
export async function rouse(patience = 20_000) {
  if (!WHERE) return true;
  const door = new URL('/ok', WHERE.replace(/^ws/, 'http')),
    until = Date.now() + patience;
  while (Date.now() < until) {
    const r = await fetch(door, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    await r?.body?.cancel();
    if (r?.ok) return true;
    await new Promise((f) => setTimeout(f, 400));
  }
  return false;
}
const SLOW: Record<string, number> = { open: 60000, go: 45000, press: 40000, more: 40000, print: 40000, close: 8000 };

export async function borrow(push: Push): Promise<Laptop> {
  if (!WHERE) {
    const { Desk } = await import('../laptop/desk.ts');
    return new Desk(push) as unknown as Laptop;
  } // developing on one machine
  const ws = await knock(4),
    waiting = new Map<number, { yes: (v: any) => void; no: (e: Error) => void; timer: NodeJS.Timeout }>();
  let n = 0;
  const settle = (id: number, f: (w: { yes: (v: any) => void; no: (e: Error) => void }) => void) => {
    const w = waiting.get(id);
    if (!w) return;
    clearTimeout(w.timer);
    waiting.delete(id);
    f(w);
  };
  ws.on('message', (raw: Buffer, binary: boolean) => {
    if (binary) {
      const id = raw.readUInt32BE(1),
        body = raw.subarray(5);
      if (raw[0] === 1) push({ ev: 'frame' }, Buffer.from(body));
      else settle(id, (w) => w.yes(Buffer.from(body)));
      return;
    }
    const m = JSON.parse(String(raw));
    if (m.id) settle(m.id, (w) => (m.wrong ? w.no(new Error(m.wrong)) : w.yes(m.out)));
    else if (m.ev !== 'ready') push(m);
  });
  const lost = () => {
    for (const [id] of waiting) settle(id, (w) => w.no(new Error('the laptop went away')));
  };
  ws.on('close', lost);
  ws.on('error', lost);
  const call = (what: string, args: unknown[]) =>
    new Promise((yes, no) => {
      if (ws.readyState !== WebSocket.OPEN) return no(new Error('the laptop went away'));
      const id = ++n,
        timer = setTimeout(
          () => settle(id, (w) => w.no(new Error(`the laptop took too long to ${what}`))),
          SLOW[what] ?? 25000,
        );
      waiting.set(id, { yes, no, timer });
      ws.send(JSON.stringify({ id, do: what, with: args }));
    });
  return new Proxy({} as Laptop, {
    get: (_, what: string) =>
      what === 'then'
        ? undefined
        : what === 'close'
          ? async () => {
              await call('close', []).catch(() => {});
              ws.close();
            }
          : (...a: unknown[]) => call(what, a),
  });
}
async function knock(tries: number): Promise<WebSocket> {
  for (let i = 1; ; i++) {
    try {
      return await new Promise<WebSocket>((yes, no) => {
        const ws = new WebSocket(WHERE!, { perMessageDeflate: false, handshakeTimeout: 15000, maxPayload: 32 << 20 });
        ws.once('open', () => yes(ws));
        ws.once('error', no);
        ws.once('close', (c, r) => no(new Error(`closed ${c} ${r}`)));
      });
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 900 * i));
    }
  }
}

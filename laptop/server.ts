// The laptop's side of the wire. It does what it's told over one WebSocket and sends
// back what it sees. It has no keys, no diary and no idea who Linda is, so a nasty
// website that breaks out of the browser finds an empty room.
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { Desk } from './desk.ts';

const PORT = +(process.env.PORT ?? 8080),
  LONGEST = 5 * 60e3;
const MAY = new Set([
  'open',
  'go',
  'look',
  'describe',
  'refind',
  'fields',
  'photo',
  'glance',
  'press',
  'more',
  'write',
  'choose',
  'enter',
  'play',
  'scroll',
  'back',
  'wait',
  'storage',
  'reread',
  'missing',
  'badge',
  'traffic',
  'print',
  'close',
]);
let sitting: WebSocket | null = null,
  uses = 0;

const http = createServer((q, r) => {
  r.writeHead(q.url === '/ok' ? 200 : 404, { 'content-type': 'application/json' });
  r.end(JSON.stringify({ ok: true, busy: !!sitting, uses }));
});
const wss = new WebSocketServer({ server: http, path: '/desk', maxPayload: 4 << 20, perMessageDeflate: false });

wss.on('connection', (ws) => {
  if (sitting && sitting.readyState === ws.OPEN) {
    ws.close(4001, 'somebody is using it');
    return;
  }
  sitting = ws;
  uses++;
  const send = (m: object) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
  };
  const bytes = (type: number, id: number, b: Buffer) => {
    if (ws.readyState !== ws.OPEN) return;
    const h = Buffer.alloc(5);
    h[0] = type;
    h.writeUInt32BE(id, 1);
    ws.send(Buffer.concat([h, b]));
  };
  const desk = new Desk((ev, frame) => {
    if (!frame) send(ev);
    else if (ws.bufferedAmount < 1.5e6) bytes(1, 0, frame);
  }); // if the wire is full, skip a picture
  let line: Promise<unknown> = Promise.resolve();
  ws.on('message', (raw) => {
    let m: { id: number; do: string; with: unknown[] };
    try {
      m = JSON.parse(String(raw));
    } catch {
      return;
    }
    line = line.then(async () => {
      try {
        if (!MAY.has(m.do)) throw new Error('not something this laptop does');
        const out = await (desk as any)[m.do](...(m.with ?? []));
        if (Buffer.isBuffer(out)) bytes(2, m.id, out);
        else send({ id: m.id, out: out ?? null });
      } catch (e) {
        send({
          id: m.id,
          wrong: String((e as Error).message ?? e)
            .split('\n')[0]
            .slice(0, 300),
        });
      }
    });
  });
  const beat = setInterval(() => ws.ping(), 15000),
    late = setTimeout(() => ws.close(4002, 'time is up'), LONGEST);
  ws.on('close', () => {
    clearInterval(beat);
    clearTimeout(late);
    if (sitting === ws) sitting = null;
    void desk.close();
  });
  ws.on('error', () => ws.close());
  send({ ev: 'ready' });
});
http.listen(PORT, '0.0.0.0', () => console.log(`laptop is on, port ${PORT}`));
process.on('uncaughtException', (e) => console.error('laptop:', String(e).slice(0, 300)));
process.on('unhandledRejection', (e) => console.error('laptop:', String(e).slice(0, 300)));

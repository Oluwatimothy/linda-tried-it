// Everything the browser asks for goes through this little door.
// It looks up the address itself and refuses anything that isn't on the public
// internet: this laptop, Linda's home, the connector gateway, cloud metadata.
// Because it connects to the exact address it checked, a website can't pass the
// check with one address and then swap in another.
import http from 'node:http';
import net from 'node:net';
import { lookup } from 'node:dns/promises';

const v4 = new net.BlockList(),
  v6 = new net.BlockList();
for (const [a, n] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const)
  v4.addSubnet(a, n, 'ipv4');
for (const [a, n] of [
  ['::', 127],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const)
  v6.addSubnet(a, n, 'ipv6');

export const isPublic = (ip: string) =>
  net.isIPv4(ip) ? !v4.check(ip, 'ipv4') : net.isIPv6(ip) ? !v6.check(ip, 'ipv6') : false;
const PORTS = new Set([80, 443, 8080, 8443]);
// Developing on one machine, the practice website is on localhost. Never set on the Sprite.
const PRACTICE = process.env.LINDA_PRACTICE_HOST ?? '';
const practice = (host: string, port: number) => (PRACTICE && `${host}:${port}` === PRACTICE ? '127.0.0.1' : null);

export async function publicAddress(host: string): Promise<string | null> {
  const h = host
    .replace(/^\[|\]$/g, '')
    .toLowerCase()
    .replace(/\.$/, '');
  if (net.isIP(h)) return isPublic(h) ? h : null;
  if (!h.includes('.') || /\.(internal|local|localhost|home|lan|corp|intranet|test|invalid)$/.test(h)) return null;
  const all = await lookup(h, { all: true, verbatim: false }).catch(() => []);
  if (!all.length || all.some((a) => !isPublic(a.address))) return null; // one bad answer spoils the lot
  return (all.find((a) => a.family === 4) ?? all[0]).address;
}

export interface Gatekeeper {
  port: number;
  bytes: number;
  refused: string[];
  close(): void;
}

export function startGatekeeper(maxBytes = 120e6): Promise<Gatekeeper> {
  const state: Gatekeeper = { port: 0, bytes: 0, refused: [], close: () => server.close() };
  const refuse = (what: string) => {
    if (state.refused.length < 40) state.refused.push(what);
  };
  const count = (s: net.Socket) =>
    s.on('data', (d: Buffer) => {
      state.bytes += d.length;
      if (state.bytes > maxBytes) s.destroy();
    });

  const server = http.createServer(async (req, res) => {
    let u: URL;
    try {
      u = new URL(req.url ?? '');
    } catch {
      res.writeHead(400).end();
      return;
    }
    const port = +(u.port || 80),
      ip =
        practice(u.hostname, port) ??
        (u.protocol === 'http:' && PORTS.has(port) ? await publicAddress(u.hostname) : null);
    if (!ip || state.bytes > maxBytes) {
      refuse(u.host);
      res.writeHead(403, { 'content-type': 'text/plain' }).end('Linda does not go there.');
      return;
    }
    const headers = { ...req.headers };
    delete headers['proxy-connection'];
    const out = http.request(
      { host: ip, port, method: req.method, path: u.pathname + u.search, headers, timeout: 20000 },
      (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.on('data', (d) => {
          state.bytes += d.length;
        });
        r.pipe(res);
      },
    );
    out
      .on('timeout', () => out.destroy())
      .on('error', () => {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      });
    req.pipe(out);
  });
  server.on('connect', async (req, client: net.Socket, head) => {
    client.on('error', () => client.destroy());
    const m = /^(.*):(\d+)$/.exec(req.url ?? ''),
      ip = m && PORTS.has(+m[2]) ? await publicAddress(m[1]) : null;
    if (!m || !ip || state.bytes > maxBytes) {
      refuse(req.url ?? '?');
      client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    const up = net.connect({ host: ip, port: +m[2] }, () => {
      client.write('HTTP/1.1 200 OK\r\n\r\n');
      if (head.length) up.write(head);
      up.pipe(client);
      client.pipe(up);
    });
    count(up);
    up.setTimeout(45000, () => up.destroy());
    up.on('error', () => client.destroy());
    up.on('close', () => client.destroy());
    client.on('close', () => up.destroy());
  });
  return new Promise((ok) =>
    server.listen(0, '127.0.0.1', () => {
      state.port = (server.address() as net.AddressInfo).port;
      ok(state);
    }),
  );
}

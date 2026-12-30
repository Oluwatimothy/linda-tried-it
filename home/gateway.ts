// The four services Linda uses, and how she reaches them.
//
// On her Sprite there are no keys at all. Each call goes to the connector gateway,
// which knows which Sprite is asking and adds the key on the way out. So nothing a
// website does to Linda can make her leak one: she doesn't have any.
//
// On a developer's machine there is no gateway, so keys are read from a private folder.
import { readFileSync } from 'node:fs';

type Service = 'gemini' | 'deepgram' | 'pinecone' | 'box';
const KEYS = process.env.LINDA_DEV_KEYS; // only ever set when developing
const DIRECT: Record<Service, { base: string; auth: (k: string) => Record<string, string> }> = {
  gemini: { base: 'https://generativelanguage.googleapis.com', auth: (k) => ({ 'x-goog-api-key': k }) },
  deepgram: { base: 'https://api.deepgram.com', auth: (k) => ({ authorization: `Token ${k}` }) },
  pinecone: { base: 'https://api.pinecone.io', auth: (k) => ({ 'api-key': k }) },
  box: { base: 'https://api.box.com', auth: (k) => ({ authorization: `Bearer ${k}` }) },
};

let found: Promise<Record<string, string>> | null = null;
/** Ask the gateway which connectors this Sprite may use. */
const connectors = () =>
  (found ??= fetch('http://sprite.internal/v1/gateway/list', { signal: AbortSignal.timeout(8000) })
    .then((r) => r.json())
    .then((j: any) => Object.fromEntries((j.connections ?? []).map((c: any) => [c.provider, c.gateway_base_url])))
    .catch((e) => {
      found = null;
      throw e;
    }));

export async function reach(
  service: Service,
  path: string,
  init: RequestInit & { ms?: number } = {},
): Promise<Response> {
  const { ms = 15000, ...rest } = init;
  const signal = rest.signal ? AbortSignal.any([rest.signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms);
  if (KEYS) {
    const d = DIRECT[service],
      key = readFileSync(`${KEYS}/${service}`, 'utf8').trim();
    return fetch(await directUrl(service, d.base, path, key), {
      ...rest,
      signal,
      headers: { ...(rest.headers as object), ...d.auth(key) },
    });
  }
  const base = (await connectors())[service];
  if (!base) throw new Error(`no ${service} connector for this Sprite`);
  return fetch(base + path, { ...rest, signal });
}

// The gateway finds a Pinecone index by name. Directly, we have to look its address up.
const hosts = new Map<string, string>();
async function directUrl(service: Service, base: string, path: string, key: string) {
  const m = service === 'pinecone' && /^\/indexes\/([\w-]+)(\/.+)$/.exec(path);
  if (!m) return base + path;
  if (!hosts.has(m[1])) {
    const j: any = await fetch(`${base}/indexes/${m[1]}`, {
      headers: { 'api-key': key, 'x-pinecone-api-version': '2025-10' },
      signal: AbortSignal.timeout(8000),
    }).then((r) => r.json());
    hosts.set(m[1], j.host);
  }
  return `https://${hosts.get(m[1])}${m[2]}`;
}
export const services = async () =>
  KEYS ? ['gemini', 'deepgram', 'pinecone'] : Object.keys(await connectors().catch(() => ({})));

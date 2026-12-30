// "This reminds me of somewhere." Her diary knows what happened on each website.
// This is the other kind of memory: which places are alike, kept in Pinecone, so she
// can recognise a sort of place she's never been to. She never names the other one.
import { reach, services } from './gateway.ts';

const INDEX = process.env.LINDA_INDEX ?? 'lindas-places',
  MODEL = 'llama-text-embed-v2',
  DIM = 1024;
const api = (path: string, body: unknown, ms: number) =>
  reach('pinecone', path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-pinecone-api-version': '2025-10' },
    body: JSON.stringify(body),
    ms,
  });
let ready: Promise<boolean> | null = null;
/** Makes the index the first time she ever needs one. */
export const settle = () =>
  (ready ??= (async () => {
    if (!(await services()).includes('pinecone')) return false;
    const r = await api(
      '/indexes',
      {
        name: INDEX,
        dimension: DIM,
        metric: 'cosine',
        vector_type: 'dense',
        spec: { serverless: { cloud: 'aws', region: 'us-east-1' } },
        deletion_protection: 'disabled',
      },
      9000,
    );
    return r.ok || r.status === 409;
  })().catch((e) => {
    console.warn('no long memory today:', String(e).slice(0, 100));
    ready = null;
    return false;
  }));

async function embed(text: string, as: 'passage' | 'query', ms: number): Promise<number[] | null> {
  const r = await api(
    '/embed',
    {
      model: MODEL,
      parameters: { input_type: as, truncate: 'END', dimension: DIM },
      inputs: [{ text: text.slice(0, 1500) }],
    },
    ms,
  );
  if (!r.ok) return null;
  return ((await r.json()) as any).data?.[0]?.values ?? null;
}
export interface Place {
  sort: string;
  went: string;
}
/** Somewhere she's been that's really like this. Nothing, unless it's a close match. */
export async function remind(text: string, host: string, ms = 1900): Promise<string> {
  try {
    if (!(await Promise.race([settle(), new Promise<boolean>((r) => setTimeout(() => r(false), 700))]))) return '';
    const vector = await embed(text, 'query', ms);
    if (!vector) return '';
    const r = await api(
      `/indexes/${INDEX}/query`,
      { vector, topK: 3, includeMetadata: true, filter: { host: { $ne: host } } },
      ms,
    );
    if (!r.ok) return '';
    const m = ((await r.json()) as any).matches?.find((x: any) => x.score > 0.44 && x.metadata?.sort);
    return m ? `${m.metadata.sort}, where ${m.metadata.went}` : '';
  } catch {
    return '';
  }
}
/** Somebody asked her to forget a place. */
export const forget = async (id: string) => {
  try {
    return (await settle()) && (await api(`/indexes/${INDEX}/vectors/delete`, { ids: [id] }, 6000)).ok;
  } catch {
    return false;
  }
};
export async function remember(id: string, host: string, text: string, p: Place) {
  try {
    if (!(await settle())) return false;
    const values = await embed(text, 'passage', 6000);
    if (!values) return false;
    return (
      await api(`/indexes/${INDEX}/vectors/upsert`, { vectors: [{ id, values, metadata: { host, ...p } }] }, 6000)
    ).ok;
  } catch {
    return false;
  }
}

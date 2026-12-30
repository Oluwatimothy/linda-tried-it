// Linda's filing cabinet is a Box folder that belongs to her owner. Two drawers:
//   Diaries          every page she writes, printed, with its photo
//   Links for Linda  drop a bookmark or a text file with links in here, and she'll
//                    put those places on her morning rounds
import { reach, services } from './gateway.ts';
import { notes, type Site, type Visit } from './store.ts';
import { tidyUrl } from './safety.ts';

interface Item {
  id: string;
  type: 'file' | 'folder' | 'web_link';
  name: string;
  url?: string;
  size?: number;
}
const once = async (path: string, init: RequestInit & { ms?: number }) => {
  const r = await reach('box', path, { ms: 12000, ...init });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 409) throw new Error(`box ${r.status} ${j.message ?? j.error ?? ''}`);
  return { status: r.status, j };
};
/** A drawer that sticks gets a second pull. */
const json = async (path: string, init: RequestInit & { ms?: number } = {}) =>
  once(path, init).catch((e) => {
    if (!/box 5\d\d|timeout|aborted|fetch failed/i.test(String(e))) throw e;
    return once(path, init);
  });
const inside = async (id: string): Promise<Item[]> =>
  (await json(`/2.0/folders/${id}/items?fields=id,type,name,url,size&limit=400`)).j.entries ?? [];
const ids = new Map<string, string>();
async function folder(name: string, parent: string): Promise<string> {
  const k = `${parent}/${name}`;
  if (ids.has(k)) return ids.get(k)!;
  const { status, j } = await json('/2.0/folders', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, parent: { id: parent } }),
  });
  const id =
    status === 409
      ? (j.context_info?.conflicts?.[0]?.id ??
        (await inside(parent)).find((x) => x.type === 'folder' && x.name === name)?.id)
      : j.id;
  if (!id) throw new Error('no such drawer');
  ids.set(k, id);
  return id;
}
const clean = (s: string) =>
  s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'Untitled';
export const connected = async () => (await services()).includes('box');

/** Files one page of the diary. Returns its Box id, so it can be fetched again when somebody wants it on paper. */
export async function file(site: Site, visit: Visit, pdf: Buffer): Promise<string | null> {
  if (!(await connected())) return null;
  const drawer = await folder(
      clean(site.ours ? site.name : site.host),
      await folder('Diaries', await folder('Linda', '0')),
    ),
    day = new Date(visit.started).toISOString().slice(0, 10),
    form = new FormData(),
    page = () => new Blob([new Uint8Array(pdf)], { type: 'application/pdf' });
  form.append(
    'attributes',
    JSON.stringify({ name: `${day} visit ${visit.n} ${visit.id}.pdf`, parent: { id: drawer } }),
  );
  form.append('file', page(), 'page.pdf');
  const { j } = await json('/upload/files/content', { method: 'POST', body: form, ms: 25000 }),
    already = j.context_info?.conflicts?.id;
  if (already) {
    const next = new FormData();
    next.append('file', page(), 'page.pdf');
    await json(`/upload/files/${already}/content`, { method: 'POST', body: next, ms: 25000 });
  } // a fresh copy goes on top of the old one
  const id = j.entries?.[0]?.id ?? already;
  if (id) notes.set(`box:${visit.id}`, id);
  return id ?? null;
}
export async function fetchPaper(visit: string): Promise<Buffer | null> {
  const id = notes.get<string>(`box:${visit}`);
  if (!id) return null;
  const r = await reach('box', `/2.0/files/${id}/content`, { ms: 15000 });
  return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
}
/** What has somebody left in the in-tray? */
export async function inTray(): Promise<string[]> {
  if (!(await connected())) return [];
  const out: string[] = [];
  for (const it of await inside(await folder('Links for Linda', await folder('Linda', '0')))) {
    if (it.type === 'web_link' && it.url) out.push(it.url);
    else if (it.type === 'file' && /\.(txt|url|webloc|md)$/i.test(it.name) && (it.size ?? 0) < 60000) {
      const r = await reach('box', `/2.0/files/${it.id}/content`, { ms: 10000 });
      if (r.ok) out.push(...((await r.text()).match(/https?:\/\/[^\s"'<>)\]]+/g) ?? []));
    }
  }
  return [...new Set(out.map((u) => tidyUrl(u)).filter((u): u is string => !!u))].slice(0, 12);
}

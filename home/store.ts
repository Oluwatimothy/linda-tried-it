// What Linda remembers. One SQLite file and a folder of photos on her Sprite's own disk.
// It survives sleeping and restarting, so there is no database server to run or pay for.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import type { Kind } from './patience.ts';
import type { Box, ThingRef } from '../laptop/types.ts';

export const DATA = process.env.LINDA_DATA ?? new URL('../data', import.meta.url).pathname;
mkdirSync(`${DATA}/visits`, { recursive: true });
const db = new DatabaseSync(`${DATA}/linda.db`);
db.exec(`
  pragma busy_timeout = 4000; pragma journal_mode = wal; pragma synchronous = normal; pragma foreign_keys = on;
  create table if not exists sites (
    id text primary key, url text not null, host text not null, name text not null default '',
    ours int not null default 0,          -- places her owner built: she may press the last button there
    rounds int not null default 0,        -- how many more mornings she'll go back (-1 = every morning)
    shown int not null default 0,         -- on the fridge for everyone to see
    status text not null default 'new',   -- new, visiting, quit
    guess text, want text, knit text, storage text, created int not null, seen int);
  create table if not exists visits (
    id text primary key, site text not null references sites(id), n int not null, kind text not null, started int not null, ended int,
    lasted int, patience int, outcome text, story text, diary text, closing text, first_photo text, writer text);
  create index if not exists by_site on visits(site, n);
  create table if not exists gripes (       -- things that went wrong, and whether they still do
    id integer primary key, site text not null references sites(id), visit text not null references visits(id), event text not null, kind text not null,
    title text not null default '', fact text not null, page text not null, ref text, photo text, box text, cost int not null, measured text, sure real,
    fix text, why text, times int not null default 1, state text not null default 'open', closed text);
  create index if not exists gripes_site on gripes(site, state);
  create table if not exists notes (k text primary key, v text not null);
`);

export type SiteStatus = 'new' | 'visiting' | 'quit';
export interface Site {
  id: string;
  url: string;
  host: string;
  name: string;
  ours: number;
  rounds: number;
  shown: number;
  status: SiteStatus;
  guess: string | null;
  want: string | null;
  knit: any;
  storage: any;
  created: number;
  seen: number | null;
}
export type VisitKind = 'first' | 'again' | 'morning' | 'winback';
export interface Diary {
  heading: string;
  entry: string[];
  again: string;
  quote?: string;
  good?: string;
  letter?: boolean;
  changes?: {
    id?: number;
    title: string;
    state: 'fixed' | 'still' | 'gone';
    then?: string;
    now?: string;
    box?: Box;
    boxNow?: Box;
  }[];
  reminded?: string;
}
export interface Visit {
  id: string;
  site: string;
  n: number;
  kind: VisitKind;
  started: number;
  ended: number | null;
  lasted: number | null;
  patience: number | null;
  outcome: string | null;
  story: any;
  diary: Diary | null;
  closing: string | null;
  first_photo: string | null;
  writer: string | null;
}
export interface Gripe {
  id: number;
  site: string;
  visit: string;
  event: string;
  kind: Kind;
  title: string;
  fact: string;
  page: string;
  ref: ThingRef | null;
  photo: string | null;
  box: Box | null;
  cost: number;
  measured: any;
  sure: number | null;
  fix: string | null;
  why: string | null;
  times: number;
  state: 'open' | 'fixed' | 'gone';
  closed: string | null;
}

const JSONS = new Set(['knit', 'storage', 'story', 'diary', 'ref', 'box', 'measured']);
const out = <T>(r: any): T => {
  if (r) for (const k of Object.keys(r)) if (JSONS.has(k) && r[k] != null) r[k] = JSON.parse(r[k]);
  return r as T;
};
const val = (k: string, v: any) =>
  v === undefined ? null : JSONS.has(k) && v !== null ? JSON.stringify(v) : typeof v === 'boolean' ? +v : v;
const insert = (t: string, o: object) => {
  const k = Object.keys(o);
  return db
    .prepare(`insert into ${t} (${k.join(',')}) values (${k.map(() => '?').join(',')})`)
    .run(...k.map((x) => val(x, (o as any)[x])));
};
const update = (t: string, id: string | number, o: object) => {
  const k = Object.keys(o);
  if (k.length)
    db.prepare(`update ${t} set ${k.map((x) => `${x}=?`).join(',')} where id=?`).run(
      ...k.map((x) => val(x, (o as any)[x])),
      id,
    );
};
export const newId = (n = 7) =>
  randomBytes(12).toString('base64url').replace(/[-_]/g, '').toLowerCase().slice(0, n).padEnd(n, 'x');

export const sites = {
  get: (id: string) => out<Site | undefined>(db.prepare('select * from sites where id=?').get(id)),
  byUrl: (url: string) =>
    out<Site | undefined>(db.prepare('select * from sites where url=? order by created desc').get(url)),
  add: (o: Partial<Site> & { url: string; host: string }) => {
    const id =
      o.id ??
      `${
        o.host
          .replace(/^www\./, '')
          .split('.')[0]
          .replace(/[^a-z0-9]/gi, '')
          .slice(0, 18)
          .toLowerCase() || 'site'
      }-${newId(5)}`;
    insert('sites', { ...o, id, created: Date.now() });
    return sites.get(id)!;
  },
  set: (id: string, o: Partial<Site>) => update('sites', id, o),
  due: () =>
    (
      db
        .prepare(`select * from sites where rounds != 0 and status != 'quit' order by rounds asc, seen asc`)
        .all() as any[]
    ).map((r) => out<Site>(r)),
  shown: () =>
    (db.prepare(`select * from sites where shown > 0 order by shown desc, seen desc`).all() as any[]).map((r) =>
      out<Site>(r),
    ),
  count: () => (db.prepare('select count(*) n from sites').get() as any).n as number,
  /** As if she'd never been. */
  forget: (id: string) => {
    for (const { id: v } of db.prepare('select id from visits where site=?').all(id) as any[]) {
      db.prepare('delete from notes where k=?').run(`box:${v}`);
      rmSync(folder(v), { recursive: true, force: true });
    }
    for (const q of [
      'delete from gripes where site=?',
      'delete from visits where site=?',
      'delete from sites where id=?',
    ])
      db.prepare(q).run(id);
    db.prepare('delete from notes where k=?').run(`practice:${id}`);
  },
};
export const visits = {
  get: (id: string) => out<Visit | undefined>(db.prepare('select * from visits where id=?').get(id)),
  of: (site: string) =>
    (db.prepare('select * from visits where site=? and ended is not null order by n').all(site) as any[]).map((r) =>
      out<Visit>(r),
    ),
  last: (site: string) =>
    out<Visit | undefined>(
      db.prepare('select * from visits where site=? and ended is not null order by n desc limit 1').get(site),
    ),
  add: (o: Partial<Visit> & { site: string; kind: VisitKind }) => {
    const id = newId(9),
      n =
        ((db.prepare('select max(n) n from visits where site=? and ended is not null').get(o.site) as any).n ?? 0) + 1;
    insert('visits', { ...o, id, n, started: Date.now() });
    mkdirSync(`${DATA}/visits/${id}`, { recursive: true });
    return visits.get(id)!;
  },
  set: (id: string, o: Partial<Visit>) => update('visits', id, o),
  since: (t: number) => (db.prepare('select count(*) n from visits where started > ?').get(t) as any).n as number,
  total: () => (db.prepare('select count(*) n from visits where ended is not null').get() as any).n as number,
  tidy: () => {
    for (const v of db
      .prepare('select id from visits where ended is null and started < ?')
      .all(Date.now() - 600e3) as any[]) {
      db.prepare('delete from gripes where visit=?').run(v.id);
      db.prepare('delete from visits where id=?').run(v.id);
      rmSync(`${DATA}/visits/${v.id}`, { recursive: true, force: true });
    }
  },
};
export const gripes = {
  open: (site: string) =>
    (
      db.prepare(`select * from gripes where site=? and state='open' order by times desc, cost desc`).all(site) as any[]
    ).map((r) => out<Gripe>(r)),
  all: (site: string) =>
    (db.prepare('select * from gripes where site=? order by id').all(site) as any[]).map((r) => out<Gripe>(r)),
  of: (visit: string) =>
    (db.prepare('select * from gripes where visit=? order by cost desc').all(visit) as any[]).map((r) => out<Gripe>(r)),
  add: (o: Partial<Gripe>) => insert('gripes', o).lastInsertRowid as number,
  set: (id: number, o: Partial<Gripe>) => update('gripes', id, o),
  /** On how many different websites has she met this? */
  places: (kind: string, notHost: string) =>
    (
      db
        .prepare(
          `select count(distinct s.host) n from gripes g join sites s on s.id=g.site where g.kind=? and s.host!=? and s.id not like 'plantsitter%'`,
        )
        .get(kind, notHost) as any
    ).n as number,
};
export const notes = {
  get: <T>(k: string): T | null => {
    const r = db.prepare('select v from notes where k=?').get(k) as any;
    return r ? JSON.parse(r.v) : null;
  },
  set: (k: string, v: unknown) => {
    db.prepare('insert into notes values (?,?) on conflict(k) do update set v=excluded.v').run(k, JSON.stringify(v));
  },
};

export const folder = (visit: string) => `${DATA}/visits/${visit}`;
export const save = (visit: string, name: string, data: Buffer | string) => {
  writeFileSync(`${folder(visit)}/${name}`, data);
  return name;
};
export const read = (visit: string, name: string) =>
  existsSync(`${folder(visit)}/${name}`) ? readFileSync(`${folder(visit)}/${name}`) : null;
/** Old recordings are big. Keep the diary and its photos for ever, but only the newest films. */
export function tidyFilms(keep = 60) {
  const old = db
    .prepare(
      `select v.id from visits v join sites s on s.id=v.site where v.ended is not null and s.shown=0 and s.ours=0 order by v.started desc limit -1 offset ?`,
    )
    .all(keep) as any[];
  for (const { id } of old)
    for (const f of existsSync(folder(id)) ? readdirSync(folder(id)) : [])
      if (/^f\d+\.jpg$|^s\d+\.mp3$|^film\.json$/.test(f)) rmSync(`${folder(id)}/${f}`);
}

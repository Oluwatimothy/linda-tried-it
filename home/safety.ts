// What Linda will and won't do on somebody else's website.
import type { Thing } from '../laptop/types.ts';

export function tidyUrl(raw: string): string | null {
  let s = raw.trim().replace(/^<|>$/g, '');
  if (!s || s.length > 600 || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  else if (/^[\w.-]+:\d+(\/|$)/.test(s)) s = 'https://' + s;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (
    !/^https?:$/.test(u.protocol) ||
    u.username ||
    u.password ||
    !u.hostname.includes('.') ||
    /[^\w.:[\]-]/.test(u.hostname)
  )
    return null;
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$|mc_)/i.test(k)) u.searchParams.delete(k);
  u.hash = /^#!?\//.test(u.hash) ? u.hash : ''; // some apps keep their address after the #
  return u.href;
}
const TWO = /\.(co|com|org|net|gov|ac|edu|gob|or|ne|go)\.[a-z]{2}$/;
/** "app.shop.example.co.uk" and "example.co.uk" are the same place. "alice.github.io" and "bob.github.io" are not. */
export const place = (host: string) => {
  const h = host.toLowerCase().replace(/^www\./, ''),
    p = h.split('.');
  return p
    .slice(
      TWO.test(h) ||
        /\.(github\.io|vercel\.app|netlify\.app|pages\.dev|fly\.dev|sprites\.app|workers\.dev|web\.app|herokuapp\.com|onrender\.com|replit\.app|lovable\.app|itch\.io|bolt\.host)$/.test(
          h,
        )
        ? -3
        : -2,
    )
    .join('.');
};
export const samePlace = (a: string, b: string) => {
  try {
    return place(new URL(a).hostname) === place(new URL(b).hostname);
  } catch {
    return false;
  }
};

// Pressing one of these can cost somebody money, send somebody a message, or make an
// account. On a website her owner didn't build, she goes right up to it and stops.
const LAST =
  /\b(buy|order|pay|purchase|check ?out|place|subscribe|sign ?up|register|create (an |my |your )?account|join|post|publish|tweet|share|send|submit|book|reserve|donate|confirm|agree|delete|remove|cancel|apply|vote|follow|install|download|request|schedule|start (free )?trial|enroll|withdraw|transfer|connect wallet|mint|swap)\b/i;
const HARMLESS =
  /\b(how to|learn|view|see|about|browse|read|explore|show|pricing|docs|cookies?|consent|reject|decline|accept|allow|got it|close|dismiss|no thanks|add to (cart|bag|basket)|search|find|filter|next|back|continue reading)\b/i;
/** Worth a second look before pressing? (mind.ts gives the second look.) */
export const couldMatter = (t: Thing, typed: boolean) =>
  !/^(box|list)$/.test(t.kind) &&
  !(t.kind === 'link' && !typed && !/\b(delete|unsubscribe|pay|checkout)\b/i.test(t.name)) &&
  !HARMLESS.test(t.name) &&
  (LAST.test(t.name) || (typed && !!t.inForm && t.method === 'post'));

/** She's a robot and says so. Nothing that asks her to swear otherwise ever gets pressed. */
export const asksForProof = (name: string) =>
  /\bnot a robot\b|\bverify (that )?(you are|you're|i am|i'm) (a )?human\b|\b(image|audio|visual) challenge\b|captcha/i.test(
    name,
  );

/** If she can't think what to type, she types what she came for: "find a recipe for peach cobbler" is "recipe for peach cobbler". */
export const cameFor = (want: string) =>
  want
    .replace(/^(find( out)?|look( up| for| at)?|search for|see|get|check|read( about)?|learn( about)?|know)\s+/i, '')
    .replace(/^(a|an|the|some|my|what|how|whether|if)\s+/i, '')
    .replace(/[.?!]+$/, '')
    .split(' ')
    .slice(0, 7)
    .join(' ') || 'fern';

export const PERSON = {
  first: 'Linda',
  last: 'Fern',
  name: 'Linda Fern',
  email: 'linda@example.com',
  phone: '555 0142',
  zip: '37902',
  city: 'Knoxville',
  street: '12 Fern Court',
  company: 'Retired',
  age: '66',
  password: 'Gerald-the-Fern-1962',
};
/** What goes in a box that's asking about her. Null means it isn't about her, so she thinks of something. */
export function aboutHer(t: Thing): string | null {
  const s = `${t.name} ${t.type ?? ''}`.toLowerCase();
  if (/card|cvc|cvv|iban|account number|ssn|social security|passport/.test(s)) return ''; // never
  if (t.type === 'password' || /password/.test(s)) return PERSON.password;
  if (t.type === 'email' || /e-?mail/.test(s)) return PERSON.email;
  if (t.type === 'tel' || /phone|mobile/.test(s)) return PERSON.phone;
  if (/first name|given/.test(s)) return PERSON.first;
  if (/last name|surname|family/.test(s)) return PERSON.last;
  if (/(your|full|^)\s*name\b/.test(s) && !/user|domain|project|file|company|business/.test(s)) return PERSON.name;
  if (/zip|postal|postcode/.test(s)) return PERSON.zip;
  if (/\bcity|town\b/.test(s)) return PERSON.city;
  if (/street|address line|^address/.test(s)) return PERSON.street;
  if (/company|organi[sz]ation|business/.test(s)) return PERSON.company;
  if (/\bage\b/.test(s)) return PERSON.age;
  return null;
}

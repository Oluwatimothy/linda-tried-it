// Drawing Linda. The same file draws her on the server (for pages, cards and paper)
// and in the browser (where she moves).
let n = 0;
const INK = '#1b2a86',
  LENS = 'M-84-28C-60-28-26-22-10-8C-6 14-18 33-38 33C-60 33-66 14-66-2Z';
const BULBS = ['#ff5a78', '#ffd02e', '#7dffb0', '#8fd0ff', '#ffa54a'];
export const MOODS = [
  'curious',
  'pleased',
  'delighted',
  'amused',
  'unsure',
  'unimpressed',
  'fed-up',
  'startled',
  'leaving',
];
/** Her hair is a Christmas tree until Twelfth Night. Then it's just hair. */
export const festive = (d = new Date()) =>
  (d.getMonth() === 11 && d.getDate() > 10) || (d.getMonth() === 0 && d.getDate() < 7);
const PLAIN = { wool: '#4467ff', trims: ['#ffffff', '#ff9fb0', '#ffd02e'], pattern: 0, cells: null };

const row = (y, c, kind) => {
  const at = [...Array(13)].map((_, i) => -156 + i * 26);
  if (kind === 'zig') {
    let d = `M-190 ${y}`;
    for (let i = 0; i < 32; i++) d += `l6 ${i % 2 ? -9 : 9}l6 0`;
    return `<path d="${d}" stroke="${c}" stroke-width="7" fill="none"/>`;
  }
  if (kind === 'dots')
    return `<path d="${at.map((x) => `M${x} ${y}h.1`).join('')}" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`;
  if (kind === 'hearts')
    return at
      .map(
        (x) =>
          `<path transform="translate(${x} ${y}) scale(.62)" d="M0 12C-19-3-13-16-4-13C-1-12 0-8 0-8C0-8 1-12 4-13C13-16 19-3 0 12Z" fill="${c}"/>`,
      )
      .join('');
  if (kind === 'trees')
    return at
      .map((x) => `<path transform="translate(${x} ${y})" d="M0-12L9 1H4L11 10H-11L-4 1H-9Z" fill="${c}"/>`)
      .join('');
  if (kind === 'flakes')
    return at
      .map(
        (x) =>
          `<path transform="translate(${x} ${y})" d="M0-9V9M-8-4.500L8 4.500M-8 4.500L8-4.500" stroke="${c}" stroke-width="3.6" stroke-linecap="round"/>`,
      )
      .join('');
  return at.map((x) => `<path transform="translate(${x} ${y})" d="M0-10L10 0L0 10L-10 0Z" fill="${c}"/>`).join('');
};
const BANDS = [
  ['zig', 'dots', 'zig'],
  ['hearts', 'zig', 'hearts'],
  ['trees', 'zig', 'dots'],
  ['flakes', 'zig', 'flakes'],
  ['gems', 'dots', 'gems'],
];

function logo(cells, wool) {
  if (!cells) return '';
  const size = Math.round(Math.sqrt(cells.length)),
    s = 74 / size,
    dark = (h) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16) < 330;
  const patch = cells.filter(Boolean).length > cells.length * 0.94; // a full square gets a stitched edge
  return `<g>${patch ? `<rect x="-41" y="158" width="82" height="${size * s + 8}" rx="9" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="7 5"/>` : ''}${cells
    .map((c, i) => {
      if (!c) return '';
      const x = -37 + (i % size) * s,
        y = 162 + Math.floor(i / size) * s;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(s + 0.3).toFixed(1)}" height="${(s + 0.3).toFixed(1)}" fill="${c}"/><path d="M${(x + s * 0.12).toFixed(1)} ${(y + s * 0.2).toFixed(1)}l${(s * 0.38).toFixed(1)} ${(s * 0.52).toFixed(1)}l${(s * 0.38).toFixed(1)} ${(-s * 0.52).toFixed(1)}" stroke="${dark(c) ? '#ffffff' : '#000000'}" stroke-opacity="${dark(c) ? 0.2 : 0.16}" stroke-width="${(s * 0.2).toFixed(1)}" fill="none"/>`;
    })
    .join('')}</g>`;
}
// Ten bulbs, one for every ten points of patience. They go out from the right.
const SWAG = 'M-112 190C-92 236-52 262 0 262C52 262 92 236 112 190';
const bulbAt = (i) => {
  const t = (i + 0.5) / 10,
    b = (a, c, d, e) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * c + 3 * (1 - t) * t * t * d + t ** 3 * e,
    h =
      t < 0.5
        ? [b2(-112, -92, -52, 0, t * 2), b2(190, 236, 262, 262, t * 2)]
        : [b2(0, 52, 92, 112, t * 2 - 1), b2(262, 262, 236, 190, t * 2 - 1)];
  void b;
  return h;
};
const b2 = (a, c, d, e, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * c + 3 * (1 - t) * t * t * d + t ** 3 * e;
const lights = (lit) =>
  `<g class="lights"><path d="${SWAG}" fill="none" stroke="#0d4a35" stroke-width="4"/>${[...Array(10)]
    .map((_, i) => {
      const [x, y] = bulbAt(i),
        c = BULBS[i % 5];
      return `<g class="bulb${i < lit ? ' on' : ''}" style="--c:${c};--d:${(i * 0.37) % 1.9}s" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="glow" cy="8" r="15" fill="${c}"/><path d="M-4 0H4V5H-4Z" fill="#0d4a35"/><path class="glass" d="M0 4C8 6 7 17 0 21C-7 17-8 6 0 4Z" stroke="${INK}" stroke-width="2.6"/></g>`;
    })
    .join('')}</g>`;

const TREE = `<g class="tree"><g fill="none" stroke-linecap="round"><path d="M-96-56C-46-108 48-108 97-54M-101-112C-46-160 50-158 103-106M-78-168C-36-200 38-198 80-162" stroke="#c98a00" stroke-width="9" stroke-dasharray=".1 11"/><path d="M-96-56C-46-108 48-108 97-54M-101-112C-46-160 50-158 103-106M-78-168C-36-200 38-198 80-162" stroke="#ffd02e" stroke-width="7" stroke-dasharray=".1 11"/></g>
<g stroke="${INK}" stroke-width="4"><g fill="#4467ff"><circle cx="-64" cy="-124" r="11"/><circle cx="40" cy="-74" r="11"/></g><g fill="#7dffb0"><circle cx="66" cy="-124" r="11"/><circle cx="-34" cy="-80" r="11"/></g><g fill="#fffef8"><circle cx="0" cy="-138" r="11"/><circle cx="-30" cy="-184" r="9"/></g><circle cx="44" cy="-180" r="9" fill="#ff9f2e"/>
<path d="M0-256L8-238L28-236L13-222L18-202L0-213L-18-202L-13-222L-28-236L-8-238Z" fill="#ffd02e" stroke-width="5" stroke-linejoin="round"/></g><g fill="#fff" opacity=".85"><circle cx="-68" cy="-128" r="3"/><circle cx="36" cy="-78" r="3"/><circle cx="62" cy="-128" r="3"/><circle cx="-38" cy="-84" r="3"/></g></g>`;

/** Her whole top half. Put it in an <svg viewBox="-172 -262 344 584">. */
export function linda(o = {}) {
  const { mood = 'curious', knit, lit = 10, tree = festive(), coat = false } = o,
    k = { ...PLAIN, ...(knit || {}) },
    id = `l${++n}${Math.random().toString(36).slice(2, 6)}`,
    [t1, t2 = '#ffffff', t3 = '#ffd02e'] = k.trims,
    bands = BANDS[(k.pattern || 0) % 5];
  const BODY = 'M-156 344C-160 214-116 160-42 138L42 138C116 160 160 214 156 344Z';
  return `<g class="linda" data-m="${mood}"><defs><clipPath id="${id}b"><path d="${BODY}"/></clipPath><clipPath id="${id}l"><path d="${LENS}"/><path d="${LENS}" transform="scale(-1 1)"/></clipPath><pattern id="${id}k" width="11" height="9" patternUnits="userSpaceOnUse"><path d="M.8 1.500L5.500 7L10.200 1.500" fill="none" stroke="#000" stroke-opacity=".13" stroke-width="2.4" stroke-linecap="round"/></pattern></defs>
<g class="body"><path class="o" d="${BODY}" fill="${k.wool}"/><g clip-path="url(#${id}b)"><path d="M60 130C130 170 150 230 140 350H180V130Z" fill="#000" opacity=".13"/>${row(283, t1, bands[0])}${row(305, t2, bands[1])}${row(327, t3, bands[2])}<rect x="-170" y="130" width="340" height="220" fill="url(#${id}k)"/></g>${logo(k.cells, k.wool)}${lights(lit)}
<path d="M-28 84L-32 134H32L28 84Z" fill="#e59b73" class="o"/><path class="o" d="M-46 122C-20 136 20 136 46 122L50 148C20 164-20 164-50 148Z" fill="${t2 === '#ffffff' ? '#ff5a78' : t2}"/><path d="M-26 134v18M-9 138v18M9 138v18M26 134v18" stroke="#000" stroke-opacity=".22" stroke-width="5"/>${coat ? COAT : ''}</g>
<g class="head"><path class="o" d="M-92 14C-128-70-112-214 0-222C112-214 128-70 92 14C60 40-60 40-92 14Z" fill="#ff5a78"/><path d="M34-214C112-196 124-70 90 12L52 20C86-50 84-150 34-214Z" fill="#d9345a" opacity=".6"/><path d="M-90-62C-44-112 46-112 92-60M-98-116C-46-162 50-160 100-110M-78-168C-36-200 38-198 80-162" fill="none" stroke="#d9345a" stroke-width="5" stroke-linecap="round"/><path d="M-97-70C-103-130-80-182-40-203" stroke="#ff9fb0" stroke-width="9" fill="none" stroke-linecap="round"/>
<g transform="rotate(-24 60-150)"><path class="o" d="M6-158H138V-143H6Z" fill="#4467ff"/><path class="o" d="M138-158L160-150.500L138-143Z" fill="#fff"/></g>${tree ? TREE : ''}
<g class="o" fill="#ff5a78"><circle cx="-82" cy="24" r="23"/><circle cx="82" cy="24" r="23"/><circle cx="-76" cy="60" r="17"/><circle cx="76" cy="60" r="17"/></g><g class="o ear" fill="#ffd02e"><circle cx="-74" cy="88" r="9"/><circle cx="74" cy="88" r="9"/></g>
<path class="o" d="M-72-30C-78 44-50 106 0 108C50 106 78 44 72-30C60-74-60-74-72-30Z" fill="#f8c4a0"/><path d="M44-50C62-44 69-38 69-28C75 40 50 100 6 105C50 78 62 20 44-50Z" fill="#e59b73" opacity=".5"/><g fill="#ff5a78" opacity=".5"><circle cx="-46" cy="52" r="12"/><circle cx="46" cy="52" r="12"/></g>
<path class="o" d="M-82-14C-86-68-40-94 4-86C46-92 86-64 82-14C66-44 40-56 14-50C-20-60-58-50-82-14Z" fill="#ff5a78"/>
<g fill="#fff"><path d="${LENS}"/><path d="${LENS}" transform="scale(-1 1)"/></g>
<g clip-path="url(#${id}l)"><g class="pup" fill="${INK}"><circle cx="-38" cy="6" r="8.500"/><circle cx="38" cy="6" r="8.500"/><g fill="#fff"><circle cx="-41" cy="3" r="2.600"/><circle cx="35" cy="3" r="2.600"/></g></g><g class="lid"><rect x="-90" y="-34" width="180" height="40" fill="#e59b73" stroke="${INK}" stroke-width="4"/></g></g>
<g class="o specs" fill="none" style="stroke-width:7"><path d="${LENS}"/><path d="${LENS}" transform="scale(-1 1)"/><path d="M-10-5C-4-11 4-11 10-5"/></g>
<g class="o" fill="none" style="stroke-width:7"><path class="br bl" d="M-64-46C-50-60-32-60-18-50"/><path class="br bR" d="M64-46C50-60 32-60 18-50"/></g><path class="o" fill="none" d="M-4 22C10 32 10 43-6 43" style="stroke-width:5"/>
<g class="o" fill="none"><path class="mo m1" d="M-16 70C-4 77 10 77 20 68"/><path class="mo m2" d="M-4 74C6 66 18 66 28 73"/><path class="mo m3" d="M-22 78C-10 67 10 67 24 79"/><path class="mo m4" d="M-28 62C-14 95 16 95 30 62C12 70-12 70-28 62Z" fill="#fff"/><path class="mo m5" d="M-18 74C-6 73 8 73 22 71"/><path class="mo m6" d="M0 63C9 63 12 70 12 75C12 82 8 88 0 88C-8 88-12 82-12 75C-12 70-9 63 0 63Z" fill="#7a1230"/><path class="mo m7" d="M-24 66C-10 80 12 80 26 65"/><path class="mo m8" d="M-14 73C2 78 18 75 30 61"/></g>
<g class="mt"><path class="o" d="M-22 70C-12 62 12 62 22 70C16 92-16 92-22 70Z" fill="#7a1230"/><path d="M-11 82C-4 77 6 77 12 82C6 88-6 88-11 82Z" fill="#ff8aa0"/></g></g></g>`;
}
const COAT = `<g class="coat"><path class="o" d="M-160 344C-166 210-118 156-44 134C-60 190-50 270-34 344Z" fill="#c96f3b"/><path class="o" d="M160 344C166 210 118 156 44 134C60 190 50 270 34 344Z" fill="#b45c2c"/><path class="o" d="M-44 134C-86 150-96 178-88 206L-62 200L-52 226C-60 190-54 160-44 134Z" fill="#e08a52"/><path class="o" d="M44 134C86 150 96 178 88 206L62 200L52 226C60 190 54 160 44 134Z" fill="#cf7841"/><g class="o" fill="#ffd02e" style="stroke-width:4"><circle cx="-54" cy="262" r="8"/><circle cx="-48" cy="302" r="8"/></g></g>`;

/**
 * What she knitted while your page was loading: your logo, on a sweater nobody asked for.
 * Put it in an <svg viewBox="-250 -128 500 470">.
 */
export function sweater(o = {}) {
  const { knit, lit = 10 } = o,
    k = { ...PLAIN, ...(knit || {}) },
    id = `s${++n}${Math.random().toString(36).slice(2, 6)}`,
    [t1, t2 = '#ffffff', t3 = '#ffd02e'] = k.trims,
    bands = BANDS[(k.pattern || 0) % 5],
    rib = t2 === '#ffffff' ? '#ff5a78' : t2;
  const BODY =
    'M-50-8C-24 16 24 16 50-8L104 14C134 26 148 44 158 76L214 232L158 252L116 134V300H-116V134L-158 252L-214 232L-158 76C-148 44-134 26-104 14Z';
  const ribs = (x, y, w, h, c, turn = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${turn})"><rect class="o" x="${-w / 2}" y="0" width="${w}" height="${h}" rx="7" fill="${c}"/><path d="${[...Array(Math.floor((w - 8) / 11))].map((_, i) => `M${(-w / 2 + 10 + i * 11).toFixed(0)} 5V${h - 5}`).join('')}" stroke="#000" stroke-opacity=".22" stroke-width="4"/></g>`;
  const wide = (y, c, kind) =>
    `<g transform="translate(-169 0)">${row(y, c, kind)}</g><g transform="translate(169 0)">${row(y, c, kind)}</g>`;
  return `<g class="sweater"><defs><clipPath id="${id}b"><path d="${BODY}"/></clipPath><pattern id="${id}k" width="11" height="9" patternUnits="userSpaceOnUse"><path d="M.8 1.500L5.500 7L10.200 1.500" fill="none" stroke="#000" stroke-opacity=".13" stroke-width="2.4" stroke-linecap="round"/></pattern></defs>
<path d="M0-30V-58C0-70 24-72 22-92C20-110-10-110-12-92" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path class="o" d="M-96 20C-60-12-28-32 0-32C28-32 60-12 96 20Z" fill="#c96f3b"/>
<path class="o" d="${BODY}" fill="${k.wool}"/><g clip-path="url(#${id}b)"><path d="M84 0C118 60 100 200 118 310H230V0Z" fill="#000" opacity=".12"/>${wide(52, t1, bands[1])}${wide(76, t2, bands[0])}${row(52, t1, bands[1])}${row(76, t2, bands[0])}${row(248, t1, bands[0])}${row(268, t2, bands[1])}${wide(150, t3, bands[2])}${wide(176, t1, bands[0])}${wide(202, t2, bands[1])}<rect x="-230" y="-20" width="460" height="330" fill="url(#${id}k)"/></g><path d="M-116 134C-112 118-112 104-116 92M116 134C112 118 112 104 116 92" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
${k.cells ? `<rect x="-78" y="92" width="156" height="146" rx="16" fill="${k.wool}"/><rect x="-78" y="92" width="156" height="146" rx="16" fill="url(#${id}k)"/>` : ''}<g transform="translate(0 165) scale(1.72) translate(0 -199)">${logo(k.cells, k.wool)}</g><g transform="translate(0 -168)">${lights(lit)}</g>
${ribs(0, 294, 240, 26, rib)}${ribs(-187, 236, 68, 24, rib, 19.5)}${ribs(187, 236, 68, 24, rib, -19.5)}<path class="o" d="M-56-14C-26 10 26 10 56-14L58 8C26 34-26 34-58 8Z" fill="${rib}"/><path d="M-40 0v18M-22 8v18M0 10v18M22 8v18M40 0v18" stroke="#000" stroke-opacity=".22" stroke-width="5"/></g>`;
}

/** Her arm, with a mug at the end of it. */
export const mug = (
  wool = '#4467ff',
) => `<g class="mug"><path d="M136 222C186 300 152 326 112 290" fill="none" stroke="${INK}" stroke-width="60" stroke-linecap="round"/><path d="M136 222C186 300 152 326 112 290" fill="none" stroke="${wool}" stroke-width="48" stroke-linecap="round"/><path d="M126 268l14 32" stroke="#fff" stroke-opacity=".75" stroke-width="9" stroke-linecap="round"/><g class="steam" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M78 222c-8-12 8-18 0-32"/><path d="M98 222c-8-12 8-18 0-32"/></g>
<path class="o" d="M62 250C40 246 38 290 62 286" fill="none"/><path class="o" d="M60 232H116V288C116 300 106 306 88 306C70 306 60 300 60 288Z" fill="#fff"/><path d="M100 236h13v50c0 10-6 15-13 17Z" fill="#cfd8ff"/><path d="M85 280C68 266 72 252 80 254C84 255 85 259 85 259C85 259 87 255 91 254C99 252 102 266 85 280Z" fill="#ff5a78"/><g class="o" fill="#f8c4a0" style="stroke-width:5"><rect x="98" y="246" width="34" height="14" rx="7"/><rect x="96" y="262" width="36" height="14" rx="7"/><rect x="99" y="278" width="32" height="14" rx="7"/></g></g>`;

/** Gerald. He droops when she's losing patience. */
export const gerald = (x, y, s = 1) => {
  const f = [
    'M0 0C-12-58-52-82-88-66',
    'M0 0C-4-66-34-106-60-112',
    'M0 0C2-70 4-108-4-134',
    'M0 0C8-66 34-104 58-108',
    'M0 0C14-56 50-78 84-60',
    'M0 0C-20-26-56-32-84-12',
    'M0 0C20-26 54-30 80-8',
  ];
  return `<g class="gerald" transform="translate(${x} ${y}) scale(${s})" fill="none"><g class="fronds">${f.map((d, i) => `<g class="frond" style="--i:${i};--w:${[-1, -0.7, 0.15, 0.7, 1, -1.1, 1.1][i]}"><path d="${d}" stroke="#0f7a48" stroke-width="6" stroke-linecap="round"/><path d="${d}" stroke="#1c9f60" stroke-width="25" stroke-dasharray="5 6"/></g>`).join('')}</g><path class="o" d="M-40-2H40L31 58H-31Z" fill="#ff5a78"/><path d="M14 1H37L29 55H14Z" fill="#d9345a"/></g>`;
};
const GINGHAM = (id, s = 52) =>
  `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><rect width="${s}" height="${s}" fill="#fff"/><path d="M0 0H${s / 2}V${s}H0Z" fill="#4467ff" opacity=".5"/><path d="M0 0H${s}V${s / 2}H0Z" fill="#4467ff" opacity=".5"/></pattern>`;
const flakes = (x, y, w, h, m = 16) =>
  `<g class="snow" fill="#fff">${[...Array(m)].map((_, i) => `<circle cx="${x + ((i * 61) % w)}" cy="${y}" r="${2.2 + (i % 3)}" style="--h:${h}px;--t:${5 + (i % 5) * 1.3}s;--d:${-(i * 1.7) % 9}s"/>`).join('')}</g>`;

/** The kitchen in the morning. */
export const kitchen = (
  o = {},
) => `<defs>${GINGHAM('kg')}<linearGradient id="ks" x2="0" y2="1"><stop stop-color="#7cc4ff"/><stop offset="1" stop-color="#dff3ff"/></linearGradient><clipPath id="kw"><rect x="38" y="74" width="214" height="212"/></clipPath></defs>
<rect class="o" x="20" y="56" width="250" height="248" fill="#fff"/><rect x="38" y="74" width="214" height="212" fill="url(#ks)"/><g clip-path="url(#kw)"><path d="M38 286V232L84 196L132 234V286Z" fill="#8ea6ff"/><path d="M34 236L84 194L136 238L128 244L84 208L42 244Z" fill="#fff"/><path d="M74 286V250H98V286Z" fill="#ffd02e"/><path d="M164 128c6-20 34-20 38-4c18-4 26 20 6 24h-48c-16-2-14-20 4-20Z" fill="#fff"/><path d="M30 290V276C80 262 120 280 160 270C200 262 230 272 260 268V290Z" fill="#fff"/>${festive() ? flakes(40, 70, 210, 230) : ''}</g><path d="M145 74V286M38 178H252" stroke="#fff" stroke-width="11"/><path class="o" d="M20 56H112C110 116 84 164 20 186Z" fill="#ff9fb0"/><path d="M46 60C48 110 40 140 26 170M80 60C82 100 68 132 48 156" stroke="#ff5a78" stroke-width="6" fill="none"/><path class="o" d="M4 304H288V326H4Z" fill="#fff"/>
${gerald(92, 246)}<g transform="translate(372 268) scale(1.16)">${linda(o)}</g>
<path d="M-3000 612H4000V1200H-3000Z" fill="url(#kg)"/><path d="M-3000 612H4000" stroke="${INK}" stroke-width="7"/>
<g transform="translate(-16 82) scale(.94)"><path d="M96 622L330 602L372 626L130 648Z" fill="${INK}" opacity=".35"/><path class="o" d="M60 604L296 583L318 604L76 626Z" fill="#b4c2ff"/><path class="o" d="M36 452L270 431L296 583L60 604Z" fill="#e7ecff"/><path d="M216 439L267 434L292 580L238 585Z" fill="#c4d0ff"/><path class="o" d="M36 452L270 431L296 583L60 604Z" fill="none"/>
<g transform="translate(104 500) rotate(-8)"><g fill="#fff" stroke="${INK}" stroke-width="3">${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="0" cy="-17" rx="9" ry="13" transform="rotate(${a})"/>`).join('')}</g><circle r="9" fill="#ffd02e" stroke="${INK}" stroke-width="3"/></g><path transform="translate(-26 4)" d="M214 552C190 532 196 512 207 515C213 516 214 522 214 522C214 522 216 516 222 514C233 512 237 531 214 552Z" fill="#ff5a78" stroke="${INK}" stroke-width="3"/></g>
<g transform="translate(372 300) scale(1.16)">${mug(o.knit?.wool)}</g>`;

/** A wobbly ring in red pen, round whatever went wrong. */
export function ring(b, view = { w: 1120, h: 700 }) {
  const px = Math.max(16, b.w * 0.09),
    py = Math.max(14, b.h * 0.3),
    x = Math.max(8, b.x - px),
    y = Math.max(8, b.y - py),
    w = Math.min(view.w - 8 - x, b.w + px * 2),
    h = Math.min(view.h - 8 - y, b.h + py * 2),
    cx = x + w / 2,
    cy = y + h / 2,
    rx = w / 2,
    ry = h / 2,
    k = 0.5523;
  return `M${cx + rx * 0.72} ${cy - ry * 0.8}C${cx + rx * 0.2} ${cy - ry * 1.12} ${cx - rx * k * 1.5} ${cy - ry * 1.08} ${cx - rx * 0.98} ${cy - ry * 0.12}C${cx - rx * 1.04} ${cy + ry * 0.7} ${cx - rx * 0.4} ${cy + ry * 1.05} ${cx + rx * 0.12} ${cy + ry}C${cx + rx * 0.82} ${cy + ry * 0.96} ${cx + rx * 1.08} ${cy + ry * 0.3} ${cx + rx * 0.96} ${cy - ry * 0.2}C${cx + rx * 0.86} ${cy - ry * 0.86} ${cx + rx * 0.3} ${cy - ry * 1.02} ${cx - rx * 0.16} ${cy - ry * 0.94}`;
}
/** A photo of the screen, moved in close enough to see what she's pointing at. */
export function snap(src, box, o = {}) {
  const V = { w: 1120, h: 700 },
    b = box && box.w * box.h < V.w * V.h * 0.6 ? box : null,
    z = b ? Math.min(2.5, Math.max(1, Math.min(V.w / Math.max(b.w * 1.9, 360), V.h / Math.max(b.h * 2.4, 225)))) : 1,
    w = V.w / z,
    h = V.h / z,
    x = b ? Math.max(0, Math.min(V.w - w, b.x + b.w / 2 - w / 2)) : 0,
    y = b ? Math.max(0, Math.min(V.h - h, b.y + b.h / 2 - h / 2)) : 0;
  return `<svg class="snap" viewBox="${x.toFixed(0)} ${y.toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}" role="img" aria-label="${(o.alt || 'Her screen at that moment').replace(/"/g, '&quot;')}"><image href="${src}" width="${V.w}" height="${V.h}"/>${b && o.ring !== false ? `<path class="ring" d="${ring(b)}" fill="none" stroke="#dd1f2d" stroke-width="${(7 / z + 1.2).toFixed(1)}" stroke-linecap="round" pathLength="1"/>` : ''}</svg>`;
}
export { INK, GINGHAM };

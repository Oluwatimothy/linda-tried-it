// Linda always turns up wearing your logo, knitted. This is the knitting.
import { PNG } from 'pngjs';

export const SIZE = 13;
export interface Knit {
  cells: (string | null)[];
  wool: string;
  trims: string[];
  pattern: number;
}
type RGB = [number, number, number];
const far = (a: RGB, b: RGB) => Math.hypot((a[0] - b[0]) * 0.9, (a[1] - b[1]) * 1.2, (a[2] - b[2]) * 0.8);
const hex = (c: RGB) =>
  '#' +
  c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const parse = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const WOOLS = ['#4467ff', '#1c9f60', '#d9345a', '#7a3fd0', '#fff3d6', '#e08a00'];
const hash = (s: string) => [...s].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);

/** A handful of colours that stand for the whole badge. */
function skeins(px: RGB[], k = 4): RGB[] {
  const picked: RGB[] = [px[Math.floor(px.length / 2)]];
  while (picked.length < k) {
    let best = px[0],
      d = -1;
    for (const p of px) {
      const m = Math.min(...picked.map((c) => far(c, p)));
      if (m > d) {
        d = m;
        best = p;
      }
    }
    if (d < 40) break;
    picked.push(best);
  }
  for (let r = 0; r < 6; r++) {
    const sum = picked.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      let j = 0,
        d = 1e9;
      picked.forEach((c, i) => {
        const m = far(c, p);
        if (m < d) {
          d = m;
          j = i;
        }
      });
      sum[j][0] += p[0];
      sum[j][1] += p[1];
      sum[j][2] += p[2];
      sum[j][3]++;
    }
    sum.forEach((s, i) => {
      if (s[3]) picked[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
    });
  }
  return picked;
}

export function knit(png: Buffer | null, host: string): Knit {
  const seed = hash(host);
  let cells: (string | null)[] = [],
    colours: RGB[] = [];
  try {
    if (png) ({ cells, colours } = fromPicture(PNG.sync.read(png)));
  } catch {
    /* not a picture after all */
  }
  if (cells.filter(Boolean).length < 9) {
    cells = initial(host.replace(/^www\./, '')[0] ?? '?');
    colours = [[255, 208, 46]];
  }
  const wool =
    WOOLS.find((w) => colours.every((c) => far(parse(w), c) > 120)) ??
    WOOLS.map((w) => [w, Math.min(...colours.map((c) => far(parse(w), c)))] as const).sort((a, b) => b[1] - a[1])[0][0];
  const trims = [...new Set(colours.filter((c) => far(c, parse(wool)) > 90).map(hex))].slice(0, 2);
  for (const c of ['#ffffff', '#ff9fb0', '#ffd02e']) if (trims.length < 3 && !trims.includes(c)) trims.push(c);
  return { cells, wool, trims, pattern: seed % 5 };
}

function fromPicture(img: PNG) {
  const { width: w, height: h, data: d } = img,
    at = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      return [d[i], d[i + 1], d[i + 2], d[i + 3]] as const;
    };
  let x0 = w,
    y0 = h,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (at(x, y)[3] > 90) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  if (x1 - x0 < 16 || y1 - y0 < 16) return { cells: [], colours: [] };
  // Most badges are a mark on a plain square. If the plain part is nearly white, knit only the mark.
  const edge: RGB[] = [],
    inset = 5;
  for (let i = 0; i < 40; i++) {
    const f = i / 39;
    for (const [x, y] of [
      [x0 + (x1 - x0) * f, y0 + inset],
      [x0 + (x1 - x0) * f, y1 - inset],
      [x0 + inset, y0 + (y1 - y0) * f],
      [x1 - inset, y0 + (y1 - y0) * f],
    ]) {
      const p = at(Math.round(x), Math.round(y));
      if (p[3] > 200) edge.push([p[0], p[1], p[2]]);
    }
  }
  const plain = edge.length > 110 ? edge[Math.floor(edge.length / 2)] : null,
    drop = !!plain && edge.filter((e) => far(e, plain) < 30).length > edge.length * 0.8 && Math.min(...plain) > 225;
  const px: RGB[] = [];
  for (let y = y0; y <= y1; y += 3)
    for (let x = x0; x <= x1; x += 3) {
      const p = at(x, y);
      if (p[3] > 150 && !(drop && far([p[0], p[1], p[2]], plain!) < 40)) px.push([p[0], p[1], p[2]]);
    }
  if (px.length < 40) return { cells: [], colours: [] };
  const colours = skeins(px),
    side = Math.max(x1 - x0, y1 - y0) + 1,
    ox = x0 - (side - (x1 - x0 + 1)) / 2,
    oy = y0 - (side - (y1 - y0 + 1)) / 2,
    cells: (string | null)[] = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) {
      const votes = new Array(colours.length + 1).fill(0);
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 5; i++) {
          const x = Math.round(ox + ((c + (i + 0.5) / 5) * side) / SIZE),
            y = Math.round(oy + ((r + (j + 0.5) / 5) * side) / SIZE);
          if (x < 0 || y < 0 || x >= w || y >= h) {
            votes[colours.length]++;
            continue;
          }
          const p = at(x, y);
          if (p[3] < 130 || (drop && far([p[0], p[1], p[2]], plain!) < 40)) {
            votes[colours.length]++;
            continue;
          }
          let b = 0,
            m = 1e9;
          colours.forEach((q, n) => {
            const f = far(q, [p[0], p[1], p[2]]);
            if (f < m) {
              m = f;
              b = n;
            }
          });
          votes[b]++;
        }
      const top = votes.indexOf(Math.max(...votes));
      cells.push(top === colours.length ? null : hex(colours[top]));
    }
  return { cells, colours };
}

// No badge? She knits the first letter of your name instead.
const LETTERS: Record<string, string> = {
  a: '0e11111f111111',
  b: '1e11111e11111e',
  c: '0e11101010110e',
  d: '1e11111111111e',
  e: '1f10101e10101f',
  f: '1f10101e101010',
  g: '0e11101713110f',
  h: '1111111f111111',
  i: '0e04040404040e',
  j: '0702020202120c',
  k: '11121418141211',
  l: '1010101010101f',
  m: '111b1515111111',
  n: '11111915131111',
  o: '0e11111111110e',
  p: '1e11111e101010',
  q: '0e11111115120d',
  r: '1e11111e141211',
  s: '0f10100e01011e',
  t: '1f040404040404',
  u: '1111111111110e',
  v: '11111111110a04',
  w: '1111111515150a',
  x: '11110a040a1111',
  y: '1111110a040404',
  z: '1f01020408101f',
  '?': '0e110102040004',
};
function initial(ch: string) {
  const rows = (LETTERS[ch.toLowerCase()] ?? LETTERS['?']).match(/../g)!.map((h) => parseInt(h, 16)),
    out: (string | null)[] = new Array(SIZE * SIZE).fill(null);
  rows.forEach((bits, r) => {
    for (let c = 0; c < 5; c++)
      if (bits & (16 >> c))
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
        ]) {
          const x = 1 + c * 2 + dx,
            y = 3 + r + dy;
          if (x < SIZE && y < SIZE) out[y * SIZE + x] = '#ffd02e';
        }
  });
  return out;
}

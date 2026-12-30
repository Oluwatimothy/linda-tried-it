// Did anything on the screen actually change? The page's code can say one thing
// and the glass another, so Linda checks the glass as well.
import { PNG } from 'pngjs';

export const COLS = 28,
  ROWS = 18;
export type Grid = Uint8Array;

/** Which squares of the screen differ between two screenshots (1 = different). */
export function changed(a: Buffer, b: Buffer): Grid {
  const out = new Uint8Array(COLS * ROWS);
  if (a.equals(b)) return out;
  const A = PNG.sync.read(a),
    B = PNG.sync.read(b);
  if (A.width !== B.width || A.height !== B.height) return out.fill(1);
  const w = A.width,
    h = A.height,
    cw = w / COLS,
    ch = h / ROWS,
    hits = new Uint32Array(COLS * ROWS);
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      if (
        Math.abs(A.data[i] - B.data[i]) +
          Math.abs(A.data[i + 1] - B.data[i + 1]) +
          Math.abs(A.data[i + 2] - B.data[i + 2]) >
        36
      )
        hits[Math.min(ROWS - 1, (y / ch) | 0) * COLS + Math.min(COLS - 1, (x / cw) | 0)]++;
    }
  const enough = ((cw * ch) / 4) * 0.012;
  hits.forEach((n, i) => {
    if (n > enough) out[i] = 1;
  });
  return out;
}

/** The same grid, with everything under these boxes counted as already twitching. */
export function under(
  noise: Grid,
  view: { w: number; h: number },
  boxes: { x: number; y: number; w: number; h: number }[],
): Grid {
  const out = noise.slice(),
    cw = view.w / COLS,
    ch = view.h / ROWS;
  for (const b of boxes)
    for (
      let r = Math.max(0, Math.floor((b.y - 2) / ch));
      r <= Math.min(ROWS - 1, Math.floor((b.y + b.h + 2) / ch));
      r++
    )
      for (
        let c = Math.max(0, Math.floor((b.x - 2) / cw));
        c <= Math.min(COLS - 1, Math.floor((b.x + b.w + 2) / cw));
        c++
      )
        out[r * COLS + c] = 1;
  return out;
}

/** How many squares changed that weren't already twitching, leaving out the button itself. */
export function fresh(
  after: Grid,
  noise: Grid,
  view: { w: number; h: number },
  button?: { x: number; y: number; w: number; h: number },
): number {
  let n = 0;
  const cw = view.w / COLS,
    ch = view.h / ROWS;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (!after[i] || noise[i]) continue;
      if (button) {
        const x = c * cw,
          y = r * ch,
          pad = 6;
        if (
          x + cw > button.x - pad &&
          x < button.x + button.w + pad &&
          y + ch > button.y - pad &&
          y < button.y + button.h + pad
        )
          continue;
      }
      n++;
    }
  return n;
}

/** Paint over the bits an ordinary person couldn't read, so a first impression isn't
 *  helped along by words nobody would have noticed. */
export function paintOver(png: Buffer, boxes: { x: number; y: number; w: number; h: number }[]): Buffer {
  const p = PNG.sync.read(png);
  for (const b of boxes) {
    const x0 = Math.max(0, b.x - 2),
      y0 = Math.max(0, b.y - 2),
      x1 = Math.min(p.width, b.x + b.w + 2),
      y1 = Math.min(p.height, b.y + b.h + 2),
      i = (Math.min(p.height - 1, Math.max(0, y0)) * p.width + Math.min(p.width - 1, x0)) * 4,
      c = [p.data[i], p.data[i + 1], p.data[i + 2]];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const j = (y * p.width + x) * 4;
        p.data[j] = c[0];
        p.data[j + 1] = c[1];
        p.data[j + 2] = c[2];
      }
  }
  return PNG.sync.write(p);
}

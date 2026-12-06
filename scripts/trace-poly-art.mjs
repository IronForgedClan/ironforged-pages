#!/usr/bin/env node
/**
 * Traces a transparent PNG into flat-colour polygons, the format StaffForgeCanvas's furnace uses:
 * { aspect, shapes: [{ c, p: [[x, y], ...], role }] }, x and y as fractions of width and height.
 *
 * usage: node scripts/trace-poly-art.mjs <in.png> <out.json> [--width 360] [--colours 12] [--eps 1.4] [--min 18]
 *        [--seed "#F0B020,#D07A20"]   palette colours that must survive (small bright accents k-means would merge away)
 *        [--roles "core=#F0B020;molten=#D07A20"]   give shapes of a seeded colour an animation role (default rock)
 *        [--export NAME]   write a TypeScript module exporting NAME (typed as ForgeArt) instead of JSON
 *
 * Steps: downscale, k-means the opaque pixels to a small palette, majority-filter the label map to kill
 * speckle, then trace each connected region's outline and simplify it (Douglas-Peucker). Shapes come
 * out largest first, so painting them in order lets small regions sit on top of the ones around them.
 * Transparent pockets enclosed by the art come out as role "cut" (draw with destination-out).
 */
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, d) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : d;
};
const [input, output] = args.filter(
  (a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'),
);
if (!input || !output) {
  console.error(
    'usage: node scripts/trace-poly-art.mjs <in.png> <out.json> [--width N] [--colours K] [--eps E] [--min A]',
  );
  process.exit(1);
}
const WIDTH = opt('width', 360);
const K = opt('colours', 12);
const EPS = opt('eps', 1.4);
const MIN_AREA = opt('min', 18);
const seedArg = args.indexOf('--seed') >= 0 ? args[args.indexOf('--seed') + 1] : '';
const roleArg = args.indexOf('--roles') >= 0 ? args[args.indexOf('--roles') + 1] : '';
const ROLE_BY_HEX = new Map(
  roleArg
    .split(';')
    .filter(Boolean)
    .flatMap((part) => {
      const [role, list] = part.split('=');
      return list.split(',').map((h) => [h.trim().toUpperCase(), role.trim()]);
    }),
);
const EXPORT = args.indexOf('--export') >= 0 ? args[args.indexOf('--export') + 1] : '';
const SEEDS = seedArg
  ? seedArg.split(',').map((h) => [1, 3, 5].map((i) => parseInt(h.trim().slice(i, i + 2), 16)))
  : [];

const { data, info } = await sharp(input)
  .ensureAlpha()
  .resize({ width: WIDTH, kernel: 'nearest' })
  .raw()
  .toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const BG = -1;

// --- k-means on opaque pixels (deterministic seeding: evenly spaced samples) ---
const px = [];
for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] >= 128) px.push(i);
const FREE = K - SEEDS.length;
let cent = [
  ...SEEDS,
  ...Array.from({ length: FREE }, (_, k) => {
    const i = px[Math.floor(((k + 0.5) * px.length) / FREE)];
    return [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
  }),
];
const label = new Int16Array(W * H).fill(BG);
for (let iter = 0; iter < 16; iter++) {
  const sum = Array.from({ length: K }, () => [0, 0, 0, 0]);
  for (const i of px) {
    const r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2];
    let best = 0,
      bd = Infinity;
    for (let k = 0; k < K; k++) {
      const d = (r - cent[k][0]) ** 2 + (g - cent[k][1]) ** 2 + (b - cent[k][2]) ** 2;
      if (d < bd) ((bd = d), (best = k));
    }
    label[i] = best;
    const s = sum[best];
    ((s[0] += r), (s[1] += g), (s[2] += b), s[3]++);
  }
  cent = sum.map((s, k) =>
    k < SEEDS.length || !s[3] ? cent[k] : [s[0] / s[3], s[1] / s[3], s[2] / s[3]],
  );
}

// --- majority filter (3x3), twice ---
for (let pass = 0; pass < 2; pass++) {
  const next = label.slice();
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const counts = new Map();
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const l = label[(y + dy) * W + x + dx];
          counts.set(l, (counts.get(l) || 0) + 1);
        }
      let best = label[y * W + x],
        bc = 0;
      for (const [l, c] of counts) if (c > bc) ((bc = c), (best = l));
      if (bc >= 5) next[y * W + x] = best;
    }
  }
  label.set(next);
}

// --- connected regions (4-neighbour), merging tiny ones into a neighbour ---
const region = new Int32Array(W * H).fill(-1);
const regions = [];
for (let i = 0; i < W * H; i++) {
  if (region[i] >= 0) continue;
  const l = label[i];
  const id = regions.length;
  const stack = [i];
  region[i] = id;
  let area = 0,
    touchesEdge = false;
  const cells = [];
  while (stack.length) {
    const j = stack.pop();
    cells.push(j);
    area++;
    const x = j % W,
      y = (j / W) | 0;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) touchesEdge = true;
    for (const n of [
      x > 0 ? j - 1 : -1,
      x < W - 1 ? j + 1 : -1,
      y > 0 ? j - W : -1,
      y < H - 1 ? j + W : -1,
    ]) {
      if (n >= 0 && region[n] < 0 && label[n] === l) ((region[n] = id), stack.push(n));
    }
  }
  regions.push({ id, l, area, touchesEdge, start: Math.min(...cells.slice(0, 1)), cells });
}

// --- outline tracing: walk the region's boundary edges on the pixel-corner grid ---
function outline(reg) {
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H && region[y * W + x] === reg.id;
  // directed edges with the region on the left-hand side; key "x,y" -> list of next corners
  const next = new Map();
  const add = (ax, ay, bx, by) => {
    const k = `${ax},${ay}`;
    (next.get(k) || next.set(k, []).get(k)).push([bx, by]);
  };
  for (const j of reg.cells) {
    const x = j % W,
      y = (j / W) | 0;
    if (!inside(x, y - 1)) add(x, y, x + 1, y);
    if (!inside(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!inside(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!inside(x - 1, y)) add(x, y + 1, x, y);
  }
  // the outer loop starts at the top-left-most cell's top edge
  const first = reg.cells.reduce((m, j) => (j < m ? j : m), Infinity);
  let cx = first % W,
    cy = (first / W) | 0;
  const loop = [[cx, cy]];
  const sx = cx,
    sy = cy;
  for (let guard = 0; guard < 400000; guard++) {
    const opts = next.get(`${cx},${cy}`);
    if (!opts?.length) break;
    const [nx, ny] = opts.pop();
    ((cx = nx), (cy = ny));
    if (cx === sx && cy === sy) break;
    loop.push([cx, cy]);
  }
  return loop;
}

function simplify(pts, eps) {
  if (pts.length < 4) return pts;
  // split the closed loop at its farthest pair so both halves are open polylines
  let far = 0,
    fd = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2;
    if (d > fd) ((fd = d), (far = i));
  }
  const dp = (a) => {
    if (a.length < 3) return a;
    const [x1, y1] = a[0],
      [x2, y2] = a[a.length - 1];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    let idx = 0,
      md = 0;
    for (let i = 1; i < a.length - 1; i++) {
      const d = Math.abs((y2 - y1) * a[i][0] - (x2 - x1) * a[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > md) ((md = d), (idx = i));
    }
    if (md <= eps) return [a[0], a[a.length - 1]];
    return [...dp(a.slice(0, idx + 1)).slice(0, -1), ...dp(a.slice(idx))];
  };
  const a = dp(pts.slice(0, far + 1));
  const b = dp([...pts.slice(far), pts[0]]);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

const hex = ([r, g, b]) =>
  '#' +
  [r, g, b]
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
const shapes = [];
for (const reg of regions.sort((a, b) => b.area - a.area)) {
  if (reg.area < MIN_AREA) continue;
  if (reg.l === BG && reg.touchesEdge) continue;
  const pts = simplify(outline(reg), EPS);
  if (pts.length < 3) continue;
  const c = reg.l === BG ? '#000000' : hex(cent[reg.l]);
  shapes.push({
    c,
    p: pts.map(([x, y]) => [+(x / W).toFixed(4), +(y / H).toFixed(4)]),
    role: reg.l === BG ? 'cut' : ROLE_BY_HEX.get(c) || 'rock',
  });
}
const art = JSON.stringify({ aspect: +(W / H).toFixed(4), shapes, halo: [] });
writeFileSync(
  output,
  EXPORT
    ? `import type { ForgeArt } from '@/components/staff/staffForgeArt';

/** Generated by scripts/trace-poly-art.mjs; re-run it rather than editing by hand. */
export const ${EXPORT}: ForgeArt = ${art};
`
    : art,
);
const verts = shapes.reduce((n, s) => n + s.p.length, 0);
console.log(
  `${shapes.length} shapes, ${verts} points, ${W}x${H}, palette ${cent.map(hex).join(' ')}`,
);

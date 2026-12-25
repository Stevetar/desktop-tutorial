// terrain.js — pure. The same formulas paint the map (app.js) and give every province its terrain (sim.js TERRAIN).
import { RIVERS } from './world.js';
import { GRID, RLE, RIVERS_SMALL, RIVERS_BIG } from './elev.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
export const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1, y * 2.1) * .3 + vn(x * 4.3, y * 4.3) * .15;
// Asia has its real relief (elev.js): one byte a cell of 0.1°, ruggedness 0-11 + 12 × height class (0 low, 1 over 700 m, 2 over 1,800, 3 over 3,500, 4 over 5,000)
const CELL = new Uint8Array(GRID.cols * GRID.rows); { let i = 0; for (let k = 0; k < RLE.length;) { const c = RLE.charCodeAt(k++) - 48; let n = 0, m = 1; while (k < RLE.length && RLE.charCodeAt(k) >= 108) { n += (RLE.charCodeAt(k++) - 108) * m; m *= 18; } CELL.fill(c, i, i += n + 1); } }
const cellOf = (lon, lat) => { const c = Math.floor((lon - GRID.lon0) / GRID.res + 1e-9), r = Math.floor((GRID.lat1 - lat) / GRID.res + 1e-9); return c >= 0 && r >= 0 && c < GRID.cols && r < GRID.rows ? r * GRID.cols + c : -1; };
export const rugAt = (lon, lat) => { const i = cellOf(lon, lat); return i < 0 ? 0 : CELL[i] % 12; }, highAt = (lon, lat) => { const i = cellOf(lon, lat); return i < 0 ? 0 : CELL[i] / 12 | 0; };
// high mountain: nobody walks over it, only round it or through a pass (a gap in the wall)
export const wallAt = (lon, lat) => rugAt(lon, lat) >= GRID.wall;
// smooth between cells, on the scale the painter and TERRAIN use (over .5 = highland)
const realElev = (lon, lat) => { const x = (lon - GRID.lon0) / GRID.res - .5, y = (GRID.lat1 - lat) / GRID.res - .5, c = Math.floor(x), r = Math.floor(y), u = x - c, v = y - r; if (c < 0 || r < 0 || c + 1 >= GRID.cols || r + 1 >= GRID.rows) return -1;
  const i = r * GRID.cols + c, a = CELL[i] % 12, b = CELL[i + 1] % 12, d = CELL[i + GRID.cols] % 12, e = CELL[i + GRID.cols + 1] % 12; return .1 + .085 * ((a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v); };
const RIDGES = [ // [from, to, width°, height]
  [[94.3, 21.5], [94, 17], .5, .8], [[98.4, 18], [99.2, 13.5], .45, .85], [[99.2, 13.5], [98.8, 10], .4, .7], [[97, 21.5], [104, 20.5], 1.6, .75],
  [[104.5, 19.5], [107.5, 15.5], .6, .85], [[107.5, 15.5], [108.3, 12.5], .5, .75], [[102.8, 12.4], [103.8, 11.4], .4, .6], [[101.3, 6.5], [102.6, 2.8], .4, .7],
  [[95.6, 4.6], [101.5, -1.5], .45, .85], [[115.3, 4.8], [116.6, 6.2], .35, .9], [[113, 1.5], [116.5, 3.5], .9, .7],
  // world
  [[73, 35], [95, 28], 1.2, 1], [[80, 33], [98, 32.5], 3, .72], [[70, 41], [88, 43], 1, .85], [[85, 50], [98, 48], 1.2, .75], [[67, 35], [74, 36.5], 1, .9],
  [[45, 36], [56, 28], 1.2, .75], [[39, 43.5], [49, 41.5], .7, .9], [[6, 45.5], [14, 47], .8, .9], [[-1.5, 42.8], [3, 42.5], .5, .75], [[18, 49.5], [26, 46], .8, .7],
  [[59, 50], [63, 68], .8, .6], [[6, 59], [20, 69], 1.3, .7], [[-9, 30.5], [9, 35.5], 1, .75], [[37, 8], [39.5, 14], 1.5, .78], [[29, -3], [37, 3], 1.2, .7],
  [[27, -31], [31, -26], .8, .7], [[-125, 60], [-105, 35], 2.5, .85], [[-108, 28], [-97, 17], 1.2, .75], [[-84, 34], [-70, 45], 1, .6], [[-79, 8], [-70, -20], 1.3, 1],
  [[-70, -20], [-72, -55], 1, .9], [[136, 34], [140, 39], .8, .75], [[168, -45], [172, -42], .7, .8], [[146, -38], [145, -15], 1, .6], [[156, 51], [162, 58], 1, .75],
  [[125, 62], [140, 70], 2, .65], [[100, 26], [103, 33], 1.2, .8], [[-45, 64], [-30, 75], 6, .9],
];
const DESERT = [[-17, 32, 15, 31], [34, 58, 14, 31], [55, 64, 26, 34], [69, 75, 24, 29], [75, 112, 37, 46], [118, 145, -32, -19], [12, 25, -28, -18], [-71, -69, -27, -18], [-117, -103, 28, 37]];
const STEPPE = [[46, 88, 42, 52], [-105, -95, 32, 49], [-68, -60, -45, -35], [-5, 40, 10, 15]];
const RAIN = [[-75, -48, -12, 5], [10, 30, -5, 5], [95, 150, -10, 8]];
const flat = L => Float64Array.from(L.flat());
export const DES = flat(DESERT), STP = flat(STEPPE), RN = flat(RAIN);
export const inBox = (lon, lat, F) => { for (let k = 0; k < F.length; k += 4) if (lon >= F[k] && lon <= F[k + 1] && lat >= F[k + 2] && lat <= F[k + 3]) return true; return false; };
// ridges flattened: ax ay bx by w amp x0 x1 y0 y1 (hot loop: ~400k land cells × 44 ridges)
const RG = Float64Array.from(RIDGES.flatMap(([a, b, w, amp]) => [a[0], a[1], b[0], b[1], w, amp, Math.min(a[0], b[0]) - 2.5 * w, Math.max(a[0], b[0]) + 2.5 * w, Math.min(a[1], b[1]) - 2.5 * w, Math.max(a[1], b[1]) + 2.5 * w]));
function ridgeElev(lon, lat, e0) {
  let e = e0, n3 = 2;
  for (let k = 0; k < RG.length; k += 10) {
    if (lon <= RG[k + 6] || lon >= RG[k + 7] || lat <= RG[k + 8] || lat >= RG[k + 9]) continue;
    const ax = RG[k], ay = RG[k + 1], dx = RG[k + 2] - ax, dy = RG[k + 3] - ay, t = clamp(((lon - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy));
    const dd = Math.hypot(lon - ax - t * dx, lat - ay - t * dy) / RG[k + 4];
    if (n3 === 2) n3 = (fbm(lon * 3, lat * 3) - .5) * .25;
    e = Math.max(e, RG[k + 5] * Math.exp(-dd * dd) + n3);
  }
  return e;
}
// the central plain of the Chao Phraya is flattened by hand
export const isPlain = (lon, lat) => lon > 99.5 && lon < 101 && lat > 13.4 && lat < 16.3;
export const elevAt = (lon, lat) => { const e = realElev(lon, lat); return e >= 0 ? e : oldElev(lon, lat); };
const oldElev = (lon, lat) => ridgeElev(lon, lat, .12 + (fbm(lon * 1.3, lat * 1.3) - .5) * .4) * (isPlain(lon, lat) ? .3 : 1);
export const wetAt = (lon, lat) => { const al = Math.abs(lat); return fbm(lon * .6 + 50, lat * .6) + (inBox(lon, lat, RN) ? .25 : 0) + (al > 50 && al < 66 ? .2 : 0) + (lon > 108 && lon < 125 && lat > -10 && lat < 25 ? .15 : 0); };
const RIVER_NEAR = .3; // degrees: a seat this close to a drawn river sits on its plain
// cells of 0.1° within RIVER_NEAR of a big river, marked once
let NEAR; const nkey = (lon, lat) => Math.floor((lat + 90) * 10) * 3600 + Math.floor((lon + 180) * 10), small = new Set(RIVERS_SMALL);
export const byRiver = (lon, lat) => { if (!NEAR) { NEAR = new Uint8Array(3600 * 1800); const R = RIVER_NEAR * 10; for (const rv of RIVERS) if (!small.has(rv)) for (let k = 0; k + 1 < rv.length; k++) { const a = rv[k], b = rv[k + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .1) || 1; for (let i = 0; i <= n; i++) { const o = nkey(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R) NEAR[o + y * 3600 + x] = 1; } } } return NEAR[nkey(lon, lat)] === 1; };
// terrain of one point, in the order the map is painted: highland, cold, river plain, desert, steppe, forest, open land
export function terrainAt(lon, lat) {
  if (elevAt(lon, lat) > .5) return 'valley';
  if (Math.abs(lat) > 66) return 'cold';
  if (isPlain(lon, lat) || byRiver(lon, lat)) return 'plain';
  let high = 0; for (let k = 0; k < 8; k++) if (elevAt(lon + .5 * Math.cos(k * Math.PI / 4), lat + .5 * Math.sin(k * Math.PI / 4)) > .5) high++;
  if (high >= 3) return 'valley'; // low ground walled in by hills
  if (inBox(lon, lat, DES)) return 'desert';
  if (inBox(lon, lat, STP)) return 'steppe';
  return wetAt(lon, lat) > .55 ? 'forest' : 'grass';
}
// is this 0.1° cell one a drawn river runs through? (the set is built once on first use; sim.js landWay makes a march pay for the crossing)
let RIVER_CELLS; const rkey = (lon, lat) => (Math.floor(lon * 10) + 2048) * 4096 + Math.floor(lat * 10) + 2048;
export const onRiver = (lon, lat) => { if (!RIVER_CELLS) { RIVER_CELLS = new Set(); for (const rv of RIVERS) for (let k = 0; k + 1 < rv.length; k++) { const a = rv[k], b = rv[k + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04) || 1; for (let i = 0; i <= n; i++) RIVER_CELLS.add(rkey(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)); } } return RIVER_CELLS.has(rkey(lon, lat)); };

// big rivers (the ones drawn as wide water) bar the way: how many of them lie between two points, so the road needs a ferry.
// A river the straight line crosses an even number of times leaves you on the same bank and does not count
let BIG_BOX; const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), cut = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
export function ferries(a, b) {
  BIG_BOX ||= RIVERS_BIG.map(rv => { const x = rv.map(p => p[0]), y = rv.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; });
  const A = [a.lon, a.lat], B = [b.lon, b.lat]; let n = 0;
  RIVERS_BIG.forEach((rv, i) => { const X = BIG_BOX[i]; if (Math.max(A[0], B[0]) < X[0] || Math.min(A[0], B[0]) > X[1] || Math.max(A[1], B[1]) < X[2] || Math.min(A[1], B[1]) > X[3]) return; let k = 0; for (let j = 0; j + 1 < rv.length; j++) if (cut(A, B, rv[j], rv[j + 1])) k++; n += k % 2; });
  return n;
}

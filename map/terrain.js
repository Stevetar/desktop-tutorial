// terrain.js — pure. The same formulas paint the map (app.js) and give every province its terrain (sim.js TERRAIN).
import { RIVERS } from './world.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
export const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1, y * 2.1) * .3 + vn(x * 4.3, y * 4.3) * .15;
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
export const elevAt = (lon, lat) => ridgeElev(lon, lat, .12 + (fbm(lon * 1.3, lat * 1.3) - .5) * .4) * (isPlain(lon, lat) ? .3 : 1);
export const wetAt = (lon, lat) => { const al = Math.abs(lat); return fbm(lon * .6 + 50, lat * .6) + (inBox(lon, lat, RN) ? .25 : 0) + (al > 50 && al < 66 ? .2 : 0) + (lon > 108 && lon < 125 && lat > -10 && lat < 25 ? .15 : 0); };
const RIVER_NEAR = .3; // degrees: a seat this close to a drawn river sits on its plain
const byRiver = (lon, lat) => RIVERS.some(rv => rv.some((a, k) => { const b = rv[k + 1]; if (!b) return false; const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((lon - a[0]) * dx + (lat - a[1]) * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(lon - a[0] - t * dx, lat - a[1] - t * dy) < RIVER_NEAR; }));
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

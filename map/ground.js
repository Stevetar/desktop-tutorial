// ground.js — the painted ground: what each cell of the map is, its colours, and the pixel-art tiles seen when zooming in (needs a DOM canvas)
import { B, RES, COLS, ROWS, WB, RES_W, WCOLS, WROWS, LAND, RIVERS } from './world.js';
import { RIVERS_BIG } from './elev.js';
import { h2, fbm, inBox, DES, STP, elevAt, highAt, rugAt, wallAt, isPlain, byRiver, wetAt } from './terrain.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
// what a cell is: 0-4 sea by depth, then land
const BEACH = 5, FIELD = 6, GRASS = 7, FOREST = 8, TAIGA = 9, STEPPE = 10, SAND = 11, HILL = 12, MOUNT = 13, PLATEAU = 14, SNOW = 15, TUNDRA = 16, RIVER = 17, PEAK = 18; // PEAK: mountain above the trees
// one flat colour each, plus the darker tone its texture is drawn with: few colours keep the map clean
const PAL = [[104, 180, 200], [82, 158, 188], [66, 138, 174], [55, 120, 158], [47, 105, 143], [234, 219, 172], [178, 199, 104], [154, 188, 100], [110, 156, 82], [104, 142, 104], [197, 197, 128], [231, 208, 150], [141, 172, 92], [124, 150, 86], [192, 180, 138], [234, 240, 244], [172, 178, 150], [84, 154, 192], [178, 178, 172]];
const INK = [[122, 194, 210], [94, 168, 196], [74, 146, 181], [61, 127, 164], [52, 111, 149], [222, 203, 152], [158, 184, 92], [137, 173, 88], [94, 140, 72], [90, 128, 92], [182, 182, 112], [217, 191, 130], [122, 154, 80], [108, 134, 76], [174, 161, 120], [214, 224, 232], [154, 161, 134], [108, 174, 206], [156, 158, 158]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .47);

// what stands at a point of dry land. The edges of the hand-drawn climate boxes are bent by noise so no straight line shows
function landClass(lon, lat, edge) {
  const al = Math.abs(lat), e = elevAt(lon, lat), hi = highAt(lon, lat);
  if (al > 72 || lon > -55 && lon < -20 && lat > 62) return SNOW;
  if (wallAt(lon, lat) || e > .85) return hi >= 3 || hi === 2 && lat > 30 ? PEAK : MOUNT; if (hi >= 3) return PLATEAU; if (rugAt(lon, lat) >= 4 || e > .55) return HILL;
  if (al > 66) return TUNDRA;
  const wx = lon + (fbm(lon * .5 + 9, lat * .5) - .5) * 5, wy = lat + (fbm(lon * .5, lat * .5 + 77) - .5) * 5;
  if (inBox(wx, wy, DES)) return SAND; if (edge) return BEACH;
  if (al < 38 && (isPlain(lon + (wx - lon) * .4, lat + (wy - lat) * .4) || byRiver(lon + (wx - lon) * .15, lat + (wy - lat) * .15)) && fbm(lon * 5, lat * 5) > .44) return FIELD;
  if (inBox(wx, wy, STP)) return STEPPE;
  return wetAt(lon, lat) > .55 ? al > 50 ? TAIGA : FOREST : GRASS;
}
function makeRaster(lon0, lat1, res, cols, rows, density, hole) {
  const canvas = document.createElement('canvas'); canvas.width = cols; canvas.height = rows; const N = cols * rows;
  const R = { lon0, lat1, res, cols, rows, canvas, density, land: new Uint8Array(N), kind: new Uint8Array(N), sh: new Int8Array(N) }, { land, kind, sh } = R, g = canvas.getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / res, 0, 0, -1 / res, -lon0 / res, lat1 / res); // native polygon fill = land mask
  g.fillStyle = '#fff'; g.beginPath();
  for (const r of LAND) { g.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) g.lineTo(r[i], r[i + 1]); g.closePath(); }
  g.fill('evenodd');
  const img = g.getImageData(0, 0, cols, rows), d = img.data, big = new Uint8Array(N), bigs = new Set(RIVERS_BIG);
  for (let i = 0; i < N; i++) land[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  for (const rv of RIVERS) for (let k = 0; k < rv.length - 1; k++) { // rivers: mark land cells 2
    const [a, b] = [rv[k], rv[k + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (res / 2));
    for (let j = 0; j <= n; j++) { const c = Math.floor((lerp(a[0], b[0], j / n) - lon0) / res), r = Math.floor((lat1 - lerp(a[1], b[1], j / n)) / res), i = r * cols + c; if (c >= 0 && c < cols && r >= 0 && r < rows && land[i]) { land[i] = 2; if (res < .1 && bigs.has(rv)) big[i] = 1; } }
  }
  const dist = new Int16Array(N).fill(-1), q = new Int32Array(N); let qt = 0; // BFS water depth in cells
  for (let i = 0; i < N; i++) if (land[i]) { dist[i] = 0; q[qt++] = i; }
  const step = (j, v) => { if (dist[j] < 0) { dist[j] = v; q[qt++] = j; } };
  for (let h = 0; h < qt; h++) { const i = q[h], c = i % cols, v = dist[i] + 1; if (c > 0) step(i - 1, v); if (c < cols - 1) step(i + 1, v); if (i >= cols) step(i - cols, v); if (i + cols < N) step(i + cols, v); }
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0, lat = lat1 - (r + .5) * res, was = 0; c < cols; c++, i++) {
    const lon = lon0 + (c + .5) * res; if (hole && lon > hole.lon0 + 1 && lon < hole.lon1 - 1 && lat > hole.lat0 + 1 && lat < hole.lat1 - 1) continue; // the fine raster covers it
    let t = 0;
    if (!land[i]) { const k = dist[i] * res / .05; kind[i] = Math.abs(lat) > 68 && dist[i] * res < 3 ? SNOW : k <= 1 ? 0 : k <= 4 ? 1 : k <= 10 ? 2 : k <= 22 ? 3 : 4; was = 0; }
    else {
      kind[i] = landClass(lon, lat, c > 0 && !land[i - 1] || c < cols - 1 && !land[i + 1] || r > 0 && !land[i - cols] || r < rows - 1 && !land[i + cols]);
      const e = elevAt(lon, lat), up = elevAt(lon, lat + res); t = clamp(((was ? e - was : 0) + e - up) * 260 * (.05 / res), -22, 18); was = e; sh[i] = t;
    }
    const col = PAL[big[i] ? RIVER : kind[i]], o = i * 4, k = big[i] ? 0 : Math.round(t / 7) * 7; d[o] = col[0] + k; d[o + 1] = col[1] + k; d[o + 2] = col[2] + k; d[o + 3] = 255;
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(img, 0, 0);
  return R;
}
export const IR = makeRaster(B.lon0, B.lat1, RES, COLS, ROWS, 1), WR = makeRaster(WB.lon0, WB.lat1, RES_W, WCOLS, WROWS, 16, B);
export const inInset = (lon, lat) => lon > B.lon0 && lon < B.lon1 && lat > B.lat0 && lat < B.lat1;
export const landAt = (lon, lat) => { const R = inInset(lon, lat) ? IR : WR, c = Math.floor((lon - R.lon0) / R.res), r = Math.floor((R.lat1 - lat) / R.res); return c >= 0 && r >= 0 && c < R.cols && r < R.rows ? R.land[r * R.cols + c] : 0; }; // 0 sea, 1 land, 2 river
// trees standing in a cell when seen close
export const treesIn = (R, i) => R.land[i] !== 1 ? 0 : R.kind[i] === FOREST || R.kind[i] === TAIGA ? 4 : R.kind[i] === GRASS && h2(i, 5) < .25 ? 1 : 0;

// ---------- tiles ----------
// The world is cut into tiles of PT×PT ground pixels at four finenesses (LODS, degrees per pixel). Each pixel reads its cell at a noise-warped spot, so coasts and field edges wander instead of following the grid
const NEAR = RES / 16; export const PT = 128, LODS = [NEAR * 4, NEAR * 2, NEAR, NEAR / 2];
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), sx), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), sx), sy); };
let hitR = null;
function cellAt(lon, lat) { // cell index of a warped point (its raster goes to hitR), -1 off the map
  const R = hitR = inInset(lon, lat) ? IR : WR, w = R.res * .9, gx = lon / NEAR / 9, gy = -lat / NEAR / 9;
  const c = Math.floor((lon + (vnoise(gx, gy) - .5 + (vnoise(gx * 4.3, gy * 4.3) - .5) * .3) * w - R.lon0) / R.res), r = Math.floor((R.lat1 - lat - (vnoise(gx + 57, gy + 31) - .5 + (vnoise(gx * 4.3 + 9, gy * 4.3 + 5) - .5) * .3) * w) / R.res);
  return c < 0 || r < 0 || c >= R.cols || r >= R.rows ? -1 : r * R.cols + c;
}
// close up a river is a band along its true course, RIVER_W degrees wide (big, small), with a wobbling bank. It used to be the whole raster cells it runs through: a lake kilometres wide, in blocks (the user: ugly)
// ponytail: segments are bucketed in a 0.05° grid once, so one point looks at a handful of them
const RIVER_W = [.014, .007], RB = .05; let RSEG;
// the drawn course: the map's river lines with their corners cut twice (Chaikin), so a river bends instead of zigzagging. Drawing only: the rules still use RIVERS
const cutCorners = rv => { const o = [rv[0]]; for (let k = 0; k + 1 < rv.length; k++) { const a = rv[k], b = rv[k + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(rv.at(-1)); return o; };
const BIGS = new Set(RIVERS_BIG), COURSE = RIVERS.map(rv => Object.assign(cutCorners(cutCorners(rv)), { big: BIGS.has(rv) }));
export function riverAt(lon, lat) {
  if (!RSEG) { RSEG = new Map(); for (const rv of COURSE) { const hw = RIVER_W[rv.big ? 0 : 1] / 2 * 1.5; for (let k = 0; k + 1 < rv.length; k++) { const a = rv[k], b = rv[k + 1], s = [a[0], a[1], b[0], b[1], hw / 1.5];
    for (let x = Math.floor((Math.min(a[0], b[0]) - hw) / RB); x <= Math.floor((Math.max(a[0], b[0]) + hw) / RB); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - hw) / RB); y <= Math.floor((Math.max(a[1], b[1]) + hw) / RB); y++) { const key = x * 8192 + y; let l = RSEG.get(key); if (!l) RSEG.set(key, l = []); l.push(s); } } } }
  const l = RSEG.get(Math.floor(lon / RB) * 8192 + Math.floor(lat / RB)); if (!l) return false; const wob = 1 + (vnoise(lon * 140, lat * 140) - .5) * .9;
  for (const [ax, ay, bx, by, hw] of l) { const dx = bx - ax, dy = by - ay, u = clamp(((lon - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(lon - ax - dx * u, lat - ay - dy * u) < hw * wob) return true; }
  return false;
}
// what the pixel ground shows at a point (the warped bank, not the coarse cell): true only on dry land, rivers count as water
export const dryAt = (lon, lat) => { const x = (Math.floor(lon / NEAR) + .5) * NEAR, y = -(Math.floor(-lat / NEAR) + .5) * NEAR, i = cellAt(x, y); return i >= 0 && hitR.land[i] >= 1 && !riverAt(x, y); };

const css = c => `rgb(${c})`, sheet = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); f((x, y, c) => { g.fillStyle = css(c); g.fillRect(x, y, 1, 1); }); return cv; };
// mountain colours: sunlit edge, sunlit face, fold, shaded face, deep shade, cap
const ROCK = { green: [[176, 200, 122], [132, 168, 92], [112, 148, 82], [82, 118, 74], [62, 94, 66], [168, 168, 142]], dry: [[226, 202, 152], [202, 172, 122], [180, 148, 104], [144, 114, 86], [114, 90, 74], [214, 190, 146]], high: [[214, 214, 206], [176, 176, 168], [150, 152, 150], [112, 116, 126], [88, 92, 106], [246, 250, 252]] };
function mountain(w, h, look, seed) {
  const r = k => h2(seed, k), P = ROCK[look], px = w * (.38 + r(1) * .24), p2 = px < w / 2 ? w * (.72 + r(2) * .1) : w * (.2 + r(2) * .1), h1 = h * (.5 + r(3) * .2), cap = h * (look === 'high' ? .42 : .16);
  return sheet(w, h, dot => { for (let x = 0; x < w; x++) {
    const side = (p, hh, half) => hh * (1 - Math.abs(x + .5 - p) / half), a = side(px, h, x < px ? px : w - px), b = side(p2, h1, w * .24), top = Math.round(h - Math.max(a, b) - (h2(x >> 1, seed) - .5) * h * .1), peak = a >= b ? px : p2;
    for (let y = Math.max(0, top); y < h; y++) { const ridge = peak + (y - top) * .12 + Math.sin(y * .7 + seed) * w * .045, lit = x < ridge, fold = (x + (lit ? y : -y) * .8 + h2(y >> 2, seed) * 3 + 60) % (w / 4) < 1.2;
      dot(x, y, y < cap + (h2(x, seed + 3) - .5) * h * .16 ? P[lit ? 5 : 2] : y === top && lit ? P[0] : lit ? P[fold ? 2 : 1] : P[fold ? 4 : 3]); } } });
}
const hill = (w, h, seed, dry) => sheet(w, h, dot => { const P = dry ? ROCK.dry : ROCK.green; for (let x = 0; x < w; x++) { const t = (x + .5) / w * 2 - 1, top = Math.round(h - h * Math.sqrt(1 - t * t)); for (let y = top; y < h; y++) dot(x, y, y === top && t < .3 ? P[0] : t < .15 + (h2(y, seed) - .5) * .3 ? P[1] : P[2]); } });
const tree = (w, h, P, pine) => sheet(w, h, dot => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const cx = (w - 1) / 2, dx = Math.abs(x - cx); if (y === h - 1) { if (dx < .6) dot(x, y, [92, 70, 50]); continue; } if (pine ? dx <= (y + 1) / h * w / 2 : (dx / (w / 2)) ** 2 + ((y - (h - 2) / 2) / (h / 2)) ** 2 < 1) dot(x, y, P[x + y < w * .7 ? 0 : x > cx && y > h * .4 ? 2 : 1]); } });
// one sheet of stamps per fineness: mountains and hills grow with the zoom so a range keeps its look
let ART; const art = lod => (ART ??= [[18, 13], [30, 22], [46, 34], [70, 50]].map(([w, h]) => ({ w, h, ...Object.fromEntries(Object.keys(ROCK).map(k => [k, [1, 2, 3, 4, 5].map(j => mountain(w - (j & 1) * 2, h - j % 3 * 2, k, j * 7))])), hills: [0, 1].map(d => [1, 2].map(j => hill(Math.round(w * .55) - j, Math.round(h * .32), j, d))),
  trees: [[6, 7], [7, 8]].map(([a, b]) => tree(a - (w < 20 ? 2 : 0), b - (w < 20 ? 2 : 0), [[104, 158, 82], [72, 128, 68], [52, 102, 60]])), pines: [[5, 8], [5, 7]].map(([a, b]) => tree(a, b - (w < 20 ? 2 : 0), [[92, 140, 104], [64, 110, 84], [46, 86, 70]], true)) })))[lod];
const boxes = COURSE.map(rv => { const x = rv.map(p => p[0]), y = rv.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; });

export function makeTile(lod, tx, ty) {
  const G = LODS[lod], cv = document.createElement('canvas'); cv.width = cv.height = PT; const g = cv.getContext('2d'), img = g.createImageData(PT, PT), d = img.data, K = new Uint8Array(PT * (PT + 1)), x0 = tx * PT, y0 = ty * PT, near = lod > 1;
  const S = new Int8Array(PT * PT), lon = gx => (gx + .5) * G, lat = gy => -(gy + .5) * G;
  for (let j = 0, o = 0; j <= PT; j++) for (let i = 0; i < PT; i++, o++) { const c = cellAt(lon(x0 + i), lat(y0 + j)); if (c < 0) { K[o] = 255; continue; } K[o] = near && hitR.kind[c] >= BEACH && riverAt(lon(x0 + i), lat(y0 + j)) ? RIVER : hitR.kind[c]; if (j < PT) S[o] = hitR.sh[c]; }
  // farther out a river is a thin line along its true course; close up it is the band of riverAt
  if (!near) COURSE.forEach((rv, n) => { const b = boxes[n], m = 3 * G; if (b[1] < x0 * G - m || b[0] > (x0 + PT) * G + m || -b[2] < y0 * G - m || -b[3] > (y0 + PT) * G + m) return; const w = rv.big ? lod + 2 : lod + 1;
    for (let k = 0; k + 1 < rv.length; k++) { const ax = rv[k][0] / G - x0, ay = -rv[k][1] / G - y0, bx = rv[k + 1][0] / G - x0, by = -rv[k + 1][1] / G - y0; if (Math.max(ax, bx) < -40 || Math.min(ax, bx) > PT + 40 || Math.max(ay, by) < -40 || Math.min(ay, by) > PT + 40) continue;
      const s = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1; for (let q = 0; q <= s; q++) { const lx = lerp(ax, bx, q / s), ly = lerp(ay, by, q / s), wob = (vnoise((lx + x0) * G * 22, (ly + y0) * G * 22) - .5) * .07 / G, X = Math.floor(lx + wob), Y = Math.floor(ly - wob);
        for (let v = 0; v < w; v++) for (let u = 0; u < w; u++) { const p = X + u, r = Y + v; if (p >= 0 && p < PT && r >= 0 && r <= PT && K[r * PT + p] >= BEACH) K[r * PT + p] = RIVER; } } } });
  for (let j = 0, o = 0; j < PT; j++) for (let i = 0; i < PT; i++, o++) {
    const k = K[o]; if (k === 255) continue; const gx = x0 + i, gy = y0 + j, p = h2(gx, gy), wet = k < BEACH || k === RIVER; let ink = 0, add = 0;
    if (wet) { ink = h2(gx >> 2, gy) < (near ? .06 : .03); if (j && K[o - PT] >= BEACH && K[o - PT] !== RIVER) add = 16; }
    else {
      if (k === FIELD) { // paddies: plots with bunds, each plot its own tone
        const pw = [8, 8, 14, 26][lod], ph = [6, 6, 9, 17][lod], by = Math.floor(gy + (vnoise(gx / pw / 1.7, gy / ph / 3) - .5) * ph * 1.6), row = Math.floor(by / ph), cx = Math.floor(gx + (row & 1) * (pw >> 1) + row * 3 + (vnoise(gx / pw / 3 + 40, gy / ph / 1.7) - .5) * pw), a = ((cx % pw) + pw) % pw, b = ((by % ph) + ph) % ph, t = h2(Math.floor(cx / pw), row); if (t < .22) ink = p < .03; else { ink = !b || a === (t * 40 & 3); if (!ink) add = t < .45 ? -8 : t > .8 ? 9 : 0; } }
      else if (k === SAND) ink = ((gy + Math.round(Math.sin(gx * .35 + (gy >> 3) * 2) * 1.5)) % 8 + 8) % 8 === 0 && h2(gx >> 3, gy >> 3) < .5;
      else if (k === FOREST || k === TAIGA) ink = h2(gx >> 1, gy >> 1) < .3;
      else ink = p < .035 || h2(gx - 1, gy) < .035; // tufts two pixels wide
      add += Math.round(S[o] / 9 + BAYER[(gy & 3) * 4 + (gx & 3)] * .9) * 6; // light on the slopes, in steps joined by a checker
      const dn = K[o + PT]; if (dn < BEACH || dn === RIVER) add -= 30; // the bank above water
    }
    const c = ink ? INK[k] : PAL[k], q = o * 4; d[q] = c[0] + add; d[q + 1] = c[1] + add; d[q + 2] = c[2] + add; d[q + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // stamps, back to front; every slot is decided by its own place on the map, so neighbouring tiles agree on what crosses their edge
  const A = art(lod), sx = Math.round(A.w * .42), sy = Math.round(A.h * .36), stamp = (c, X, Y) => g.drawImage(c, Math.round(X - x0 - c.width / 2), Math.round(Y - y0 - c.height)), put = [];
  const slots = (sx, sy, pad, f) => { for (let b = Math.floor(y0 / sy) - 1; b * sy < y0 + PT + pad; b++) for (let a = Math.floor((x0 - pad) / sx); a * sx < x0 + PT + pad; a++) { const X = (a + h2(a, b * 3 + 1) * .8) * sx, Y = (b + h2(a * 5 + 2, b) * .8) * sy, c = cellAt(X * G, -Y * G); if (c >= 0) f(hitR.kind[c], X, Y, h2(a + 7, b + 11), hitR.land[c]); } };
  slots(sx, sy, A.h + 4, (k, X, Y, t) => { const lo = X * G, la = -Y * G; if (k === MOUNT || k === PEAK) { const dry = inBox(lo, la, DES) || inBox(lo, la, STP) || lo > 60 && lo < 74 && la > 24 && la < 36; put.push([Y, X, A[k === PEAK ? 'high' : dry ? 'dry' : 'green'][t * 5 | 0]]); }
    else if ((k === HILL || k === PLATEAU && t < .1) && t < .4 && !(near && cellAt(lo, la + A.h * .3 * G) >= 0 && hitR.land[cellAt(lo, la + A.h * .3 * G)] !== 1)) put.push([Y, X, A.hills[+(k === PLATEAU || inBox(lo, la, DES))][t < .2 ? 0 : 1]]); });
  if (!near) slots(6, 5, 10, (k, X, Y, t, land) => { if (land === 1 && (k === FOREST && t < .8 || k === GRASS && t < .05 || k === HILL && t < .16)) put.push([Y, X, A.trees[t * 97 & 1]]); else if (k === TAIGA && t < .8) put.push([Y, X, A.pines[t * 97 & 1]]); });
  put.sort((a, b) => a[0] - b[0]); for (const [Y, X, c] of put) stamp(c, X, Y);
  return cv;
}

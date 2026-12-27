// ground.js — the painted ground: what each cell of the map is, its colours, and the pixel-art tiles seen when zooming in (needs a DOM canvas)
import { B, RES, COLS, ROWS, WB, RES_W, WCOLS, WROWS, LAND, RIVERS } from './world.js';
import { RIVERS_BIG } from './elev.js';
import { h2, fbm, inBox, DES, STP, elevAt, highAt, rugAt, wallAt, isPlain, byRiver, wetAt } from './terrain.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
// what a cell is: 0-4 sea by depth, then land
const BEACH = 5, FIELD = 6, GRASS = 7, FOREST = 8, TAIGA = 9, STEPPE = 10, SAND = 11, HILL = 12, MOUNT = 13, PLATEAU = 14, SNOW = 15, TUNDRA = 16, RIVER = 17, PEAK = 18; // PEAK: mountain above the trees
// one flat colour each, plus the darker tone its texture is drawn with: few colours keep the map clean
const PAL = [[122,206,208],[92,186,200],[70,164,188],[54,142,174],[44,124,160],[242,220,158],[208,200,100],[170,190,88],[112,150,70],[104,142,96],[206,200,120],[234,206,140],[160,172,88],[138,146,92],[200,184,140],[244,246,246],[190,196,168],[86,182,200],[150,152,132]];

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

// ---------- tiles ----------
// The world is cut into tiles of PT×PT ground pixels at four finenesses (LODS, degrees per pixel). Each pixel reads its cell at a noise-warped spot, so coasts and field edges wander instead of following the grid
const NEAR = RES / 16; export const PT = 128, LODS = [NEAR * 4, NEAR * 2, NEAR, NEAR / 2, NEAR / 4, NEAR / 8];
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

const boxes = COURSE.map(rv => { const x = rv.map(p => p[0]), y = rv.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; });

// ---------- พื้นแบบการ์ตูน: ข้อมูลภูมิประเทศชุดเดียวกับที่สูตรเกมใช้ ----------
const LINE = [74, 44, 40], FOAM = [206, 240, 232], lodW = [16, 26, 40, 60, 96, 150];
const P2 = d => new Path2D(d);
function tMount(w, h, look, seed) { const C = { green: ['#a9b768', '#7f9650', '#5d7a48', '#8aa356'], dry: ['#e6c78c', '#c79f66', '#9c7450', '#d6b277'], high: ['#dcdcd2', '#a6a69e', '#777b84', '#ffffff'] }[look], r = k => h2(seed, k), W2 = w + 8, H2 = h + 8, c = document.createElement('canvas'); c.width = Math.ceil(W2); c.height = Math.ceil(H2); const g = c.getContext('2d'); g.translate(4, 4); const px = w * (.4 + r(1) * .18), q = w * (px < w / 2 ? .76 : .22), qh = h * (.42 + r(2) * .16), lw = Math.max(1, w / 26);
  const bump = `M0 ${h} Q${w * .06} ${h * .8} ${Math.min(px, q) * .55} ${h * .62}`, body = q > px ? `M0 ${h} Q${px * .45} ${h * .62} ${px * .8} ${h * .12} Q${px} ${-h * .04} ${px + w * .07} ${h * .14} L${(px + q) / 2} ${h * .62} L${q - w * .06} ${qh} Q${q} ${qh - h * .06} ${q + w * .06} ${qh + h * .06} L${w} ${h} Z` : `M0 ${h} L${q - w * .06} ${qh + h * .06} Q${q} ${qh - h * .06} ${q + w * .06} ${qh} L${(px + q) / 2} ${h * .6} L${px - w * .07} ${h * .14} Q${px} ${-h * .04} ${px + w * .2 * .4} ${h * .12} Q${px + (w - px) * .5} ${h * .62} ${w} ${h} Z`;
  const p = P2(body); g.lineJoin = 'round'; g.strokeStyle = '#4a2c28'; g.lineWidth = lw * 2; g.stroke(p); g.save(); g.clip(p); g.fillStyle = C[0]; g.fillRect(-4, -4, W2, H2); g.fillStyle = C[1]; g.fill(P2(`M${px} ${-h * .1} L${px + w * .05} ${h * .3} L${px - w * .06} ${h * .5} L${px + w * .04} ${h * .74} L${px - w * .04} ${h} L${w + 4} ${h} L${w + 4} ${-4} Z`)); g.fillStyle = C[2]; g.fill(P2(`M${px + w * .16} ${h * .3} L${px + w * .2} ${h * .6} L${px + w * .14} ${h} L${w} ${h} Z`)); if (look === 'high') { g.fillStyle = C[3]; g.fill(P2(`M${px - w * .3} ${h * .38} L${px - w * .1} ${h * .26} L${px - w * .02} ${h * .42} L${px + w * .07} ${h * .28} L${px + w * .2} ${h * .4} L${px} ${-h * .2} Z`)); } else { g.fillStyle = C[3]; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(w * (.14 + r(k + 9) * .72), h * (.84 + r(k + 14) * .12), w * .09, h * .08, 0, 0, 7); g.fill(); } } g.restore(); return c; }
function tHill(w, h, dry) { const c = document.createElement('canvas'); c.width = Math.ceil(w + 6); c.height = Math.ceil(h + 6); const g = c.getContext('2d'); g.translate(3, 3); const p = P2(`M0 ${h} Q${w * .12} ${h * .1} ${w * .42} 0 Q${w * .82} ${h * .06} ${w} ${h} Z`); g.strokeStyle = '#4a2c28'; g.lineWidth = Math.max(1.4, w / 16); g.lineJoin = 'round'; g.stroke(p); g.fillStyle = dry ? '#dfbd80' : '#a5b85e'; g.fill(p); g.save(); g.clip(p); g.fillStyle = dry ? '#c79f66' : '#829a4c'; g.beginPath(); g.ellipse(w * .95, h * 1.05, w * .62, h * .9, 0, 0, 7); g.fill(); g.restore(); return c; }
function tTree(w, pine, seed) { const h = pine ? w * 1.35 : w * 1.05, c = document.createElement('canvas'); c.width = Math.ceil(w + 6); c.height = Math.ceil(h + 6); const g = c.getContext('2d'), r = k => h2(seed, k); g.translate(3, 3); const L = pine ? [] : [[.5, .32, .3], [.26, .52, .25], [.74, .52, .25], [.5, .58, .28]].map(([x, y, q]) => [(x + (r(x * 9) - .5) * .08) * w, y * h, q * w]), lw = Math.max(1, w / 11);
  const all = d => { g.beginPath(); if (pine) { g.moveTo(w / 2, d ? -0 : 0); g.lineTo(w * .92, h * .82); g.lineTo(w * .08, h * .82); g.closePath(); } else for (const [x, y, q] of L) { g.moveTo(x + q, y); g.arc(x, y, q, 0, 7); } }; g.fillStyle = '#5a3426'; g.fillRect(w * .43, h * .7, w * .14, h * .3); all(); g.strokeStyle = '#35301f'; g.lineWidth = lw * 2; g.lineJoin = 'round'; g.stroke(); g.fillStyle = pine ? '#3f6e52' : '#4c7a3a'; g.fill(); g.save(); all(); g.clip(); g.fillStyle = pine ? '#5f9468' : '#79a445'; if (pine) g.fillRect(0, 0, w * .46, h); else for (const [x, y, q] of L) { g.beginPath(); g.arc(x - q * .25, y - q * .3, q * .68, 0, 7); g.fill(); } g.restore(); return c; }
const TA = []; const tArt = lod => TA[lod] ??= (() => { const w = lodW[lod], h = w * .74, tw = [7, 10, 15, 20, 24, 34][lod]; return { w, h, tw, ...Object.fromEntries(['green', 'dry', 'high'].map(k => [k, [1, 2, 3, 4, 5].map(j => tMount(w * (1 - (j & 1) * .1), h * (1 - j % 3 * .07), k, j * 7))])), hills: [0, 1].map(d => [1, .8].map(j => tHill(w * .6 * j, w * .26 * j, d))), trees: [1, 2, 3].map(j => tTree(tw * (1 - j * .06), 0, j)), pines: [1, 2].map(j => tTree(tw * .8, 1, j)) }; })();
const isWet = k => k < BEACH || k === RIVER;
export function makeTile(lod, tx, ty) {
  const G = LODS[lod], M = 4, N = PT + M * 2, cv = document.createElement('canvas'); cv.width = cv.height = PT; const g = cv.getContext('2d'), img = g.createImageData(PT, PT), d = img.data, K = new Uint8Array(N * N), S = new Int8Array(N * N), x0 = tx * PT, y0 = ty * PT, near = lod > 1, lon = gx => (gx + .5) * G, lat = gy => -(gy + .5) * G;
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const lo = lon(x0 + i - M), la = lat(y0 + j - M), c = cellAt(lo, la); if (c < 0) { K[o] = 255; continue; } K[o] = near && hitR.kind[c] >= BEACH && riverAt(lo, la) ? RIVER : hitR.kind[c]; S[o] = hitR.sh[c]; }
  if (!near) COURSE.forEach((rv, n) => { const b = boxes[n], m = 6 * G; if (b[1] < x0 * G - m || b[0] > (x0 + PT) * G + m || -b[2] < y0 * G - m || -b[3] > (y0 + PT) * G + m) return; const w = rv.big ? lod + 2 : lod + 1;
    for (let k = 0; k + 1 < rv.length; k++) { const ax = rv[k][0] / G - x0 + M, ay = -rv[k][1] / G - y0 + M, bx = rv[k + 1][0] / G - x0 + M, by = -rv[k + 1][1] / G - y0 + M; if (Math.max(ax, bx) < -40 || Math.min(ax, bx) > N + 40 || Math.max(ay, by) < -40 || Math.min(ay, by) > N + 40) continue;
      const s = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1; for (let q = 0; q <= s; q++) { const X = Math.floor(lerp(ax, bx, q / s)), Y = Math.floor(lerp(ay, by, q / s)); for (let v = 0; v < w; v++) for (let u = 0; u < w; u++) { const p = X + u, r = Y + v; if (p >= 0 && p < N && r >= 0 && r < N && K[r * N + p] >= BEACH) K[r * N + p] = RIVER; } } } });
  const R1 = lod > 3 ? 2 : 1, EM = R1 + (lod > 1 ? 1 : 0);
  for (let j = 0; j < PT; j++) for (let i = 0; i < PT; i++) { const o = (j + M) * N + i + M, k = K[o]; if (k === 255) continue; const gx = x0 + i, gy = y0 + j, wet = isWet(k); let c = PAL[k], add = 0;
    let edge = 0; for (let q = 1; q <= EM && !edge; q++) { if (isWet(K[o - q]) !== wet || isWet(K[o + q]) !== wet || isWet(K[o - q * N]) !== wet || isWet(K[o + q * N]) !== wet) edge = q; }
    if (!wet && edge && edge <= R1) { c = lod < 2 && !isWet(K[o]) && [K[o - 1], K[o + 1], K[o - N], K[o + N]].includes(RIVER) ? [96, 92, 60] : LINE; } else if (wet) { if (edge && edge <= R1 + (lod > 1 ? 1 : 0) && (k !== RIVER || lod > 3)) c = FOAM; else { const v = vnoise(gx / 17 + 5, gy / 5); if (v > .8) add = 14; } }
    else { const dn = K[o + R1 * N], rt = K[o + R1]; const nx = isWet(dn) ? rt : dn; if (nx !== k && !isWet(nx) && (k === FOREST || nx === FOREST || k === TAIGA || nx === TAIGA)) { c = [78, 112, 56]; }
      else if (k === FIELD) { const pw = [9, 11, 20, 40, 80, 160][lod], ph = [6, 8, 13, 26, 52, 104][lod], bw = [1, 1, 1, 2, 3, 5][lod], by = Math.floor(gy + (vnoise(gx / pw / 1.7, gy / ph / 3) - .5) * ph * 1.6), row = Math.floor(by / ph), cx = Math.floor(gx + (row & 1) * (pw >> 1) + row * 3 + (vnoise(gx / pw / 3 + 40, gy / ph / 1.7) - .5) * pw), a = ((cx % pw) + pw) % pw, b = ((by % ph) + ph) % ph, t = h2(Math.floor(cx / pw), row); if (b < bw || a < bw) { c = lod < 2 ? [182, 180, 88] : [150, 150, 72]; } else c = t < .2 ? [224, 210, 112] : t < .42 ? [186, 200, 98] : t < .55 ? [150, 196, 166] : t < .8 ? [208, 200, 100] : [198, 184, 92]; if (lod > 2 && t >= .2 && t < .8 && b > bw * 2 && a > bw * 2 && a % (pw >> 3) < bw * .6 && (b + (a & 8)) % (ph >> 2) < bw * 2) add = -26; }
      else if (k === FOREST || k === TAIGA) add = vnoise(gx / 9, gy / 7) > .6 ? 9 : 0; else if (k !== SNOW) { const v = vnoise(gx / [14, 18, 26, 40, 70, 120][lod], gy / [9, 12, 16, 26, 44, 80][lod]); add = v > .72 ? 12 : v < .24 ? -10 : 0; }
      add += Math.round(S[o] / 9) * 5; }
    const q = ((j * PT) + i) * 4; d[q] = c[0] + add; d[q + 1] = c[1] + add; d[q + 2] = c[2] + add; d[q + 3] = 255; }
  g.putImageData(img, 0, 0);
  const A = tArt(lod), sx = Math.round(A.w * .5), sy = Math.round(A.h * .42), put = [], stamp = (c, X, Y) => g.drawImage(c, Math.round(X - x0 - c.width / 2), Math.round(Y - y0 - c.height));
  const slots = (sx, sy, pad, f) => { for (let b = Math.floor(y0 / sy) - 1; b * sy < y0 + PT + pad; b++) for (let a = Math.floor((x0 - pad) / sx); a * sx < x0 + PT + pad; a++) { const X = (a + h2(a, b * 3 + 1) * .8) * sx, Y = (b + h2(a * 5 + 2, b) * .8) * sy, c = cellAt(X * G, -Y * G); if (c >= 0) f(hitR.kind[c], X, Y, h2(a + 7, b + 11), hitR.land[c]); } };
  slots(sx, sy, A.h + 10, (k, X, Y, t) => { const lo = X * G, la = -Y * G; if (near && riverAt(lo, la)) return; if (k === MOUNT || k === PEAK) { const dry = inBox(lo, la, DES) || inBox(lo, la, STP); put.push([Y, X, A[k === PEAK ? 'high' : dry ? 'dry' : 'green'][t * 5 | 0]]); } else if ((k === HILL || k === PLATEAU && t < .1) && t < .5) put.push([Y, X, A.hills[+(k === PLATEAU || inBox(lo, la, DES))][t < .25 ? 0 : 1]]); });
  slots(A.tw * .95, A.tw * .62, A.tw * 1.6, (k, X, Y, t, land) => { if (land !== 1 || near && (riverAt(X * G, -Y * G) || riverAt(X * G, -Y * G + A.tw * .5 * G))) return; if (k === FOREST && t < .72 || k === GRASS && t < .06 || k === HILL && t < .2 || k === FIELD && t < .012) put.push([Y, X, A.trees[t * 97 % 3 | 0]]); else if (k === TAIGA && t < .75) put.push([Y, X, A.pines[t * 97 & 1]]); });
  put.sort((a, b) => a[0] - b[0]); for (const [Y, X, c] of put) stamp(c, X, Y); return cv;
}

// ground.js — the painted ground: what each cell of the map is, its colours, and the pixel-art tiles seen when zooming in (needs a DOM canvas)
import { B, RES, COLS, ROWS, WB, RES_W, WCOLS, WROWS, LAND, RIVERS } from './world.js';
import { RIVERS_BIG } from './elev.js';
import { cultureOf } from './sprites.js';
import { part, toon, img as art, rng, palmImg, INK, TAU } from './battle.js';
import { bld } from './art.js';
import { h2, fbm, inBox, DES, STP, elevAt, highAt, rugAt, wallAt, isPlain, byRiver, wetAt } from './terrain.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
// what a cell is: 0-4 sea by depth, then land
const BEACH = 5, FIELD = 6, GRASS = 7, FOREST = 8, TAIGA = 9, STEPPE = 10, SAND = 11, HILL = 12, MOUNT = 13, PLATEAU = 14, SNOW = 15, TUNDRA = 16, RIVER = 17, PEAK = 18; // PEAK: mountain above the trees
// one flat colour each, plus the darker tone its texture is drawn with: few colours keep the map clean
const PAL = [[72,179,176],[59,167,168],[47,154,160],[42,141,151],[37,127,140],[232,207,148],[136,184,74],[132,181,74],[118,168,68],[104,150,84],[188,191,106],[230,203,138],[121,171,70],[106,152,68],[181,184,120],[240,243,243],[180,185,140],[47,154,160],[128,146,116]];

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
const RIVER_W = [.02, .011], RB = .05; let RSEG;
// the drawn course: the map's river lines with their corners cut twice (Chaikin), so a river bends instead of zigzagging. Drawing only: the rules still use RIVERS
const cutCorners = rv => { const o = [rv[0]]; for (let k = 0; k + 1 < rv.length; k++) { const a = rv[k], b = rv[k + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(rv.at(-1)); return o; };
const BIGS = new Set(RIVERS_BIG), COURSE = RIVERS.map(rv => Object.assign(cutCorners(cutCorners(rv)), { big: BIGS.has(rv) }));
// lakes the coastline lacks: [half width in degrees, spine], drawn as very wide rivers. ponytail: drawing only, the rules still see land here
for (const [h, P] of [[.11, [[103.72, 13.1], [103.95, 12.95], [104.08, 12.82]]], [.065, [[104.08, 12.82], [104.3, 12.66], [104.46, 12.52]]]]) COURSE.push(Object.assign(cutCorners(cutCorners(P)), { h })); // โตนเลสาบ
const RPAD = .06; // how far from a bank riverGap still answers
export function riverGap(lon, lat) { // degrees from the nearest bank: negative in the water, RPAD when none is near
  if (!RSEG) { RSEG = new Map(); for (const rv of COURSE) { const h = rv.h || RIVER_W[rv.big ? 0 : 1] / 2, hw = h * 1.5 + RPAD; for (let k = 0; k + 1 < rv.length; k++) { const a = rv[k], b = rv[k + 1], s = [a[0], a[1], b[0], b[1], h];
    for (let x = Math.floor((Math.min(a[0], b[0]) - hw) / RB); x <= Math.floor((Math.max(a[0], b[0]) + hw) / RB); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - hw) / RB); y <= Math.floor((Math.max(a[1], b[1]) + hw) / RB); y++) { const key = x * 8192 + y; let l = RSEG.get(key); if (!l) RSEG.set(key, l = []); l.push(s); } } } }
  let m = RPAD; for (const [ax, ay, bx, by, hw] of RSEG.get(Math.floor(lon / RB) * 8192 + Math.floor(lat / RB)) || []) { const dx = bx - ax, dy = by - ay, u = clamp(((lon - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); m = Math.min(m, Math.hypot(lon - ax - dx * u, lat - ay - dy * u) - hw); }
  return m;
}
export const riverAt = (lon, lat) => riverGap(lon, lat) < 0;
// what the pixel ground shows at a point (the drawn bank, not the coarse cell): true only on dry land, rivers count as water
export const dryAt = (lon, lat) => { const x = (Math.floor(lon / NEAR) + .5) * NEAR, y = -(Math.floor(-lat / NEAR) + .5) * NEAR, i = cellAt(x, y); return i >= 0 && hitR.land[i] >= 1 && !riverAt(x, y); };

const boxes = COURSE.map(rv => { const x = rv.map(p => p[0]), y = rv.map(p => p[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; });


// ---------- พื้นแบบการ์ตูนตามภาพที่ผู้ใช้เลือก: พื้นเขียวเรียบ แปลงนาห่าง ๆ ป่าเป็นหย่อม ภูเขาหิน หมู่บ้าน แม่น้ำมีตลิ่ง ถนนดิน ----------
// ข้อมูลภูมิประเทศชุดเดียวกับที่สูตรเกมใช้. กระเบื้องหนึ่งแผ่น = PT จุดพื้น วาดละเอียด Q เท่า
const Q = 3, SOIL = '#c79a58', WATER = '#2f9aa0', SHINE = '#48b3b0', EDGE = 'rgba(42,20,32,.72)';
const ROAD_W = [2.2, 3, 4, 5.4, 8, 12], RIV_MIN = [3.4, 4.8, 6.6, 0, 0, 0], MT_W = [20, 30, 48, 90, 170, 320], TREE_W = [13, 19, 30, 56, 104, 195], HUT = [0, 6, 8.5, 12, 17, 26], FLD = [[15, 8], [20, 11], [29, 16], [54, 30], [100, 55], [185, 100]];
// ของบนพื้น (ป่า เขา นา หมู่บ้าน) อยู่ที่เดิมทุกระยะซูม: ทุกความละเอียดใช้ตารางตำแหน่งของ lod 2 ระยะไกลวาดบางส่วนตามสัดส่วน KEEP ซูมใกล้ (lod 4 ขึ้นไป) เติมชุดเล็กจากตารางของ lod 4 ซูมเข้าจึงมีแต่เพิ่ม ไม่สลับที่
const KEEP = [.34, .63, 1, 1, 1, 1];
export const lodAt = s => s < 130 ? 0 : s < 280 ? 1 : s < 640 ? 2 : s < 1400 ? 3 : s < 3000 ? 4 : 5;
// ถนนและเมืองที่ฉากต้องเว้นที่ให้ (app.js ส่งมาเมื่อเมืองเปลี่ยน): roads = เส้น [[lon, lat], …], towns = [lon, lat, รัศมีภาพย่อเป็นจุดจอที่ซูม 300, รัศมีจริงเป็นองศา]
const world = { roads: [], grid: new Map() }; const cellKey = (lon, lat) => Math.floor(lon) * 1000 + Math.floor(lat);
export function setWorld(roads, towns) { world.roads = roads.map(P => { const x = P.map(p => p[0]), y = P.map(p => p[1]); return { P, b: [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)] }; }); world.grid = new Map();
  const put = (k, kind, v) => { let c = world.grid.get(k); if (!c) world.grid.set(k, c = { r: [], t: [] }); if (!c[kind].includes(v)) c[kind].push(v); };
  for (const { P } of world.roads) for (let i = 0; i + 1 < P.length; i++) { const v = [...P[i], ...P[i + 1]]; for (const q of [P[i], P[i + 1]]) for (const dx of [-.2, .2]) for (const dy of [-.2, .2]) put(cellKey(q[0] + dx, q[1] + dy), 'r', v); } for (const t of towns) for (const dx of [-.3, .3]) for (const dy of [-.3, .3]) put(cellKey(t[0] + dx, t[1] + dy), 't', t); }
const nearRoad = (lon, lat, m) => { for (const [ax, ay, bx, by] of world.grid.get(cellKey(lon, lat))?.r || []) { const dx = bx - ax, dy = by - ay, u = clamp(((lon - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(lon - ax - dx * u, lat - ay - dy * u) < m) return true; } return false; };
export const spread = s => Math.pow(clamp(s, 92, 1100) / 300, s < 300 ? .6 : .45); // ภาพเมืองย่อโตช้ากว่าซูม
const nearTown = (lon, lat, lod, m) => { const s = [100, 200, 420, 950, 2100, 4200][lod]; for (const [x, y, r, real] of world.grid.get(cellKey(lon, lat))?.t || []) { const R = lod > 3 ? real : Math.max(lod > 2 ? real : 0, r * spread(s) / s); if (Math.hypot(lon - x, (lat - y) * 1.15) < R + m) return true; } return false; };
const trace = (g, P, X, Y) => { g.beginPath(); P.forEach((p, i) => { const x = X(p[0]), y = Y(p[1]); if (i && i < P.length - 1) g.quadraticCurveTo(x, y, (x + X(P[i + 1][0])) / 2, (y + Y(P[i + 1][1])) / 2); else i ? g.lineTo(x, y) : g.moveTo(x, y); }); };
// แม่น้ำทุกสายในกรอบ [lon0, lon1, lat0, lat1]; ลงทีละชั้นครบทุกสาย ปากแยกจึงต่อกันสนิท. deg = องศาต่อหนึ่งจุดพื้น, px = ขนาดหนึ่งจุดพื้นบนผืนที่วาด
export function strokeRivers(g, X, Y, box, lod, px, layers = 4) { const deg = LODS[lod], L = COURSE.filter((_, n) => { const b = boxes[n], m = .1 + (COURSE[n].h || 0); return b[1] > box[0] - m && b[0] < box[1] + m && b[3] > box[2] - m && b[2] < box[3] + m; }); if (!L.length) return; g.lineCap = g.lineJoin = 'round';
  const w = rv => rv.h ? rv.h * 2 / deg : Math.max(RIVER_W[rv.big ? 0 : 1] / deg, RIV_MIN[lod] * (rv.big ? 1 : .6)); [[EDGE, 1, lod > 2 ? 4.6 : 3], [SOIL, 1, lod > 2 ? 3.4 : 2], [WATER, 1, 0], [SHINE, .42, 0]].slice(4 - layers).forEach(([c, k, add]) => { g.strokeStyle = c; for (const rv of L) { if (rv.h && k < 1) continue; g.lineWidth = (w(rv) * k + add) * px; trace(g, rv, X, Y); g.stroke(); } }); g.strokeStyle = WATER; for (const rv of L) if (rv.h) { g.lineWidth = w(rv) * px; trace(g, rv, X, Y); g.stroke(); } }
// ภูเขาหินสามยอดตีนเป็นพุ่มไม้
const ROCK = { green: ['#8c9a86', '#667a72', '#b7c0a0'], moss: ['#7f9a6c', '#5f7c5c', '#a9bd80'], dry: ['#c9a06c', '#9c7450', '#e6c78c'], high: ['#a9abb0', '#7c808c', '#f4f6f6'] };
const mount = (v, look, lod) => art(`mt${v}${look}`, 330, 290, 165, 278, lod, g => { const r = rng(40 + v * 9), c = ROCK[look], pk = [[-70, 120 + r() * 40, 70], [62, 130 + r() * 40, 74], [-8, 196 + r() * 40, 92]];
  for (const [x, h, w] of pk) part(g, `M${x - w} 0 Q${x - w * .8} ${-h * .4} ${x - w * .42} ${-h * .62} Q${x - w * .3} ${-h * .98} ${x} ${-h} Q${x + w * .3} ${-h * .96} ${x + w * .44} ${-h * .56} Q${x + w * .85} ${-h * .32} ${x + w} 0 Z`, c[0], { sx: w * .3, sy: 6, w: 4.4, shade: 'rgba(40,40,80,.34)', in(g) { g.fillStyle = c[2]; g.beginPath(); if (look === 'high') { g.moveTo(x - w, -h * .6); g.lineTo(x - w * .2, -h * .52); g.lineTo(x, -h * .68); g.lineTo(x + w * .2, -h * .56); g.lineTo(x + w, -h * .66); g.lineTo(x, -h * 1.1); } else g.ellipse(x - w * .22, -h * .7, w * .16, h * .2, .3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,40,60,.35)'; g.lineWidth = 3; for (const k of [-.3, .1, .45]) { g.beginPath(); g.moveTo(x + k * w * .6, -h * .8); g.quadraticCurveTo(x + k * w * .8, -h * .5, x + k * w, -h * .3); g.stroke(); } } });
  if (look !== 'dry') { const cs = []; for (let i = 0; i < 15; i++) cs.push([-140 + i * 20, -6 - r() * 15, 14 + r() * 9]); toon(g, cs, ['#3c6638', '#578a3d', '#7fae45'], 5); } }, .7);
const wood = (v, lod) => art('fo' + v, 250, 190, 125, 178, lod, g => { const r = rng(60 + v * 5); for (const [y, n] of [[-34, 4], [-16, 5], [0, 4]]) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 46 + r() * 14, s = 24 + r() * 8; part(g, `M${x - 4} ${y} v-34 h8 v34 Z`, '#7a4a33', { w: 2.6 }); const cs = []; for (let k = 0; k < 6; k++) cs.push([x + (r() - .5) * s * 1.5, y - 52 - r() * s, s * (.55 + r() * .3)]); toon(g, cs, [['#37603a', '#4f8240', '#79a94a'], ['#3e6a34', '#5d8f3c', '#8ebb4a']][(i + v) % 2], 4.4); } }, .8);
const pines = (v, lod) => art('pi' + v, 250, 200, 125, 188, lod, g => { const r = rng(80 + v * 5); for (const [y, n] of [[-30, 3], [0, 4]]) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 56 + r() * 16, h = 100 + r() * 30; part(g, `M${x - 4} ${y} v-24 h8 v24 Z`, '#7a4a33', { w: 2.6 }); part(g, `M${x - 28} ${y - 16} L${x - 14} ${y - h * .5} L${x - 20} ${y - h * .5} L${x} ${y - h} L${x + 20} ${y - h * .5} L${x + 14} ${y - h * .5} L${x + 28} ${y - 16} Z`, (i + v) % 2 ? '#4a7d58' : '#5f9468', { sx: 9, w: 4 }); } }, .8);
const isWet = k => k < BEACH, sheet = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// ซูมใกล้: ผืนนาแบ่งเป็นแปลงย่อยมีคันนา ขนาดแปลงใกล้เคียงนารอบเมือง (burg.js)
const CROP = ['#8fc56b', '#a9cf55', '#b9c661', '#d8c364', '#7ab58f', '#a3cc6d', '#93c04a'];
function plots(g, P, lod, t) { const [nx, ny] = [[4, 3], [6, 5], [9, 7]][lod - 3], at = (u, v) => [0, 1].map(k => (P[0][k] * (1 - u) + P[1][k] * u) * (1 - v) + (P[3][k] * (1 - u) + P[2][k] * u) * v), w = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) / nx, s = t * 97 | 0; g.lineJoin = 'round';
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = i % (nx - 1) === 0 && j % (ny - 1) === 0 || h2(i + s, j * 7 + s) < .1; if (e) continue; const o = h2(j + s, 3) * .5 - .25, q = [at((i + o * (j % 2)) / nx, j / ny), at((i + 1 + o * (j % 2)) / nx, j / ny), at((i + 1 + o * (j % 2)) / nx, (j + 1) / ny), at((i + o * (j % 2)) / nx, (j + 1) / ny)];
    g.beginPath(); q.forEach(p => g.lineTo(...p)); g.closePath(); g.fillStyle = CROP[h2(i * 5 + s, j * 3 + 1) * CROP.length | 0]; g.fill(); g.strokeStyle = '#8a7340'; g.lineWidth = Math.max(1.2, w * .045); g.stroke(); g.strokeStyle = 'rgba(60,90,40,.4)'; g.lineWidth = Math.max(.8, w * .025); g.beginPath(); for (const k of [.28, .52, .76]) { g.moveTo(q[0][0] + (q[3][0] - q[0][0]) * k + w * .08, q[0][1] + (q[3][1] - q[0][1]) * k); g.lineTo(q[1][0] + (q[2][0] - q[1][0]) * k - w * .08, q[1][1] + (q[2][1] - q[1][1]) * k); } g.stroke(); } }
export function makeTile(lod, tx, ty) {
  const G = LODS[lod], x0 = tx * PT, y0 = ty * PT, S = PT * Q, D = 2, M = 3, n = PT / D + M * 2, cv = sheet(S), g = cv.getContext('2d'), lon = gx => gx * G, lat = gy => -gy * G, U = lo => (lo / G - x0) * Q, V = la => (-la / G - y0) * Q, box = [x0 * G, (x0 + PT) * G, -(y0 + PT) * G, -y0 * G];
  // สีพื้นและน้ำ: อ่านหยาบแล้วขยายแบบเนียน ขอบเขตจึงนุ่ม
  const K = new Uint8Array(n * n), land = new ImageData(n, n), sea = new ImageData(n, n); let wet = 0, dry = 0;
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) { const c = cellAt(lon(x0 + (i - M + .5) * D), lat(y0 + (j - M + .5) * D)); let k = c < 0 ? 4 : hitR.kind[c]; if (k === RIVER || k === BEACH) k = GRASS; K[o] = k; const w = isWet(k); w ? wet++ : dry++; const a = PAL[w ? BEACH : k], b = PAL[w ? k : 0], t = w || c < 0 ? 0 : Math.round(hitR.sh[c] / 7) * 3; for (let q = 0; q < 3; q++) { land.data[o * 4 + q] = a[q] + t; sea.data[o * 4 + q] = b[q]; } land.data[o * 4 + 3] = sea.data[o * 4 + 3] = 255; }
  const up = (im, to) => { const c = sheet(n); c.getContext('2d').putImageData(im, 0, 0); to.imageSmoothingEnabled = true; to.imageSmoothingQuality = 'high'; to.drawImage(c, -M * D * Q, -M * D * Q, n * D * Q, n * D * Q); };
  if (!dry) { up(sea, g); return cv; }
  up(land, g); g.lineJoin = g.lineCap = 'round';
  const slots = (sx, sy, pad, f, B = 2) => { sx *= 2 ** (lod - B); sy *= 2 ** (lod - B); for (let b = Math.floor((y0 - pad) / sy) - 1; b * sy < y0 + PT + pad; b++) for (let a = Math.floor((x0 - pad) / sx) - 1; a * sx < x0 + PT + pad; a++) { if (h2(a * 11 + 3, b * 13 + 7) >= (B > 2 ? .4 : KEEP[lod])) continue; const X = (a + .1 + h2(a, b * 3 + 1) * .8) * sx, Y = (b + .1 + h2(a * 5 + 2, b) * .8) * sy, lo = X * G, la = -Y * G, c = cellAt(lo, la); if (c >= 0 && hitR.land[c]) f(hitR.kind[c], X, Y, h2(a + 7, b + 11), lo, la, h2(a * 3 + 5, b * 7 + 1)); } };
  const px = v => v * Q, gx = X => (X - x0) * Q, gy = Y => (Y - y0) * Q;
  { const [w, h] = FLD[lod], [w2, h2_] = FLD[2]; // หย่อมหญ้าเข้ม แล้วแปลงนา
    slots(w2 * 2.6, h2_ * 3, w * 2, (k, X, Y, t) => { if (k === SAND || k === SNOW || k === STEPPE || k === BEACH || t > .6) return; g.fillStyle = 'rgba(104,154,56,.34)'; g.beginPath(); g.ellipse(gx(X), gy(Y), px(w * (.6 + t)), px(h * (.5 + t)), 0, 0, TAU); g.fill(); });
    slots(w2 * 1.42, h2_ * 1.7, w, (k, X, Y, t, lo, la, t2) => { if (k !== FIELD && k !== GRASS || t > (k === FIELD ? .62 : .16)) return; const a = w * (.42 + t2 * .14), b = h * (.42 + (t2 * 7 % 1) * .14), d = Math.max(a, b) * G; if (riverGap(lo - a * G * .7, la) < b * G || riverGap(lo + a * G * .7, la) < b * G || nearRoad(lo, la, d * .8) || nearTown(lo, la, lod, d)) return;
      const P = [[-a, -b], [a, -b + b * .2], [a - b * .3, b], [-a + b * .2, b - b * .2]].map(([u, v]) => [gx(X + u), gy(Y + v)]); g.beginPath(); P.forEach(p => g.lineTo(...p)); g.closePath(); if (lod > 2) return plots(g, P, lod, t2); g.fillStyle = ['#a9cf55', '#93c04a', '#bcd968', '#d6d766', '#7fb347'][t2 * 97 % 5 | 0]; g.fill(); g.strokeStyle = 'rgba(90,110,40,.6)'; g.lineWidth = px(.55); g.stroke(); g.strokeStyle = 'rgba(70,120,40,.4)'; g.lineWidth = px(.4); g.beginPath(); const m = lod > 3 ? 8 : 5; for (let i = 1; i < m; i++) { const y = gy(Y - b + i / m * b * 2) + px(b * .05); g.moveTo(gx(X - a * .86), y); g.lineTo(gx(X + a * .82), y); } g.stroke(); }); }
  if (lod > 2) { const c = [.2, .34, .6][lod - 3]; slots(9, 7, 4, (k, X, Y, t, lo, la, t2) => { if (k !== GRASS && k !== HILL && k !== FOREST && k !== FIELD) return; const x = gx(X), y = gy(Y), h = px(1.1 + t2 * .7); if (t < .06) { g.fillStyle = t < .03 ? '#f3e6a0' : '#e9b7c4'; for (const q of [-1, 0, 1]) { g.beginPath(); g.arc(x + q * h * .8, y - (q ? 0 : h * .5), h * .28, 0, TAU); g.fill(); } return; } g.strokeStyle = t < .5 ? 'rgba(70,116,40,.55)' : 'rgba(190,214,110,.5)'; g.lineWidth = px(.35); g.beginPath(); for (const q of [-1, 0, 1]) { g.moveTo(x + q * h * .35, y); g.lineTo(x + q * h * .7, y - h * (q ? .8 : 1.15)); } g.stroke(); }, lod); }
  let cut; if (wet) { // ชายฝั่ง: หาดทรายกับเส้นขอบ แล้วเจาะทะเลด้วยหน้ากากขอบคม
    const f = new Float32Array(n * n), m = new ImageData(S, S), b = new ImageData(S, S); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { let q = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) q += isWet(K[(j + v) * n + i + u]); f[j * n + i] = q / 9; }
    for (let y = 0, o = 0; y < S; y++) { const Y = (y + .5) / Q / D + M - .5, r = Y | 0, fy = Y - r; for (let x = 0; x < S; x++, o += 4) { const X = (x + .5) / Q / D + M - .5, c = X | 0, fx = X - c, i = r * n + c, v = (f[i] * (1 - fx) + f[i + 1] * fx) * (1 - fy) + (f[i + n] * (1 - fx) + f[i + n + 1] * fx) * fy;
      m.data[o + 3] = v < .5 ? 255 : 0; if (v > .16) { const e = v > .4; b.data[o] = e ? 74 : 232; b.data[o + 1] = e ? 44 : 207; b.data[o + 2] = e ? 40 : 148; b.data[o + 3] = 255; } } }
    const c = sheet(S); c.getContext('2d').putImageData(b, 0, 0); g.drawImage(c, 0, 0); cut = sheet(S); cut.getContext('2d').putImageData(m, 0, 0); }
  const R = world.roads.filter(({ b }) => b[1] > box[0] - .1 && b[0] < box[1] + .1 && b[3] > box[2] - .1 && b[2] < box[3] + .1); for (const [c, w] of [['rgba(120,72,42,.85)', ROAD_W[lod] + 1.2], ['#e6b877', ROAD_W[lod]]]) { g.strokeStyle = c; g.lineWidth = px(w); for (const { P } of R) { trace(g, P, U, V); g.stroke(); } }
  strokeRivers(g, U, V, box, lod, Q);
  if (cut) { g.globalCompositeOperation = 'destination-in'; g.drawImage(cut, 0, 0); g.globalCompositeOperation = 'destination-over'; up(sea, g); g.globalCompositeOperation = 'source-over'; }
  const put = [], W = MT_W[lod], T = TREE_W[lod], hut = HUT[lod], stamp = (X, Y, w, c) => put.push([Y, X, w, c]), L = w => w * Q > 160 ? 0 : w * Q > 56 ? 1 : 2, free = (lo, la, r) => riverGap(lo, la) > r * .8 && !nearRoad(lo, la, r) && !nearTown(lo, la, lod, r);
  slots(MT_W[2] * .6, MT_W[2] * .4, W, (k, X, Y, t, lo, la, t2) => { const hill = k === HILL || k === PLATEAU; if (k !== MOUNT && k !== PEAK && !(hill && t < .2)) return; const w = W * (hill ? .55 : .7 + t2 * .5); if (!free(lo, la + w * .25 * G, w * .42 * G)) return; const dry = inBox(lo, la, DES) || inBox(lo, la, STP); stamp(X, Y, w * 1.1, mount(t * 97 % 4 | 0, k === PEAK ? 'high' : dry ? 'dry' : t2 < .3 ? 'moss' : 'green', L(w))); });
  for (const B of lod > 3 ? [2, 4] : [2]) slots(TREE_W[B] * .92, TREE_W[B] * .5, T, (k, X, Y, t, lo, la, t2) => { const tai = k === TAIGA; if (!(tai && t < .6 || k === FOREST && t < .5 || (k === GRASS || k === HILL) && t < .13 || k === FIELD && t < .085)) return; const palm = k === FIELD && t < .03, w = T * (.8 + t2 * .35); if (!free(lo, la, w * .4 * G)) return; if (lod < 4) return palm ? stamp(X, Y, T * .42, palmImg(t2 * 2 | 0, L(T * .5))) : stamp(X, Y, w, (tai ? pines : wood)(t2 * 97 % 3 | 0, L(w)));
    const n = lod > 4 ? 13 : 7, q = w * (lod > 4 ? .3 : .4); for (let i = 0; i < n; i++) { const an = i * 2.4 + t2 * 6, r = Math.sqrt((i + .4) / n) * w * .56, x = X + Math.cos(an) * r, y = Y + Math.sin(an) * r * .5; palm && i % 2 ? stamp(x, y, q * .62, palmImg(i % 2, L(q))) : stamp(x, y, q * (.85 + (t2 * (i + 3) * 7 % 1) * .35), (tai ? pines : wood)((t2 * 97 + i) % 3 | 0, L(q))); } }, B); // ซูมใกล้: หมู่ไม้ต้นเล็กในรอยเดิมของป่า สัดส่วนเข้ากับเมือง
  if (hut) for (const B of lod > 3 ? [2, 4] : [2]) slots(HUT[B] * 6.4, HUT[B] * 4.6, hut * 4, (k, X, Y, t, lo, la, t2) => { if (!(k === FIELD && t < .4 || (k === GRASS || k === FOREST) && t < .1)) return; const cu = cultureOf(lo, la), N = cu === 'sea' ? ['houseA', 'houseB'] : cu === 'china' ? ['china'] : 0; if (!N || !free(lo, la, hut * 1.5 * G)) return;
    for (const [i, [u, v]] of [[-.95, .3], [.75, .42], [0, -.42], [1.5, -.3]].slice(0, t2 < .5 ? 3 : 4).entries()) stamp(X + u * hut, Y + v * hut, hut * (.92 + (t2 * (i + 3) * 9 % 1) * .2), bld(N[i % N.length], (t2 * 31 + i) % 3 | 0, L(hut))); }, B);
  put.sort((a, b) => a[0] - b[0]); g.imageSmoothingQuality = 'medium'; for (const [Y, X, w, c] of put) { const h = w * c.height / c.width; g.drawImage(c, gx(X - w * c.ax), gy(Y - h * c.ay), px(w), px(h)); }
  return cv;
}

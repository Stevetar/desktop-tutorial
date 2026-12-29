// Simulation core (rewrite, phase 1-5): deterministic world rules with no DOM and no LLM.
// geo = static geography (provinces + adjacency), state = everything that changes. step() advances one day.
// The only ways to change state are step() and command(); both are checked by invariants() in the tests.

import * as RM from './realm.js';
import { terrainAt, elevAt, wetAt, inBox, DES, STP, onRiver, wallAt, ferries, byRiver } from './terrain.js'; import { HULLS, kindOf, techOf, newer, mixOf, sumMix, mixVal, valOf, clip, hits, doctrine } from './navy.js'; import { airborne } from './persona.js'; import { panic, terror, witness, aweBrief } from './awe.js'; import { ROLES, RK, roleOf, strike, lacking } from './arms.js'; import { COLONY, inSphere, CULT, CULTURES, peopleOf, bonus, natName, effects, cultureBrief, mingle, mainOf, shareOf } from './culture.js';
// Terrain of a province = terrain at its seat (terrain.js, the formulas that paint the map). Every number is a multiplier, missing = 1:
// cap = how big a town can get, grow = town growth, def = defender's edge in battle and siege length, march = road length through it, sick = outbreak risk,
// hide = chance a month that a far capital hears of an unannounced free town (hero.js). ponytail: one terrain per province, taken at the seat; starting values, tune here
export const TERRAIN = {
  plain: { name: 'ที่ราบลุ่มแม่น้ำ', icon: '🌾', grow: 1.5, sick: 1.5, note: 'เมืองโตเร็ว แต่โรคเยอะ' },
  valley: { name: 'หุบเขา', icon: '⛰', cap: .4, grow: .5, def: 1.5, march: 1.5, hide: .5, note: 'คนอยู่ได้น้อยและโตช้า แต่ป้องกันง่ายและทัพเดินช้า' },
  forest: { name: 'ป่า', icon: '🌳', cap: .8, grow: .8, def: 1.2, march: 1.25, sick: 1.2, hide: .3, note: 'ซ่อนเมืองได้ดี ทัพเดินช้า มีไข้ป่า' },
  desert: { name: 'ทะเลทราย', icon: '🏜', cap: .3, grow: .5, march: 1.3, sick: .7, note: 'คนอยู่ได้น้อยมาก ทัพเดินช้า' },
  steppe: { name: 'ทุ่งหญ้า', icon: '🐎', cap: .6, grow: .8, def: .9, march: .8, note: 'เลี้ยงคนได้น้อย แต่ทัพเดินเร็ว' },
  cold: { name: 'แดนหนาว', icon: '❄', cap: .2, grow: .4, march: 1.3, note: 'แทบไม่มีคนอยู่' },
  grass: { name: 'ที่ราบ', icon: '🌿', note: 'ไม่มีผลพิเศษ' } };
const TERRAIN_AT = { chiangmai: 'valley' }; // famous valleys the drawn ridges miss
export const landOf = (geo, i) => TERRAIN[geo.seats[i]?.terrain] || {};
// prospecting: hills and forest hide ore more often than the rice plain; what turns up is drawn from ORE
export const ORE = ['iron', 'iron', 'iron', 'tin', 'gold'], oreOdds = (geo, i) => RULES.prospectOdds * ({ valley: 2.5, forest: 1.5, plain: .5 }[geo.seats[i]?.terrain] ?? 1);
export const KM = 111; // km per degree of latitude
export const dist = (a, b) => Math.hypot((a.lon - b.lon) * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180), a.lat - b.lat) * KM;

// ---------- geography ----------
// Land raster by scanline fill of the coastline rings (flat [lon,lat,…], even-odd): fast enough to run on a phone at load.
export function landRaster(rings, res = .25, b = { lon0: -180, lon1: 180, lat0: -60, lat1: 80 }) {
  const cols = Math.round((b.lon1 - b.lon0) / res), rows = Math.round((b.lat1 - b.lat0) / res), land = new Uint8Array(cols * rows), xs = [];
  for (let r = 0; r < rows; r++) {
    const y = b.lat1 - (r + .5) * res; xs.length = 0;
    for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const y1 = p[i + 1], y2 = p[j + 1]; if ((y1 > y) !== (y2 > y)) xs.push(p[i] + (p[j] - p[i]) * (y - y1) / (y2 - y1)); }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) { const c0 = Math.max(0, Math.ceil((xs[k] - b.lon0) / res - .5)), c1 = Math.min(cols - 1, Math.floor((xs[k + 1] - b.lon0) / res - .5)); for (let c = c0; c <= c1; c++) land[r * cols + c] = 1; }
  }
  const at = (lon, lat) => { const c = Math.floor((lon - b.lon0) / res), r = Math.floor((b.lat1 - lat) / res); return c >= 0 && r >= 0 && c < cols && r < rows && land[r * cols + c] === 1; };
  return { land, cols, rows, res, b, at };
}
// Provinces are "nearest seat on the same landmass" cells: every settlement is a seat, plus filler seats so no land is far from one.
export function buildGeo(sites, R, { filler = 5 } = {}) { // R = landRaster(...)
  const { land, cols, rows, res, b } = R, N = cols * rows;
  const comp = new Int32Array(N).fill(-1); let nc = 0; // landmasses: 4-connected components, so nothing is "adjacent" across a strait
  for (let s0 = 0; s0 < N; s0++) { if (!land[s0] || comp[s0] >= 0) continue; const stack = [s0]; comp[s0] = nc; while (stack.length) { const i = stack.pop(), c = i % cols; for (const k of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (k >= 0 && k < N && land[k] && comp[k] < 0) { comp[k] = nc; stack.push(k); } } nc++; }
  const cellOf = (lon, lat) => { const c = Math.floor((lon - b.lon0) / res), r = Math.floor((b.lat1 - lat) / res); return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : -1; };
  const compAt = (lon, lat) => { // landmass of a seat: its own cell, else the nearest land cell within ~1.5° (harbour towns sit on the coastline)
    const i = cellOf(lon, lat); if (i < 0) return -1; if (comp[i] >= 0) return comp[i];
    let best = -1, bd = 1e9; const c0 = i % cols, r0 = i / cols | 0, w = Math.ceil(1.5 / res);
    for (let r = Math.max(0, r0 - w); r <= Math.min(rows - 1, r0 + w); r++) for (let c = Math.max(0, c0 - w); c <= Math.min(cols - 1, c0 + w); c++) { const k = r * cols + c; if (comp[k] >= 0) { const d = (r - r0) ** 2 + (c - c0) ** 2; if (d < bd) { bd = d; best = comp[k]; } } }
    return best;
  };
  const seats = sites.filter(s => s.pop > 0).map(s => ({ res: s.res, id: s.id, name: s.name, lon: s.lon, lat: s.lat, owner: s.owner === 'neutral' ? null : s.owner, pop: s.pop, fort: s.walls || 0, filler: false, comp: compAt(s.lon, s.lat), terrain: s.terrain || TERRAIN_AT[s.id] }));
  const byComp = {}; const add = s => { (byComp[s.comp] ??= []).push(seats.length); seats.push(s); };
  { const first = seats.splice(0); for (const s of first) add(s); }
  const near = (lon, lat, cm) => { let bi = -1, bd = 1e18; const k = Math.cos(lat * Math.PI / 180); for (const i of byComp[cm] || []) { const dx = (seats[i].lon - lon) * k, dy = seats[i].lat - lat, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } } return [bi, Math.sqrt(bd) * KM]; };
  for (let lat = 78 - filler / 2; lat > -58; lat -= filler) for (let lon = -180 + filler / 2; lon < 180; lon += filler) {
    const i = cellOf(lon, lat); if (i < 0 || comp[i] < 0) continue;
    const [bi, d] = near(lon, lat, comp[i]); if (bi >= 0 && d < filler * KM * .75) continue;
    const s = bi >= 0 ? seats[bi] : null, reach = s ? (sites.find(x => x.id === s.id)?.reach ?? 2) * KM : 0; // inside a realm's reach it belongs to that realm, else wilderness
    add({ id: `w${Math.round(lon * 10)}_${Math.round(lat * 10)}`, name: '', lon, lat, owner: s && !s.filler && d < reach ? s.owner : null, pop: 2000, fort: 0, filler: true, comp: comp[i] });
  }
  const cell = new Int32Array(N).fill(-1); // province of every land cell
  for (let r = 0; r < rows; r++) { const lat = b.lat1 - (r + .5) * res; for (let c = 0; c < cols; c++) { const i = r * cols + c; if (land[i]) cell[i] = near(b.lon0 + (c + .5) * res, lat, comp[i])[0]; } }
  const adjSet = seats.map(() => new Set());
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = cell[r * cols + c]; if (a < 0) continue; for (const j of [c + 1 < cols ? r * cols + c + 1 : -1, r + 1 < rows ? (r + 1) * cols + c : -1]) { const o = j < 0 ? -1 : cell[j]; if (o >= 0 && o !== a) { adjSet[a].add(o); adjSet[o].add(a); } } }
  // clustered towns can share one cell: link same-landmass seats that are very close
  for (let i = 0; i < seats.length; i++) for (let j = i + 1; j < seats.length; j++) if (seats[i].comp === seats[j].comp && seats[i].comp >= 0 && dist(seats[i], seats[j]) < 60) { adjSet[i].add(j); adjSet[j].add(i); }
  for (const s of seats) s.terrain ||= terrainAt(s.lon, s.lat);
  // ponytail: terrain stretches the road itself (mean of both ends), so routes, travel days and marching all slow down together; sea lanes are untouched
  const slow = i => TERRAIN[seats[i].terrain]?.march ?? 1;
  // a big river between two seats can't be walked across (the user's rule): the road takes a ferry, RULES.ferryKm of marching each, so routes go round where that is shorter. Third entry = ferries on this road
  const adj = adjSet.map((s, i) => [...s].sort((x, y) => x - y).map(j => { const f = ferries(seats[i], seats[j]); return [j, Math.max(20, dist(seats[i], seats[j])) * (slow(i) + slow(j)) / 2 + f * RULES.ferryKm, f]; }));
  // ports: provinces touching the sea; sea lanes join ports up to seaKm apart (straight line, km scaled to marching days)
  for (let i = 0; i < N; i++) { if (cell[i] < 0) continue; const c = i % cols; for (const k of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (k >= 0 && k < N && !land[k]) seats[cell[i]].coast = true; }
  const ports = seats.flatMap((s, i) => s.coast ? [i] : []), sea = seats.map(() => []);
  for (const s of seats) { s.res = goodAt(s, s.coast); const h = Math.abs([...s.id].reduce((n, ch) => (n * 37 + ch.charCodeAt(0)) | 0, 7)) % 100, d = DEEP.find(([a, b, c, e, , k]) => s.lon >= a && s.lon < b && s.lat >= c && s.lat < e && h < k * 100); if (d) s.deep = d[4]; }
  for (const i of ports) for (const j of ports) { const km = dist(seats[i], seats[j]); if (i !== j && km < RULES.seaKm) sea[i].push([j, Math.max(20, km * RULES.armySpeed / RULES.shipSpeed)]); }
  const provAt = (lon, lat) => { const i = cellOf(lon, lat); return i < 0 ? -1 : cell[i]; }; // province under a point, -1 at sea
  return { seats, adj, sea, cell, provAt, index: Object.fromEntries(seats.map((s, i) => [s.id, i])) };
}

// shortest land route between provinces (Dijkstra over adjacency, km); null when not connected by land
// to = a province index, or a predicate (i => bool) for "the nearest province that…"
export function route(geo, from, to, bySea = false, pass = null) { // pass(i) false = a border our armies may not cross
  const goal = typeof to === 'function' ? to : u => u === to;
  if (goal(from)) return [from];
  const n = geo.seats.length, d = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n); d[from] = 0;
  for (;;) {
    let u = -1, best = Infinity; for (let i = 0; i < n; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; } // ponytail: O(n²) scan, a heap if provinces grow past a few thousand
    if (u < 0) return null; if (goal(u) && (!pass || pass(u))) { to = u; break; } done[u] = 1;
    // ponytail: a fleet hugs the coast and may call at any port on the way; a closed border stops marching inland and landing at the goal
    for (const [v, km] of bySea ? geo.adj[u].concat(geo.sea[u]) : geo.adj[u]) if (d[u] + km < d[v] && (!pass || pass(v) || bySea && geo.seats[v].coast)) { d[v] = d[u] + km; prev[v] = u; }
  }
  const path = []; for (let u = to; u >= 0; u = prev[u]) path.unshift(u); return path;
}

// a leg between neighbouring provinces: by land, else by sea
// trade ships sail a real sea path: breadth-first over SEA.res° sea cells in a box around the two ports, then pulled straight wherever the line stays on water
// ponytail: the box (pad° around both ports, at most max cells) cannot round a continent; a world-wide sea graph if far routes are wanted
const SEA = { res: .25, pad: 12, max: 250000 }, WATER = { res: .1, pad: 14, max: 250000, river: true };
// the same search over land cells draws a march between two neighbouring seats around bays and gulfs (drawing only: distances and days still come from geo.adj)
// ponytail: hill (× ridge height) and ford (a cell on a drawn river) are added to the terrain's own march factor; drawing only, so tune by eye
const LANDWAY = { res: .1, pad: 3, max: 250000, hill: 4, ford: 8, low: .8,
  // the march factors of TERRAIN by the cheap tests only (terrainAt samples eight neighbours for every point, too slow for a search); low = the cheapest cell, for the search's estimate
  cost: (lon, lat) => { const e = elevAt(lon, lat); return (e > .5 ? TERRAIN.valley.march : inBox(lon, lat, DES) ? TERRAIN.desert.march : inBox(lon, lat, STP) ? TERRAIN.steppe.march : wetAt(lon, lat) > .55 ? TERRAIN.forest.march : 1) + e * LANDWAY.hill + (onRiver(lon, lat) ? LANDWAY.ford : 0); } };
// a and b: a province index, or any { lon, lat }
export const waterWay = (geo, a, b) => geo.seats[a].coast && geo.seats[b].coast && seaWay(geo, a, b) || cellWay(geo, a, b, WATER, false) || cellWay(geo, a, b, { ...WATER, pad: 4 }, false); // sea and drawn rivers
export const seaWay = (geo, a, b) => cellWay(geo, a, b, SEA, false), landWay = (geo, a, b) => cellWay(geo, a, b, LANDWAY, true);
// dry land a man can walk on: not sea, not high mountain
export const walkAt = (geo, lon, lat) => geo.provAt(lon, lat) >= 0 && !wallAt(lon, lat);
// G.cost(lon, lat), when given, weighs each cell (cheapest way, Dijkstra); without it every cell costs the same (fewest cells)
function cellWay(geo, a, b, G, land) {
  const A = a.lon == null ? geo.seats[a] : a, B = b.lon == null ? geo.seats[b] : b, R = G.res, x0 = Math.min(A.lon, B.lon) - G.pad, y0 = Math.min(A.lat, B.lat) - G.pad, W = Math.ceil((Math.abs(A.lon - B.lon) + 2 * G.pad) / R), H = Math.ceil((Math.abs(A.lat - B.lat) + 2 * G.pad) / R);
  if (W * H > G.max) return null;
  const at = i => [x0 + (i % W + .5) * R, y0 + ((i / W | 0) + .5) * R], cx = lon => Math.floor((lon - x0) / R), cy = lat => Math.floor((lat - y0) / R);
  const ok = new Int8Array(W * H), open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (ok[y * W + x] ||= land ? (walkAt(geo, x0 + (x + .5) * R, y0 + (y + .5) * R) ? 1 : -1) : geo.provAt(x0 + (x + .5) * R, y0 + (y + .5) * R) < 0 || G.river && onRiver(x0 + (x + .5) * R, y0 + (y + .5) * R) ? 1 : -1) > 0;
  const wt = new Float32Array(W * H), w = i => G.cost ? wt[i] ||= G.cost(...at(i)) : 1;
  // the open cell nearest each end, within 4 cells
  const near = s => { let best = -1, bd = 1e9; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dy * dy < bd && open(cx(s.lon) + dx, cy(s.lat) + dy)) { bd = dx * dx + dy * dy; best = (cy(s.lat) + dy) * W + cx(s.lon) + dx; } return best; };
  const s = near(A), t = near(B); if (s < 0 || t < 0) return null;
  // A* on a binary heap of [cost so far + cheapest possible rest, cell]
  const g = new Float64Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), heap = [[0, s]], tx = t % W, ty = t / W | 0, low = G.cost ? G.low : 1; g[s] = 0;
  const rest = (x, y) => { const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return (Math.max(dx, dy) + .414 * Math.min(dx, dy)) * low; };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
  const push = e => { let i = heap.length; heap.push(e); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  while (heap.length) { const u = pop()[1]; if (u === t) break; if (done[u]) continue; done[u] = 1; const d = g[u], ux = u % W, uy = u / W | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (!open(ux + dx, uy + dy)) continue; const v = (uy + dy) * W + ux + dx, nd = d + (dx && dy ? 1.414 : 1) * (w(u) + w(v)) / 2; if (nd < g[v]) { g[v] = nd; prev[v] = u; push([nd + rest(ux + dx, uy + dy), v]); } } }
  if (g[t] === Infinity) return null;
  const ids = []; for (let v = t; v >= 0; v = prev[v]) ids.unshift(v); const cells = ids.map(at);
  // pull the way straight wherever the straight line stays open and costs no more than the cells it replaces
  const line = (i, j) => { const p = cells[i], c = cells[j], len = Math.hypot(c[0] - p[0], c[1] - p[1]) / R, n = Math.ceil(len * 2); let sum = 0; for (let k = 1; k < n; k++) { const x = cx(p[0] + (c[0] - p[0]) * k / n), y = cy(p[1] + (c[1] - p[1]) * k / n); if (!open(x, y)) return false; sum += w(y * W + x); } return sum / (n - 1 || 1) * len <= (g[ids[j]] - g[ids[i]]) * 1.02 + 1e-6; };
  const out = [[A.lon, A.lat], cells[0]]; for (let i = 0; i < cells.length - 1;) { let j = cells.length - 1; while (j > i + 1 && !line(i, j)) j--; out.push(cells[j]); i = j; }
  out.push([B.lon, B.lat]); return out.map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]);
}
// the monthly chance robbers rob a caravan: one part of the risk by day, nightRob parts by night, and a night behind a town's walls is safe (half the nights safe = the old odds); our army in the home town halves it
export const openNights = (st, r) => r.path.filter(i => !st.provinces[i].fort).length / r.path.length;
export const banditOdds = (st, id, r) => Math.min(RULES.pirateMax, RULES.banditRisk * r.km / 1000 * (1 + RULES.nightRob * openNights(st, r)) / (1 + RULES.nightRob / 2)) * (st.armies.some(a => a.owner === id && a.prov === r.from) ? .5 : 1);
export const tradeGain = (geo, r) => r.n * RULES.tradeShip * Math.min(RULES.tradeFarMax, 1 + r.km / RULES.tradeFar) * (geo.seats[r.from].res !== geo.seats[r.to].res ? RULES.tradeMix : 1);
// the monthly chance pirates raid route r of realm co
// st and geo are optional: with them the lairs near the way count too
export const lairsBy = (st, geo, r) => (st?.lairs || []).filter(l => r.way?.some(([lon, lat]) => dist({ lon, lat }, geo.seats[l.prov]) < RULES.lairKm));
export const pirateOdds = (co, r, st, geo) => { const out = (co.routes || []).reduce((k, x) => k + (x.land ? 0 : x.n), 0); return Math.min(RULES.pirateMax, RULES.pirateRisk * r.km / 1000 + RULES.lairRisk * lairsBy(st, geo, r).length) * Math.max(0, 1 - Math.max(0, co.ships - out) / (out || 1)); };
// ships neither trading nor in a squadron
export const freeShips = (co, but) => co.ships - (co.routes || []).reduce((k, r) => k + (r.land || r === but ? 0 : r.n), 0) - (co.squads || []).reduce((k, q) => k + q.n, 0);
export const landAdj = (geo, a, b) => geo.adj[a].find(e => e[0] === b);
export const edge = (geo, a, b) => geo.adj[a].find(e => e[0] === b) || geo.sea[a].find(e => e[0] === b);

// the player's world: South-East and East Asia, the Indus to Japan. The rest of the world still runs (and may come to us), but the player cannot march, settle, camp, trade or send envoys beyond it, and never sees it
// ponytail: a lon/lat box; starting values, move the edges here
// ผู้ใช้สั่ง (25 ธ.ค.): เน้นสุวรรณภูมิก่อน ตะวันตกสุดที่พม่า ตะวันออกถึงจีนและญี่ปุ่น (อินเดียกลับไปอยู่ใต้หมอก ตั้ง lon0 เป็น 66 เพื่อเปิดคืน)
export const REGION = { lon0: 92, lon1: 150, lat0: -12, lat1: 50 };
export const inRegion = (lon, lat) => lon >= REGION.lon0 && lon <= REGION.lon1 && lat >= REGION.lat0 && lat <= REGION.lat1, provIn = (geo, i) => !!geo.seats[i] && inRegion(geo.seats[i].lon, geo.seats[i].lat);
const FAR = 'ที่นั่นอยู่นอกโลกที่เรารู้จัก ไปไม่ถึง';
// ---------- game state ----------
export const rnd = st => { let t = st.rng = st.rng + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// resources (Civilization-style): every province has one; food raises that town's tax, trade goods pay gold monthly, war goods help the army
export const GOODS = { rice: ['ข้าว', '🌾', 'food'], fish: ['ปลา', '🐟', 'food'], wheat: ['ข้าวสาลี', '🌾', 'food'], teak: ['ไม้สัก', '🌲', 'trade'], hides: ['หนังกวาง', '🦌', 'trade'],
  sappan: ['ไม้ฝาง', '🌲', 'trade'], tin: ['ดีบุก', '⛏', 'trade'], gold: ['ทองคำ', '🥇', 'trade'], spice: ['เครื่องเทศ', '🌶', 'trade'], silk: ['ไหม', '🧵', 'trade'], porcelain: ['เครื่องเคลือบ', '🏺', 'trade'],
  tea: ['ชา', '🍵', 'trade'], cotton: ['ฝ้าย', '🧶', 'trade'], ivory: ['งาช้าง', '🦷', 'trade'], iron: ['เหล็ก', '⚙', 'war'], horses: ['ม้า', '🐎', 'war'], elephants: ['ช้าง', '🐘', 'war'],
  // hidden under the ground from the start (seat.deep); a realm sees and uses one once its tech reaches the 4th field
  sugar: ['น้ำตาล', '🍬', 'trade'], silver: ['แร่เงิน', '🥈', 'trade'], furs: ['ขนสัตว์', '🦫', 'trade'], tobacco: ['ยาสูบ', '🍂', 'trade'], coffee: ['กาแฟ', '☕', 'trade'],
  coal: ['ถ่านหิน', '⚫', 'deep', 4], oil: ['น้ำมัน', '🛢', 'deep', 6], aluminium: ['อะลูมิเนียม', '🔩', 'deep', 7], uranium: ['ยูเรเนียม', '☢', 'deep', 9] };
// a project for a unit of tech ≥ n needs the realm to hold that good (coal only makes projects cheaper)
export const NEEDS = [[6, 'oil'], [8, 'aluminium'], [10, 'uranium']];
export const lacks = (co, tech) => NEEDS.filter(([t, g]) => tech >= t && !co.goods?.includes(g)).map(([, g]) => GOODS[g][0]);
// ponytail: real-world deposits as boxes [lon0, lon1, lat0, lat1, good, share of provinces in the box]
const DEEP = [[44, 60, 24, 38, 'oil', .7], [49, 51, 39, 41, 'oil', 1], [113, 116, 3.5, 6, 'oil', 1], [95, 106, -6, 6, 'oil', .3], [94, 97, 19, 22.5, 'oil', .6], [6, 10, 3, 7, 'oil', .5], [-100, -90, 26, 36, 'oil', .6],
  [-6, 2, 50, 56, 'coal', .7], [6, 9, 50, 52, 'coal', 1], [110, 120, 34, 42, 'coal', .5], [99, 100.5, 17.5, 19, 'coal', 1], [82, 88, 21, 25, 'coal', .4], [135, 142, 33, 42, 'coal', .3],
  [74, 86, 16, 24, 'aluminium', .4], [100.5, 104, 1, 5, 'aluminium', .5], [-15, -8, 8, 12, 'aluminium', .6], [130, 145, -20, -10, 'aluminium', .5],
  [20, 30, -12, 0, 'uranium', .6], [60, 80, 42, 50, 'uranium', .4], [-110, -100, 50, 60, 'uranium', .5], [12, 15, 49, 51, 'uranium', 1],
  [-72, -62, 7, 11, 'oil', .7], [-99, -96, 19, 23, 'oil', .7], [10, 25, 26, 32, 'oil', .5], [3, 10, 28, 33, 'oil', .5], [-78, -76, 17.5, 18.7, 'aluminium', 1], [-82, -75, 37, 42, 'coal', .6], [27, 31, -28, -24, 'coal', .7]];
const GOOD_EFFECT = { food: 'ภาษีเมืองนี้ +25%', trade: 'เงิน +4 ต่อเดือน', iron: 'ทหารปืนถูกลง 30%', horses: 'ทัพแกร่งขึ้น 5%', elephants: 'ทัพแกร่งขึ้น 10%',
  coal: 'โครงการถูกลง 30% (เทค 4)', oil: 'จำเป็นต่อหน่วยเทค 6+ (เทค 6)', aluminium: 'จำเป็นต่อหน่วยเทค 8+ (เทค 7)', uranium: 'จำเป็นต่อหน่วยเทค 10 (เทค 9)' };
export const goodEffect = g => GOOD_EFFECT[['war', 'deep'].includes(GOODS[g]?.[2]) ? g : GOODS[g]?.[2]] || '';
export const seesDeep = (co, g) => !!g && (co?.tech?.land || 0) >= GOODS[g][3];
// ponytail: a region's pool picked by a hash of the seat id; hand-set `res` on a site overrides it
const POOLS = [ // [lon0, lon1, lat0, lat1, pool]
  [92, 110, 9, 28, ['rice', 'rice', 'teak', 'elephants', 'hides', 'sappan', 'rice', 'ivory']], [92, 105, 0, 9, ['tin', 'tin', 'rice', 'spice', 'gold']],
  [95, 141, -11, 9, ['spice', 'spice', 'gold', 'tin', 'rice', 'spice']], [100, 146, 18, 50, ['silk', 'porcelain', 'tea', 'rice', 'iron', 'rice']], [68, 92, 5, 34, ['cotton', 'spice', 'rice', 'iron', 'cotton', 'elephants']],
  [40, 120, 34, 56, ['horses', 'horses', 'wheat', 'iron']], [25, 68, 12, 45, ['horses', 'cotton', 'wheat', 'silk']], [-12, 60, 35, 72, ['wheat', 'iron', 'wheat', 'fish', 'iron']], [-20, 55, -36, 15, ['gold', 'ivory', 'cotton']],
  [-130, -50, 25, 62, ['furs', 'wheat', 'tobacco', 'furs', 'fish']], [-118, -58, 7, 25, ['sugar', 'sugar', 'coffee', 'tobacco', 'silver']], [-82, -34, -56, 7, ['sugar', 'silver', 'coffee', 'wheat', 'cotton', 'gold']],
];
const goodAt = (s, coast) => { if (s.res && GOODS[s.res]) return s.res; let h = 0; for (const ch of s.id) h = (h * 31 + ch.charCodeAt(0)) | 0; h = Math.abs(h);
  if (coast && h % 4 === 0) return 'fish'; const p = POOLS.find(([a, b, c, d]) => s.lon >= a && s.lon < b && s.lat >= c && s.lat < d); return p ? p[4][(h >> 2) % p[4].length] : 'wheat'; };
export const UNIT_TYPES = { // tech = weapon level (1-10); cost in treasury per 1000 men; the same scale the old power sheet used
  levy: { name: 'ทหารเกณฑ์', tech: 2, cost: 10, supply: 1 }, musket: { name: 'ทหารปืนคาบศิลา', tech: 3, cost: 25, supply: 2 },
  rifles: { name: 'ทหารปืนไรเฟิล', tech: 5, cost: 40, supply: 3 }, infantry: { name: 'ทหารราบสมัยใหม่', tech: 7, cost: 60, supply: 4 }, digital: { name: 'ทหารราบดิจิทัล', tech: 9, cost: 80, supply: 4 },
  // role = who beats whom (arms.js ROLES); units without one are foot soldiers
  cavalry: { name: 'ทัพม้าและช้างศึก', role: 'shock', tech: 2, cost: 14 }, dragoon: { name: 'ทหารม้าติดปืน', role: 'shock', tech: 3, cost: 32 }, lancer: { name: 'ทหารม้าไรเฟิล', role: 'shock', tech: 5, cost: 50 }, tankette: { name: 'รถถังรุ่นแรก', role: 'shock', tech: 7, cost: 80, supply: 4, fuel: .1 }, armor: { name: 'กองพลยานเกราะ', role: 'shock', tech: 9, cost: 100, supply: 4, fuel: .1 },
  pike: { name: 'ทหารหอกยาว', role: 'anti', tech: 2, cost: 10 }, stakes: { name: 'ทหารปืนแนวขวาก', role: 'anti', tech: 3, cost: 25 }, mgun: { name: 'หมู่ปืนกลหนัก', role: 'anti', tech: 5, cost: 40 }, atgun: { name: 'ปืนต่อสู้รถถัง', role: 'anti', tech: 7, cost: 60, supply: 4 }, atgm: { name: 'จรวดต่อสู้รถถัง', role: 'anti', tech: 9, cost: 90, supply: 4 },
  cannon: { name: 'ปืนใหญ่สนาม', role: 'guns', tech: 3, cost: 35 }, howitzer: { name: 'ปืนใหญ่บรรจุท้าย', role: 'guns', tech: 5, cost: 55 }, spg: { name: 'ปืนใหญ่อัตตาจร', role: 'guns', tech: 7, cost: 75, supply: 4 }, mlrs: { name: 'จรวดหลายลำกล้อง', role: 'guns', tech: 9, cost: 110, supply: 4 },
};
// supply: months an army lasts outside friendly land before it starts to waste away; a mixed army goes by its worst unit (invented units: by their tech)
export const supplyOf = (st, a) => Math.min(...Object.keys(a.units).map(u => { const t = unitOf(st, u); return t?.supply ?? Math.min(4, Math.max(1, Math.floor((t?.tech || 2) / 2))); }));
// the monsoon (May-October) doubles attrition across monsoon Asia: fever and mud. ponytail: one box, no other climates
export const monsoon = (st, seat) => { const m = new Date(Date.UTC(st.year0 || 1764, 0, 1) + st.day * 864e5).getUTCMonth(); return m >= 4 && m <= 9 && seat.lon > 60 && seat.lon < 150 && seat.lat > -10 && seat.lat < 30; };
// a coastal army is fed from the sea while its realm has ships for it and no blockade
// the realm's supply net (Hearts of Iron 4, kept simple): lands of ours and our friends joined to the capital by land, or by sea from port to port while no enemy blockades us. Land cut off from it feeds no army
export function netOf(st, geo, id) { const co = st.countries[id], ok = new Set([id, ...allies(st, id)]), mine = i => ok.has(st.provinces[i].controller) && !(st.provinces[i].res >= RM.RESIST.cut), seen = new Set(); if (!mine(co.capital)) return i => mine(i); const go = [co.capital]; seen.add(co.capital); let sea = co.blockade > st.day;
  while (go.length) { const i = go.pop(), next = geo.adj[i].map(e => e[0]); if (!sea && geo.seats[i].coast) { sea = true; st.provinces.forEach((p, j) => { if (geo.seats[j].coast) next.push(j); }); } for (const j of next) if (!seen.has(j) && mine(j)) { seen.add(j); go.push(j); } }
  return i => seen.has(i) || geo.adj[i].some(([j]) => st.provinces[j].depot && seen.has(j)); }
const seaFed = (st, geo, a) => { const co = st.countries[a.owner]; return geo.seats[a.prov].coast && !(co.blockade > st.day) && co.ships * RULES.shipMen >= armyMen(a); };
// weight on the road: up to marchFree men walk armySpeed km a day, every tenfold more loses marchDrag of it (10,000 = 15 km, 100,000 = 10 km); ships carry any army at full speed. A month spent marching costs roadUpkeep more upkeep (carts, rice, buffaloes)
// the night outside battle (the user's draft, 27 Dec). The numbers in use before were whole-day averages, so a realm without night gear plays as it did; gear and forts are what move it:
// nightRoad = an army all on vehicles drives through the night; robbers strike twice as often by night (nightRob), so a caravan that sleeps behind walls is safer than one that camps in the open;
// nightSea = edge of small ships in the dark (and what big ones lose), gone against a foe with radar; radarTech = tech of radar, radarSee = how much further it finds a fleet; nightShift = extra output of the works, paid with shiftFuel per works a month
export const RULES = { nightRoad: 1.5, nightRob: 2, nightSea: .1, radarTech: 7, radarSee: 1.5, nightShift: .5, shiftFuel: 20, nightAtt: .35, nightDef: .25, nightTech: 6, truceDays: 1825, armySpeed: 20, monthDays: 30, marchDays: 5, marchFree: 1000, marchDrag: .25, roadUpkeep: .5, taxPerPop: .0003, court: .03, manpowerPerPop: .0005, manpowerCapPerPop: .05, popGrowth: .001, upkeepPer1000: .3, recruitDays: 30,
  // projects: cost = projectCost × (tech−1), days = projectDays × (tech−1); a project may reach at most one tech level above the realm's
  projectCost: 100, projectDays: 60, aiSpeed: .5, aiTax: 1.5, aiGold: 3, logMax: 500,
  campPop: 5000, campSpeed: 10, campInsult: 20, rural: 2000, settlers: 200, foundCost: 20, foundDays: 60, spacingKm: 15, villageCap: 3000, maxLevel: 3, techPerLevel: 2, techBuild: .15, townGrowth: .02, settleChance: .06,
  // combat (EU-style): daily casualties = strength × killRate × luck (die 0-9 → ×0.7…1.3) ÷ fort; morale falls with losses, 0 = army breaks and retreats
  killRate: .03, minMen: 50, moraleHit: 3, moraleDaily: .02, moraleRegen: .05, fortDefense: .25, occupyDays: 5, siegeDaysPerFort: 30,
  // sea: a ship carries shipMen; sailing is shipSpeed km/day between ports up to seaKm apart
  shipMen: 100, shipCost: 2, shipDays: 60, shipSpeed: 80, seaKm: 600, ferryKm: 40, wetHit: .4, wetSiege: 1.5, wetDays: 5,
  // navy: a crossing past a bigger enemy fleet loses up to seaLoss of the army; warring fleets in reach fight monthly, the loser is blockaded (tax × blockadeTax)
  seaLoss: .3, escort: .5, shore: .25, shoreGun: .015, refitDays: 60, fleetClash: .05, blockadeTax: .7,
  // battles of squadrons (seaFights): a day's fire sinks seaKill of an equal foe and never more than seaDay of any side; a side breaks at seaBreak of its first strength; sailing squadrons meet within seaMeet km; a ship hits and stands shipTech times better for every step of tech, guns with rounds shipVolley times harder; a gun ship counts as shipKit men with guns; crew men a ship; shipWood timber a hull in the traveller's town;
  // a realm at war sends foeShips times our ships (at least foeShipsMin, at most half its own) and rests seaRest days after a defeat
  seaKill: .1, seaDay: .3, seaBreak: .4, seaMeet: 100, shipVolley: 8, airFuel: .5, shipNew: .25, drill: .05, landDay: .1, crewShip: 10, shipWood: 10, foeShips: 1.5, foeShipsMin: 3, seaRest: 180,
  goodTrade: 4, goodFood: .25, ironDiscount: .3,
  // trade routes: a ship on a route pays tradeShip a month, more the farther it sails (× 1 + km/tradeFar, at most tradeFarMax) and × tradeMix when the two ports sell different goods; tradeCap ships a route; the other port's realm earns tradeShare of it
  tradeShip: .25, tradeCap: 10, tradeFar: 1500, tradeFarMax: 3, tradeMix: 1.5, tradeShare: .5,
  // pirates: each month a route risks a raid, pirateRisk per 1000 km (at most pirateMax); ships not on any route escort the trade, and as many escorts as trade ships means no risk; a raid sinks one trade ship and takes that month's pay
  pirateRisk: .04, pirateMax: .25,
  // pirate lairs: hidden coves on unruled coasts of the region (st.lairs, at most lairMax); each one within lairKm of a sea route adds lairRisk to its monthly raid odds, before the escort is counted
  lairMax: 3, lairChance: .08, lairKm: 400, lairRisk: .06, lairMen: [3, 9], lairGold: 12, squadSpeed: 90, squadMax: 8,
  // supply: an army outside our and our friends' land costs double upkeep and loses attrition a month (twice that when no land of ours is next door, half when we hold a food good)
  // building without the material (BUILD_NEEDS) means importing it: cost × importCost. autoDays: how far the player's automation marches on its own
  attrition: .02, importCost: 1.5, autoDays: 30,
  // AI (monthly): war chance when at peace, peace after warMinDays, recruit when it can afford it; world events per realm per month
  // the lord of the land (the player only): a realm envoyMight times stronger that owns land within envoyKm of our capital sends an envoy after envoyDays; unanswered for envoyWait days = defiance;
  // a tenant pays rentTax of its tax, a defied lord marches after envoyGrace days; an ask passes at envoyNeed points (words may move it by envoyTone at most)
  envoyKm: 250, envoyMight: 2, envoyDays: 90, envoyWait: 60, envoyGrace: 360, rentTax: .05, envoyNeed: 50, envoyTone: 10, envoyFar: 1000,
  // missions (the player's envoys travel missionSpeed km a day and may be robbed, missionRob per 1000 km); a route to a realm without a trade pact pays tradeNoPact; letters from other realms wait letterDays for an answer
  // a vassal player owes its tribute every tributeDays (monthly tribute adds up meanwhile); a levy call takes levyShare of our manpower or levyGold months of tribute; honor (our name for keeping our word) runs honorMin…honorMax
  missionSpeed: 30, missionGift: 10, missionRob: .05, tradeNoPact: .6, letterDays: 60, tributeDays: 1080, levyShare: .25, levyGold: 6, honorMin: -30, honorMax: 10, threatMight: 3, threatChance: .5, friendChance: .2,
  // people have a source: a town's own births (birth a month, up to twice with hospitals and tech), the countryside around it (ruralPull of the province's rural folk, more with farms and markets),
  // and neighbours (migrate of the worse-off town per point of difference in how good life is, 5 points at most); runaway folk from one realm bring its letter, runawayGold a head buys them off; folk = the share of an occupied town carried off at the peace
  birth: .001, ruralPull: .005, migrate: .0002, migrateGap: 1, runaway: 300, runawayGold: .02, refugeChance: .04, folk: .1,
  // the time travellers (aiPerk): crew of the original people, crewAge of them lost a year without a printing press, crewSick in a month of plague at home; their edge shrinks with them; strange = points lost in every embassy; leak = monthly chance a trade partner learns a tech level
  crew: 300, crewAge: .03, crewSick: .05, strange: 10, leak: .01,
  // the West and China: a trading post pays factoryGold a month or brings guns (gun troops gunsDiscount cheaper); a tribute voyage to Canton takes chinaShips for chinaDays, is lost chinaWreck of the time, else brings chinaProfit
  factoryGold: 4, factoryChance: .05, gunsDiscount: .2, chinaDays: 360, chinaShips: 3, chinaWreck: .15, chinaProfit: 120,
  // caravans: a land route costs caravanCost a caravan (caravanCap at most), pays caravanRate of what a ship would, and loses a caravan to bandits banditRisk per 1000 km a month (half with our army at home)
  caravanCost: 10, caravanCap: 5, caravanRate: .8, banditRisk: .03,
  colonyYear: 1820, colonyGap: 2, colonyEnd: 1945, westTech: [[1820, 5], [1870, 6], [1910, 7], [1950, 8]], colonyChance: .45, colonyForce: 2.5, colonyMin: 8000, colonyHold: 360, colonyBig: 12, colonyOut: 1954, treatyTrade: .2, treatyTax: .1, treatyLike: 10, cessionGold: .25, aiDeals: .08, aiDealKm: 1500, envoyKm: 400, workPer: 2, toolCut: .15, stockCap: 2000, wear: .05, shipKit: 20, lineOut: 200, lineCost: 25, effStart: .4, effUp: .1, effSwap: .7, lineTurn: .34, lineFocus: .7, short: .5, kitShare: .6, lowHit: [1, .8, .5], lowRest: [1, .5, .2], volley: 3, dry: .3, fuelKit: 20, stall: .3, worksPop: 5000, genXp: 15, genMax: 5, aiBuild: 1500, stewardMin: 150, warChance: .03, warMinDays: 180, offerDays: 60, vassalTax: .1, generalCost: 20, aiRecruit: 3000, harvest: .02, plague: .003,
  // disease (monthly): an outbreak lasts sickMonths in a province, kills sickToll of its people a month and may jump to each neighbour (land: spreadLand, port to port by sea: spreadSea; ×2 from or to a city);
  // a recovered province is immune for immuneDays. Armies in a sick province, or besieging longer than siegeSickDays, lose sickArmy a month
  prospectCost: 40, prospectDays: 60, prospectOdds: .2, plotCost: 50, plotWorks: .7, plotCaught: .4, loreCost: 150, loreDays: 180, strainCost: 30, strainLeak: .2, strainDays: 730,
  // outbreaks arise from how a town lives: base chance a month × crowding, markets, ports, monsoon, siege, bankruptcy, soldiers; a hospital (per level) and closed gates cut it
  sickBase: .00025, closedTax: .7, quarantineTech: 5, vaccineTech: 7, sickMonths: 4, sickToll: .015, spreadLand: .045, spreadSea: .02, immuneDays: 3650, sickArmy: .03, siegeSickDays: 90 };
// what a build takes: a good's id, or a kind of good ('food', 'trade'); a realm without it pays RULES.importCost
export const BUILD_NEEDS = { ships: 'teak', fort: 'iron', barracks: 'iron', farm: 'food', market: 'trade' };
// a realm whose founding story brings AI or robots: research and building twice as fast, research half price, tax ×1.5, plus robot labour each month
// ponytail: read off the player's own story text, so old saves get it too; a perks list when a second perk appears
// what a realm's own story makes it good and bad at. ponytail: keyword tests on the story the player wrote; the time travellers' edge scales with the crew that is left (perkK)
export const perkK = co => aiPerk(co) ? Math.max(0, Math.min(1, (co.crew ?? RULES.crew) / RULES.crew)) : 0, fast = co => 1 - (1 - RULES.aiSpeed) * perkK(co);
export const PERKS = { time: ['นักเดินทางข้ามกาลเวลา', co => aiPerk(co)], merchant: ['พ่อค้า', co => /พ่อค้า|คาราวาน|สำเภา|merchant|trader/i.test(co?.story || '')], warrior: ['นักรบ', co => /นักรบ|ทหารรับจ้าง|ขุนศึก|warrior|mercenar/i.test(co?.story || '')], monk: ['นักบวช', co => /นักบวช|ภิกษุ|สงฆ์|monk|priest/i.test(co?.story || '')] };
// what the realm's own leader is good and bad at (persona.js realmMe, kept in co.me by hero.js): a share on top of 1. Every other realm has none
export const meOf = (co, k) => Math.max(.3, 1 + (co?.me?.[k] || 0) + bonus(co, k) + (co?.plan ? RM.planFx(co, k) : 0)); // and what its people are good and bad at (culture.js)
export const perksOf = co => { const has = k => PERKS[k][1](co), o = { ids: Object.keys(PERKS).filter(has), gift: 1, strange: 0, marked: false, trade: 1, recruit: 1, tax: 1 };
  if (has('time')) { o.gift *= 1.5; o.strange -= RULES.strange; o.marked = true; } if (has('merchant')) { o.trade *= 1.25; o.recruit *= 1.2; } if (has('warrior')) { o.recruit *= .8; o.trade *= .8; } if (has('monk')) { o.strange += 5; o.tax *= .9; } return o; };
// the faction sheet: [good, bad] lines per trait, with the numbers the rules really use
export function factionBook(st, me = st.player) { const co = st.countries[me], k = perkK(co), pct = x => Math.round(x * 100), out = [];
  if (aiPerk(co)) out.push({ name: PERKS.time[0], note: `คนดั้งเดิมเหลือ ${co.crew ?? RULES.crew} จาก ${RULES.crew} คน ข้อดีด้านความรู้เหลือ ${pct(k)}%`,
    pros: [`ก่อสร้างและค้นคว้าเร็วขึ้น ${pct(1 - fast(co))}%`, `ภาษี +${pct((RULES.aiTax - 1) * k)}% และเงิน +${(RULES.aiGold * k).toFixed(1)} ต่อเดือน`, 'ปืน ยา และช่างเป็นของกำนัลที่ใครก็อยากได้: ของกำนัลในคณะทูตได้ผล 1.5 เท่า', 'เทคสูงสร้างสิ่งก่อสร้างได้ระดับสูงกว่าและมีอาคารยุคใหม่'],
    cons: [`คนดั้งเดิมเพิ่มไม่ได้ ลดปีละ ${pct(RULES.crewAge)}% (หยุดเมื่อมีโรงพิมพ์) และลด ${pct(RULES.crewSick)}% ทุกเดือนที่เมืองหลวงมีโรค`, `ไม่มีเชื้อสาย ไม่มีศาสนาร่วม: ทุกคณะทูตเสีย ${RULES.strange} คะแนน`, `เป็นที่หมายตา: ข้าหลวงมาเร็วเป็นสองเท่า และถูกขู่ให้สวามิภักดิ์เมื่อเขาแข็งกว่าเพียง ${RULES.threatMight - 1} เท่า (ปกติ ${RULES.threatMight})`,
      `ความรู้รั่ว: คู่ค้าที่เทคต่ำกว่าเรามีโอกาส ${pct(RULES.leak)}% ต่อเดือนที่จะไล่ทันขึ้นหนึ่งขั้น`, 'ของเทคสูงต้องใช้วัสดุ: สิ่งก่อสร้างเกินระดับ 3 ต้องมีเหล็ก เกินระดับ 5 ต้องมีถ่านหิน'] });
  if (PERKS.merchant[1](co)) out.push({ name: PERKS.merchant[0], pros: ['รายได้เส้นทางค้า +25%'], cons: ['เกณฑ์ทหารแพงขึ้น 20%'] }); if (PERKS.warrior[1](co)) out.push({ name: PERKS.warrior[0], pros: ['เกณฑ์ทหารถูกลง 20%'], cons: ['รายได้เส้นทางค้า −20%'] });
  if (PERKS.monk[1](co)) out.push({ name: PERKS.monk[0], pros: ['คณะทูตได้ +5 คะแนนจากความเลื่อมใส'], cons: ['ภาษี −10%'] });
  if (CULTURES[co.cul]) out.push({ name: `เทคประจำชาติ: ${natName(co.cul, co.tech.land)}`, note: co.nat ? 'เรียนจากครูช่าง ได้เต็มค่า' : (co.culw ?? 1) < 1 ? `คน${CULTURES[co.cul].n}เกินครึ่งเมืองพามา ได้ครึ่งค่าของต้นตำรับ` : `วัฒนธรรม${CULTURES[co.cul].n}`, ...effects(co.cul, co.culw) });
  if (co.from) out.push({ name: `คนของเรามาจากไหน: ${Object.keys(co.from).sort((a, b) => co.from[b] - co.from[a]).slice(0, 4).map(k => `${CULTURES[k].n} ${pct(shareOf(co.from, k))}%`).join(' · ')}`, pros: co.cul ? [] : ['กลุ่มที่เกินครึ่งจะพาเทคประจำชาติของเขามาให้'], cons: [] });
  out.push({ name: 'ชื่อเสียงเรื่องรักษาคำ', note: `${co.honor || 0} (ต่ำสุด ${RULES.honorMin} สูงสุด ${RULES.honorMax})`, pros: ['รักษาคำครบปี +1 · ส่งส่วยครบรอบ +1 · ได้ตราตั้งจากจีน +2'], cons: ['เลิกส่งส่วยหรือกบฏ −10 · ตีคนที่เพิ่งสงบศึก −10 · ตีคนที่เราให้คำสัตย์ −10 ให้ตัวประกันหรือผูกดอง −20'] }); return out; }
export const aiPerk = co => /\bAI\b|หุ่นยนต์|โรบอท|ฮิวแมนนอยด์|robot|humanoid/i.test(co?.story || '');
const dear = (co, what) => { const g = BUILD_NEEDS[what]; return !g || !co.goods || co.goods.some(x => x === g || GOODS[x][2] === g) ? 1 : RULES.importCost; }; // goods unknown before the first month: no surcharge
// what an order costs this realm now; the commands and the buttons both read these, so a label never differs from the charge
export const PRICE = { ships: (co, n) => Math.ceil(n * RULES.shipCost * dear(co, 'ships') * Math.max(.5, 1 - .1 * (co.fx?.shipyard || 0))), build: (co, s, k) => Math.ceil(BUILDINGS[k].cost * ((s.b[k] || 0) + 1) * dear(co, k)),
  // ฝ่ายผู้เล่นสร้างด้วยแรงคน ไม่ใช้เงิน (เงินไว้ซื้อขายเท่านั้น): แรงงานที่ต้องกันไว้จนสร้างเสร็จ = ราคาเดิม × RULES.workPer คน
  work: (co, s, k) => Math.ceil(BUILDINGS[k].cost * ((s.b[k] || 0) + 1) * dear(co, k) * RULES.workPer * Math.max(.4, 1 - RULES.toolCut * (co.fx?.smithy || 0)) * (co.know?.tools ? .8 : 1)),
  // what the player's realm must have in stock to build: wood for everything but the first sawmill, stone as well for forts, later-age buildings and every level above 1
  mats: (co, s, k) => { const B = BUILDINGS[k], lv = (s.b[k] || 0) + 1, n = B.cost * lv; return k === 'sawmill' && lv === 1 ? {} : { wood: n, ...(k !== 'quarry' && (lv > 1 || B.tech || k === 'fort') ? { stone: Math.ceil(n / 2) } : {}) }; },
  recruit: (co, u, men) => Math.ceil(men / 1000 * u.cost * (u.role === 'shock' && u.tech < 7 && co.goods && !co.goods.some(g => g === 'horses' || g === 'elephants') ? RULES.importCost : 1) * (u.tech >= 3 && co.goods?.includes('iron') ? 1 - RULES.ironDiscount : 1) * (u.tech >= 3 ? Math.max(.5, 1 - .1 * (co.fx?.foundry || 0) - (co.guns ? RULES.gunsDiscount : 0)) : 1) * perksOf(co).recruit * meOf(co, 'recruit') * (co.know?.drill ? .85 : 1)) };
// what a level of a building needs in the realm's goods: iron past the old crafts (level 4+, or a building of tech 5+), coal for the heaviest (level 6+, or tech 7+)
export const matsFor = (B, lv) => [(lv > RULES.maxLevel || B.tech >= 5) && 'iron', (lv > 5 || B.tech >= 7) && 'coal'].filter(Boolean);
// buildings live in a settlement; level 1-3; effects are per level
// the player's tech tree: each study needs a building of ours (need), earlier studies (after), stock (mats) and time; one study at a time. What is known sits in co.know
// starting values. era is the capstone: needs every other study, can be repeated, each time raises the realm's tech by one (and so opens the next age's buildings and levels)
export const TREE = {
  forestry: { name: 'วิชาป่าไม้', need: { sawmill: 1 }, mats: { wood: 40 }, days: 60, give: 'โรงเลื่อยได้ไม้เพิ่ม 50%' },
  masonry: { name: 'วิชาช่างหิน', need: { quarry: 1 }, mats: { wood: 40, stone: 20 }, days: 60, give: 'บ่อหินได้หินเพิ่ม 50%' },
  tools: { name: 'เครื่องมือเหล็ก', need: { smithy: 1 }, after: ['forestry'], mats: { wood: 60, stone: 30 }, days: 90, give: 'งานก่อสร้างใช้คนน้อยลง 20%' },
  rig: { name: 'รอกและนั่งร้าน', need: { smithy: 1 }, after: ['masonry'], mats: { wood: 80, stone: 20 }, days: 90, give: 'ก่อสร้างเร็วขึ้น 30%' },
  plan: { name: 'วิชาผังเมือง', need: { market: 1 }, after: ['rig'], mats: { wood: 100, stone: 80 }, days: 120, give: 'สิ่งก่อสร้างทุกอย่างขึ้นได้อีก 1 ระดับ' },
  drill: { name: 'ตำราพิชัยสงคราม', need: { barracks: 1 }, after: ['tools'], mats: { wood: 80, stone: 40 }, days: 120, give: 'เกณฑ์ทหารถูกลง 15%' },
  // เทคประจำชาติของเพื่อน: เรียนได้เมื่อมีพันธมิตรหรือเจ้านายหรือเมืองขึ้นที่ถือวิชานั้น เรียนจบได้เต็มค่าและแทนของเดิม (ใช้ได้ครั้งละหนึ่งเทค)
  ...Object.fromEntries(Object.keys(CULTURES).filter(k => k !== 'new').map(k => ['nat_' + k, { name: natName(k), nat: k, need: {}, mats: { wood: 80, stone: 40 }, days: 120, again: true, give: effects(k).pros.join(' · '), bad: effects(k).cons.join(' · ') }])),
  era: { name: 'ก้าวสู่ยุคถัดไป', need: { market: 2 }, after: ['forestry', 'masonry', 'tools', 'rig', 'plan', 'drill'], mats: { wood: 150, stone: 100 }, days: 180, again: true, give: 'เทคของอาณาจักร +1 เปิดสิ่งก่อสร้างและระดับของยุคใหม่' },
};
// why a study can't start now (or null); what it costs (era costs more each age)
export const studyMats = (co, id) => Object.fromEntries(Object.entries(TREE[id].mats).map(([g, n]) => [g, n * (id === 'era' ? Math.max(1, co.tech.land - 1) : 1)]));
export const studyDays = (co, id) => Math.max(1, Math.round(TREE[id].days * meOf(co, 'study')));
export const teacher = (st, by, key) => allies(st, by).find(a => st.countries[a]?.cul === key); // whoever would send us masters of that national craft
export function studyBlock(st, by, id) { const co = st.countries[by], T = TREE[id]; if (!co || !T) return 'ไม่รู้จักวิชานี้'; if (by !== st.player) return 'เฉพาะฝ่ายผู้เล่น';
  if (T.nat) { if (co.nat === T.nat) return 'ใช้อยู่แล้ว'; if (!teacher(st, by, T.nat)) return `ต้องมีพันธมิตรหรือเมืองขึ้นที่เป็นคน${CULTURES[T.nat].n}ส่งครูช่างมาก่อน`; }
  if (co.know?.[id] && !T.again) return 'รู้แล้ว'; if (id === 'era' && co.tech.land >= 10) return 'ถึงยุคสูงสุดแล้ว'; if (st.queue.some(q => q.kind === 'study' && q.by === by)) return 'กำลังศึกษาวิชาอื่นอยู่';
  const miss = (T.after || []).filter(a => !co.know?.[a]); if (miss.length) return `ต้องรู้${miss.map(a => TREE[a].name).join(' ')}ก่อน`;
  for (const [k, lv] of Object.entries(T.need)) if (!st.settlements.some(s => (s.b[k] || 0) >= lv && st.provinces[s.prov].controller === by)) return `ต้องมี${BUILDINGS[k].name}ระดับ ${lv}`;
  if (id === 'era') { const lack = lacks(co, co.tech.land + 1); if (lack.length) return `ยุคถัดไปต้องมี${lack.join(' และ ')}ก่อน (ยึดหรือค้าขาย)`; }
  const need = studyMats(co, id), short = Object.keys(need).filter(g => (co.stock?.[g] || 0) < need[g]); return short.length ? `วัตถุดิบไม่พอ: ${short.map(g => `${STOCK[g]} ${need[g]}`).join(' ')}` : null; }
// what to do about a missing material, from what the realm really has: its maker works already (wait), is being built (wait), or is not there yet (build it)
const MAKER = { wood: 'sawmill', stone: 'quarry' };
export function getMat(st, by, g) { const k = MAKER[g], B = BUILDINGS[k], own = st.settlements.filter(s => st.provinces[s.prov].controller === by), lv = own.reduce((n, s) => n + (s.b[k] || 0), 0), q = st.queue.find(q => q.kind === 'build' && q.by === by && q.building === k && q.due > st.day);
  if (lv) return `รอ${B.name}ส่ง${STOCK[g]} เดือนละ ${B.out[1] * lv * (st.countries[by].know?.[{ wood: 'forestry', stone: 'masonry' }[g]] ? 1.5 : 1)}`;
  return q ? `รอ${B.name}สร้างเสร็จในอีก ${Math.ceil(q.due - st.day)} วัน` : `ต้องสร้าง${B.name}ก่อน`; }
export const STOCK = { wood: 'ไม้', stone: 'หิน', fuel: 'เชื้อเพลิง' };
export const BUILDINGS = {
  farm: { name: 'ไร่นา', cost: 15, days: 60, cap: 5000, growth: 1, note: 'เมืองเลี้ยงคนได้อีก 5,000 ต่อระดับ' },
  market: { name: 'ตลาด', cost: 30, days: 90, cap: 3000, tax: .25, note: 'ภาษีเมืองนี้ +25% ต่อระดับ และเลี้ยงคนได้มากขึ้น' },
  barracks: { name: 'ค่ายทหาร', cost: 25, days: 60, manpower: .5, note: 'คนให้เกณฑ์จากเมืองนี้ +50% ต่อระดับ' },
  fort: { name: 'ป้อมปราการ', cost: 50, days: 180, note: 'กำแพงเมืองแข็งขึ้น ข้าศึกตียากขึ้น' },
  hospital: { name: 'โอสถศาลา', cost: 30, days: 90, health: .3, note: 'โรคระบาดเกิดและคร่าชีวิตน้อยลง 30% ต่อระดับ' }, // per level: outbreak chance and deaths −30%
  // buildings of later ages (tech = the tech that unlocks them; coast = ports only). The best level in the realm counts for foundry, shipyard, press and university (co.fx)
  foundry: { name: 'โรงหล่อปืน', cost: 40, days: 120, tech: 3, note: 'ทหารปืนถูกลง 10% ต่อระดับ' }, shipyard: { name: 'อู่ต่อเรือ', cost: 40, days: 120, tech: 3, coast: true, note: 'ต่อเรือถูกลง 10% ต่อระดับ' },
  mill: { name: 'โรงสีและคลองส่งน้ำ', cost: 50, days: 120, tech: 4, cap: 8000, note: 'เมืองเลี้ยงคนได้อีก 8,000 ต่อระดับ' }, press: { name: 'โรงพิมพ์', cost: 60, days: 120, tech: 4, note: 'ค้นคว้าเร็วขึ้น 10% ต่อระดับ ความรู้ไม่หายไปกับคน' },
  works: { name: 'โรงงาน', cost: 80, days: 150, tech: 5, cap: 5000, note: 'เงิน +4 ต่อเดือนต่อระดับ' }, harbour: { name: 'ท่าเรือน้ำลึก', cost: 100, days: 180, tech: 6, coast: true, note: 'เส้นทางค้าจากท่านี้ได้เงิน +25% ต่อระดับ' },
  telegraph: { name: 'โทรเลข', cost: 80, days: 120, tech: 6, note: 'ตั้งในเมืองหลวง: คณะทูตไปถึงในวันเดียว' }, power: { name: 'โรงไฟฟ้า', cost: 120, days: 180, tech: 7, cap: 20000, note: 'เมืองเลี้ยงคนได้อีก 20,000 ต่อระดับ' },
  // hand: built only by the player's realm, with its own hands. out = [stock item, amount per level per month] into co.stock; the smithy's tools cut the labour of every build
  sawmill: { name: 'โรงเลื่อย', cost: 10, days: 30, hand: true, out: ['wood', 20], note: 'ได้ไม้ 20 ต่อเดือนต่อระดับ' }, quarry: { name: 'บ่อหิน', cost: 15, days: 45, hand: true, out: ['stone', 10], note: 'ได้หิน 10 ต่อเดือนต่อระดับ' },
  arsenal: { name: 'โรงงานอาวุธ', cost: 30, days: 60, tech: 3, note: 'ผลิตอาวุธเข้าคลัง แบ่งสายตามที่ทัพขาด ผลิตเดือนละราว 200 ชุดต่อระดับเมื่อเดินเต็มกำลัง' },
  refinery: { name: 'โรงกลั่นน้ำมัน', cost: 60, days: 120, tech: 6, good: 'oil', out: ['fuel', 100], note: 'กลั่นเชื้อเพลิง 100 ต่อเดือนต่อระดับ ให้ยานเกราะและเครื่องบิน (ต้องมีน้ำมัน)' },
  smithy: { name: 'โรงตีเหล็ก', cost: 20, days: 60, hand: true, note: 'ทำเครื่องมือ: งานก่อสร้างใช้คนน้อยลง 15% ต่อระดับ' },
  university: { name: 'มหาวิทยาลัย', cost: 150, days: 240, tech: 8, note: 'ค่าค้นคว้าถูกลง 15% ต่อระดับ' },
};
// better tools build higher and faster: one more level of every building per techPerLevel tech above 2 (tech 8 = level 6), and each tech above 2 cuts building time (÷ 1 + techBuild × levels)
// ponytail: forts stay at maxLevel, the siege rules are written for walls 0 to 3
export const maxLv = (co, k) => RULES.maxLevel + (k === 'fort' ? 0 : Math.floor(Math.max(0, (co?.tech?.land || 2) - 2) / RULES.techPerLevel) + (co?.know?.plan ? 1 : 0));
// unit types: the built-in ones plus those a realm invented through a project (st.units, recruitable only by their inventor)
// what the hero may bring from the future (persona.js ITEMS unit): it fights by the same formulas but nobody in this age can raise more of it.
// might = one of them hits like that many and is as hard to kill, only while there is fuel: 300 robots beat some 3,000 muskets and are scrap without fuel
export const FUTURE = { xrobot: { name: 'หุ่นรบ AI', tech: 10, cost: 200, supply: 4, fuel: .05, might: 4 }, xtank: { name: 'รถถังไร้คนขับ', role: 'shock', tech: 10, cost: 250, supply: 4, fuel: .1, might: 5 } };
export const unitOf = (st, u) => st.units?.[u] || UNIT_TYPES[u] || FUTURE[u]; // a realm's own invention first: an old save may have used an id that is built in today
export const kind = s => s.pop < 2000 ? 'village' : s.pop < 10000 ? 'town' : 'city';
export const capOf = s => RULES.villageCap + Object.entries(s.b).reduce((n, [k, l]) => n + (BUILDINGS[k].cap || 0) * l, 0);
const NAMES = ['ใหม่', 'นา', 'ทุ่ง', 'ไร่', 'สวน', 'โคก', 'หนอง', 'ท่า', 'ดอน', 'บึง', 'เขา', 'ป่า', 'คลอง', 'โพธิ์', 'ไผ่', 'ตาล'];

export function newGame(geo, factions, { seed = 1771, player = 'fort' } = {}) {
  const st = { v: 1, rng: seed | 0, day: 0, player, nextId: 1, countries: {}, provinces: [], armies: [], wars: [], units: {}, queue: [], log: [] };
  st.settlements = []; // free-placement towns: initial ones sit on the old sites, new ones anywhere on land
  st.provinces = geo.seats.map((s, i) => { if (!s.filler) st.settlements.push({ id: st.nextId++, name: s.name, prov: i, lon: s.lon, lat: s.lat, pop: s.pop, b: s.fort ? { fort: Math.min(RULES.maxLevel, s.fort) } : {}, seat: true }); return { owner: s.owner, controller: s.owner, pop: RULES.rural, fort: s.fort }; });
  const tot = popBy(st);
  for (const [id, f] of Object.entries(factions)) {
    if (!st.provinces.some(p => p.owner === id)) continue;
    const pop = tot[id]?.pop || 0, land = f.army?.land || Math.round(pop * .03);
    st.countries[id] = { name: f.name, color: f.color, treasury: Math.round(pop * RULES.taxPerPop * 12), manpower: Math.round(pop * RULES.manpowerCapPerPop * .5), tech: { land: f.army?.tech || 2 }, ships: f.army?.naval || 0, capital: geo.index[f.capital] ?? geo.index[id] ?? st.provinces.findIndex(p => p.owner === id) };
    if (land > 0) st.armies.push({ id: st.nextId++, owner: id, prov: st.countries[id].capital, units: { [st.countries[id].tech.land >= 3 ? 'musket' : 'levy']: land }, morale: 1, path: null, km: 0 });
  }
  enculture(st); return st;
}
// every realm carries its own people's culture whole; the player's founded realm gets it from who moved in (townFolk) or from a friend's masters (co.nat)
const enculture = st => { for (const id in st.countries) { const co = st.countries[id]; if (co.nat) { co.cul = co.nat; co.culw = 1; } else if (!co.cul) co.cul = peopleOf(id); } };
export const armyMen = a => Object.values(a.units).reduce((n, v) => n + v, 0);
export const load = (n, free) => Math.max(.4, 1 - RULES.marchDrag * Math.log10(Math.max(1, n / free)));
export const motor = a => Object.keys(a.units).length > 0 && Object.keys(a.units).every(u => (UNIT_TYPES[u] || FUTURE[u])?.fuel); // headlights: only an army all on vehicles keeps going at night, the foot soldiers beside them must sleep
export const marchSpeed = a => (a.gait || 1) * RULES.armySpeed * load(armyMen(a), RULES.marchFree) * (motor(a) ? RULES.nightRoad : 1);
// the road between two provinces is as good as the worse of the two (realm.js ROAD). geo.prov = the provinces of the world being run, set by step and command
const roadK = (geo, i, j) => RM.ROAD.speed[Math.min(geo.prov?.[i]?.road || 0, geo.prov?.[j]?.road || 0)];
const byLand = (geo, i, j) => geo.adj[i].some(e => e[0] === j), paceOf = (geo, a) => byLand(geo, a.prov, a.path[0]) ? marchSpeed(a) * roadK(geo, a.prov, a.path[0]) : RULES.armySpeed; // an army rests at night (armySpeed is a day with its night's rest)
// what an army costs a month, in treasury
export const armyCost = (a, away) => armyMen(a) / 1000 * RULES.upkeepPer1000 * (away ? 2 : 1) * (1 + RULES.roadUpkeep * Math.min(1, (a.road || 0) / RULES.monthDays));
// a save made on an older map layout (og) carried onto the new one (geo): provinces match by seat id, everything else by position;
// places the old map lacked start as a fresh world would have them, with their realms if those never existed in this save
export function migrate(st, og, geo, factions) {
  const near = s => { const i = geo.provAt(s.lon, s.lat); if (i >= 0) return i; let b = 0; geo.seats.forEach((t, j) => { if (dist(t, s) < dist(geo.seats[b], s)) b = j; }); return b; };
  const map = og.seats.map(s => geo.index[s.id] ?? near(s)), at = i => map[i] ?? 0, fresh = newGame(geo, factions, { seed: 1, player: null });
  const kept = new Set(og.seats.map(s => geo.index[s.id]).filter(i => i != null)), had = new Set(Object.keys(st.countries));
  for (const co of Object.values(st.countries)) co.capital = at(co.capital);
  const provs = fresh.provinces; og.seats.forEach((s, i) => { if (geo.index[s.id] != null) provs[geo.index[s.id]] = st.provinces[i]; });
  for (const [i, p] of provs.entries()) { delete p.siege; for (const k of ['owner', 'controller']) if (p[k] && !st.countries[p[k]]) {
    if (!kept.has(i) && fresh.countries[p[k]] && !st.gone?.[p[k]]) st.countries[p[k]] = fresh.countries[p[k]]; else p[k] = null; } }
  for (const p of provs) if (!p.owner) p.controller = null;
  st.provinces = provs;
  for (const a of st.armies) { a.prov = at(a.prov); a.path = null; a.km = 0; delete a.retreat; if (a.goal != null) a.goal = at(a.goal); }
  for (const t of st.settlements) { const q = geo.provAt(t.lon, t.lat); t.prov = t.seat || q < 0 ? at(t.prov) : q; }
  for (const co of Object.values(st.countries)) { for (const r of co.routes || []) { r.from = at(r.from); r.to = at(r.to); if (r.path) r.path = r.path.map(at); }
    if (co.routes) co.routes = co.routes.filter(r => r.from !== r.to); for (const q of co.squads || []) { q.at = at(q.at); if (q.to != null) q.to = at(q.to); } }
  for (const q of st.queue) if (q.to != null) q.to = at(q.to); for (const m of st.mail || []) if (m.provs) m.provs = m.provs.map(at);
  for (const l of st.lairs || []) l.prov = at(l.prov); for (const p of Object.values(st.mail || [])) if (p.prov != null) p.prov = at(p.prov);
  for (const q of st.queue) if (q.prov != null) q.prov = at(q.prov); delete st.sick; delete st.immune; // ponytail: a map change ends running outbreaks
  st.seen = [...new Set((st.seen || []).map(at))]; if (st.hero?.trod) st.hero.trod = [...new Set(st.hero.trod.map(at))]; if (st.prewar) st.prewar = Object.fromEntries(Object.entries(st.prewar).map(([i, o]) => [at(+i), o]));
  for (const t of fresh.settlements) if (!kept.has(t.prov)) st.settlements.push({ ...t, id: st.nextId++ });
  for (const a of fresh.armies) if (!had.has(a.owner) && st.countries[a.owner]) st.armies.push({ ...a, id: st.nextId++ });
  return st;
}
// ---------- war ----------
// wars are pairs [a, b]; no alliances yet (phase 4)
export const atWar = (st, a, b) => !!a && !!b && a !== b && (st.wars || []).some(w => w.includes(a) && w.includes(b));
// ---------- navy: ships are a realm's pool (ponytail: no fleet pieces on the map); they fight where two warring realms' ports are in sea reach ----------
const ports = (st, geo, id) => st.provinces.flatMap((p, i) => p.controller === id && geo.seats[i].coast ? [i] : []);
// the strongest enemy fleet that can reach province i: an enemy with ships and a port there or a sea lane from there
const foeFleet = (st, geo, id, i) => Object.keys(st.countries).filter(f => f !== id && st.countries[f].ships > 0 && atWar(st, id, f) && [i, ...geo.sea[i].map(e => e[0])].some(j => st.provinces[j].controller === f)).sort((x, y) => st.countries[y].ships - st.countries[x].ships)[0];
function intercept(st, geo, a, ev, from) { // an army landing after a crossing: a stronger enemy fleet in reach sinks part of it; our own squadron lying at either end of the crossing halves that
  const f = foeFleet(st, geo, a.owner, a.prov); if (!f) return; const S = st.countries[a.owner].ships, k = seaOdds(st, a.owner, [navyOf(st, a.owner)], f, [navyOf(st, f)]); if (k >= 1) return;
  const share = RULES.seaLoss / (1 + k) * (escort(st, a.owner, from, a.prov) ? RULES.escort : 1), before = armyMen(a); for (const u in a.units) a.units[u] = Math.max(1, Math.round(a.units[u] * (1 - share)));
  st.countries[a.owner].ships = Math.round(S * (1 - share)); ev.push({ t: 'naval', by: f, target: a.owner, prov: a.prov, men: before - armyMen(a), sunk: S - st.countries[a.owner].ships });
}
// everything a realm has afloat, as one squadron: classes and tech count, not only the number of hulls
export const navyOf = (st, id) => { const co = st.countries[id]; return id === st.player ? { n: co.ships, k: clip({ ...co.kinds }, co.ships) } : doctrine(id, hullTech(co), co.ships); };
const lying = (st, id, i) => (st.countries[id].squads || []).filter(q => !q.due && !q.flee && !q.n0 && q.at === i), escort = (st, id, ...at) => at.some(i => lying(st, id, i).length);
// the guns of our squadrons off a coast help our army ashore there: big ships of tech 3+ with rounds, up to RULES.shore
export const shoreGuns = (st, side, prov) => 1 + Math.min(RULES.shore, RULES.shoreGun * [...new Set(side.map(a => a.owner))].flatMap(id => lying(st, id, prov).map(q => [q, armed(st, id).guns])).reduce((n, [q, g]) => n + g * Object.entries(mixOf(q)).reduce((k, [c, x]) => k + (HULLS[kindOf(c)].v > 1 && techOf(c) > 2 ? x * HULLS[kindOf(c)].v : 0), 0), 0));
// ---------- squadrons at war: they meet on the sea or a big river and fight a round a day; numbers, tech, rounds and the admiral decide, the player only chooses to fight or withdraw ----------
export const harbour = (geo, i) => { const s = geo.seats[i]; return !!s && (s.coast || (s.river ??= byRiver(s.lon, s.lat))); };
export const homePort = (st, geo, id) => { const cap = st.countries[id]?.capital, own = i => st.provinces[i]?.controller === id && harbour(geo, i); if (own(cap)) return cap;
  let b = -1; st.provinces.forEach((p, i) => { if (own(i) && (b < 0 || dist(geo.seats[i], geo.seats[cap]) < dist(geo.seats[b], geo.seats[cap]))) b = i; }); return b; };
// the same rules as the army on land (fire, strength): each ship hits by the tech it was built with, ships of tech 3+ need rounds, aircraft carriers need fuel, and goods, admiral and temper count for the whole fleet
export const hullTech = co => { let t = co.tech.land; while (t > 2 && lacks(co, t).length) t--; return t; }; // like UNIT_TYPES: no oil in our land, no ships that need oil
export const hullCost = (co, hull) => HULLS[hull].v * (1 + RULES.shipNew * (hullTech(co) - 2)); // in ships of tech 2: newer ships cost more, as newer soldiers do
const seaFire = (st, id, g = armed(st, id).guns, co = st.countries[id]) => c => (1 + bonus(co, 'sea') + bonus(co, kindOf(c))) * (techOf(c) < 3 ? 1 : volleyOf(g, RULES.shipVolley)) * (kindOf(c) === 'carrier' && fuelOf(st, id) <= 0 ? RULES.stall : 1);
const seaLead = (st, id, l) => goodBonus(st, id) * l.reduce((n, q) => n + valOf(q) * (1 + .1 * (q.general?.skill || 0)) * natureOf(q).hit, 0) / (l.reduce((n, q) => n + valOf(q), 0) || 1);
// what squadrons l of realm id would sink of the foe's in a day, by class
// in the dark fast ships and raiders close in unseen and big guns miss: half of every day's fight, unless radar sees them
export const radar = (st, id) => st.countries[id]?.tech.land >= RULES.radarTech;
const dark = (st, id, by) => c => radar(st, by) ? 1 : ['fast', 'raider'].includes(kindOf(c)) ? 1 + RULES.nightSea : radar(st, id) ? 1 : 1 - RULES.nightSea;
const seaHits = (st, id, l, foe, by) => { const lead = seaLead(st, id, l), f = seaFire(st, id), n = dark(st, id, by), h = hits(sumMix(l), sumMix(foe), c => f(c) * n(c)); for (const c in h) h[c] *= lead; return h; }, sumOf = o => Object.values(o).reduce((a, b) => a + b, 0);
// how many times stronger a's squadrons are than b's: who beats whom, tech, rounds and hulls together (fire and staying power both count, hence the root)
export const seaOdds = (st, a, al, b, bl) => { const val = l => l.reduce((n, q) => n + valOf(q), 0) || 1; return Math.sqrt((sumOf(seaHits(st, a, al, bl, b)) / val(bl)) / Math.max(1e-9, sumOf(seaHits(st, b, bl, al, a)) / val(al))); };
export function squadPos(st, geo, q) { const s = geo.seats[q.at]; if (!q.due) return s; const w = q.way, L = w.map((p, i) => i ? Math.hypot(p[0] - w[i - 1][0], p[1] - w[i - 1][1]) : 0); let left = L.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, (st.day - q.dep) / (q.due - q.dep)));
  for (let i = 1; i < w.length; i++) { if (left <= L[i]) { const k = left / (L[i] || 1); return { lon: w[i - 1][0] + (w[i][0] - w[i - 1][0]) * k, lat: w[i - 1][1] + (w[i][1] - w[i - 1][1]) * k }; } left -= L[i]; } return { lon: w.at(-1)[0], lat: w.at(-1)[1] }; }
// every sea battle of today: { sides: [{ by, l }, { by, l }], lon, lat }
export function seaFights(st, geo) {
  const all = Object.entries(st.countries).flatMap(([by, co]) => (co.squads || []).filter(q => !q.flee && q.n > 0).map(q => ({ by, q, at: squadPos(st, geo, q) }))), used = new Set(), out = [];
  const near = (x, y) => dist(x.at, y.at) < (x.q.due || y.q.due ? RULES.seaMeet * (radar(st, x.by) || radar(st, y.by) ? RULES.radarSee : 1) : 25);
  for (const x of all) { if (used.has(x.q)) continue; const y = all.find(y => !used.has(y.q) && atWar(st, x.by, y.by) && near(x, y)); if (!y) continue;
    const side = (o, foe) => all.filter(z => z.by === o.by && !used.has(z.q) && (z === o || near(z, foe))).map(z => z.q), a = side(x, y), b = side(y, x); for (const q of [...a, ...b]) used.add(q); out.push({ sides: [{ by: x.by, l: a }, { by: y.by, l: b }], lon: x.at.lon, lat: x.at.lat }); }
  return out;
}
// the player's ships that lie free in port, by class (co.kinds holds every hull the player has)
export const freeMix = co => { const k = { ...co.kinds }; for (const q of co.squads || []) for (const c in q.k) if (k[c]) k[c] = Math.max(0, k[c] - q.k[c]); const n = Math.max(0, freeShips(co)); return mixOf({ n, k: clip(k, n) }, hullTech(co)); };
export const crewOf = m => mixVal(m) * RULES.crewShip;
// n = hulls for the player (big ships first), worth in fast ships for a realm run by the game, which mixes them by its own doctrine
function raise(st, id, at, n, more) { const co = st.countries[id], q = { id: st.nextId++, n: 0, at }; let men = co.manpower;
  if (id === st.player) { const m = freeMix(co); q.k = {}; for (const c of Object.keys(m).sort(newer)) { const v = HULLS[kindOf(c)].v * RULES.crewShip, x = Math.max(0, Math.min(m[c], n - q.n, Math.floor(men / v))); if (x) { q.n += x; men -= x * v; q.k[c] = x; } } }
  else { Object.assign(q, doctrine(id, hullTech(co), Math.min(n, Math.floor(men / RULES.crewShip)))); co.ships -= valOf(q) - q.n; }
  if (q.n < 1) return null; q.crew = crewOf(mixOf(q)); co.manpower -= q.crew; (co.squads ??= []).push(Object.assign(q, more)); return q; }
const dismiss = (co, q, own) => { co.manpower += Math.round(q.crew || 0); if (!own) co.ships += valOf(q) - q.n; co.squads = co.squads.filter(x => x !== q); };
function sailTo(st, geo, q, to) { const way = waterWay(geo, q.at, to); if (!way) return 0; const km = way.reduce((k, v, i) => k + (i ? dist({ lon: way[i - 1][0], lat: way[i - 1][1] }, { lon: v[0], lat: v[1] }) : 0), 0), days = Math.max(1, Math.ceil(km / RULES.squadSpeed / meOf(Object.values(st.countries).find(c => c.squads?.includes(q)), 'sail'))); Object.assign(q, { to, way, dep: st.day, due: st.day + days }); return days; }
// out of a fight: back along the way it came, or home from a port; already home = in behind the harbour booms and off the map
function runHome(st, geo, id, q) { const co = st.countries[id], home = homePort(st, geo, id); delete q.n0; delete q.v0; delete q.day0;
  if (q.due) { const f = Math.max(1, st.day - q.dep); Object.assign(q, { to: q.at, way: [...q.way].reverse(), due: st.day + f, dep: st.day + f - (q.due - q.dep), flee: true }); return; }
  if (home < 0 || q.at === home || !sailTo(st, geo, q, home)) return void dismiss(co, q, id === st.player); q.flee = true; }
function seaDay(st, geo, ev) {
  // the ships lying at home put out against an enemy squadron off that port; a realm run by the game also sails out to its other ports
  for (const [id, co] of Object.entries(st.countries)) { const free = freeShips(co), off = Object.entries(st.countries).flatMap(([f, c]) => (c.squads?.length && atWar(st, id, f) ? c.squads.filter(q => !q.due && st.provinces[q.at].controller === id).map(q => ({ f, q })) : [])); if (!off.length) { for (const q of (co.squads || []).filter(q => q.guard && !q.due)) dismiss(co, q, id === st.player); continue; }
    if (free < 1 || co.blockade > st.day) continue; const home = homePort(st, geo, id), at = off.find(o => o.q.at === home); if (at) { raise(st, id, home, free, { guard: true }); continue; }
    if (id !== st.player && home >= 0 && !(co.squads || []).length && seaOdds(st, id, [doctrine(id, hullTech(co), free)], off[0].f, [off[0].q]) > .7) { const q = raise(st, id, home, free); if (q && !sailTo(st, geo, q, off[0].q.at)) dismiss(co, q); } }
  for (const { sides, lon, lat } of seaFights(st, geo)) {
    for (const s of sides) for (const q of s.l) { q.n0 ??= q.n; q.v0 ??= valOf(q); q.day0 ??= st.day; if (q.due) { q.dep++; q.due++; } } // a fight holds a squadron where it is
    const mix = sides.map(s => sumMix(s.l)), was = sides.map(s => s.l.reduce((k, q) => k + valOf(q), 0)), luck = sides.map(() => .7 + .6 * rnd(st));
    // a day never takes more than seaDay of a side; both sides are slowed by the same factor, so the better fleet keeps its edge
    const raw = sides.map((s, i) => { const h = seaHits(st, sides[1 - i].by, sides[1 - i].l, s.l, s.by), k = luck[1 - i] * RULES.seaKill * takeOf(s.l); for (const c in h) h[c] *= k; return h; }), slow = Math.min(1, RULES.seaDay / Math.max(...raw.map((h, i) => sumOf(h) / (was[i] || 1))));
    sides.forEach((s, i) => { const co = st.countries[s.by], S = co.stock, guns = gunShips(mix[i]), air = Object.entries(mix[i]).reduce((n, [c, x]) => n + (kindOf(c) === 'carrier' ? x : 0), 0);
      for (const q of s.l) { if (typeof q.hurt !== 'object') q.hurt = {}; const m = q.k = mixOf(q), v = valOf(q); for (const c in m) { const all = m[c]; q.hurt[c] = (q.hurt[c] || 0) + raw[i][c] * slow / HULLS[kindOf(c)].v * all / mix[i][c]; const n = Math.min(all, Math.floor(q.hurt[c])); if (!n) continue; q.hurt[c] -= n; q.n -= n; m[c] -= n; co.ships = Math.max(0, co.ships - n); if (co.kinds?.[c]) co.kinds[c] = Math.max(0, co.kinds[c] - n); }
        q.crew = (q.crew || 0) * valOf(q) / (v || 1); const g = q.general; if (g && (g.xp = (g.xp || 0) + 1) % RULES.genXp === 0 && g.skill < RULES.genMax) g.skill++; }
      if (guns) wearOut(st, s.by, { foot: 0, shock: 0, anti: 0, guns: guns * RULES.shipKit }, ev, s.l[0].at);
      if (air && S?.fuel > 0) { S.fuel = Math.max(0, S.fuel - air * RULES.airFuel); if (!S.fuel) ev.push({ t: 'dry', what: 'fuel', by: s.by, prov: s.l[0].at }); } });
    const n = sides.map(s => s.l.reduce((k, q) => k + q.n, 0)), n0 = sides.map(s => s.l.reduce((k, q) => k + q.n0, 0)), left = sides.map(s => s.l.reduce((k, q) => k + valOf(q), 0) / s.l.reduce((k, q) => k + q.v0, 0)); if (Math.min(...left) > RULES.seaBreak) continue;
    const tired = i => left[i] - sides[i].l.reduce((k, q) => k + Object.keys(q.hurt).reduce((x, c) => x + q.hurt[c] * HULLS[kindOf(c)].v, 0), 0) / sides[i].l.reduce((k, q) => k + q.v0, 0), L = tired(0) < tired(1) ? 0 : 1, win = sides[1 - L], lose = sides[L], co = st.countries[lose.by], home = homePort(st, geo, lose.by), guard = lose.l.some(q => !q.due && q.at === home), kept = [win, lose].map(s => sumMix(s.l));
    for (const q of lose.l) if (q.n > 0) runHome(st, geo, lose.by, q); for (const q of win.l) { delete q.n0; delete q.v0; delete q.day0; } for (const s of sides) st.countries[s.by].squads = st.countries[s.by].squads.filter(q => q.n > 0);
    if (guard) co.blockade = st.day + RULES.monthDays; co.seaRest = st.day + RULES.seaRest;
    ev.push({ t: 'naval', by: win.by, target: lose.by, sunk: n0[L] - n[L], lost: n0[1 - L] - n[1 - L], kept, ids: sides.flatMap(s => s.l.map(q => q.id)), ...(guard ? {} : { open: true }), lon: +lon.toFixed(2), lat: +lat.toFixed(2) });
  }
  // squadrons of realms run by the game go home when the war is over or they are spent
  for (const [id, co] of Object.entries(st.countries)) if (id !== st.player) for (const q of co.squads || []) { if (q.due || q.n0) continue; const home = homePort(st, geo, id), c = st.provinces[q.at].controller; if (home < 0 || q.at === home) dismiss(co, q); else if (!c || !atWar(st, id, c) && !Object.keys(st.countries).some(f => atWar(st, id, f) && st.countries[f].squads?.some(x => x.at === q.at))) { if (!sailTo(st, geo, q, home)) dismiss(co, q); } }
}
// a squadron against a lair: even numbers are an even fight, twice the ships wins four times in five
export const lairOdds = (n, m) => n * n / (n * n + m * m);
function squads(st, geo, ev) { // daily: squadrons arrive; one that finds a lair fights it
  for (const [id, co] of Object.entries(st.countries)) { if (id === st.player) { co.kinds = clip(mixOf({ n: co.ships, k: co.kinds }, hullTech(co)), co.ships); for (const q of co.squads || []) q.k ??= mixOf(q, hullTech(co)); } if (!co.squads?.length) continue; // ships without a class (old saves, gifts) are fast ships of today's tech
    let over = -(co.ships - co.squads.reduce((k, q) => k + q.n, 0)); for (let i = co.squads.length - 1; i >= 0 && over > 0; i--) { const cut = Math.min(over, co.squads[i].n); co.squads[i].n -= cut; if (co.squads[i].k) clip(co.squads[i].k, co.squads[i].n); over -= cut; } // ships lost elsewhere thin the newest squadrons first
    for (const q of co.squads) { if (!q.due || q.due > st.day) continue; q.at = q.to; for (const k of ['to', 'way', 'dep', 'due', 'flee']) delete q[k];
      const l = (st.lairs || []).find(l => l.prov === q.at); if (!l || q.n < 1) continue;
      const won = rnd(st) < lairOdds(valOf(q), l.n), lost = Math.min(q.n, Math.round(won ? l.n * .3 * rnd(st) : q.n * (.4 + .4 * rnd(st)))); q.n -= lost; if (q.k) clip(q.k, q.n); co.ships -= lost;
      if (won) { st.lairs = st.lairs.filter(x => x !== l); co.treasury += l.n * RULES.lairGold; } else l.n = Math.max(1, l.n - Math.round(l.n * .3));
      ev.push({ t: 'lair', by: id, prov: q.at, won, lost, gold: won ? l.n * RULES.lairGold : 0 }); }
    co.squads = co.squads.filter(q => q.n > 0); }
  seaDay(st, geo, ev);
}
function lairs(st, geo, ev) { // monthly: a new lair on a coast nobody rules; a lair ends when a realm takes its coast
  st.lairs = (st.lairs || []).filter(l => !st.provinces[l.prov].controller); if (st.lairs.length >= RULES.lairMax || rnd(st) > RULES.lairChance) return;
  const wild = st.provinces.flatMap((p, i) => !p.controller && geo.seats[i].coast && provIn(geo, i) && !st.lairs.some(l => l.prov === i) ? [i] : []); if (!wild.length) return;
  const prov = wild[Math.floor(rnd(st) * wild.length)], [a, b] = RULES.lairMen; st.lairs.push({ prov, n: a + Math.floor(rnd(st) * (b - a + 1)) }); ev.push({ t: 'lair', prov, born: true });
}
function fleets(st, geo, ev) {
  for (const [id, co] of Object.entries(st.countries)) for (const q of co.squads || []) { const f = !q.due && st.provinces[q.at].controller; if (f && atWar(st, id, f) && q.n >= st.countries[f].ships) st.countries[f].blockade = st.day + RULES.monthDays; } // lying off an enemy port in strength // monthly clash of every warring pair whose fleets can reach each other; the weaker is blockaded for a month
  for (const [x, y] of st.wars) {
    const X = st.countries[x], Y = st.countries[y]; if (!(X?.ships > 0 && Y?.ships > 0)) continue;
    if (x === st.player || y === st.player) { // against the player a real squadron comes and can be met on the way
      const f = x === st.player ? y : x, F = st.countries[f], mine = homePort(st, geo, st.player), home = homePort(st, geo, f), n = Math.min(Math.floor(freeShips(F) / 2), Math.max(RULES.foeShipsMin, Math.ceil(mixVal({ ...st.countries[st.player].kinds }) * RULES.foeShips)));
      if (mine < 0 || home < 0) continue; if (F.squads?.length || F.seaRest > st.day || n < 1) continue; const q = raise(st, f, home, n); if (!q) continue; if (sailTo(st, geo, q, mine)) { ev.push({ t: 'fleet', by: f, target: st.player, n: q.n, mix: mixOf(q), days: q.due - st.day }); continue; } dismiss(F, q); }
    const px = ports(st, geo, x); if (!ports(st, geo, y).some(j => px.some(i => dist(geo.seats[i], geo.seats[j]) < 2 * RULES.seaKm))) continue; // fleets sail two lanes out to fight
    const lx = Math.min(X.ships, Math.round(Y.ships * RULES.fleetClash * (.5 + rnd(st)))), ly = Math.min(Y.ships, Math.round(X.ships * RULES.fleetClash * (.5 + rnd(st))));
    X.ships -= lx; Y.ships -= ly; const [win, lose] = X.ships >= Y.ships ? [x, y] : [y, x]; st.countries[lose].blockade = st.day + RULES.monthDays;
    if (lx + ly) ev.push({ t: 'naval', by: win, target: lose, sunk: win === x ? ly : lx, lost: win === x ? lx : ly });
  }
}
export const engaged = (st, a) => !a.retreat && st.armies.some(o => o.prov === a.prov && !o.retreat && atWar(st, a.owner, o.owner));
// fighting power: each unit type counts with its own weapon tech (×1.3 per level, same scale as the old power sheet)
const goodBonus = (st, id) => { const g = st.countries[id]?.goods || []; return 1 + (g.includes('elephants') ? .1 : 0) + (g.includes('horses') ? .05 : 0); };
// weapons like Hearts of Iron 4 (the user's decision, 27 Dec: there is no ammunition, running dry only means the works cannot keep up; replaces the store of rounds).
// co.arms = kits of weapons the realm holds for each kind of soldier (carried and in store together), one kit a man of tech 3+, RULES.shipKit a gun ship. Battles wear out RULES.wear of a kit a man a day.
// While kits >= men the guns fire in full (RULES.volley); below that they weaken step by step down to RULES.dry. Works (arsenal) fill the store by production lines. Same rule for every realm.
// ponytail: kits are not told apart by tech and are counted for the whole realm, not army by army; an army that is cut off suffers through a.low instead
export const gunMen = (st, a) => Object.entries(a.units).reduce((m, [u, v]) => m + (unitOf(st, u).tech >= 3 ? v : 0), 0);
const gunsBy = (st, l) => { const o = { foot: 0, shock: 0, anti: 0, guns: 0 }; for (const a of l) for (const u in a.units) { const U = unitOf(st, u); if (U.tech >= 3) o[roleOf(U)] += a.units[u]; } return o; };
const gunShips = m => Object.entries(m).reduce((n, [c, x]) => n + (techOf(c) >= 3 ? x : 0), 0);
export const needOf = (st, id) => { const o = gunsBy(st, st.armies.filter(a => a.owner === id)), co = st.countries[id]; if (co?.ships > 0 && co.tech?.land >= 3) o.guns += gunShips(mixOf(navyOf(st, id), hullTech(co))) * RULES.shipKit; return o; };
// the share of its guns each kind has weapons for, 0 to 1 (a save from before the works: rounds in store = armed)
export const armed = (st, id) => { const co = st.countries[id], n = co?.arms && needOf(st, id); return Object.fromEntries(RK.map(k => [k, n ? n[k] > 0 ? Math.min(1, co.arms[k] / n[k]) : 1 : co?.stock?.ammo > 0 ? 1 : 0])); };
export const armedAll = (st, id = st.player) => { const n = needOf(st, id), k = armed(st, id), all = sumOf(n); return all ? RK.reduce((x, r) => x + n[r] * k[r], 0) / all : 1; };
const spareBy = (st, id) => { const n = needOf(st, id), A = st.countries[id]?.arms; return Object.fromEntries(RK.map(k => [k, A ? Math.max(0, A[k] - n[k]) : 0])); };
export const spareArms = (st, id = st.player) => { const A = st.countries[id]?.arms; return A ? Math.round(sumOf(A) - sumOf(needOf(st, id))) : 0; }; // below 0 = the works are behind
// battle days until the first kind runs short if every gun fought and no works helped
export const gearDays = (st, id = st.player) => { const n = needOf(st, id), A = st.countries[id]?.arms; return Math.min(...RK.map(k => n[k] > 0 ? A ? Math.max(0, Math.floor((A[k] - n[k]) / (n[k] * RULES.wear))) : 0 : Infinity)); };
export const factories = (st, id) => st.settlements.reduce((n, t) => n + (t.b.arsenal && st.provinces[t.prov].controller === id ? t.b.arsenal * Math.max(1, t.pop / RULES.worksPop) : 0), 0);
const canArm = (st, id) => { const co = st.countries[id]; return co?.stock?.ammo > 0 || sumOf(co?.arms || {}) > 0 || factories(st, id) > 0; };
export { canArm };
// every morning: new gun soldiers and ships come with the kits they were bought with, the dead take theirs along. An old save's rounds become kits
function muster(st) {
  for (const [id, co] of Object.entries(st.countries)) { const n = needOf(st, id), was = co.kits;
    if (!co.arms) { const all = sumOf(n), left = co.stock?.ammo; co.arms = Object.fromEntries(RK.map(k => [k, left === 0 ? 0 : left == null ? n[k] * 2 : n[k] + left * 5 * (all ? n[k] / all : +(k === 'foot'))])); if (co.stock) delete co.stock.ammo; }
    else for (const k of RK) { const d = n[k] - (was?.[k] ?? n[k]); if (d) co.arms[k] = Math.max(0, co.arms[k] + (d > 0 ? d : d * Math.min(1, co.arms[k] / (was[k] || 1)))); }
    co.kits = n; } }
// a day's fighting: worn-out kits by kind; the realm hears once when a kind falls behind
function wearOut(st, id, by, ev, prov) { const co = st.countries[id], A = co?.arms; if (!A) return 0; const n = needOf(st, id); let used = 0;
  for (const k of RK) { const x = Math.min(A[k], by[k] * RULES.wear); if (!x) continue; if (A[k] >= n[k] && A[k] - x < n[k]) ev.push({ t: 'dry', what: 'arms', by: id, prov, role: k }); A[k] -= x; used += x; } return used; }
// what a line makes: the newest weapon of its kind our tech and goods allow
// the number of works the player may hand out: one per level of every arsenal in our hands (co.alloc = { kind: works }, works not handed out stand idle, as in Hearts of Iron 4)
export const worksOf = (st, id = st.player) => st.settlements.reduce((n, t) => n + (st.provinces[t.prov].controller === id ? t.b.arsenal || 0 : 0), 0);
export const lineUnit = (co, k) => Object.keys(UNIT_TYPES).filter(u => { const U = UNIT_TYPES[u]; return roleOf(U) === k && U.tech >= 3 && U.tech <= co.tech.land && !lacks(co, U.tech).length; }).sort((a, b) => UNIT_TYPES[b].tech - UNIT_TYPES[a].tech)[0];
// the lines share the works out by what the army lacks (or most to co.focus, the player's choice). co.lines[kind] = { s: share, e: efficiency, u: weapon }
// a line gets better every month it keeps on (effUp), newly joined works start at effStart and a newer weapon costs part of the skill (effSwap)
export function lineShares(st, id) { const co = st.countries[id], n = needOf(st, id), can = RK.filter(k => lineUnit(co, k)), w = Object.fromEntries(RK.map(k => [k, can.includes(k) ? n[k] * Math.max(.4, 2 - (co.arms?.[k] || 0) / (n[k] || 1)) ** 3 : 0])); let all = sumOf(w); if (!all && can.length) { w[can[0]] = 1; all = 1; }
  if (co.alloc) { const N = Math.max(worksOf(st, id), sumOf(co.alloc)) || 1; return Object.fromEntries(RK.map(k => [k, can.includes(k) ? (co.alloc[k] || 0) / N : 0])); }
  const f = can.includes(co.focus) ? co.focus : null; return Object.fromEntries(RK.map(k => { const x = all ? w[k] / all : 0; if (!f) return [k, x]; const rest = all - w[f]; return [k, k === f ? rest ? RULES.lineFocus : 1 : rest ? (1 - RULES.lineFocus) * w[k] / rest : 0]; })); }
// the night shift opens by itself: at war, electric light, weapons short and fuel to spare beyond the vehicles' own kit. co.shift holds for the month
const nightWork = (st, id, co, f, n) => co.tech.land >= RULES.nightTech && RK.some(k => co.arms[k] < n[k]) && Object.keys(st.countries).some(o => atWar(st, id, o)) && fuelOf(st, id) >= f * RULES.shiftFuel + st.armies.reduce((m, a) => m + (a.owner === id ? fuelUse(st, a) * RULES.fuelKit : 0), 0);
export const lineMakes = (st, id, k, f = factories(st, id)) => { const co = st.countries[id], L = co.lines?.[k], u = lineUnit(co, k); return L && u ? f * meOf(co, 'works') * (co.shift ? 1 + RULES.nightShift : 1) * RULES.lineOut * L.s * L.e * (co.goods?.includes('iron') ? 1 : RULES.short) / (UNIT_TYPES[u].cost / RULES.lineCost) : 0; };
function produce(st, id, co) {
  const f = factories(st, id); if (!f || !co.arms) return; const want = lineShares(st, id), n = needOf(st, id), first = !co.lines; co.lines ??= {}; if (nightWork(st, id, co, f, n)) { co.shift = true; co.stock.fuel -= f * RULES.shiftFuel; } else delete co.shift;
  for (const k of RK) { const L = co.lines[k] ??= { s: 0, e: RULES.effStart }, u = lineUnit(co, k), to = first || co.alloc ? want[k] : L.s + (want[k] - L.s) * RULES.lineTurn; if (to > L.s) L.e = (L.e * L.s + RULES.effStart * (to - L.s)) / to; L.s = to < .005 ? 0 : to; if (L.u && u && u !== L.u) L.e *= RULES.effSwap; L.u = u;
    const make = lineMakes(st, id, k, f); if (make > 0) { co.arms[k] = Math.max(co.arms[k], Math.min(Math.max(RULES.stockCap, 2 * n[k]), co.arms[k] + make)); L.e = Math.min(1, L.e + RULES.effUp); } } }
// training a man takes his kit from the store first; what the store lacks is bought with him (kitShare of the price)
export const recruitCost = (st, id, U, men, spare = spareBy(st, id)) => { const from = U.tech >= 3 ? Math.min(men, spare[roleOf(U)]) : 0; return { cost: Math.ceil(PRICE.recruit(st.countries[id], U, men) * (1 - RULES.kitShare * from / men)), from }; };
const volleyOf = (k, full) => RULES.dry + (full - RULES.dry) * k;
// fuel (the user's choice, 26 Dec: like Hearts of Iron, kept simple): one more store, co.stock.fuel, made in a refinery. Only units with a `fuel` number drink it
// (per man for each day the army marches or fights; standing still is free). Out of fuel the vehicles stall: they hit RULES.stall as hard and march RULES.stall as fast, the foot soldiers beside them fight on as before.
// ponytail: the game's only vehicle today is armor (.1 a man, about 1 a tank with its crew and train). The battle-field thread's units drink per vehicle: tank 1, heli 2, jet 4; give them `fuel` when they join UNIT_TYPES
export const fuelUse = (st, a) => Object.entries(a.units).reduce((m, [u, v]) => m + v * (unitOf(st, u).fuel || 0), 0);
export const fuelOf = (st, id = st.player) => st.countries[id]?.stock?.fuel || 0;
const burn = (st, a, ev) => { const use = fuelUse(st, a), S = st.countries[a.owner]?.stock; if (!use || !(S?.fuel > 0)) return; S.fuel = Math.max(0, S.fuel - use); if (!S.fuel) ev.push({ t: 'dry', what: 'fuel', by: a.owner, prov: a.prov }); };
const fire = (st, a, u, K) => { const U = unitOf(st, u); return (U.tech < 3 ? 1 : volleyOf(K[roleOf(U)], RULES.volley)) * (U.fuel && fuelOf(st, a.owner) <= 0 ? RULES.stall : U.might || 1); };
// how much less a side of machines suffers
export const armour = (st, l) => { let n = 0, m = 0; for (const a of l) for (const [u, v] of Object.entries(a.units)) { n += v; m += v * (fuelOf(st, a.owner) > 0 && unitOf(st, u).might || 1); } return n ? n / m : 1; };
// a general's nature (the user's rule: the player gives no orders in battle, the outcome is the tech and the general): hit = how hard his army strikes, take = how much it suffers.
// He gains a skill level every RULES.genXp battle days up to RULES.genMax. A general from an old save has no trait and fights as before. Numbers are starting values
export const NATURE = { bold: { name: 'ใจร้อน', hit: 1.2, take: 1.15, say: 'สั่งบุกทันทีไม่รอดูเชิง' }, calm: { name: 'สุขุม', hit: 1, take: .85, say: 'ตั้งแนวมั่นแล้วค่อยขยับ' }, wary: { name: 'ระวังตัว', hit: .9, take: .75, say: 'สั่งรักษาแนว ไม่ยอมเสียคนโดยไม่จำเป็น' } };
const natureOf = a => NATURE[a.general?.trait] || { hit: 1, take: 1 }, takeOf = side => { const g = side.find(a => a.general); return g ? natureOf(g).take : 1; };
// fresh off the ferry (the user's rule: a big river must guard a town): an army that crossed a big river hits only RULES.wetHit as hard and besieges RULES.wetSiege as long, whoever it is,
// until it has gone RULES.wetDays days without a fight. a.wet = the day it landed or last fought in that state
export const wet = (st, a) => a.wet != null && st.day - a.wet <= RULES.wetDays;
const ferry = (st, geo, a, from, to) => { if (geo.adj[from].find(e => e[0] === to)?.[2]) a.wet = st.day; };
// a general adds 10% per skill level
// with the foe's armies also by who beats whom (arms.js): foot against foot is the plain sum
const powers = (st, side) => { const out = { foot: 0, shock: 0, anti: 0, guns: 0 }, KS = {}; for (const a of side) { const K = KS[a.owner] ??= armed(st, a.owner), k = RULES.lowHit[a.low || 0] * (wet(st, a) ? RULES.wetHit : 1) * goodBonus(st, a.owner) * (1 + .1 * (a.general?.skill || 0)) * natureOf(a).hit * meOf(st.countries[a.owner], 'army'); for (const [u, v] of Object.entries(a.units)) out[roleOf(unitOf(st, u))] += k * v * (1 + bonus(st.countries[a.owner], roleOf(unitOf(st, u)))) * fire(st, a, u, K) * 1.3 ** (unitOf(st, u).tech - 2); } return out; };
export const rolesOf = (st, side) => { const out = { foot: 0, shock: 0, anti: 0, guns: 0 }; for (const a of side) for (const [u, v] of Object.entries(a.units)) out[roleOf(unitOf(st, u))] += v; return out; };
const blows = (st, side, foe) => strike(powers(st, side), rolesOf(st, foe)); // how hard side hits each kind of the foe
// night (the user's order, 27 Dec): half of a battle day is dark. The side that attacks loses nightAtt of its force then, the side that holds nightDef; lamps and night sights (tech nightTech) halve the loss,
// and what the hero carries or can do counts too (co.me.night). A battle day is fought in two halves (dusk, step): dark = the share of the time looked at that is night, 0 for the daylight half, 1 for the night half,
// .5 for the day's average. Set so that over a whole day attacker and holder without lamps together hit as hard as before there was a night
export const nightK = (st, side, attacks, dark = .5) => { const co = st.countries[side[0].owner]; return (1 - dark * (attacks ? RULES.nightAtt : RULES.nightDef) * (nightEyes(co) ? .5 : 1) * meOf(co, 'night')) / (1 - (RULES.nightAtt + RULES.nightDef) / 4); };
export const nightEyes = co => co?.tech.land >= RULES.nightTech;
export const strength = (st, side, foe) => sumOf(foe ? blows(st, side, foe) : powers(st, side));
// ---------- diplomacy: opinion −100…100 per pair, alliances (both ways), vassals (co.overlord), peace offers waiting for the player ----------
const pairKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
export const opinion = (st, a, b) => st.rel?.[pairKey(a, b)] || 0;
export const like = (st, a, b, d) => { const k = pairKey(a, b); (st.rel ??= {})[k] = Math.max(-100, Math.min(100, (st.rel[k] || 0) + d)); };
// friends who fight at our side: allies, our overlord, our vassals
// truce: 5 years of no war after a peace; access: co.access = realms whose armies may cross co's land
export const truce = (st, a, b) => (st.truces || []).find(t => t[2] > st.day && t.includes(a) && t.includes(b));
// whose land an army may enter: ours, nobody's, an enemy's, a friend's, one that gave us access; the AI walks through any non-player realm that doesn't dislike it
export const canPass = (st, id, i) => { const c = st.provinces[i].controller; return !c || c === id || atWar(st, id, c) || allies(st, id).includes(c) || !!st.countries[c]?.access?.includes(id) || (id !== st.player && c !== st.player && opinion(st, c, id) >= 0); };
export const allies = (st, id) => { const co = st.countries[id]; if (!co) return []; return [...new Set([...(co.allies || []), ...(co.overlord ? [co.overlord] : []), ...Object.keys(st.countries).filter(k => st.countries[k].overlord === id)])].filter(k => k !== id && st.countries[k]); };
export const might = (st, id) => strength(st, st.armies.filter(a => a.owner === id));
export const blocMight = (st, id) => [id, ...allies(st, id)].reduce((n, k) => n + might(st, k), 0);
// war score from who's side against foe: foe's provinces we hold minus ours they hold
export const warScore = (st, who, foe) => st.provinces.reduce((n, p) => n + (p.owner === foe && p.controller === who) - (p.owner === who && p.controller === foe), 0);
export const offerFrom = (st, from, to) => (st.offers || []).find(o => o.by === from && o.to === to && st.day - o.day <= RULES.offerDays);
// the resource book: every good in the world as our tech sees it. have: 'own' (our land) | 'buy' (a trade route brings it) | null; lock: the tech that reveals it;
// free / port / held: the nearest unowned land to settle, port to trade with, and foreign town to take, as [province, km]
// ponytail: scans every province per call (the sheet is opened by hand); rumours reach past the fog of war
export function goodsBook(st, geo, me = st.player) {
  const co = st.countries[me], h = geo.seats[co.capital], tech = co.tech?.land || 0;
  return Object.keys(GOODS).map(g => { const lock = GOODS[g][3] > tech ? GOODS[g][3] : 0, row = { g, lock, have: null, free: null, port: null, held: null }; if (lock) return row;
    const near = (k, i) => { const d = Math.round(dist(h, geo.seats[i])); if (!row[k] || d < row[k][1]) row[k] = [i, d]; };
    st.provinces.forEach((p, i) => { const s = geo.seats[i], c = p.controller; if (c === me && p.mine === g) return void (row.have = 'own'); if (s.res !== g && s.deep !== g || !provIn(geo, i)) return;
      if (c === me) return void (row.have = 'own'); if (!c) return near('free', i); near('held', i); if (s.coast && (s.res === g || seesDeep(st.countries[c], g))) near('port', i); });
    row.have ??= co.bought?.includes(g) ? 'buy' : null; return row; });
}
export const landlord = (st, geo, me = st.player) => { const co = st.countries[me], h = co && geo.seats[co.capital]; let best = null, bd = RULES.envoyKm; if (!h) return null;
  st.provinces.forEach((p, i) => { if (p.owner && p.owner !== me && st.countries[p.owner]) { const d = dist(h, geo.seats[i]); if (d < bd) { bd = d; best = p.owner; } } }); return best; };
// what the lord (L) says to each answer: points against RULES.envoyNeed, with the parts shown to the player. Yielding and leaving are always taken;
// a tenant is trusted for goodwill and for being harmless; independence is recognised for goodwill, for arms, and for being far from the lord's capital
export const ENVOY = { submit: 'ยอมขึ้นและส่งส่วย', rent: 'ขอเช่าที่ทำกิน', free: 'อ้างว่าเป็นอิสระ', leave: 'รับปากว่าจะย้ายออก' };
export function envoyScore(st, geo, L, pick, tone = 0) {
  const me = st.player, r = Math.min(1, blocMight(st, me) / Math.max(1, blocMight(st, L)) * RULES.envoyMight), o = opinion(st, L, me), far = Math.min(1, dist(geo.seats[st.countries[me].capital], geo.seats[st.countries[L].capital]) / RULES.envoyFar);
  const parts = pick === 'rent' ? [['ความสัมพันธ์', o], ['ผู้เช่าที่ไม่มีพิษภัย', Math.round(50 * (1 - r))]] : pick === 'free' ? [['ความสัมพันธ์', o], ['กำลังทัพของเรา', Math.round(60 * r)], ['ไกลจากเมืองหลวงเขา', Math.round(40 * far)]] : [['รับเสมอ', RULES.envoyNeed]];
  const t = Math.max(-RULES.envoyTone, Math.min(RULES.envoyTone, Math.round(+tone || 0))); if (t && pick !== 'submit' && pick !== 'leave') parts.push(['ถ้อยคำ', t]);
  const score = parts.reduce((n, x) => n + x[1], 0); return { score, need: RULES.envoyNeed, ok: score >= RULES.envoyNeed, parts };
}
// ---------- missions, pledges and honor: what the player may ask of a realm, and the points the realm gives the ask (the formula decides; the AI host only words the reply) ----------
export const WEST = new Set(['dutch', 'britain', 'france', 'spain', 'portugal', 'denmark', 'sweden']);
// [name, points needed, must be known first]
export const ASKS = { greet: ['ส่งสาส์นทำความรู้จัก', 0], pact: ['ขอทำสัญญาการค้า', 15, 1], access: ['ขอผ่านแดน', 25, 1], alliance: ['ขอเป็นพันธมิตร', 50, 1], vassal: ['ให้เขามาขึ้นกับเรา', 55, 1], submit: ['ขอขึ้นเป็นเมืองขึ้นของเขา', 0], china: ['ส่งทูตบรรณาการไปจีน', 0] };
// [name, points, gold, honor lost when we break it by making war on them]
export const PLEDGE = { oath: ['ถือน้ำสาบาน', 5, 0, 10], hostage: ['ถวายตัวประกัน', 15, 0, 20], marriage: ['ผูกดองด้วยการแต่งงาน', 20, 50, 20] };
export const TRAITS = [['นักรบ', 'ดูกำลังทัพหนักกว่าอย่างอื่น'], ['พ่อค้า', 'ดูของกำนัลหนักกว่าอย่างอื่น'], ['ผู้ทรงธรรม', 'ดูชื่อเสียงและคำสัตย์หนักกว่าอย่างอื่น']];
export const traitOf = id => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 3; };
export const honor = (co, d = 0) => (co.honor = Math.max(RULES.honorMin, Math.min(RULES.honorMax, (co.honor || 0) + d)));
const sphere = (geo, co) => { const s = geo.seats[co.capital]; return POOLS.findIndex(([a, b, c, d]) => s.lon >= a && s.lon < b && s.lat >= c && s.lat < d); };
export const pactWith = (st, id, host) => !host || host === id || id !== st.player || !!st.countries[id].pacts?.includes(host) || allies(st, id).includes(host) || st.countries[id].lord2 === host || st.countries[id].tie?.to === host && st.countries[id].tie.k !== 'defied';
export function missionScore(st, geo, by, target, ask, { gift = 0, pledge, tone = 0 } = {}) {
  const co = st.countries[by], t = st.countries[target], tr = traitOf(target), w = k => tr === k ? 1.5 : 1, o = opinion(st, target, by), r = blocMight(st, by) / Math.max(1, blocMight(st, target));
  const km = dist(geo.seats[co.capital], geo.seats[t.capital]), foes = Object.keys(st.countries).filter(x => atWar(st, target, x) && atWar(st, by, x)).length, busy = st.wars.some(x => x.includes(target));
  const best = [pledge, co.pledge?.[target]].map(k => PLEDGE[k]?.[1] || 0).reduce((a, b) => Math.max(a, b), 0), perk = perksOf(co);
  const parts = [['ความสัมพันธ์', Math.round(o * .4)], ['กำลังทัพเทียบกับเขา', ask === 'greet' || ask === 'submit' ? 0 : Math.round(Math.max(-20, Math.min(20, Math.log2(Math.max(r, .01)) * 10)) * w(0))], ['ศัตรูร่วมกัน', 15 * foes],
    ['ชื่อเสียงเรื่องรักษาคำ', Math.round((co.honor || 0) * w(2))], ['ของกำนัล', Math.round(15 * (1 - Math.exp(-gift / 40)) * w(1) * perk.gift / (1 + (co.sent?.[target] || 0) * .5))], ['หลักประกัน', Math.round(best * w(2))],
    t.cul && shareOf(co.from, t.cul) >= CULT.few || t.cul && co.cul === t.cul ? ['มีคนรู้ธรรมเนียมของเขา', CULT.guest] : ['ต่างธรรมเนียมกัน', WEST.has(by) !== WEST.has(target) ? -10 : sphere(geo, co) !== sphere(geo, t) ? -5 : 0], ['ธรรมเนียมการทูต', Math.round(bonus(co, 'dip'))], ['เขาติดศึกอยู่', !busy ? 0 : ask === 'alliance' || ask === 'pact' ? 10 : ask === 'access' || ask === 'vassal' ? -10 : 0],
    ['ไกลจากเมืองหลวงเขา', ask === 'submit' ? Math.round(15 * Math.min(1, km / RULES.envoyFar)) : 0], ['คนแปลกถิ่นไร้เชื้อสาย', perk.strange], ['ตัวผู้นำของเรา', Math.round(co.me?.dip || 0)], ['ตราตั้งจากจีน', co.seal > st.day ? 5 : 0], ['ถ้อยคำ', Math.max(-RULES.envoyTone, Math.min(RULES.envoyTone, Math.round(+tone || 0)))]].filter(x => x[1]);
  const need = ask === 'submit' ? (co.overlord && co.overlord !== target ? 30 : 0) : ASKS[ask][1], score = parts.reduce((n, x) => n + x[1], 0);
  return { score, need, ok: score >= need, parts, days: missionDays(st, geo, by, target), trait: tr };
}
export const missionDays = (st, geo, by, target) => st.settlements.some(x => x.prov === st.countries[by].capital && x.b.telegraph) ? 1 : Math.max(3, Math.ceil(dist(geo.seats[st.countries[by].capital], geo.seats[st.countries[target].capital]) / RULES.missionSpeed));
// letters: what other realms ask of the player (st.mail = [{ id, kind, by, day, … }]); MAIL[kind] = [title, picks, the pick taken when the letter goes unanswered]
export const MAIL = { tribute: ['ทวงส่วยครบรอบ', { pay: 'จ่ายส่วย', delay: 'ขอผ่อน จ่ายครึ่งหนึ่งก่อน', refuse: 'ปฏิเสธ เลิกส่งส่วย' }, 'refuse'], levy: ['เกณฑ์ทัพไปช่วยศึก', { troops: 'ส่งกำลังพล', gold: 'ส่งเงินแทน', excuse: 'อ้างเหตุขัดข้อง' }, 'excuse'],
  side: ['สองเจ้าเหนือหัวรบกัน ต้องเลือกข้าง', { a: 'อยู่กับฝ่ายแรก', b: 'อยู่กับฝ่ายที่สอง' }, 'none'], friend: ['ทูตขอเป็นพันธมิตร', { accept: 'รับเป็นพันธมิตร', decline: 'ปฏิเสธอย่างนุ่มนวล' }, 'decline'],
  offer: ['ทูตขอทำสัญญาการค้า', { accept: 'รับสัญญา', decline: 'ยังไม่ทำตอนนี้' }, 'decline'],
  faction: ['ก๊กเจ้าเมืองยื่นคำขาด', { yield: 'ยอมตามคำขอ', refuse: 'ปฏิเสธ เตรียมรบ' }, 'refuse'], threat: ['ขู่ให้สวามิภักดิ์', { submit: 'ยอมขึ้นกับเขา', fight: 'ไม่ยอม จะสู้' }, 'fight'], treaty: ['ขอเปิดการค้าเสรี', { sign: 'ลงนามในสัญญา', refuse: 'ไม่ลงนาม' }, 'refuse'], cession: ['คำขาดเรียกดินแดน', { give: 'ยกเมืองและจ่ายค่าปรับ', fight: 'ไม่ยอม จะสู้' }, 'fight'], factory: ['พ่อค้าตะวันตกขอตั้งสถานีการค้า', { allow: 'ให้ตั้ง รับค่าเช่าและภาษี', guns: 'ให้ตั้ง แลกปืนและช่าง', refuse: 'ไม่ให้ตั้ง' }, 'refuse'],
  runaway: ['ขอคนหนีคืน', { back: 'ส่งคนคืน', pay: 'จ่ายค่าตัวแทน', refuse: 'ปฏิเสธ' }, 'refuse'], refuge: ['คนหนีภัยมาขอพึ่ง', { accept: 'รับไว้', decline: 'ไม่รับ' }, 'decline'] };
const chinaWay = (st, geo, by, target) => { const no = reason => ({ ok: false, reason }), gz = geo.seats.findIndex(x => x.id === 'guangzhou'), co = st.countries[by]; if (gz < 0 || st.provinces[gz].controller !== target) return no('ทูตบรรณาการต้องส่งไปหาผู้ครองกวางโจว');
  if (co.ships < RULES.chinaShips) return no(`ต้องมีเรือ ${RULES.chinaShips} ลำ`); return st.provinces.some((p, i) => p.controller === by && geo.seats[i].coast && seaWay(geo, i, gz)) ? { ok: true } : no('ไม่มีทางเรือจากเมืองท่าของเราไปกวางโจว'); };
export const post = (st, ev, m) => { if ((st.mail ??= []).some(x => x.kind === m.kind && x.by === m.by)) return; st.mail.push({ id: st.nextId++, day: st.day, ...m }); ev.push({ t: 'mail', kind: m.kind, by: m.by, target: st.player }); };
const ally = (st, a, b) => { (st.countries[a].allies ??= []).push(b); (st.countries[b].allies ??= []).push(a); like(st, a, b, 20); };
const revolt = (st, me, L, why) => { const co = st.countries[me]; if (co.overlord === L) { delete co.overlord; co.tie = { to: L, k: 'defied', due: st.day + RULES.envoyDays, rebel: true }; } if (co.lord2 === L) delete co.lord2; delete co.trib?.[L]; like(st, me, L, -30); honor(co, -10); return `${st.countries[L].name}ถือว่าเรา${why} เสียชื่อเรื่องรักษาคำ`; };
// would an AI realm (who) agree to what `from` asks? the reason is shown to the player when it says no
export function accepts(st, who, from, kind, n = 0) {
  const r = blocMight(st, from) / Math.max(1, blocMight(st, who)), o = opinion(st, who, from), sc = warScore(st, who, from), name = st.countries[who].name;
  const yes = { ok: true }, no = why => ({ ok: false, reason: `${name}ปฏิเสธ: ${why} (กำลังเรา:เขา ${r > 99 ? '99+' : r.toFixed(2)} · ความสัมพันธ์ ${o})` });
  if (kind === 'peace') return offerFrom(st, who, from) || o >= 30 || (sc <= 0 && r >= .5) ? yes : no(sc > 0 ? `เขากำลังได้เปรียบ ยึดของเราได้ ${sc} จังหวัด` : `เขาแข็งกว่ามาก จะยอมเมื่อความสัมพันธ์ถึง 30 (ตอนนี้ ${o}) หรือกำลังเราถึงครึ่งหนึ่งของเขา หรือเรายอมเป็นประเทศราช (submit)`);
  if (kind === 'annex') return sc < 0 && r >= 1 ? yes : no('ยังไม่แพ้ขนาดยอมยกดินแดนให้');
  const common = Object.keys(st.countries).some(x => atWar(st, who, x) && atWar(st, from, x));
  if (kind === 'access') return o >= 10 || common ? yes : no('ยังไม่ไว้ใจพอให้ทัพผ่าน (ต้องการความสัมพันธ์ 10 หรือมีศัตรูร่วมกัน)');
  if (kind === 'cede') return n <= -sc ? yes : no(`ยอมยกให้ไม่เกิน ${Math.max(0, -sc)} เมือง (เมืองเขาที่เรายึดได้ หักเมืองเราที่เขายึดไว้)`);
  if (kind === 'alliance') return o >= 25 || common && r >= .3 ? yes : no('ยังไม่สนิทพอ (ต้องการความสัมพันธ์ 25 หรือมีศัตรูร่วมกัน)');
  if (kind === 'vassal') return (r >= 3 && o >= -10) || (atWar(st, who, from) && sc <= -2 && r >= 1.5) ? yes : no('ยังไม่ยอมก้มหัวให้ ต้องแข็งกว่า 3 เท่าและความสัมพันธ์ไม่ต่ำกว่า -10 หรือชนะสงครามจนยึดได้ 2 จังหวัด');
  return yes;
}
// map colour: fill by controller, stripe by owner when occupied
// the player's settlement grows camp > village > town > realm (hero.js setStage keeps co.rank; a realm and every other country has none). A camp or village shows no colour of its own: the land still looks like its first owner's (co.host)
export const small = co => co?.rank === 'camp' || co?.rank === 'village';
export const faceOf = (st, id) => small(st.countries[id]) ? st.countries[st.countries[id].host] ? st.countries[id].host : null : id;
export const mapColor = (st, i) => { const p = st.provinces[i], c = st.countries[faceOf(st, p.controller)]?.color ?? null, o = st.countries[faceOf(st, p.owner)]?.color ?? null; return { fill: c, stripe: o !== c ? o : null }; };
export const pathDays = (geo, a, path) => Math.ceil(path.reduce((s, v, i) => { const u = i ? path[i - 1] : a.prov; return s + edge(geo, u, v)[1] / (byLand(geo, u, v) ? marchSpeed(a) * roadK(geo, u, v) : RULES.armySpeed); }, 0));
// retreat to the nearest province we control with no enemy army in it; false = nowhere to go
function fallBack(st, geo, a) {
  const safe = i => i !== a.prov && st.provinces[i].controller === a.owner && !st.armies.some(o => o.prov === i && atWar(st, a.owner, o.owner));
  const p = route(geo, a.prov, safe); if (!p) return false;
  a.path = p.slice(1); a.km = 0; a.retreat = true; return true;
}
// people a controller taxes and drafts: rural pop + settlements (markets raise tax, barracks raise manpower)
function popBy(st) {
  const o = {}, add = (id, k, v) => { if (id) { const r = o[id] ??= { pop: 0, tax: 0, mp: 0 }; r[k] += v; } };
  for (const p of st.provinces) for (const k of ['pop', 'tax', 'mp']) add(p.controller, k, p.pop);
  for (const s of st.settlements) { const id = st.provinces[s.prov].controller; add(id, 'pop', s.pop); add(id, 'tax', s.pop * (1 + BUILDINGS.market.tax * (s.b.market || 0))); add(id, 'mp', s.pop * (1 + BUILDINGS.barracks.manpower * (s.b.barracks || 0))); }
  return o;
}
const tooClose = (st, lon, lat) => st.settlements.some(s => dist(s, { lon, lat }) < RULES.spacingKm) || st.queue.some(q => q.kind === 'found' && dist(q, { lon, lat }) < RULES.spacingKm);

// ---------- commands: the only way anything outside the daily rules changes the world ----------
export function command(st, geo, c) {
  const no = reason => ({ ok: false, reason }); geo.prov = st.provinces; if (RM.ORDERS.has(c.type)) return RM.order(st, geo, c);
  switch (c.type) {
    case 'move': { // { army, to: province index }
      const a = st.armies.find(x => x.id === c.army); if (!a) return no('ไม่พบกองทัพ');
      if (c.by && a.owner !== c.by) return no('ไม่ใช่กองทัพของฝ่ายนี้');
      if (a.retreat) return no('กองทัพกำลังถอย'); if (a.owner === st.player && a.goal == null && !provIn(geo, c.to) && provIn(geo, a.prov)) return no(FAR);
      if (engaged(st, a)) return no('กำลังรบอยู่ ต้องสั่งถอย (retreat)');
      if (!(c.to >= 0 && c.to < geo.seats.length)) return no('ไม่พบจังหวัดปลายทาง');
      const pass = a.goal != null ? null : i => canPass(st, a.owner, i); // ponytail: scripted campaigns march where history went
      let p = route(geo, a.prov, c.to, false, pass);
      // no land route: sail, if the realm has ships enough for the whole army; a closed border says whose access we need
      if (!p) { const need = Math.ceil(armyMen(a) / RULES.shipMen), sail = st.countries[a.owner].ships >= need; p = sail && route(geo, a.prov, c.to, true, pass);
        if (!p) { const q = pass && route(geo, a.prov, c.to, sail), shut = q ? [...new Set(q.filter(i => !pass(i)).map(i => st.provinces[i].controller))] : [];
          return no(shut.length ? `ต้องขอสิทธิ์ผ่านแดนจาก ${shut.map(x => st.countries[x].name).join(', ')} ก่อน (access)` : sail ? 'ไปไม่ถึงทั้งทางบกและทางทะเล' : `ไม่มีเส้นทางบก ต้องใช้เรือ ${need} ลำ`); } }
      if (c.own) { delete a.front; a.manual = st.day + pathDays(geo, a, p.slice(1)) + 30; } a.path = p.length > 1 ? p.slice(1) : null; a.km = 0; const ferry = p.slice(1).reduce((n, to, i) => n + (geo.adj[p[i]].find(e => e[0] === to)?.[2] || 0), 0); return { ok: true, days: pathDays(geo, a, p.slice(1)), ...(ferry ? { ferry } : {}) };
    }
    case 'retreat': { // { army, by } leave a battle toward the nearest safe province of ours; can't be caught on the way
      const a = st.armies.find(x => x.id === c.army); if (!a) return no('ไม่พบกองทัพ');
      if (c.by && a.owner !== c.by) return no('ไม่ใช่กองทัพของฝ่ายนี้');
      if (!engaged(st, a)) return no('ไม่ได้อยู่ในการรบ');
      return fallBack(st, geo, a) ? { ok: true, days: pathDays(geo, a, a.path) } : no('ไม่มีที่ให้ถอย');
    }
    case 'declare': { // { by, target } the target's allies, overlord and vassals join it; our vassals join us. Declaring on our overlord is a war of independence
      const co = st.countries[c.by]; if (!co || !st.countries[c.target] || c.by === c.target) return no('ไม่พบฝ่ายคู่สงคราม');
      if (atWar(st, c.by, c.target)) return no('อยู่ในสงครามกันอยู่แล้ว');
      if (co.rank && co.overlord !== c.target) return no('ยังไม่เป็นอาณาจักร ประกาศศึกกับแคว้นอื่นไม่ได้ (แข็งเมืองต่อเจ้าเหนือหัวได้)');
      const vow = co.overlord !== c.target; if (vow && allies(st, c.by).includes(c.target)) return no('เป็นพันธมิตร/ประเทศราชกันอยู่ ต้องยกเลิก (break) ก่อน');
      const shame = RM.warShame(st, geo, c.by, c.target); if (!vow) delete co.overlord;
      const join = (a, b) => { if (a !== b && !st.countries[a].rank && !atWar(st, a, b) && !allies(st, a).includes(b)) st.wars.push([a, b, st.day]); };
      const broke = !!truce(st, c.by, c.target); if (co.pledge?.[c.target]) { honor(co, -PLEDGE[co.pledge[c.target]][3]); delete co.pledge[c.target]; } if (co.pacts) co.pacts = co.pacts.filter(x => x !== c.target); if (broke) { honor(co, -10); st.truces = st.truces.filter(t => !(t.includes(c.by) && t.includes(c.target))); for (const x of Object.keys(st.countries)) if (x !== c.by) like(st, x, c.by, -30); }
      for (const [h, g] of [[c.by, c.target], [c.target, c.by]]) if (st.countries[h].access) st.countries[h].access = st.countries[h].access.filter(x => x !== g);
      (st.wars ??= []).push([c.by, c.target, st.day]); like(st, c.by, c.target, -50);
      for (const x of allies(st, c.target)) { join(x, c.by); like(st, c.by, x, -20); }
      for (const x of Object.keys(st.countries)) if (st.countries[x].overlord === c.by && !st.countries[x].passive) join(x, c.target);
      return { ok: true, joined: allies(st, c.target), broke, ...(shame ? { note: 'ศึกนี้ไม่มีเหตุ เกียรติลด 8 เจ้าเมืองและเพื่อนบ้านไม่พอใจ' } : {}) };
    }
    case 'alliance': case 'vassal': case 'submit': { // { by, target } ask for an alliance / make target our vassal / become target's vassal; the player needs the AI's yes
      const co = st.countries[c.by], t = st.countries[c.target]; if (!co || !t || c.by === c.target) return no('ไม่พบอีกฝ่าย');
      if (c.type === 'alliance' && (atWar(st, c.by, c.target) || allies(st, c.by).includes(c.target))) return no('อยู่ในสงคราม หรือเป็นพันธมิตรกันอยู่แล้ว');
      const [lord, sub] = c.type === 'vassal' ? [c.by, c.target] : [c.target, c.by];
      if (c.type !== 'alliance' && (st.countries[lord].overlord === sub || st.countries[sub].overlord)) return no(st.countries[sub].overlord ? 'ฝ่ายนั้นเป็นประเทศราชของคนอื่นอยู่แล้ว' : 'กลับข้างกันไม่ได้');
      const kind = c.type, ask = c.by === st.player ? accepts(st, c.target, c.by, kind) : { ok: true }; if (!ask.ok) return ask;
      const pair = [c.by, c.target]; st.wars = (st.wars || []).filter(w => !(pair.includes(w[0]) && pair.includes(w[1])));
      for (const p of st.provinces) if (pair.includes(p.owner) && pair.includes(p.controller)) { p.controller = p.owner; delete p.siege; }
      if (c.type === 'alliance') { (co.allies ??= []).push(c.target); (t.allies ??= []).push(c.by); like(st, c.by, c.target, 20); }
      else { st.countries[sub].overlord = lord; st.countries[sub].allies = (st.countries[sub].allies || []).filter(x => x !== lord); st.countries[lord].allies = (st.countries[lord].allies || []).filter(x => x !== sub); like(st, lord, sub, 10); }
      return { ok: true };
    }
    case 'break': { // { by, target } end an alliance, or release a vassal; a vassal breaks free only by war
      const co = st.countries[c.by], t = st.countries[c.target]; if (!co || !t) return no('ไม่พบอีกฝ่าย');
      if (co.allies?.includes(c.target)) { co.allies = co.allies.filter(x => x !== c.target); t.allies = (t.allies || []).filter(x => x !== c.by); like(st, c.by, c.target, -20); return { ok: true }; }
      if (t.overlord === c.by) { delete t.overlord; return { ok: true }; }
      if (co.access?.includes(c.target) || t.access?.includes(c.by)) { co.access = (co.access || []).filter(x => x !== c.target); t.access = (t.access || []).filter(x => x !== c.by); return { ok: true }; } // either side ends a passage deal
      return no(co.overlord === c.target ? 'ประเทศราชจะเป็นอิสระได้ด้วยสงครามเท่านั้น (declare)' : 'ไม่ได้เป็นพันธมิตรกัน');
    }
    case 'access': { // { by, target, give? } ask the target to let our armies cross its land; give: true opens our land to the target's armies
      const [host, guest] = c.give ? [c.by, c.target] : [c.target, c.by], h = st.countries[host]; if (!h || !st.countries[guest] || host === guest) return no('ไม่พบอีกฝ่าย');
      if (atWar(st, host, guest)) return no('อยู่ในสงครามกัน'); if (h.access?.includes(guest)) return no('มีสิทธิ์ผ่านแดนอยู่แล้ว');
      if (!c.give && c.by === st.player) { const ask = accepts(st, host, guest, 'access'); if (!ask.ok) return ask; }
      (h.access ??= []).push(guest); like(st, host, guest, 5); return { ok: true };
    }
    case 'quarantine': { // { by, prov, open? } close a town's gates against disease (no trade, tax ×closedTax), or open them again
      const p = st.provinces[c.prov]; if (!p || p.controller !== c.by) return no('ปิด/เปิดได้เฉพาะเมืองที่เราควบคุม');
      if (c.open) delete p.closed; else p.closed = true; return { ok: true };
    }
    case 'lore': { // { by } physicians study how disease spreads: needed before a strain can be cultivated
      const co = st.countries[c.by]; if (c.by !== st.player) return no('ปฏิบัติการนี้เป็นของผู้เล่นเท่านั้น'); if (co.lore) return no('มีตำราโรคแล้ว');
      if (st.queue.some(q => q.kind === 'lore' && q.by === c.by)) return no('กำลังศึกษาอยู่'); if (co.treasury < RULES.loreCost) return no(`เงินไม่พอ (ต้องใช้ ${RULES.loreCost})`);
      co.treasury -= RULES.loreCost; st.queue.push({ kind: 'lore', by: c.by, start: st.day, due: st.day + RULES.loreDays }); return { ok: true, days: RULES.loreDays, cost: RULES.loreCost };
    }
    case 'strain': { // { by, prov } cultivate a strain from our own town that is sick or recovered within strainDays; it may leak into the town
      const co = st.countries[c.by], p = st.provinces[c.prov]; if (c.by !== st.player) return no('ปฏิบัติการนี้เป็นของผู้เล่นเท่านั้น'); if (!co.lore) return no('ยังไม่มีความรู้ ต้องศึกษาตำราโรค (lore) ก่อน');
      if (!p || p.controller !== c.by) return no('ต้องเป็นเมืองของเรา'); if (!st.sick?.[c.prov] && !(st.immune?.[c.prov] > st.day + RULES.immuneDays - RULES.strainDays)) return no('เมืองนี้ไม่มีเชื้อ ต้องเป็นเมืองที่กำลังมีโรคหรือเพิ่งหายไม่เกิน 2 ปี');
      if (co.treasury < RULES.strainCost) return no(`เงินไม่พอ (ต้องใช้ ${RULES.strainCost})`); co.treasury -= RULES.strainCost; co.strain = (co.strain || 0) + 1;
      const leak = rnd(st) < RULES.strainLeak && outbreak(st, c.prov, null, RULES.sickMonths, true);
      return { ok: true, cost: RULES.strainCost, leak, note: leak ? 'เพาะเชื้อได้ แต่เชื้อรั่ว! โรคระบาดในเมืองเราเอง' : `เพาะเชื้อสำเร็จ มีเชื้อพร้อมใช้ ${co.strain} ชุด` };
    }
    case 'plague': { // { by, prov } the player's covert plot: needs a cultivated strain; an outbreak in an enemy town next to our land or under our siege; may fail, may be found out
      const co = st.countries[c.by], p = st.provinces[c.prov]; if (c.by !== st.player) return no('ปฏิบัติการนี้เป็นของผู้เล่นเท่านั้น'); if (!co?.strain) return no('ยังไม่มีเชื้อ ต้องศึกษาตำราโรค (lore) แล้วเพาะเชื้อจากเมืองเราที่มีโรค (strain) ก่อน');
      if (!co || !p || !p.controller || p.controller === c.by) return no('ต้องเป็นเมืองของฝ่ายอื่น');
      if (p.siege?.by !== c.by && !geo.adj[c.prov].some(([j]) => st.provinces[j].controller === c.by)) return no('คนของเราเข้าไม่ถึง ต้องเป็นเมืองติดแดนเรา หรือเมืองที่ทัพเราล้อมอยู่');
      if (co.treasury < RULES.plotCost) return no(`เงินไม่พอ (ต้องใช้ ${RULES.plotCost})`); co.treasury -= RULES.plotCost; co.strain--;
      const victim = p.controller, sick = rnd(st) < RULES.plotWorks && outbreak(st, c.prov, null), caught = rnd(st) < RULES.plotCaught;
      if (caught) { for (const x of Object.keys(st.countries)) if (x !== c.by) like(st, x, c.by, -50); if (!atWar(st, victim, c.by) && st.countries[victim].overlord !== c.by) command(st, geo, { type: 'declare', by: victim, target: c.by }); }
      return { ok: true, cost: RULES.plotCost, sick, caught, note: (sick ? 'โรคเริ่มระบาดแล้ว' : 'ไม่สำเร็จ โรคไม่ติด') + (caught ? ` · ถูกจับได้! ทุกประเทศเกลียดเรา ${st.countries[victim].name}ประกาศสงคราม` : ' · ไม่มีใครรู้') };
    }
    case 'mission': { // { by, target, ask, gift?, pledge?, tone? } an embassy sets out from our capital; the realm weighs the ask on the day it arrives (missionScore), so the points can move while it travels
      const co = st.countries[c.by], t = st.countries[c.target], A = ASKS[c.ask], gift = Math.max(0, Math.round(+c.gift || 0)), P = c.pledge ? PLEDGE[c.pledge] : null; if (!co || !t || !A || c.by === c.target || c.pledge && !P) return no('คำสั่งส่งทูตไม่ครบ (target, ask: ' + Object.keys(ASKS).join('|') + ')'); if (small(co)) return no('แคว้นอื่นยังไม่รับทูตจากหมู่บ้าน ต้องเป็นเมืองก่อน');
      if (atWar(st, c.by, c.target)) return no('กำลังรบกันอยู่ ใช้ peace เพื่อสงบศึก'); if (c.by === st.player && !st.provinces.some((p, i) => (p.owner === c.target || p.controller === c.target) && provIn(geo, i))) return no('อาณาจักรนั้นไม่มีแผ่นดินในโลกที่เรารู้จัก ทูตไปไม่ถึง (รอให้เขามาหาเรา)'); if (st.queue.some(q => q.kind === 'mission' && q.by === c.by && q.target === c.target)) return no('คณะทูตชุดก่อนยังเดินทางอยู่');
      const known = co.known?.includes(c.target) || allies(st, c.by).includes(c.target) || co.tie?.to === c.target; if (A[2] && !known) return no('ยังไม่รู้จักกัน ส่งสาส์นทำความรู้จัก (greet) ก่อน');
      if (!known && gift < RULES.missionGift) return no(`คณะทูตครั้งแรกต้องมีของกำนัลอย่างน้อย ${RULES.missionGift}฿`);
      if (c.ask === 'greet' && known || c.ask === 'pact' && co.pacts?.includes(c.target) || c.ask === 'alliance' && allies(st, c.by).includes(c.target) || c.ask === 'access' && t.access?.includes(c.by) || c.ask === 'vassal' && t.overlord || c.ask === 'submit' && [co.overlord, co.lord2].includes(c.target) || c.ask === 'submit' && co.overlord && co.lord2) return no('ขอเรื่องนี้ไม่ได้: มีอยู่แล้ว หรืออีกฝ่ายขึ้นกับผู้อื่น');
      let days = missionDays(st, geo, c.by, c.target), ships = 0; if (c.ask === 'china') { const r = chinaWay(st, geo, c.by, c.target); if (!r.ok) return r; days = RULES.chinaDays; ships = RULES.chinaShips; }
      const cost = gift + (P?.[2] || 0); if (co.treasury < cost) return no(`เงินไม่พอ (ต้องใช้ ${cost})`); co.treasury -= cost; co.ships -= ships;
      st.queue.push({ kind: 'mission', by: c.by, target: c.target, ask: c.ask, gift, pledge: c.pledge, tone: c.tone, ships, start: st.day, due: st.day + days }); const sc = missionScore(st, geo, c.by, c.target, c.ask, { gift, pledge: c.pledge, tone: c.tone });
      return { ok: true, days, cost, note: `คณะทูตออกเดินทางไป${t.name} ถึงใน ${days} วัน${c.ask === 'china' ? ` พร้อมเรือ ${ships} ลำ` : ` · ตอนนี้ได้ ${sc.score} คะแนน ต้องได้ ${sc.need}`}` };
    }
    case 'reply': { // { by, id | kind, pick } the player's answer to a letter
      const co = st.countries[c.by], m = (st.mail || []).find(x => x.id === c.id || c.id == null && x.kind === c.kind), M = m && MAIL[m.kind]; if (c.by !== st.player || !m) return no('ไม่มีสาส์นนี้รอคำตอบ');
      if (!M[1][c.pick] && c.pick !== M[2]) return no('ตอบได้: ' + Object.entries(M[1]).map(([k, v]) => `${k} (${v})`).join(' · ')); const L = m.by, lord = st.countries[L], done = note => { st.mail = st.mail.filter(x => x !== m); return { ok: true, note }; };
      if (m.kind === 'faction') return done(RM.answerFaction(st, geo, m, c.pick === 'yield')); if (!lord && m.kind !== 'refuge') return done('ฝ่ายที่ส่งสาส์นไม่อยู่แล้ว');
      if (m.kind === 'tribute') { const T = (co.trib ??= {})[L] ??= { owed: 0 }, gold = Math.max(1, Math.round(T.owed));
        if (c.pick === 'refuse') return done(revolt(st, c.by, L, 'แข็งเมือง ไม่ส่งส่วย')); const pay = c.pick === 'delay' ? Math.ceil(gold / 2) : gold; if (c.pick === 'delay' && T.late) return no('ผ่อนไปแล้วหนึ่งครั้ง รอบนี้ต้องจ่ายเต็มหรือปฏิเสธ'); if (co.treasury < pay) return no(`เงินไม่พอ (ต้องใช้ ${pay}) ขอผ่อนหรือหาเงินก่อนครบกำหนด`);
        co.treasury -= pay; lord.treasury += pay; T.owed -= pay; if (c.pick === 'delay') { T.late = true; T.due = st.day + 360; like(st, c.by, L, -5); return done(`จ่ายไป ${pay}฿ ที่เหลือต้องส่งภายในหนึ่งปี`); }
        delete T.late; co.paid = (co.paid || 0) + 1; T.due = st.day + RULES.tributeDays; like(st, c.by, L, 5); honor(co, 1); return done(`ส่งส่วย ${pay}฿ ครบรอบ ${lord.name}พอใจ รอบหน้าอีก ${RULES.tributeDays / 360} ปี`); }
      if (m.kind === 'levy') { if (c.pick === 'troops') { const n = Math.round(co.manpower * RULES.levyShare); if (n < (co.rank ? 30 : 100)) return no('กำลังพลสำรองน้อยเกินไป ส่งเงินแทนหรืออ้างเหตุขัดข้อง'); co.manpower -= n; co.helped = (co.helped || 0) + 1; lord.manpower += n; like(st, c.by, L, 10); honor(co, 1); return done(`ส่งกำลังพล ${n} นายไปช่วย${lord.name}`); }
        if (c.pick === 'gold') { const g = Math.max(5, Math.round((co.trib?.[L]?.month || 1) * RULES.levyGold)); if (co.treasury < g) return no(`เงินไม่พอ (ต้องใช้ ${g})`); co.treasury -= g; lord.treasury += g; like(st, c.by, L, 3); return done(`ส่งเงิน ${g}฿ แทนกำลังพล`); }
        co.shirk = (co.shirk || 0) + 1; like(st, c.by, L, -15); return done(co.shirk >= 2 ? revolt(st, c.by, L, 'กบฏ เพราะเลี่ยงเกณฑ์ทัพสองครั้ง') : `${lord.name}ไม่พอใจ เลี่ยงอีกครั้งจะถือว่ากบฏ`); }
      if (m.kind === 'side') { const keep = c.pick === 'a' ? m.by : c.pick === 'b' ? m.b : null, drop = [m.by, m.b].filter(x => x !== keep); for (const x of drop) if (st.countries[x]) { like(st, c.by, x, -40); delete co.trib?.[x]; } delete co.lord2; if (keep) co.overlord = keep; else { delete co.overlord; honor(co, -5); } if (keep) for (const x of drop) if (st.countries[x] && !atWar(st, c.by, x)) st.wars.push([c.by, x, st.day]);
        return done(keep ? `เราอยู่กับ${st.countries[keep].name} อีกฝ่ายนับเราเป็นศัตรู` : 'เราไม่เลือกข้าง สองฝ่ายเลิกคุ้มครองเรา'); }
      if (m.kind === 'friend') { if (c.pick !== 'accept') { like(st, c.by, L, -2); return done(`${lord.name}รับทราบ และไปหามิตรรายอื่น`); } if (atWar(st, c.by, L) || allies(st, c.by).includes(L)) return done('ข้อเสนอนี้ใช้ไม่ได้แล้ว'); ally(st, c.by, L); (co.known ??= []).push(L); return done(`เป็นพันธมิตรกับ${lord.name}แล้ว เขาช่วยเมื่อเราถูกตี และเราต้องไปช่วยเขา`); }
      if (m.kind === 'offer') { if (c.pick !== 'accept') { like(st, c.by, L, -1); return done(`${lord.name}รับทราบ ทูตเดินทางกลับ`); } if (atWar(st, c.by, L)) return done('ข้อเสนอนี้ใช้ไม่ได้แล้ว'); for (const k of ['known', 'pacts']) if (!(co[k] ??= []).includes(L)) co[k].push(L); like(st, c.by, L, 10); return done(`ทำสัญญาการค้ากับ${lord.name}แล้ว เปิดเส้นทางเรือและคาราวานได้เต็มราคา`); }
      if (m.kind === 'treaty') { if (c.pick === 'sign') { signTreaty(st, L, c.by); return done(`ลงนามกับ${lord.name}แล้ว รายได้ค้าขายเพิ่ม ${Math.round(RULES.treatyTrade * 100)}% ภาษีลด ${Math.round(RULES.treatyTax * 100)}% และเขาจะไม่ยกทัพมาตราบที่สัญญายังอยู่`); }
        co.snub = L; like(st, c.by, L, -15); return done(`${lord.name}ถือว่าเราปิดประตูใส่เขา คราวหน้าอาจมาพร้อมเรือปืน`); }
      if (m.kind === 'cession' && c.pick === 'give') { const p = st.provinces[m.prov], g = Math.round(Math.max(0, Math.min(co.treasury, m.gold))); if (atWar(st, c.by, L) || p?.owner !== c.by || p.controller !== c.by || m.prov === co.capital) return done('คำขาดนี้ตกไป');
        p.owner = p.controller = L; p.taken = c.by; delete p.siege; co.treasury -= g; lord.treasury += g; st.truces = [...(st.truces || []), [L, c.by, st.day + RULES.truceDays]]; like(st, c.by, L, 5); honor(co, -5); return done(`ยกเมืองให้${lord.name} และจ่ายค่าปรับ ${g}฿ เขาสัญญาว่าจะสงบศึก ${Math.round(RULES.truceDays / 360)} ปี`); }
      if (m.kind === 'threat' || m.kind === 'cession') { if (c.pick === 'submit') { const r = co.overlord ? { ok: false } : command(st, geo, { type: 'submit', by: c.by, target: L }); if (!r.ok) return done('เรามีผู้คุ้มครองแล้ว คำขู่นี้ตกไป'); co.tie = { to: L, k: 'vassal' }; if (COLONY[lord.cul]) co.tribute = COLONY[lord.cul].tribute; return done(`เรายอมขึ้นกับ${lord.name}`); }
        if (co.overlord || truce(st, c.by, L)) return done('เรามีผู้คุ้มครองแล้ว เขาไม่กล้ายกมา'); const r = command(st, geo, { type: 'declare', by: L, target: c.by }), n = r.ok && m.men; if (n && st.provinces[m.shore]) st.armies.push({ id: st.nextId++, owner: L, prov: m.shore, units: { [m.unit]: n }, morale: 1, path: null, km: 0 }); return done(r.ok ? `${lord.name}ประกาศสงครามกับเรา${n ? ` กองเรือของเขาส่งทหาร ${n.toLocaleString()} นายขึ้นบก` : ''}` : `${lord.name}ยังไม่ยกมา`); }
      if (m.kind === 'factory') { if (c.pick === 'refuse') { like(st, c.by, L, -5); return done(`${lord.name}ไปตั้งสถานีที่เมืองท่าอื่น`); } co.factory = { by: L, prov: m.prov, k: c.pick }; (co.pacts ??= []).includes(L) || co.pacts.push(L); (co.known ??= []).includes(L) || co.known.push(L); like(st, c.by, L, c.pick === 'guns' ? 10 : 15);
        if (c.pick === 'guns') { const up = co.tech.land < lord.tech.land; if (up) co.tech.land++; co.guns = true; return done(`${lord.name}ตั้งสถานีการค้า ส่งปืนและช่างมาให้${up ? ` เทคของเราขึ้นเป็น ${co.tech.land}` : ''} ทหารปืนถูกลง ${Math.round(RULES.gunsDiscount * 100)}%`); }
        return done(`${lord.name}ตั้งสถานีการค้า จ่ายค่าเช่าและภาษีเดือนละ ${RULES.factoryGold}฿`); }
      if (m.kind === 'runaway') { const town = st.settlements.find(x => x.id === m.town), src = st.settlements.find(x => x.prov === m.prov);
        if (c.pick === 'back') { const n = Math.min(m.n, Math.max(0, (town?.pop || 0) - 100)); if (town) town.pop -= n; if (src) src.pop += n; like(st, c.by, L, 5); return done(`ส่งคน ${n} คนกลับ${lord.name}`); }
        if (c.pick === 'pay') { const g = Math.max(1, Math.round(m.n * RULES.runawayGold)); if (co.treasury < g) return no(`เงินไม่พอ (ต้องใช้ ${g})`); co.treasury -= g; lord.treasury += g; return done(`จ่ายค่าตัว ${g}฿ คนอยู่กับเราต่อ`); }
        like(st, c.by, L, -15); return done(`${lord.name}ไม่พอใจที่เราไม่คืนไพร่`); }
      if (m.kind === 'refuge') { const town = st.settlements.find(x => x.id === m.town), src = st.settlements.find(x => x.id === m.src); if (c.pick !== 'accept' || !town || !src) return done('คนกลุ่มนั้นเดินทางต่อไปที่อื่น'); const n = Math.min(m.n, Math.max(0, src.pop - 100)); src.pop -= n; town.pop += n; return done(`รับคน ${n} คนจาก${src.name}เข้า${town.name}`); }
      return done('');
    }
    case 'answer': { // { by, pick: submit | rent | free | leave, tone? } the player's answer to the lord of the land (the envoy waiting, or the lord we already deal with)
      const co = st.countries[c.by], L = st.envoy?.by || co?.tie?.to, lord = st.countries[L]; if (c.by !== st.player || !lord) return no('ยังไม่มีข้าหลวงมาถาม และไม่มีเจ้าแผ่นดินที่เราต้องตอบ');
      if (!ENVOY[c.pick]) return no('ตอบได้สี่ทาง: submit (ยอมขึ้น) · rent (ขอเช่าที่) · free (อ้างอิสระ) · leave (ย้ายออก)'); if (atWar(st, c.by, L)) return no('กำลังรบกันอยู่ ต้องสงบศึกก่อน');
      const sc = envoyScore(st, geo, L, c.pick, c.tone), why = `(${sc.parts.map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(' · ')} = ${sc.score} ต้องได้ ${sc.need})`;
      if (c.pick === 'submit') { const r = command(st, geo, { type: 'submit', by: c.by, target: L }); if (!r.ok) return r; co.tie = { to: L, k: 'vassal' }; delete st.envoy; return { ok: true, tie: 'vassal', note: `${lord.name}รับเราเป็นเมืองขึ้น ส่งส่วย ${Math.round(RULES.vassalTax * 100)}% ของภาษี เขาจะช่วยรบเมื่อเราถูกตี และเรียกเราเมื่อเขารบ` }; }
      if (c.pick === 'leave') { co.tie = { to: L, k: 'leaving', due: st.day + RULES.envoyDays }; delete st.envoy; return { ok: true, tie: 'leaving', note: `${lord.name}ให้เวลา ${RULES.envoyDays} วัน ย้ายค่ายออกให้พ้น ${RULES.envoyKm} กม. จากแดนเขา` }; }
      if (!sc.ok && c.pick === 'rent') { like(st, c.by, L, -5); return no(`${lord.name}ไม่ให้เช่า ${why} ข้าหลวงยังรอคำตอบอื่น`); }
      if (!sc.ok) { like(st, c.by, L, -30); co.tie = { to: L, k: 'defied', due: st.day + RULES.envoyGrace }; delete st.envoy; return { ok: true, tie: 'defied', note: `${lord.name}ไม่รับรอง ${why} ถือว่าเราแข็งเมือง จะยกทัพมาใน ${RULES.envoyGrace} วัน ถ้ายังไม่ตกลงกันใหม่` }; }
      co.tie = { to: L, k: c.pick === 'rent' ? 'tenant' : 'free' }; delete st.envoy; if (c.pick === 'rent') like(st, c.by, L, 10);
      return { ok: true, tie: co.tie.k, note: c.pick === 'rent' ? `${lord.name}ให้เช่าที่ ${why} จ่ายค่าเช่า ${Math.round(RULES.rentTax * 100)}% ของภาษีทุกเดือน ไม่ต้องไปรบให้เขา แต่เขาก็ไม่คุ้มครองเรา` : `${lord.name}รับรองว่าเราเป็นอิสระ ${why} ไม่ต้องจ่ายอะไร และไม่มีใครคุ้มครอง` };
    }
    case 'gift': { // { by, target, gold } tribute buys goodwill
      const co = st.countries[c.by], gold = Math.round(c.gold); if (!co || !st.countries[c.target] || c.by === c.target || !(gold >= 1)) return no('คำสั่งบรรณาการไม่ครบ');
      if (co.treasury < gold) return no(`เงินไม่พอ (มี ${Math.floor(co.treasury)})`);
      co.treasury -= gold; st.countries[c.target].treasury += gold; like(st, c.by, c.target, Math.min(40, Math.round(gold / 3))); return { ok: true, cost: gold, opinion: opinion(st, c.by, c.target) };
    }
    case 'general': { // { by, army, name } appoint a general: skill 0-3 is the luck of the draw
      const co = st.countries[c.by], a = c.squad ? co?.squads?.find(q => q.id === c.squad) : st.armies.find(x => x.id === c.army); if (!co || !a) return no('ไม่พบกองทัพ');
      if (!c.squad && a.owner !== c.by) return no('ไม่ใช่กองทัพของฝ่ายนี้'); if (co.treasury < RULES.generalCost) return no(`เงินไม่พอ (ต้องใช้ ${RULES.generalCost})`);
      co.treasury -= RULES.generalCost; a.general = { name: String(c.name || 'แม่ทัพ').slice(0, 40), skill: Math.floor(rnd(st) * 4), trait: Object.keys(NATURE)[Math.floor(rnd(st) * 3)], xp: 0 }; return { ok: true, cost: RULES.generalCost, skill: a.general.skill };
    }
    case 'peace': { // { by, target, annex?, provs? } white peace hands occupied land back; annex keeps the target's land we hold, only while it holds none of ours; provs keeps just those towns. Then a 5-year truce
      const i = (st.wars || []).findIndex(w => w.includes(c.by) && w.includes(c.target));
      if (c.by === c.target || i < 0) return no('ไม่ได้อยู่ในสงครามกัน');
      const want = c.provs ? new Set([].concat(c.provs)) : null;
      if (want && [...want].some(i => st.provinces[i]?.owner !== c.target || st.provinces[i].controller !== c.by)) return no('เรียกได้เฉพาะเมืองของอีกฝ่ายที่เรายึดอยู่');
      if (c.by === st.player) { const ask = accepts(st, c.target, c.by, want ? 'cede' : c.annex ? 'annex' : 'peace', want?.size); if (!ask.ok) return ask; st.offers = (st.offers || []).filter(o => !(o.by === c.target && o.to === c.by)); }
      if (c.annex && !st.provinces.some(p => p.owner === c.target && p.controller === c.by)) return no('ไม่ได้ยึดดินแดนของอีกฝ่ายไว้');
      if (c.annex && st.provinces.some(p => p.owner === c.by && p.controller === c.target)) return no('อีกฝ่ายยังยึดดินแดนเราอยู่ ผนวกไม่ได้');
      if (c.folk) { const home = st.settlements.filter(x => x.prov === st.countries[c.by].capital).sort((a, b) => b.pop - a.pop)[0]; let n = 0; if (home) for (const t of st.settlements) { const p = st.provinces[t.prov]; if (p.owner === c.target && p.controller === c.by) { const k = Math.floor(t.pop * RULES.folk); t.pop -= k; n += k; } } if (home) home.pop += n; like(st, c.by, c.target, -10); c.moved = n; } // the old way of war: the victor carries people home
      st.wars.splice(i, 1); const pair = [c.by, c.target]; for (const a of st.armies) if (pair.includes(a.owner) && pair.includes(a.host)) delete a.host; st.truces = [...(st.truces || []).filter(t => t[2] > st.day), [c.by, c.target, st.day + RULES.truceDays]];
      for (const [k, p] of st.provinces.entries()) {
        if (want ? want.has(k) : c.annex && p.owner === c.target && p.controller === c.by) { p.owner = c.by; if (c.by === st.player && geo.seats[k].owner !== c.by) p.got = st.day; else delete p.got; }
        if (pair.includes(p.owner) && pair.includes(p.controller)) p.controller = p.owner; if (p.res != null && p.controller !== st.player) { delete p.res; delete p.hold; }
        if (p.siege && !atWar(st, p.siege.by, p.controller)) delete p.siege;
      }
      if (c.target !== st.player && !st.provinces.some(p => p.owner === c.target)) { for (const p of st.provinces) if (p.controller === c.target) { p.controller = p.owner; delete p.siege; } removeRealm(st, c.target); } // a realm that signed away its last town is gone, not a ghost
      return { ok: true };
    }
    case 'recruit': { // { by, prov, unit, men }
      const co = st.countries[c.by], u = unitOf(st, c.unit), p = st.provinces[c.prov], men = Math.round(c.men);
      if (!co || !u || !p) return no('คำสั่งเกณฑ์ไม่ครบ'); if (FUTURE[c.unit] === u) return no('ของจากอนาคต ยุคนี้สร้างเพิ่มไม่ได้');
      if (u.by && u.by !== c.by) return no('ยูนิตนี้เป็นของฝ่ายอื่น');
      if (p.controller !== c.by) return no('เกณฑ์ได้เฉพาะในจังหวัดที่เราควบคุม'); if (p.siege) return no('เมืองถูกล้อมอยู่ เกณฑ์คนไม่ได้');
      if (!(men >= 100)) return no('เกณฑ์ขั้นต่ำ 100 นาย');
      if (u.tech > co.tech.land) return no(`เทคอาวุธยังไม่ถึงระดับ ${u.tech}`);
      if (lacks(co, u.tech).length) return no(`หน่วยเทค ${u.tech} ต้องคุมแหล่ง${lacks(co, u.tech).join(' และ ')}ก่อน`);
      const { cost, from } = recruitCost(st, c.by, u, men);
      if (co.manpower < men) return no(`กำลังพลสำรองไม่พอ (มี ${co.manpower})`);
      if (co.treasury < cost) return no(`เงินไม่พอ (ต้องใช้ ${cost} มี ${Math.floor(co.treasury)})`);
      co.manpower -= men; co.treasury -= cost; if (from) co.arms[roleOf(u)] -= from;
      st.queue.push({ kind: 'recruit', by: c.by, prov: c.prov, unit: c.unit, men, start: st.day, due: st.day + Math.round(RULES.recruitDays * meOf(co, 'call')) }); return { ok: true, days: Math.round(RULES.recruitDays * meOf(co, 'call')), cost };
    }
    case 'refit': { // { by, what: 'army' | 'ships' }
      const co = st.countries[c.by], ships = c.what === 'ships'; if (!co) return no('ไม่พบฝ่าย'); if (st.queue.some(q => q.kind === 'refit' && q.by === c.by && q.what === c.what)) return no('กำลังเปลี่ยนรุ่นอยู่แล้ว รอชุดนี้เสร็จก่อน');
      const { swaps, wood, cost, draw } = refitPlan(st, c.by, c.what), hero = ships && st.hero && c.by === st.player; if (!swaps.length) return no(ships ? 'เรือเป็นรุ่นล่าสุดที่ต่อได้แล้ว' : 'ทหารใช้อาวุธรุ่นล่าสุดที่เรามีแล้ว');
      if (ships && homePort(st, geo, c.by) < 0) return no('ไม่มีท่าให้เรือเข้าอู่'); if (hero ? (co.stock?.wood || 0) < wood : co.treasury < cost) return no(hero ? `ไม้ไม่พอ (ต้องใช้ ${wood} มี ${Math.floor(co.stock?.wood || 0)})` : `เงินไม่พอ (ต้องใช้ ${cost} มี ${Math.floor(co.treasury)})`);
      if (hero) co.stock.wood -= wood; else co.treasury -= cost; for (const k in draw || {}) if (draw[k]) co.arms[k] -= draw[k]; st.queue.push({ kind: 'refit', by: c.by, what: c.what, swaps, start: st.day, due: st.day + RULES.refitDays }); return { ok: true, days: RULES.refitDays, cost: hero ? 0 : cost };
    }
    case 'lines': { // { by, focus: a kind of arms.js ROLES, or none = share by what the army lacks }
      const co = st.countries[c.by]; if (!co) return no('ไม่พบฝ่าย');
      if (c.alloc) { const a = Object.fromEntries(RK.map(k => [k, Math.max(0, Math.round(+c.alloc[k] || 0))])), N = worksOf(st, c.by); if (RK.some(k => a[k] && !lineUnit(co, k))) return no('ยังผลิตอาวุธแบบนี้ไม่ได้ เทคหรือแร่ไม่พอ'); if (sumOf(a) > N) return no(`โรงงานมี ${N} หลัง`); co.alloc = a; delete co.focus; return { ok: true }; }
      delete co.alloc; if (c.focus && !lineUnit(co, c.focus)) return no('ยังผลิตอาวุธแบบนี้ไม่ได้ เทคหรือแร่ไม่พอ'); if (c.focus) co.focus = c.focus; else delete co.focus; return { ok: true, note: c.focus ? `โรงงานเน้นอาวุธของ${ROLES[c.focus].name}` : 'โรงงานแบ่งสายผลิตตามที่ทัพขาด' }; }
    case 'found': { // { by, lon, lat, name? } a new village anywhere on land we own or on unowned land next to ours
      const co = st.countries[c.by], pv = geo.provAt(c.lon, c.lat), p = st.provinces[pv];
      if (!co) return no('ไม่พบฝ่าย'); if (c.by === st.player && !inRegion(+c.lon, +c.lat)) return no(FAR); if (!p) return no('ตั้งหมู่บ้านในทะเลไม่ได้');
      if (p.owner && p.owner !== c.by) return no('จังหวัดนี้เป็นของฝ่ายอื่น');
      if (!p.owner && !geo.adj[pv].some(([j]) => st.provinces[j].owner === c.by) && !(co.ships > 0 && geo.sea[pv].some(([j]) => st.provinces[j].owner === c.by))) return no('ต้องติดกับดินแดนของเรา หรือมีเรือและเมืองท่าของเราอยู่ใกล้');
      if (tooClose(st, c.lon, c.lat)) return no(`ใกล้หมู่บ้านอื่นเกิน ${RULES.spacingKm} กม.`);
      if (co.manpower < RULES.settlers) return no(`ต้องใช้ผู้บุกเบิก ${RULES.settlers} คน`);
      if (co.treasury < RULES.foundCost) return no(`เงินไม่พอ (ต้องใช้ ${RULES.foundCost})`);
      co.manpower -= RULES.settlers; co.treasury -= RULES.foundCost;
      st.queue.push({ kind: 'found', by: c.by, prov: pv, lon: c.lon, lat: c.lat, name: c.name || 'บ้าน' + NAMES[Math.floor(rnd(st) * NAMES.length)], start: st.day, due: st.day + RULES.foundDays });
      return { ok: true, days: RULES.foundDays, cost: RULES.foundCost };
    }
    case 'camp': { // { by, lon, lat } a nomad realm strikes camp: its capital (a site the player founded, st.extraSites) moves there; moveCamp() does the move on the due day
      const co = st.countries[c.by], site = co && campOf(st, geo, c.by), lon = +c.lon, lat = +c.lat; if (!co) return no('ไม่พบฝ่าย');
      if (!site) return no('เมืองหลวงนี้เป็นเมืองถาวร ย้ายไม่ได้ (ย้ายได้เฉพาะค่ายที่ผู้เล่นตั้งเอง)'); if (co.move) return no('กำลังย้ายค่ายอยู่แล้ว');
      const town = st.settlements.find(t => t.prov === co.capital && t.seat), to = Number.isFinite(lon) && Number.isFinite(lat) ? geo.provAt(lon, lat) : -1;
      if (to < 0) return no('ที่หมายต้องเป็นพิกัดบนบก'); if (c.by === st.player && !inRegion(lon, lat)) return no(FAR); if (town?.pop > RULES.campPop) return no(`คนเกิน ${RULES.campPop} แล้ว ค่ายใหญ่เกินจะย้าย`);
      if (st.provinces[co.capital].siege) return no('ค่ายถูกล้อมอยู่ ย้ายไม่ได้');
      if (geo.seats.some((x, i) => i !== co.capital && Math.hypot(x.lon - lon, x.lat - lat) < .25)) return no('ใกล้เมืองอื่นเกินไป');
      if (to !== co.capital && !route(geo, co.capital, to, co.ships > 0)) return no('ไม่มีทางไปถึง (ข้ามทะเลต้องมีเรือ)');
      const host = st.provinces[to].owner; if (host && host !== c.by && !st.countries[host]?.access?.includes(c.by)) like(st, c.by, host, -RULES.campInsult);
      const days = Math.max(5, Math.ceil(dist(geo.seats[co.capital], { lon, lat }) / RULES.campSpeed)); co.move = { lon: +lon.toFixed(3), lat: +lat.toFixed(3), due: st.day + days };
      return { ok: true, days, ...(host && host !== c.by ? { note: `ที่นั่นเป็นแดนของ${st.countries[host].name} เขาไม่พอใจที่มีคนมาตั้งค่าย` } : {}) };
    }
    case 'ships': { // { by, prov, n, hull } hull = a kind of navy.js HULLS (fast when left out); transports, built in a port we control
      const co = st.countries[c.by], n = Math.round(c.n), hull = c.hull || 'fast', H = HULLS[hull];
      if (!co || !geo.seats[c.prov] || !(n >= 1) || !H) return no('คำสั่งต่อเรือไม่ครบ'); const t = hullTech(co); if (t < H.tech) return no(`${H.name}ต้องมีเทค ${H.tech} (ตอนนี้ต่อเรือได้ถึงเทค ${t}${t < co.tech.land ? ` เพราะขาด${lacks(co, co.tech.land).join(' และ ')}` : ''})`);
      if (st.provinces[c.prov].controller !== c.by || !harbour(geo, c.prov)) return no('ต่อเรือได้เฉพาะเมืองริมทะเลหรือริมแม่น้ำใหญ่ที่เราควบคุม');
      if (st.hero && c.by === st.player) { const w = Math.ceil(n * hullCost(co, hull) * RULES.shipWood); if ((co.stock?.wood || 0) < w) return no(`ไม้ไม่พอ (ต้องใช้ ${w} มี ${Math.floor(co.stock?.wood || 0)}) โรงเลื่อยทำไม้ให้ทุกเดือน`); co.stock.wood -= w; st.queue.push({ kind: 'ships', by: c.by, n, hull: hull + t, start: st.day, due: st.day + RULES.shipDays }); return { ok: true, days: RULES.shipDays, cost: 0, note: `⛵ เริ่มต่อ${H.name} ${n} ลำ ใช้ไม้ ${w} เสร็จใน ${RULES.shipDays} วัน` }; }
      const cost = PRICE.ships(co, n * hullCost(co, hull)); if (co.treasury < cost) return no(`เงินไม่พอ (ต้องใช้ ${cost})`);
      co.treasury -= cost; st.queue.push({ kind: 'ships', by: c.by, n, hull: hull + t, start: st.day, due: st.day + RULES.shipDays }); return { ok: true, days: RULES.shipDays, cost };
    }
    // squadrons: part of the realm's fleet (co.ships still counts them) given a place on the map. { by, prov, n } raises one in our port, sail { by, squad, to } sends it, disband { by, squad } returns the ships to the pool
    // ponytail: the monthly fleet battles still use the whole pool; a squadron only hunts lairs and blockades the enemy port it lies off
    case 'squad': { const co = st.countries[c.by], n = Math.round(c.n), free = co ? freeShips(co) : 0; if (!co || !geo.seats[c.prov] || !(n >= 1)) return no('คำสั่งตั้งกองเรือไม่ครบ');
      if (st.provinces[c.prov].controller !== c.by || !harbour(geo, c.prov)) return no('ตั้งกองเรือได้เฉพาะเมืองริมทะเลหรือริมแม่น้ำใหญ่ที่เราควบคุม'); if ((co.squads || []).length >= RULES.squadMax) return no(`มีกองเรือครบ ${RULES.squadMax} กองแล้ว`);
      if (free < n) return no(`เรือว่างมี ${Math.max(0, free)} ลำ (ที่เหลือค้าขายหรืออยู่ในกองอื่น)`); const all = c.by === st.player && n === free ? crewOf(freeMix(co)) : n * RULES.crewShip; if (co.manpower < all) return no(`ลูกเรือไม่พอ (ต้องใช้ ${all} คน มีกำลังพล ${Math.floor(co.manpower)})`); const made = raise(st, c.by, c.prov, n); if (!made) return no('ลูกเรือไม่พอ'); const { id } = made; return { ok: true, squad: id, note: `⚓ ตั้งกองเรือ ${n} ลำที่${geo.seats[c.prov].name}` }; }
    case 'steward': { const co = st.countries[c.by]; if (!co) return no('ไม่พบฝ่าย'); co.steward = c.on ?? !co.steward; return { ok: true, note: co.steward ? `เสนาบดีจะสั่งสร้างสิ่งก่อสร้างให้เองทุกเดือนเมื่อคลังเกิน ${RULES.stewardMin}` : 'เสนาบดีหยุดสั่งสร้าง เรากลับมาดูแลเอง' }; }
    case 'disband': { const co = st.countries[c.by], i = (co?.squads || []).findIndex(q => q.id === c.squad); if (i < 0) return no('ไม่พบกองเรือนี้'); if (co.squads[i].due) return no('กองเรือกำลังเดินทาง รอให้ถึงก่อน'); if (co.squads[i].n0) return no('กองเรือกำลังรบอยู่'); dismiss(co, co.squads[i], c.by === st.player); return { ok: true }; }
    case 'withdraw': { const q = st.countries[c.by]?.squads?.find(q => q.id === c.squad); if (!q) return no('ไม่พบกองเรือนี้'); runHome(st, geo, c.by, q); return { ok: true, note: '⛵ กองเรือถอนตัวกลับท่า' }; }
    case 'sail': { const co = st.countries[c.by], q = (co?.squads || []).find(q => q.id === c.squad), to = geo.seats[c.to]; if (!q || !to) return no('คำสั่งแล่นเรือไม่ครบ'); if (q.due) return no('กองเรือกำลังเดินทาง รอให้ถึงก่อน');
      if (q.n0) return no('กองเรือกำลังรบอยู่'); if (!harbour(geo, c.to)) return no('ปลายทางต้องติดทะเลหรือแม่น้ำใหญ่'); if (c.to === q.at) return no('กองเรืออยู่ที่นั่นแล้ว'); if (c.by === st.player && !provIn(geo, c.to)) return no(FAR); if (co.blockade > st.day) return no('อ่าวของเราถูกปิด เรือออกไม่ได้');
      const days = sailTo(st, geo, q, c.to); if (!days) return no('ไม่มีทางเรือไปถึงที่นั่น'); delete q.guard; const l = (st.lairs || []).find(l => l.prov === c.to); return { ok: true, days, note: l ? `☠ ที่นั่นมีรังโจรสลัด ราว ${l.n} ลำ กองเรือเรา ${q.n} ลำ โอกาสชนะ ${Math.round(lairOdds(valOf(q), l.n) * 100)}%` : `⛵ กองเรือ ${q.n} ลำออกไป${to.name || 'ชายฝั่งนั้น'}` }; }
    case 'trade': { // { by, prov, to, n } trade ships sail between our port and another port; n 0 closes the route
      // ponytail: ships on a route still count as the realm's fleet (they carry armies and fight too); a separate merchant pool if that proves too generous
      const co = st.countries[c.by], n = Math.round(c.n ?? RULES.tradeCap);
      if (!co || !geo.seats[c.prov] || !geo.seats[c.to] || !(n >= 0)) return no('คำสั่งเส้นทางค้าไม่ครบ');
      const rs = co.routes ??= [], old = rs.findIndex(r => r.from === c.prov && r.to === c.to); if (n && c.by === st.player && !provIn(geo, c.to)) return no(FAR);
      if (!n) { if (old < 0) return no('ไม่มีเส้นทางค้านี้'); rs.splice(old, 1); return { ok: true }; }
      if (c.land || !geo.seats[c.prov].coast || !geo.seats[c.to].coast) { // a caravan route over land: any two towns, a road no enemy holds, and a trade pact with the other town's realm
        if (st.provinces[c.prov].controller !== c.by || c.to === c.prov || st.provinces[c.to].controller === c.by) return no('คาราวานออกจากเมืองของเรา ไปเมืองของฝ่ายอื่น'); const host = st.provinces[c.to].controller;
        if (host && atWar(st, c.by, host)) return no('ค้ากับคู่สงครามไม่ได้'); if (!pactWith(st, c.by, host)) return no(`ยังไม่มีสัญญาการค้ากับ${st.countries[host].name} ส่งคณะทูตไปขอก่อน (mission ask pact)`);
        const path = route(geo, c.prov, c.to, false, i => { const k = st.provinces[i].controller; return !k || !atWar(st, c.by, k); }); if (!path) return no('ไม่มีทางบกไปถึงเมืองนั้น');
        const m = Math.min(n, RULES.caravanCap), cost = RULES.caravanCost * Math.max(0, m - (rs[old]?.n || 0)); if (co.treasury < cost) return no(`เงินไม่พอ (ต้องใช้ ${cost})`); co.treasury -= cost;
        const way = path.map(i => [geo.seats[i].lon, geo.seats[i].lat]), r = { from: c.prov, to: c.to, n: m, land: true, path, way, km: Math.round(path.reduce((k, v, i) => k + (i ? dist(geo.seats[path[i - 1]], geo.seats[v]) : 0), 0)) };
        old < 0 ? rs.push(r) : rs[old] = r; return { ok: true, cost, gain: +(tradeGain(geo, r) * RULES.caravanRate).toFixed(1), note: `🐪 คาราวาน ${m} กอง เดินไป${geo.seats[c.to].name || 'เมืองนั้น'} ${r.km} กม. ได้ราว ${(tradeGain(geo, r) * RULES.caravanRate).toFixed(1)}฿ ต่อเดือน · เสี่ยงโจรป่า ${Math.round(banditOdds(st, c.by, r) * 100)}% ต่อเดือน (ค้างคืนในเมืองที่มีป้อมปลอดภัยกว่า และลดครึ่งเมื่อมีทัพเราประจำเมืองต้นทาง)` }; }
      if (st.provinces[c.prov].controller !== c.by || !geo.seats[c.prov].coast) return no('ต้นทางต้องเป็นเมืองท่าที่เราควบคุม');
      if (c.to === c.prov || !geo.seats[c.to].coast) return no('ปลายทางต้องเป็นเมืองท่าอีกแห่ง');
      const host = st.provinces[c.to].controller; if (host && atWar(st, c.by, host)) return no('ค้ากับคู่สงครามไม่ได้');
      const way = seaWay(geo, c.prov, c.to); if (!way) return no('ไม่มีทางเรือไปถึงเมืองนั้น (ไกลเกินไปหรือไม่ติดทะเลเดียวกัน)');
      const m = Math.min(n, RULES.tradeCap, freeShips(co, rs[old])); if (m < 1) return no('ไม่มีเรือว่าง (ต่อเรือเพิ่มก่อน)');
      const r = { from: c.prov, to: c.to, n: m, way, km: Math.round(way.reduce((k, v, i) => k + (i ? dist({ lon: way[i - 1][0], lat: way[i - 1][1] }, { lon: v[0], lat: v[1] }) : 0), 0)) };
      old < 0 ? rs.push(r) : rs[old] = r; return { ok: true, ships: m, gain: +tradeGain(geo, r).toFixed(1), note: `⚓ เรือค้า ${m} ลำ แล่นไป${geo.seats[c.to].name} ได้ราว ${tradeGain(geo, r).toFixed(1)}฿ ต่อเดือน · เสี่ยงโจรสลัด ${Math.round(pirateOdds(co, r, st, geo) * 100)}% ต่อเดือน (เรือที่ไม่ได้ออกค้าช่วยคุ้มกัน)` };
    }
    case 'project': { // { by, id, name, tech, needs?: [unit or building ids] } research a new unit type
      const co = st.countries[c.by], tech = Math.round(c.tech), needs = c.needs || [];
      if (!co || !/^[a-z][a-z0-9_]{1,23}$/.test(c.id || '') || !c.name) return no('โครงการต้องมี id (a-z) และชื่อ');
      if (unitOf(st, c.id) || st.queue.some(q => q.kind === 'project' && q.id === c.id)) return no('มียูนิต/โครงการ id นี้แล้ว');
      if (!(tech >= 2 && tech <= 10)) return no('ระดับเทค 2-10');
      if (tech > co.tech.land + 1) return no(`เทคของเรายังอยู่ระดับ ${co.tech.land} ทำได้ถึงระดับ ${co.tech.land + 1} เท่านั้น`);
      if (st.queue.some(q => q.kind === 'project' && q.by === c.by)) return no('มีโครงการกำลังทำอยู่แล้ว');
      const lack = lacks(co, tech); if (lack.length) return no(`หน่วยเทค ${tech} ต้องคุมแหล่ง${lack.join(' และ ')}ก่อน (ยึดหรือค้าขาย)`);
      const has = n => { const u = unitOf(st, n); if (u) return u.by ? u.by === c.by : u.tech <= co.tech.land; return st.settlements.some(s => s.b[n] && st.provinces[s.prov].controller === c.by); };
      const miss = needs.filter(n => !has(n)); if (miss.length) return no(`ยังขาดเงื่อนไข: ${miss.join(', ')}`);
      const ai = fast(co), fx = co.fx || {}, cost = Math.round(RULES.projectCost * (tech - 1) * (co.goods?.includes('coal') ? .7 : 1) * ai * Math.max(.4, 1 - .15 * (fx.university || 0))), days = Math.round(RULES.projectDays * (tech - 1) * ai * Math.max(.5, 1 - .1 * (fx.press || 0))); if (co.treasury < cost) return no(`เงินไม่พอ (ต้องใช้ ${cost})`);
      co.treasury -= cost; st.queue.push({ kind: 'project', by: c.by, id: c.id, name: String(c.name).slice(0, 40), tech, start: st.day, due: st.day + days }); return { ok: true, days, cost };
    }
    case 'study': { // { by, id }: the player's realm studies one branch of its tech tree (TREE)
      const why = studyBlock(st, c.by, c.id); if (why) return no(why); const co = st.countries[c.by], need = studyMats(co, c.id); for (const g in need) co.stock[g] -= need[g];
      st.queue.push({ kind: 'study', by: c.by, id: c.id, start: st.day, due: st.day + studyDays(co, c.id) }); return { ok: true, days: studyDays(co, c.id) };
    }
    case 'prospect': { // { by, prov }: send prospectors into our own hills. ponytail: one try per province, odds by terrain (TERRAIN.ore)
      const co = st.countries[c.by], p = st.provinces[c.prov]; if (!co || !p) return no('คำสั่งสำรวจไม่ครบ'); if (p.controller !== c.by) return no('สำรวจได้เฉพาะแดนที่เราคุม');
      if (p.mine || p.dug) return no(p.mine ? `เจอ${GOODS[p.mine][0]}ที่นี่แล้ว` : 'สำรวจที่นี่แล้ว ไม่เจออะไร'); if (st.queue.some(q => q.kind === 'prospect' && q.prov === c.prov)) return no('กำลังสำรวจอยู่');
      if (co.treasury < RULES.prospectCost) return no(`เงินไม่พอ (ต้องใช้ ${RULES.prospectCost})`); co.treasury -= RULES.prospectCost;
      st.queue.push({ kind: 'prospect', by: c.by, prov: c.prov, start: st.day, due: st.day + RULES.prospectDays }); return { ok: true, days: RULES.prospectDays, cost: RULES.prospectCost, odds: oreOdds(geo, c.prov) };
    }
    case 'build': { // { by, settlement, building }
      const co = st.countries[c.by], s = st.settlements.find(x => x.id === c.settlement), B = BUILDINGS[c.building];
      if (!co || !s || !B) return no('คำสั่งก่อสร้างไม่ครบ');
      if (st.provinces[s.prov].controller !== c.by) return no('สร้างได้เฉพาะในเมืองที่เราควบคุม');
      if ((s.b[c.building] || 0) >= maxLv(co, c.building)) return no(c.building === 'fort' || co.tech.land >= 10 ? 'สร้างถึงระดับสูงสุดแล้ว' : `สร้างถึงระดับสูงสุดของเทค ${co.tech.land} แล้ว (เทคสูงขึ้นจึงสร้างต่อได้)`);
      if ((B.tech || 0) > co.tech.land) return no(`${B.name}ต้องมีเทค ${B.tech} (ตอนนี้ ${co.tech.land})`); if (B.coast && !geo.seats[s.prov].coast) return no(`${B.name}สร้างได้เฉพาะเมืองท่า`);
      const lack = co.goods ? matsFor(B, (s.b[c.building] || 0) + 1).filter(g => !co.goods.includes(g)) : []; if (lack.length) return no(`ต้องมี${lack.map(g => GOODS[g][0]).join('และ')}ก่อน (คุมแหล่ง หรือซื้อผ่านเรือค้าหรือคาราวาน ดูที่เมนูทรัพยากร)`);
      if (st.queue.some(q => q.kind === 'build' && q.settlement === s.id)) return no('เมืองนี้กำลังก่อสร้างอยู่');
      const hands = c.by === st.player, cost = hands ? 0 : PRICE.build(co, s, c.building), men = hands ? PRICE.work(co, s, c.building) : 0;
      const need = hands ? PRICE.mats(co, s, c.building) : {}, have = co.stock ??= {}, short = Object.keys(need).filter(g => (have[g] || 0) < need[g]);
      if (short.length) return no(`${B.name}ระดับ ${(s.b[c.building] || 0) + 1} วัตถุดิบไม่พอ: ${short.map(g => `${STOCK[g]} ${need[g]} (มี ${Math.floor(have[g] || 0)})`).join(' ')} · ${short.map(g => getMat(st, c.by, g)).join(' · ')}`);
      if (c.building && B.hand && !hands) return no('สร้างได้เฉพาะฝ่ายผู้เล่น'); if (B.good && co.goods && !co.goods.includes(B.good)) return no(`${B.name}ต้องมี${GOODS[B.good][0]}ก่อน (คุมแหล่ง หรือซื้อผ่านเรือค้าหรือคาราวาน)`);
      if (hands ? co.manpower < men : co.treasury < cost) return no(hands ? `แรงงานไม่พอ (ต้องใช้ ${men} คน มี ${Math.floor(co.manpower)})` : `เงินไม่พอ (ต้องใช้ ${cost})`);
      const days = Math.round(B.days * fast(co) / (1 + RULES.techBuild * Math.max(0, co.tech.land - 2)) * (co.know?.rig ? .7 : 1) * meOf(co, 'build')); co.treasury -= cost; co.manpower -= men; for (const g in need) have[g] -= need[g]; if (Array.isArray(c.at)) (s.spot ??= {})[c.building] = [+c.at[0], +c.at[1]]; st.queue.push({ kind: 'build', by: c.by, settlement: s.id, building: c.building, start: st.day, due: st.day + days, ...(men ? { men } : {}) });
      return { ok: true, days, cost, men };
    }
    default: return no('ไม่รู้จักคำสั่ง');
  }
}

// ---------- where the people of the player's own realm came from (culture.js): counted by who really walked in, never chosen ----------
export const nativeOf = (st, geo, i) => peopleOf(geo.seats[i]?.owner) || peopleOf(st.hero?.town?.host) || 'siam';
function townFolk(st, geo) { const co = st.countries[st.player]; if (!co || peopleOf(st.player)) return; const all = {};
  for (const t of st.settlements) { if (st.provinces[t.prov].controller !== st.player) continue; const came = {}; for (const [i, n] of Object.entries(t.flow?.in || {})) { const k = nativeOf(st, geo, +i); came[k] = (came[k] || 0) + n; }
    for (const [k, n] of Object.entries(mingle(t, nativeOf(st, geo, t.prov), came, st.hero?.kit?.length ? CULT.turn : 0))) all[k] = (all[k] || 0) + n; }
  co.from = all; if (co.nat) return; co.cul = mainOf(all); co.culw = co.cul === 'new' ? 1 : CULT.half;
  if (co.cul === 'new' && !co.odd) { co.odd = true; for (const id in st.countries) if (id !== st.player) like(st, st.player, id, CULT.odd); } }
// ---------- one day ----------
// A day of the rules runs from 06:00 to 06:00 in two halves. dusk (18:00) ends the daylight half: armies on foot have walked their day's road and camp, and the night half of the battles is fought. step (06:00) turns the date:
// those who also travel by night (vehicles, ships, a retreat) cover their other half, the daylight half of the battles is fought, and everything else of the day happens. The app calls nightfall at 18:00 so the player sees it at that hour;
// a world run by step alone gets its evening inside step, so both ways give the same world
export const byNight = (geo, a) => !!a.retreat || motor(a) || !byLand(geo, a.prov, a.path[0]);
export const nightfall = (st, geo) => { const ev = []; if (st.noon !== st.day) { dusk(st, geo, ev); record(st, ev.filter(e => LOGGED.has(e.t))); } return ev; };
function dusk(st, geo, ev) { st.noon = st.day; enculture(st);
  for (const a of st.armies) { const co = st.countries[a.owner], k = meOf(co, 'walk') * (['forest', 'valley'].includes(geo.seats[a.prov]?.terrain) ? 1 + bonus(co, 'trail') : 1); if (k !== 1) a.gait = k; else delete a.gait; } // bicycles, maps and a helicopter that carries supplies speed up our own marches
  for (const id in st.countries) { const co = st.countries[id], mine = f => st.armies.reduce((n, a) => n + (a.owner === id ? f(st, a) : 0), 0); if ((co.stock ??= {}).fuel == null) co.stock.fuel = Math.ceil(mine(fuelUse) * RULES.fuelKit); }
  travel(st, geo, ev, true); battles(st, geo, ev, 1); }
function travel(st, geo, ev, evening) { const go = a => paceOf(geo, a) * (byNight(geo, a) ? .5 : evening ? 1 : 0);
  for (const a of st.armies) { // enemies marching at each other on the same road meet on it instead of swapping provinces (a retreat slips past)
    if (!a.path || a.retreat) continue;
    const b = st.armies.find(o => o !== a && o.path && !o.retreat && o.prov === a.path[0] && o.path[0] === a.prov && atWar(st, a.owner, o.owner)), leg = b && edge(geo, a.prov, b.prov);
    if (!leg || a.km + b.km + go(a) + go(b) < leg[1]) continue;
    const at = a.km >= b.km ? b.prov : a.prov; for (const x of [a, b]) { if (x.prov !== at) ferry(st, geo, x, x.prov, at); x.prov = at; x.path = null; x.km = 0; } ev.push({ t: 'engage', army: a.id, prov: at });
  }
  for (const a of st.armies) { // movement along the planned route
    if (!a.path) continue; const km = go(a); if (!km) continue;
    if (evening) burn(st, a, ev); a.km += km * (fuelUse(st, a) && fuelOf(st, a.owner) <= 0 ? RULES.stall : 1); if (evening && a.goal == null && byLand(geo, a.prov, a.path[0])) a.road = (a.road || 0) + 1;
    for (;;) {
      const leg = edge(geo, a.prov, a.path[0]); if (!leg || a.km < leg[1]) break; a.km -= leg[1]; const from = a.prov; a.prov = a.path.shift(); ferry(st, geo, a, from, a.prov);
      if (!geo.adj[from].some(e => e[0] === a.prov)) intercept(st, geo, a, ev, from);
      if (!a.path.length) { a.path = null; a.km = 0; delete a.retreat; ev.push({ t: 'arrive', army: a.id, prov: a.prov }); break; }
      // marching into enemies stops the march (a retreating army slips through)
      if (!a.retreat && engaged(st, a)) { a.path = null; a.km = 0; ev.push({ t: 'engage', army: a.id, prov: a.prov }); break; }
    }
  }
}
export function step(st, geo) {
  const ev = []; geo.prov = st.provinces; if (st.noon !== st.day) dusk(st, geo, ev); enculture(st); st.day++;
  muster(st);
  travel(st, geo, ev, false);
  for (let i = st.queue.length - 1; i >= 0; i--) { // finished orders
    const q = st.queue[i]; if (q.due > st.day) continue; st.queue.splice(i, 1);
    if (q.kind === 'recruit') { let a = st.armies.find(x => x.owner === q.by && x.prov === q.prov && !x.path); if (!a) st.armies.push(a = { id: st.nextId++, owner: q.by, prov: q.prov, units: {}, morale: 1, path: null, km: 0 }); a.units[q.unit] = (a.units[q.unit] || 0) + q.men; ev.push({ t: 'recruited', by: q.by, prov: q.prov, men: q.men }); }
    if (q.kind === 'found') {
      const p = st.provinces[q.prov];
      if (p.owner && p.owner !== q.by) { ev.push({ t: 'foundFailed', by: q.by, prov: q.prov }); continue; } // ponytail: settlers are lost if the land was taken meanwhile
      if (!p.owner) { p.owner = p.controller = q.by; ev.push({ t: 'claimed', by: q.by, prov: q.prov }); }
      const s = { id: st.nextId++, name: q.name, prov: q.prov, lon: q.lon, lat: q.lat, pop: RULES.settlers, b: {} }; st.settlements.push(s); ev.push({ t: 'founded', by: q.by, settlement: s.id });
    }
    if (q.kind === 'plot' || q.kind === 'infra' || q.kind === 'plan') RM.endOrder(st, geo, q, ev);
    if (q.kind === 'study') { const co = st.countries[q.by]; if (co) { (co.know ??= {})[q.id] = true; if (q.id === 'era') co.tech.land = Math.min(10, co.tech.land + 1); if (TREE[q.id]?.nat) { co.nat = TREE[q.id].nat; enculture(st); } ev.push({ t: 'study', by: q.by, id: q.id }); } }
    if (q.kind === 'project') { (st.units ??= {})[q.id] = { name: q.name, tech: q.tech, cost: Math.round(10 * 1.6 ** (q.tech - 2)), by: q.by }; const co = st.countries[q.by]; co.tech.land = Math.max(co.tech.land, q.tech); ev.push({ t: 'project', by: q.by, unit: q.id }); }
    if (q.kind === 'mission' && st.countries[q.by]) { const co = st.countries[q.by], t = st.countries[q.target], say = (ok, text, x = {}) => [q.by, q.target].includes(st.player) && ev.push({ t: 'mission', by: q.by, target: q.target, ask: q.ask, ok, text, ...x }); // realms among themselves: no news
      if (!t) { co.ships += q.ships || 0; say(false, 'อาณาจักรนั้นไม่อยู่แล้ว คณะทูตกลับมามือเปล่า'); continue; }
      if (q.ask === 'china') { if (rnd(st) < RULES.chinaWreck) { say(false, `เรือบรรณาการ ${q.ships} ลำอับปางกลางทะเลจีน ของและคนหายหมด`); continue; } const g = Math.round(RULES.chinaProfit * (1 + Math.min(1, q.gift / 50))); co.ships += q.ships; co.treasury += g; co.seal = st.day + RULES.tributeDays; honor(co, 2); like(st, q.by, q.target, 10); (co.known ??= []).includes(q.target) || co.known.push(q.target);
        say(true, `ทูตบรรณาการกลับจากจีน ได้กำไรการค้า ${g}฿ และตราตั้งรับรองฐานะ (ใช้ได้ ${RULES.tributeDays / 360} ปี)`); continue; }
      const km = dist(geo.seats[co.capital], geo.seats[t.capital]); if (q.due - q.start > 1 && rnd(st) < Math.min(.3, RULES.missionRob * km / 1000)) { say(false, 'คณะทูตถูกปล้นกลางทาง ของกำนัลหายหมด'); continue; }
      if (atWar(st, q.by, q.target)) { say(false, 'สงครามเกิดขึ้นก่อนทูตไปถึง'); continue; }
      const sc = missionScore(st, geo, q.by, q.target, q.ask, q), why = `${sc.score} คะแนน ต้องได้ ${sc.need}`; like(st, q.by, q.target, Math.min(10, Math.round(q.gift / 6))); (co.sent ??= {})[q.target] = (co.sent[q.target] || 0) + 1;
      if (!sc.ok) { like(st, q.by, q.target, -3); say(false, `${t.name}ปฏิเสธ (${why})`, { score: sc.score, need: sc.need }); continue; }
      if (q.pledge) (co.pledge ??= {})[q.target] = q.pledge; (co.known ??= []).includes(q.target) || co.known.push(q.target);
      if (q.ask === 'greet') like(st, q.by, q.target, 5); if (q.ask === 'pact') (co.pacts ??= []).push(q.target); if (q.ask === 'access') { (t.access ??= []).push(q.by); like(st, q.by, q.target, 5); } if (q.ask === 'alliance') ally(st, q.by, q.target);
      if (q.ask === 'vassal' && !t.overlord) { t.overlord = q.by; like(st, q.by, q.target, 10); } if (q.ask === 'submit') { if (!co.overlord) { co.overlord = q.target; co.tie = { to: q.target, k: 'vassal' }; } else co.lord2 = q.target; like(st, q.by, q.target, 10); }
      say(true, `${t.name}ตอบรับ: ${ASKS[q.ask][0]} (${why})`, { score: sc.score, need: sc.need }); }
    if (q.kind === 'prospect' && st.provinces[q.prov].controller === q.by) { const p = st.provinces[q.prov], r = rnd(st), g = r < oreOdds(geo, q.prov) ? ORE[Math.floor(r * 97) % ORE.length] : null;
      if (g && g !== geo.seats[q.prov].res) p.mine = g; else p.dug = true; ev.push({ t: 'prospect', by: q.by, prov: q.prov, g: p.mine || null }); }
    if (q.kind === 'lore' && st.countries[q.by]) { st.countries[q.by].lore = true; ev.push({ t: 'lore', by: q.by }); }
    if (q.kind === 'refit' && st.countries[q.by]) { const n = refit(st, q); if (n && q.by === st.player) ev.push({ t: 'refit', by: q.by, what: q.what, n }); }
    if (q.kind === 'ships') { const co = st.countries[q.by]; co.ships += q.n; if (q.by === st.player) { co.kinds = mixOf({ n: co.ships - q.n, k: co.kinds }, hullTech(co)); const c = q.hull || 'fast' + hullTech(co); co.kinds[c] = (co.kinds[c] || 0) + q.n; } ev.push({ t: 'ships', by: q.by, n: q.n, hull: q.hull }); }
    if (q.kind === 'build') { const s = st.settlements.find(x => x.id === q.settlement); if (q.men && st.countries[q.by]) st.countries[q.by].manpower += q.men; if (s && st.provinces[s.prov].controller === q.by) { s.b[q.building] = (s.b[q.building] || 0) + 1; if (q.building === 'fort') st.provinces[s.prov].fort++; ev.push({ t: 'built', by: q.by, settlement: s.id, building: q.building }); } }
  }
  const fought = battles(st, geo, ev, 0); sieges(st, geo, ev, fought);
  for (const a of st.armies) if (!fought.has(a.id)) a.morale = Math.min(1, a.morale + RULES.moraleRegen * RULES.lowRest[a.low || 0]);
  if (st.day % RULES.monthDays === 0) { // monthly economy
    const men = {}, home = (id, i) => { const c = st.provinces[i].controller; return c === id || allies(st, id).includes(c); }, net = {}, fed = a => (net[a.owner] ??= netOf(st, geo, a.owner))(a.prov);
    for (const a of st.armies) { const away = a.goal == null && !home(a.owner, a.prov); // ponytail: scripted campaigns carry their own supply
      const off = a.goal == null && !fed(a); a.abroad = off ? (a.abroad || 0) + 1 : 0; const co = st.countries[a.owner]; delete a.low;
      if (off && a.abroad > supplyOf(st, a) && !seaFed(st, geo, a)) { const cut = !geo.adj[a.prov].some(([j]) => net[a.owner](j)), dry = fuelUse(st, a) > 0 && !co.goods?.includes('oil'); a.low = cut ? 2 : 1;
        const f = 1 - RULES.attrition * (cut ? 2 : 1) * (monsoon(st, geo.seats[a.prov]) ? 2 : 1) * (dry ? 2 : 1) * (co.goods?.some(g => GOODS[g][2] === 'food') ? .5 : 1); for (const u in a.units) a.units[u] = Math.max(1, Math.round(a.units[u] * f)); }
      men[a.owner] = (men[a.owner] || 0) + armyCost(a, away); delete a.road; }
    for (const p of st.provinces) p.pop = Math.round(p.pop * (1 + RULES.popGrowth));
    for (let i = st.settlements.length - 1; i >= 0; i--) { // towns grow toward their cap (farms, markets raise it), shrink when the realm is broke, die out under 50
      const s = st.settlements[i], L = landOf(geo, s.prov), o = st.provinces[s.prov].controller, broke = o && st.countries[o].treasury <= 0;
      const p = st.provinces[s.prov], room = Math.max(0, capOf(s) * (L.cap ?? 1) - s.pop), tech = st.countries[o]?.tech.land || 2; // people have a source: births in the town and folk drawn in from its own countryside (taken from the province)
      const born = broke ? -s.pop * .01 : st.sick?.[s.prov] ? 0 : (room > 0 ? 1 : .5) * (s.pop * RULES.birth * Math.min(2, 1 + .25 * (s.b.hospital || 0) + .1 * (tech - 2)) * meOf(st.countries[o], 'grow'));
      const rural = broke ? 0 : Math.floor(Math.min(room, Math.max(0, p.pop - 200), p.pop * RULES.ruralPull * Math.min(1, (1 + (s.b.farm || 0) + (s.b.market || 0)) / 4) * (L.grow ?? 1)));
      p.pop -= rural; s.pop = Math.round(s.pop + born + rural); if (o === st.player) s.flow = { born: Math.round(born), rural, in: {}, out: 0 }; else delete s.flow;
      if (s.pop < 50 && !(s.seat && o === st.player && st.countries[o]?.capital === s.prov)) { st.settlements.splice(i, 1); ev.push({ t: 'abandoned', settlement: s.id }); }
    }
    for (const p of st.provinces) if (p.pop < RULES.rural) p.pop += Math.ceil(p.pop * RULES.birth); // the countryside fills up again by its own births
    { // folk walk from the worse-off chief town to a better neighbour: farms, markets and physicians draw them; plague, siege, occupation, war, heavy tax and levies, and an empty treasury drive them out
      // ponytail: only each province's biggest town takes part and news goes one province far; an old great city already over its cap takes only folk in distress (3 points or more)
      const chief = {}; for (const s of st.settlements) if (!(chief[s.prov]?.pop >= s.pop)) chief[s.prov] = s;
      const life = s => { const p = st.provinces[s.prov], c = st.countries[p.controller]; return (s.b.farm || 0) + (s.b.market || 0) + .5 * (s.b.hospital || 0) - (st.sick?.[s.prov] ? 3 : 0) - (p.siege || p.controller !== p.owner ? 3 : 0) - (c ? ((c.taxRate ?? 1) - 1) * 4 + ((c.levy ?? 6) - 6) / 3 + (c.treasury <= 0 ? 2 : 0) + (st.wars.some(w => w.includes(p.controller)) ? 1 : 0) - bonus(c, 'calm') / 10 : 0); };
      const me = st.countries[st.player];
      for (const i in chief) for (const [j] of geo.adj[i]) { if (!(j > i) || !chief[j]) continue; const d = life(chief[j]) - life(chief[i]); if (Math.abs(d) <= RULES.migrateGap) continue; const [a, b] = d > 0 ? [chief[i], chief[j]] : [chief[j], chief[i]];
        const room = capOf(b) * (landOf(geo, b.prov).cap ?? 1) - b.pop, n = Math.floor(Math.min(a.pop * RULES.migrate * Math.min(5, Math.abs(d)), a.pop - 100, room > 0 ? room : Math.abs(d) >= 3 ? Infinity : 0)); if (!(n > 0)) continue;
        a.pop -= n; b.pop += n; if (a.flow) a.flow.out += n; if (b.flow) { b.flow.in[a.prov] = (b.flow.in[a.prov] || 0) + n; const from = st.provinces[a.prov].controller;
          if (me && from && from !== st.player && !atWar(st, st.player, from)) { const took = (me.took ??= {}); took[from] = (took[from] || 0) + n; if (took[from] >= RULES.runaway && !small(me)) { post(st, ev, { kind: 'runaway', by: from, n: took[from], prov: a.prov, town: b.id }); took[from] = 0; } } } }
    }
    townFolk(st, geo);
    const pop = popBy(st), trade = {}; if (st.player) RM.dues(st, geo, pop[st.player]); // resources: food adds to the town's tax, trade goods pay gold, and the realm's set of goods is kept for the army bonuses
    for (const c of Object.values(st.countries)) { c.goods = []; delete c.bought; delete c.fx; }
    for (const [id, c] of Object.entries(st.countries)) if (c.factory?.k === 'allow') trade[id] = (trade[id] || 0) + RULES.factoryGold;
    for (const t of st.settlements) { const c = st.countries[st.provinces[t.prov].controller]; if (!c) continue; for (const k in t.b) if (BUILDINGS[k]?.out) { const [g, n] = BUILDINGS[k].out, S = c.stock ??= {}; const war = g === 'fuel', id = st.provinces[t.prov].controller;
      // fuel is made by the town's hands: a works in a town of RULES.worksPop people makes the listed amount, a bigger town more (a small town still makes the listed amount); the store holds two kits for the realm's own vehicles, never less than stockCap
      const cap = war ? Math.max(RULES.stockCap, 2 * st.armies.reduce((m, a) => m + (a.owner !== id ? 0 : fuelUse(st, a) * RULES.fuelKit), 0)) : RULES.stockCap;
      S[g] = Math.max(S[g] || 0, Math.min(cap, (S[g] || 0) + n * t.b[k] * (war ? Math.max(1, t.pop / RULES.worksPop) : 1) * (c.know?.[{ wood: 'forestry', stone: 'masonry' }[g]] ? 1.5 : 1) * (war ? 1 : meOf(c, 'mats')))); }
      for (const k of ['foundry', 'shipyard', 'press', 'university', 'smithy']) if (t.b[k]) (c.fx ??= {})[k] = Math.max(c.fx[k] || 0, t.b[k]); if (t.b.works && !st.provinces[t.prov].closed) trade[st.provinces[t.prov].controller] = (trade[st.provinces[t.prov].controller] || 0) + RULES.goodTrade * t.b.works; }
    st.provinces.forEach((p, i) => { const g = geo.seats[i].res, dg = geo.seats[i].deep, c = st.countries[p.controller]; if (!c) return; if (!c.goods.includes(g)) c.goods.push(g); if (seesDeep(c, dg) && !c.goods.includes(dg)) c.goods.push(dg); if (p.mine && !c.goods.includes(p.mine)) c.goods.push(p.mine);
      if (p.closed) { pop[p.controller].tax -= p.pop * (1 - RULES.closedTax); return; } // closed gates: no trade, no market days
      if (GOODS[g][2] === 'trade') trade[p.controller] = (trade[p.controller] || 0) + RULES.goodTrade;
      else if (GOODS[g][2] === 'food') pop[p.controller].tax += st.settlements.filter(t => t.prov === i).reduce((n, t) => n + t.pop, p.pop) * RULES.goodFood * meOf(c, 'food'); });
    for (const [id, co] of Object.entries(st.countries)) if (co.routes?.length) { // trade routes: lost ships shrink the newest routes first and a route ends when its home port is lost (or the camp moves on); no pay under blockade, at war with the other port, or when either gate is closed
      let over = co.routes.reduce((k, r) => k + (r.land ? 0 : r.n), 0) - co.ships;
      for (let i = co.routes.length - 1; i >= 0 && over > 0; i--) { if (co.routes[i].land) continue; const cut = Math.min(over, co.routes[i].n); co.routes[i].n -= cut; over -= cut; }
      co.routes = co.routes.filter(r => r.n > 0 && st.provinces[r.from].controller === id);
      for (const r of co.routes) { const host = st.provinces[r.to].controller; if (st.provinces[r.from].controller !== id || st.provinces[r.from].closed || st.provinces[r.to].closed || host && atWar(st, id, host)) continue;
        if (r.land ? r.path.some(i => { const k = st.provinces[i].controller; return k && atWar(st, id, k); }) : co.blockade > st.day) continue; // a road through enemy land, or a blockaded coast
        const odds = r.land ? banditOdds(st, id, r) : pirateOdds(co, r, st, geo); if (odds > 0 && rnd(st) < odds) { if (!r.land) co.ships--; r.n--; ev.push({ t: 'pirate', by: id, prov: r.to, from: r.from, land: r.land }); continue; }
        const g = tradeGain(geo, r) * (pactWith(st, id, host) ? 1 : RULES.tradeNoPact) * (r.land ? RULES.caravanRate : 1 + .25 * Math.max(0, ...st.settlements.filter(x => x.prov === r.from).map(x => x.b.harbour || 0))), s = geo.seats[r.to]; trade[id] = (trade[id] || 0) + g; if (host && host !== id) trade[host] = (trade[host] || 0) + g * RULES.tradeShare;
        // the ships bring home what that port sells (and what its realm digs up) for as long as they sail: a pirate month, a blockade, a war or closed gates stop it
        // ponytail: any one ship carries enough and the goods ride free with the route; a price per good if imports prove too cheap
        for (const x of [s.res, host && seesDeep(st.countries[host], s.deep) && s.deep]) if (x && !co.goods.includes(x)) { co.goods.push(x); (co.bought ??= []).push(x); } }
      co.routes = co.routes.filter(r => r.n > 0);
    }
    for (const [id, co] of Object.entries(st.countries)) produce(st, id, co); // after the routes: ore brought home counts
    for (const [id, co] of Object.entries(st.countries)) {
      const P = pop[id] || { pop: 0, tax: 0, mp: 0 }; co.treasury += (P.tax * RULES.taxPerPop * (co.taxRate ?? 1) * (1 + (RULES.aiTax - 1) * perkK(co)) * perksOf(co).tax * meOf(co, 'tax') * (co.treaty ? 1 - RULES.treatyTax : 1) + (trade[id] || 0) * perksOf(co).trade * meOf(co, 'trade') * (co.treaty ? 1 + RULES.treatyTrade : 1) * (co.cul && atWar(st, id, 'dutch') ? 1 + bonus(co, 'feud') : 1) + RULES.aiGold * perkK(co)) * (co.blockade > st.day ? RULES.blockadeTax : 1) - (men[id] || 0);
      const mp = P.mp * (1 + bonus(co, 'mp') + (bonus(co, 'weary') && st.wars.some(w => w.includes(id) && st.day - w[2] > 360) ? bonus(co, 'weary') : 0)); co.manpower = Math.min(Math.max(Math.round(mp * RULES.manpowerCapPerPop), co.manpower), co.manpower + Math.round(mp * RULES.manpowerPerPop * (co.levy ?? 6) / 6)); // ponytail: above the cap it just stops growing, so a fresh realm keeps its starting draft
      for (const L of [co.overlord, co.lord2]) if (L && st.countries[L]) { const t = P.tax * RULES.taxPerPop * (co.tribute ?? RULES.vassalTax); if (id === st.player) { const T = (co.trib ??= {})[L] ??= { owed: 0 }; T.owed += t; T.month = t; T.due ??= st.day + RULES.tributeDays; } else { co.treasury -= t; st.countries[L].treasury += t; } } // the player's tribute adds up and is asked for by letter when the round ends
      if (co.tie?.k === 'tenant' && st.countries[co.tie.to]) { const t = P.tax * RULES.taxPerPop * RULES.rentTax; co.treasury -= t; st.countries[co.tie.to].treasury += t; }
      co.treasury -= Math.max(0, co.treasury) * RULES.court; // court, palaces and graft eat a share of any hoard, so gold stays worth spending
      if (co.treasury < 0) { co.treasury = 0; ev.push({ t: 'bankrupt', by: id }); for (const a of st.armies) if (a.owner === id) for (const u in a.units) a.units[u] = Math.max(1, Math.round(a.units[u] * .97)); } // unpaid troops desert 3% a month
    }
  }
  squads(st, geo, ev);
  if (st.day % RULES.monthDays === 0) { colonize(st, geo); lairs(st, geo, ev); fleets(st, geo, ev); ai(st, geo, ev); if (st.day % 360 === 0) colonial(st, geo, ev); envoy(st, geo, ev); letters(st, geo, ev); if (st.player) RM.lordMonth(st, geo, ev); events(st, ev); disease(st, geo, ev); rulers(st, ev);
    for (const k in st.rel) st.rel[k] -= Math.sign(st.rel[k]); st.offers = (st.offers || []).filter(o => st.day - o.day <= RULES.offerDays && atWar(st, o.by, o.to)); }
  else if (st.day % RULES.marchDays === 0) for (const [id, co] of Object.entries(st.countries)) { if (id === st.player) RM.frontMarch(st, geo); if (co.auto !== false) march(st, geo, id); }
  record(st, ev.filter(e => LOGGED.has(e.t)));
  return ev;
}

// One battle round per province per day between hostile armies. Stateless: whoever is there today fights,
// so armies marching in join and armies that retreat drop out. ponytail: one pair of sides per province (no alliances yet)
// the best unit of a kind a realm run by the game can raise today, or undefined
const bestUnit = (st, id, role) => { const co = st.countries[id]; return Object.keys(UNIT_TYPES).filter(u => { const U = UNIT_TYPES[u]; return roleOf(U) === role && U.tech <= co.tech.land && !lacks(co, U.tech).length && (U.tech < 3 || canArm(st, id)) && (!U.fuel || fuelOf(st, id) > 0); }).sort((a, b) => UNIT_TYPES[b].tech - UNIT_TYPES[a].tech)[0]; };
// an idle army of such a realm retrains RULES.drill of its foot soldiers a month towards the realm's own style: the same men, never a better weapon, the dearer kit is paid for
// ponytail: this is also how armies of old saves and of scripted history get their cavalry and guns
// newer weapons for soldiers we already have, newer ships for old hulls: the same men and the same kinds, the difference in price is paid. swaps = [[old, new, how many]]
export function refitPlan(st, id, what) {
  const co = st.countries[id], at = {}, swaps = [], spare = spareBy(st, id), draw = {}; let cost = 0;
  if (what === 'ships') { const t = hullTech(co); for (const [c, n] of Object.entries(mixOf({ n: co.ships, k: co.kinds }, t))) if (techOf(c) < t) { swaps.push([c, kindOf(c) + t, n]); cost += n * HULLS[kindOf(c)].v * RULES.shipNew * (t - techOf(c)); } return { swaps, wood: Math.ceil(cost * RULES.shipWood), cost: PRICE.ships(co, cost) }; }
  for (const a of st.armies) if (a.owner === id) for (const u in a.units) if (UNIT_TYPES[u]) at[u] = (at[u] || 0) + a.units[u];
  for (const u in at) { const U = UNIT_TYPES[u], to = bestUnit(st, id, roleOf(U)), T = UNIT_TYPES[to]; if (!to || T.tech <= U.tech) continue; swaps.push([u, to, at[u]]); const k = roleOf(T), from = Math.min(at[u], spare[k]); spare[k] -= from; draw[k] = (draw[k] || 0) + from; cost += Math.max(1, Math.ceil((PRICE.recruit(co, T, at[u]) - PRICE.recruit(co, U, at[u])) * (1 - RULES.kitShare * from / at[u]))); }
  return { swaps, wood: 0, cost, draw };
}
// ponytail: the whole realm changes at once and its men and ships stay in service meanwhile; per army or per ship if the player asks to choose
function refit(st, q) { const co = st.countries[q.by]; let done = 0;
  for (const [u, to, n] of q.swaps) { let left = n; const swap = o => { const x = Math.min(left, o?.[u] || 0); if (!x) return; o[u] -= x; if (!o[u]) delete o[u]; o[to] = (o[to] || 0) + x; left -= x; };
    if (q.what === 'ships') { swap(co.kinds); left = n - left; done += left; for (const s of co.squads || []) swap(s.k); } else { for (const a of st.armies) if (a.owner === q.by) swap(a.units); done += n - left; } }
  return done; }
function drill(st, id, co) {
  for (const a of st.armies) { if (a.owner !== id || a.path || a.retreat || a.battle) continue; const foot = Object.keys(a.units).filter(u => UNIT_TYPES[u] && roleOf(UNIT_TYPES[u]) === 'foot').sort((x, y) => a.units[y] - a.units[x])[0]; if (!foot) continue;
    const to = {}; for (const k of RK) if (k !== 'foot') { const u = Object.keys(UNIT_TYPES).filter(u => roleOf(UNIT_TYPES[u]) === k && UNIT_TYPES[u].tech <= UNIT_TYPES[foot].tech && (!UNIT_TYPES[u].fuel || fuelOf(st, id) > 0)).sort((x, y) => UNIT_TYPES[y].tech - UNIT_TYPES[x].tech)[0]; if (u && UNIT_TYPES[u].tech >= 3 === UNIT_TYPES[foot].tech >= 3) to[k] = u; }
    const men = armyMen(a), w = Object.keys(to).length && lacking(id, rolesOf(st, [a]), Object.keys(to)); if (!w || w[1] < .02) continue; const n = Math.min(Math.round(men * Math.min(w[1], RULES.drill)), a.units[foot] - 1), pay = Math.max(0, PRICE.recruit(co, UNIT_TYPES[to[w[0]]], n) - PRICE.recruit(co, UNIT_TYPES[foot], n));
    if (n < 10 || co.treasury < pay * 2) continue; co.treasury -= pay; a.units[foot] -= n; a.units[to[w[0]]] = (a.units[to[w[0]]] || 0) + n; } }
// how a people's way of war fits this fight (culture.js): the ground, being far from home, their own kin, a second front; whoever holds his own walls loses fewer. A share on the hits side l lands on foe
function manner(st, geo, prov, l, foe) { const id = l[0].owner, co = st.countries[id], f = st.countries[foe[0].owner], p = st.provinces[prov], g = geo.seats[prov].terrain;
  return (1 + (['forest', 'valley'].includes(g) ? bonus(co, 'wild') : ['plain', 'grass'].includes(g) ? bonus(co, 'plain') : 0)) * (p.owner !== id ? 1 + bonus(co, 'away') : 1) * (co?.cul && co.cul === f?.cul ? 1 + bonus(co, 'kin') : 1) * (st.wars.filter(w => w.includes(id)).length > 1 ? 1 + bonus(co, 'fronts') : 1) / (foe[0].owner === p.controller ? 1 + bonus(f, 'hold') : 1); }
// dark: 1 = the night half, 0 = the daylight half; each does half a day's harm. By night a battle already begun goes on, but a new one waits for the morning unless the side that came has eyes for the dark (nightEyes)
function battles(st, geo, ev, dark) {
  const fought = new Set(), at = new Map(), was = st.fray || []; st.fray = [];
  for (const a of st.armies) if (!a.retreat) { if (!at.has(a.prov)) at.set(a.prov, []); at.get(a.prov).push(a); }
  const luck = r => 1 + (r - 4.5) / 15;
  for (const [prov, here] of at) {
    if (here.length < 2) continue;
    const p = st.provinces[prov], owners = [...new Set(here.map(a => a.owner))].sort((x, y) => (y === p.controller) - (x === p.controller));
    const d = owners.find(o => here.some(a => atWar(st, o, a.owner))); if (!d) continue;
    const def = here.filter(a => a.owner === d), att = here.filter(a => atWar(st, d, a.owner));
    if (dark && !was.includes(prov) && !att.some(a => nightEyes(st.countries[a.owner]))) continue; st.fray.push(prov);
    const fortMul = d === p.controller ? 1 / (1 + RULES.fortDefense * p.fort) / (landOf(geo, prov).def ?? 1) : 1, ra = Math.floor(rnd(st) * 10), rd = Math.floor(rnd(st) * 10);
    // the other side has never seen such a thing: morale breaks and some run, once per army (awe.js); whoever lives there tells of it
    const we = [att, def].findIndex(l => l.some(a => a.owner === st.player)), thing = we >= 0 && st.hero && terror(st, [att, def][we]); if (thing) { const foe = [def, att][we], n = foe.filter(a => !a.awed), ran = n.reduce((s, a) => s + panic(st.hero, a), 0); if (n.length) { witness(st.hero, geo, st.day, prov, thing, p.owner === st.player ? 'defend' : 'battle', { foe: st.countries[foe[0].owner]?.name }); st.hero.fright = { day: st.day, prov, n: ran }; } }
    // a day never takes more than landDay of a side; both sides are slowed by the same factor (as at sea), so who beats whom still shows when both have modern guns
    const raw = [[att, def, luck(rd) * shoreGuns(st, def, prov) * nightK(st, def, d !== p.controller, dark) * manner(st, geo, prov, def, att)], [def, att, luck(ra) * manner(st, geo, prov, att, def) * fortMul * shoreGuns(st, att, prov) * nightK(st, att, true, dark)]].map(([l, foe, k]) => { const at = blows(st, foe, l); return { l, at, hit: sumOf(at) * k * RULES.killRate / 2 * takeOf(l) * armour(st, l) * meOf(st.countries[l[0].owner], 'take') }; }), slow = Math.min(1, RULES.landDay / 2 / Math.max(...raw.map(x => x.hit / (x.l.reduce((n, a) => n + armyMen(a), 0) || 1))));
    // the suit or the drones the hero brought fight beside the player's own army, on battery (persona.js fight)
    const ours = [att, def].findIndex(l => l.some(a => a.owner === st.player)), air = !dark && ours >= 0 && airborne(st.hero), sky = i => air && i === 1 - ours ? air[0] : 0; let ammo = 0;
    const lost = raw.map((x, i) => wound(st, x.l, Math.round(x.hit * slow) + sky(i), x.at, .5)); if (air) { st.hero.charge -= air[1]; st.hero.kills = (st.hero.kills || 0) + Math.min(air[0], lost[1 - ours]); st.hero.sky = { day: st.day, prov, n: Math.min(air[0], lost[1 - ours]) }; }
    // ทัพปราบเป็นทัพเดียวที่ยกมาครั้งเดียว: คนที่ตายในศึกหักจากโควตา ไม่มีชุดใหม่มาแทนไม่รู้จบ (hero.js ตั้ง quota และเลิกศึกเมื่อเหลือน้อย)
    for (const [side, foe, n] of [[att, def, lost[0]], [def, att, lost[1]]]) { const q = st.countries[side[0].owner]?.quota, f = foe[0].owner; if (q?.[f]) q[f] = Math.max(1, q[f] - n); }
    if (!dark) for (const a of [...att, ...def]) { burn(st, a, ev); const n = wearOut(st, a.owner, gunsBy(st, [a]), ev, prov); if (a.owner === st.player) ammo += n; }
    for (const a of [...att, ...def]) { a.path = null; a.km = 0; fought.add(a.id); if (wet(st, a)) a.wet = st.day; const g = !dark && a.general; if (g && (g.xp = (g.xp || 0) + 1) % RULES.genXp === 0 && g.skill < RULES.genMax) { g.skill++; ev.push({ t: 'seasoned', by: a.owner, army: a.id, general: g.name, skill: g.skill }); } }
    ev.push({ t: 'battle', prov, att: att.map(a => a.id), def: def.map(a => a.id), lost, rolls: [ra, rd], ...(dark ? { dark } : {}), ...(ammo ? { ammo } : {}) });
  }
  for (let i = st.armies.length - 1; i >= 0; i--) {
    const a = st.armies[i]; if (!fought.has(a.id)) continue;
    if (armyMen(a) >= RULES.minMen && (a.morale > 0 || fallBack(st, geo, a))) { if (a.morale <= 0) ev.push({ t: 'shattered', army: a.id, by: a.owner, prov: a.prov }); continue; }
    st.armies.splice(i, 1); ev.push({ t: 'destroyed', army: a.id, by: a.owner, prov: a.prov, ...(a.general ? { general: a.general.name } : {}) });
  }
  return fought;
}
// spread casualties over a side by size and by how hard the foe hits each kind (at); morale drops with the share lost
function wound(st, side, hit, at, days = 1) {
  const m = rolesOf(st, side), all = sumOf(at) || 1, rate = u => { const k = roleOf(unitOf(st, u)); return at[k] / all / (m[k] || 1); };
  const men = side.reduce((n, a) => n + armyMen(a), 0); if (!men) return 0; hit = Math.min(hit, men); let lost = 0;
  for (const a of side) {
    for (const u of Object.keys(a.units)) { const k = Math.min(a.units[u], Math.round(hit * a.units[u] * rate(u))); a.units[u] -= k; lost += k; if (!a.units[u]) delete a.units[u]; }
    a.morale = Math.max(0, a.morale - (RULES.moraleHit * hit / men + RULES.moraleDaily * days) / meOf(st.countries[a.owner], 'morale'));
  }
  return lost;
}
// a flying strike on one army outside a battle: returns how many fell; an army left too small breaks up
export function blast(st, a, n) { const m = rolesOf(st, [a]), dead = wound(st, [a], n, m); a.morale = Math.max(.05, a.morale); if (armyMen(a) < RULES.minMen) st.armies.splice(st.armies.indexOf(a), 1); return dead; }
// An army that holds an enemy-controlled province uncontested takes it after occupyDays + fort × siegeDaysPerFort × roll (0.7…1.3).
// Control changes, ownership doesn't (until peace). ponytail: any army size can siege; a fight that day pauses it, losing the field ends it
function sieges(st, geo, ev, fought) {
  const by = new Map();
  for (const a of st.armies) if (!a.retreat && !a.path && !fought.has(a.id) && !by.has(a.prov) && atWar(st, a.owner, st.provinces[a.prov].controller)) by.set(a.prov, a.owner);
  st.provinces.forEach((p, i) => {
    const b = by.get(i); if (!b) { if (!(p.siege && atWar(st, p.siege.by, p.controller) && st.armies.some(a => a.prov === i && a.owner === p.siege.by && !a.retreat))) delete p.siege; return; } // a sally that fails only pauses the siege
    if (p.siege?.by !== b) p.siege = { by: b, days: 0, since: st.day, need: Math.ceil((RULES.occupyDays + p.fort * RULES.siegeDaysPerFort * (1.3 - Math.floor(rnd(st) * 10) / 15)) * (landOf(geo, i).def ?? 1) * (st.armies.some(a => a.prov === i && a.owner === b && wet(st, a)) ? RULES.wetSiege : 1) * meOf(st.countries[p.controller], 'fort') / meOf(st.countries[b], 'siege') * (p.bribed?.by === b && p.bribed.until > st.day ? RM.PLOT.gate : 1)) };
    if (++p.siege.days >= p.siege.need) { ev.push({ t: 'occupied', prov: i, by: b, from: p.controller, owner: p.owner }); p.controller = b; delete p.siege; delete p.bribed; if (st.player) RM.startResist(st, geo, i); }
  });
}

// WorldBox-style automation: every realm (the player's too, unless auto === false) settles new land when it has people and money to spare.
// ponytail: one pending village per realm and a settleChance monthly roll; smarter AI (where to settle, war first?) comes in phase 4
function colonize(st, geo) {
  for (const [id, co] of Object.entries(st.countries)) {
    if (co.auto === false || co.treasury < RULES.foundCost * 4 || co.manpower < RULES.settlers * 4 || rnd(st) > RULES.settleChance) continue;
    if (st.queue.some(q => q.kind === 'found' && q.by === id)) continue;
    const cand = new Set(); for (let i = 0; i < st.provinces.length; i++) if (st.provinces[i].owner === id) { cand.add(i); for (const [j] of co.ships > 0 ? geo.adj[i].concat(geo.sea[i]) : geo.adj[i]) if (!st.provinces[j].owner) cand.add(j); }
    const list = [...cand]; if (!list.length) continue;
    const free = list.filter(i => !st.provinces[i].owner), pool = free.length && rnd(st) < .7 ? free : list, pick = pool[Math.floor(rnd(st) * pool.length)];
    const s = geo.seats[pick];
    for (let t = 0; t < 4; t++) { const lon = +(s.lon + (rnd(st) - .5)).toFixed(3), lat = +(s.lat + (rnd(st) - .5)).toFixed(3); if (geo.provAt(lon, lat) === pick && command(st, geo, { type: 'found', by: id, lon, lat }).ok) break; }
  }
}

// Monthly AI for every realm with auto on. The player's realm also recruits and marches (orders already given come first:
// only idle armies are moved), but war and peace stay the player's call. ponytail: greedy rules, no planning or alliances
function ai(st, geo, ev) {
  const power = {}; for (const a of st.armies) power[a.owner] = (power[a.owner] || 0) + strength(st, [a]);
  for (const [id, co] of Object.entries(st.countries)) {
    if (co.auto === false) continue;
    const held = st.provinces.flatMap((p, i) => p.controller === id ? [i] : []); if (!held.length) continue;
    const foes = () => st.wars.filter(w => w.includes(id)).map(w => w[0] === id ? w[1] : w[0]);
    if (id !== st.player) {
      for (const f of foes()) {
        if (f === st.player) { // the AI can't sign for the player: it offers, and the player's peace order takes it
          const w = st.wars.find(w => w.includes(id) && w.includes(f)), losing = warScore(st, id, f) < 0 || might(st, id) < might(st, f) * .7;
          if (st.day - w[2] >= 60 && !offerFrom(st, id, f) && rnd(st) < (losing ? .4 : .05)) { (st.offers ??= []).push({ by: id, to: f, day: st.day }); ev.push({ t: 'offer', by: id, target: f }); }
          continue;
        }
        const w = st.wars.find(w => w.includes(id) && w.includes(f)); if (st.day - w[2] < RULES.warMinDays || w[3] > st.day || w[4]) continue; // w[3]: a scripted war the AI won't end before that day; w[4]: the script ends it
        if (COLONY[co.cul] && !WEST.has(f) && spoils(st, geo, id, f, w, ev)) continue; if (!WEST.has(id) && COLONY[st.countries[f].cul] && provIn(geo, co.capital) && (st.year0 || 1764) + st.day / 365 >= RULES.colonyYear && warScore(st, f, id) > 0) continue; // the loser does not get to call it a draw
        if (rnd(st) < .3 && (!st.done || [id, f].includes(st.player)) && command(st, geo, { type: 'peace', by: id, target: f, annex: true }).ok) ev.push({ t: 'peace', by: id, target: f, annex: true }); // ponytail: in a scripted world (st.done) only history and the player redraw borders
        else if (rnd(st) < .05 && command(st, geo, { type: 'peace', by: id, target: f }).ok) ev.push({ t: 'peace', by: id, target: f });
      }
      if (!foes().length && !co.overlord && !co.passive && rnd(st) < RULES.warChance) { // vassals leave war to their overlord; friends and their friends are off limits
        const near = new Set(held.flatMap(i => geo.adj[i].map(([j]) => st.provinces[j].controller))), friends = allies(st, id);
        const prey = [...near].filter(n => n && n !== id && !st.countries[n].rank && !friends.includes(n) && !(st.countries[n].shield > st.day) && blocMight(st, n) < blocMight(st, id) * .8 && opinion(st, id, n) < 20 && !truce(st, id, n) && !(st.countries[n].tie?.to === id && st.countries[n].tie.k !== 'defied') && st.countries[n].lord2 !== id && st.countries[n].treaty !== id).sort()[0]; // a lord keeps his word to a tenant or a recognised neighbour
        if (prey === st.player && !st.countries[prey].overlord && blocMight(st, id) >= blocMight(st, prey) * (perksOf(st.countries[prey]).marked ? RULES.threatMight - 1 : RULES.threatMight)) { post(st, ev, { kind: 'threat', by: id }); continue; } // the strong demand submission first; the letter's deadline is the declaration
        if (prey && command(st, geo, { type: 'declare', by: id, target: prey }).ok) ev.push({ t: 'war', by: id, target: prey });
      }
    }
    { const at = {}; for (const a of st.armies.filter(a => a.owner === id && !a.path && !a.retreat && a.goal == null && !a.front && !(a.manual > st.day))) { const k = a.prov + (a.host || ''), b = at[k]; if (!b) { at[k] = a; continue; } // idle armies standing together become one
      for (const [u, v] of Object.entries(a.units)) b.units[u] = (b.units[u] || 0) + v; b.general ??= a.general; a.units = {}; } st.armies = st.armies.filter(a => Object.keys(a.units).length); }
    const men = st.armies.reduce((n, a) => n + (a.owner === id ? armyMen(a) : 0), 0), pop = st.provinces.reduce((n, p) => n + (p.owner === id ? p.pop : 0), 0) + st.settlements.reduce((n, t) => n + (st.provinces[t.prov].owner === id ? t.pop : 0), 0);
    if (co.treasury > 50 && co.manpower > 1000 && men < pop * .04 && (id !== st.player || st.wars.some(w => w.includes(id)))) { // ponytail: standing armies stay under 4% of the people // the player's own draft is left for the player in peacetime
      const own = rolesOf(st, st.armies.filter(a => a.owner === id)), unit = bestUnit(st, id, id === st.player ? 'foot' : lacking(id, own, RK.filter(k => bestUnit(st, id, k)))[0]), men = Math.min(RULES.aiRecruit, Math.floor(co.manpower / 2), Math.floor(co.treasury / 2 / UNIT_TYPES[unit].cost * 1000));
      const open = held.filter(i => !st.provinces[i].siege); if (open.length) command(st, geo, { type: 'recruit', by: id, prov: open.includes(co.capital) ? co.capital : open[0], unit, men });
    }
    co.fleet = Math.max(co.fleet || 0, co.ships); // the biggest fleet it ever had is what it rebuilds to, 20 hulls at a time
    const lost = co.fleet - co.ships - (co.squads || []).reduce((n, q) => n + valOf(q) - q.n, 0) - st.queue.reduce((n, q) => n + (q.kind === 'ships' && q.by === id ? q.n : 0), 0), port = held.find(i => geo.seats[i].coast && !st.provinces[i].siege);
    if (lost > 0 && port != null && co.treasury > 100) command(st, geo, { type: 'ships', by: id, prov: port, n: Math.min(20, lost) });
    if (id !== st.player && !foes().length) aiDeals(st, geo, id, co, held, ev); if (id === st.player && co.steward && co.treasury > RULES.stewardMin) buildNext(st, geo, id, co);
    if (id !== st.player) { drill(st, id, co); if (refitPlan(st, id, 'army').cost * 3 < co.treasury) command(st, geo, { type: 'refit', by: id, what: 'army' }); } march(st, geo, id);
  }
}
// AI realms in peace, one act a month at most: get to know a neighbour, then a trade pact, then ships or caravans; a fat treasury builds.
// ponytail: first fit wins, no plans; realms trade among themselves without pacts (pactWith), and the player gets a letter instead of a scored mission
// the colonial age (once a year, colonyYear to colonyEnd): a Western realm with a port in the region may land an expedition on any realm there that lags colonyGap in tech
// (colonyForce times its army, at least colonyMin) and go to war; the player as the target gets the demand first. Keeping up in tech is the shield.
// How they do it is their culture (culture.js COLONY): Britain asks for free trade first and sends the army only after a refusal; France names the land it wants; the others demand submission as before.
// ponytail: a random victim, one expedition a year at most; the war engine does the rest
const signTreaty = (st, x, T) => { const t = st.countries[T], co = st.countries[x]; t.treaty = x; delete t.snub; for (const [a, b] of [[t, x], [co, T]]) for (const k of ['known', 'pacts']) if (!(a[k] ??= []).includes(b)) a[k].push(b); like(st, x, T, RULES.treatyLike); };
// what the victor of a colonial war keeps, once it holds the enemy's capital or has fought colonyHold days: Britain the ports, France every town it took; with the capital fallen the old ruler stays on as a protectorate (tutor).
// The one way the AI moves borders in a scripted world. true = the war is settled, or goes on because it is being won. p.taken and co.tutor are given back at colonyOut
function spoils(st, geo, x, T, w, ev) {
  const C = COLONY[st.countries[x].cul], t = st.countries[T], year = (st.year0 || 1764) + st.day / 365; if (year < RULES.colonyYear || year > RULES.colonyEnd || !provIn(geo, t.capital)) return false;
  const won = st.provinces.flatMap((p, i) => p.owner === T && p.controller === x ? [i] : []), fallen = won.includes(t.capital); if (!won.length) return false; if (!fallen && st.day - w[2] < RULES.colonyHold) return true;
  const keep = won.filter(i => i !== t.capital && (!C.coast || geo.seats[i].coast)), big = st.provinces.filter(p => p.owner === T).length >= RULES.colonyBig; if (!command(st, geo, { type: 'peace', by: x, target: T, ...(keep.length ? { provs: keep } : {}) }).ok) return false; for (const i of keep) st.provinces[i].taken = T;
  if (fallen && big) signTreaty(st, x, T); // too big to rule: it signs instead, as China did in 1842. ponytail: one treaty at a time, the newest counts
  else if (fallen) { const old = t.overlord; t.overlord = t.tutor = x; t.tribute = C.tribute; t.allies = (t.allies || []).filter(k => k !== x); if (old && old !== x) like(st, old, x, -20); }
  ev.push({ t: 'history', text: `${st.countries[x].name}ชนะ${t.name}${keep.length ? ` ได้ไป ${keep.length} เมือง` : ''}${fallen && big ? ' และบังคับให้ลงนามเปิดการค้า' : fallen ? (C.coast ? ' เจ้าเดิมยังครองราชย์ แต่ต้องฟังข้าหลวงที่ปรึกษาของอังกฤษ' : ' และตั้งเป็นรัฐในอารักขา เก็บส่วยหนัก') : ''}` }); return true;
}
function colonial(st, geo, ev) {
  const year = (st.year0 || 1764) + st.day / 365, lead = RULES.westTech.findLast(([y]) => year >= y)?.[1]; if (!lead) return;
  // the industrial age: the west moves up with the calendar, everybody else follows colonyGap steps behind (the player learns on their own)
  for (const [id, c] of Object.entries(st.countries)) if (id !== st.player) c.tech.land = Math.max(c.tech.land, WEST.has(id) ? lead : lead - RULES.colonyGap);
  if (year > RULES.colonyOut) { for (const c of Object.values(st.countries)) if (c.tutor) { if (c.overlord === c.tutor) { delete c.overlord; delete c.tribute; } delete c.tutor; } for (const p of st.provinces) if (p.taken) { if (WEST.has(p.owner) && p.controller === p.owner && st.countries[p.taken]) p.owner = p.controller = p.taken; delete p.taken; } } // independence
  for (const [id, c] of Object.entries(st.countries)) if (c.treaty && (!st.countries[c.treaty] || atWar(st, id, c.treaty) || year > RULES.colonyEnd)) delete c.treaty;
  if (year < RULES.colonyYear || year > RULES.colonyEnd || rnd(st) > RULES.colonyChance) return;
  const can = (x, T) => st.countries[x].tech.land >= st.countries[T].tech.land + RULES.colonyGap && !allies(st, T).includes(x) && !truce(st, x, T) && st.countries[T].treaty !== x && inSphere(st.countries[x].cul, geo.seats[st.countries[T].capital]?.lon, geo.seats[st.countries[T].capital]?.lat);
  const west = [...WEST].filter(x => st.countries[x]), prey = Object.keys(st.countries).filter(T => { const t = st.countries[T]; return !t.rank && !WEST.has(T) && !WEST.has(t.overlord) && provIn(geo, t.capital) && geo.seats[t.capital] && st.provinces[t.capital].controller === T
    && !st.wars.some(w => w.includes(T) && w.some(x => WEST.has(x))) && !(T === st.player && (st.mail || []).some(m => ['threat', 'treaty', 'cession'].includes(m.kind) && WEST.has(m.by))) && west.some(x => can(x, T)); });
  const T = prey[Math.floor(rnd(st) * prey.length)]; if (!T) return; const t = st.countries[T], cap = geo.seats[t.capital];
  const w = west.filter(x => can(x, T)).map(x => [x, st.provinces.findIndex((p, i) => p.controller === x && provIn(geo, i) && geo.seats[i].coast)]).map(([x, i]) => [x, i >= 0 ? i : st.provinces.findIndex((p, i) => p.controller === x && geo.seats[i].coast)]).filter(([, i]) => i >= 0) // no port in the region yet: they sail from home, as France did in 1858
    .sort((a, b) => dist(cap, geo.seats[a[1]]) - dist(cap, geo.seats[b[1]]))[0]; if (!w) return;
  // the fleet lands them on the target's shore nearest its capital; against the player they sail when the letter is refused (m.men, m.unit, m.shore)
  const [x, port] = w, co = st.countries[x], unit = ['armor', 'infantry', 'rifles', 'musket'].find(u => UNIT_TYPES[u].tech <= co.tech.land) || 'levy',
    shore = st.provinces.flatMap((p, i) => p.controller === T && geo.seats[i].coast ? [i] : []).sort((a, b) => dist(cap, geo.seats[a]) - dist(cap, geo.seats[b]))[0] ?? (provIn(geo, port) ? port : null); if (shore == null) return; // nobody sails from Europe to a realm without a coast
  const ask = COLONY[co.cul]?.ask;
  if (ask === 'treaty' && t.snub !== x) { if (T === st.player) return post(st, ev, { kind: 'treaty', by: x });
    if (opinion(st, x, T) >= RULES.treatyLike || opinion(st, x, T) >= 0 && Object.values(st.countries).some(c => c.tutor === x)) { signTreaty(st, x, T); return void ev.push({ t: 'history', text: `${t.name}ลงนามเปิดการค้าเสรีกับ${co.name} จึงไม่ต้องรบกัน` }); } } // a friend signs, and so does whoever has seen a neighbour fall
  if (T !== st.player && !command(st, geo, { type: 'declare', by: x, target: T }).ok) return;
  const men = Math.max(RULES.colonyMin, Math.round(st.armies.reduce((n, a) => n + (a.owner === T ? armyMen(a) : 0), 0) * RULES.colonyForce));
  if (T !== st.player) st.armies.push({ id: st.nextId++, owner: x, prov: shore, units: { [unit]: men }, morale: 1, path: null, km: 0 });
  const far = st.provinces.flatMap((p, i) => ask === 'cession' && p.owner === T && p.controller === T && i !== t.capital ? [i] : []).sort((a, b) => dist(geo.seats[shore], geo.seats[a]) - dist(geo.seats[shore], geo.seats[b]))[0], fleet = { by: x, unit, men, shore };
  if (T === st.player) return post(st, ev, far != null ? { kind: 'cession', ...fleet, prov: far, gold: Math.max(20, Math.round(t.treasury * RULES.cessionGold)) } : { kind: 'threat', ...fleet }); // a realm of one town has nothing to cede
  ev.push({ t: 'war', by: x, target: T });
}
// the richest treasury use: one building in the biggest town. The AI's own habit, and what the player's steward does (co.steward)
function buildNext(st, geo, id, co) {
  const towns = st.settlements.filter(t => st.provinces[t.prov].controller === id).sort((a, b) => b.pop - a.pop).slice(0, id === st.player ? 5 : 1);
  // a realm whose guns have less than half a kit each in store builds more works before anything else (the player's steward leaves that to the audience)
  if (id !== st.player && towns[0]) { const mine = f => st.armies.reduce((n, a) => n + (a.owner === id ? f(st, a) : 0), 0), guns = mine(gunMen), cars = mine(fuelUse), make = k => command(st, geo, { type: 'build', by: id, settlement: towns[0].id, building: k }).ok;
    if (co.tech.land >= 3 && (guns ? spareArms(st, id) < guns / 2 : !factories(st, id)) && make('arsenal') || cars && fuelOf(st, id) < cars * RULES.fuelKit && make('refinery')) return true; }
  for (const town of towns) for (const k of Object.keys(BUILDINGS)) if (k !== 'fort' && k !== 'arsenal' && k !== 'refinery' && !BUILDINGS[k].hand && (town.b[k] || 0) < maxLv(co, k) && command(st, geo, { type: 'build', by: id, settlement: town.id, building: k }).ok) return true;
  return false;
}
// who has a reason to send us a trade envoy: a realm whose land lies within envoyKm of ours (caravans), or one with a port within aiDealKm of a port of ours (ships). One unanswered offer at a time
export function tradeReach(st, geo, a, b) {
  const of = id => st.provinces.map((p, i) => i).filter(i => st.provinces[i].controller === id).map(i => geo.seats[i]), A = of(a), B = of(b), close = (X, Y, km) => X.some(x => Y.some(y => dist(x, y) < km));
  return close(A, B, RULES.envoyKm) || close(A.filter(s => s.coast), B.filter(s => s.coast), RULES.aiDealKm);
}
function aiDeals(st, geo, id, co, held, ev) {
  if (rnd(st) > RULES.aiDeals) return; const home = geo.seats[co.capital]; if (!home) return;
  if (co.treasury > RULES.aiBuild && buildNext(st, geo, id, co)) return;
  const near = Object.keys(st.countries).filter(n => n !== id && n !== st.player && st.countries[n].capital != null && !atWar(st, id, n) && dist(home, geo.seats[st.countries[n].capital]) < RULES.aiDealKm)
    .sort((a, b) => dist(home, geo.seats[st.countries[a].capital]) - dist(home, geo.seats[st.countries[b].capital]));
  // a neighbour of the player's sends its envoy to us with a trade pact
  const me = st.countries[st.player]; if (me && !small(me) && !me.pacts?.includes(id) && !atWar(st, id, st.player) && opinion(st, id, st.player) >= 0 && provIn(geo, co.capital) && tradeReach(st, geo, id, st.player) && !(st.mail || []).some(m => m.kind === 'offer') && !(st.day - (co.asked ?? -1e9) < 720)) { co.asked = st.day; return post(st, ev, { kind: 'offer', by: id }); }
  if (!st.queue.some(q => q.kind === 'mission' && q.by === id)) for (const n of near) if (!co.known?.includes(n) && co.treasury > RULES.missionGift * 3 && command(st, geo, { type: 'mission', by: id, target: n, ask: 'greet', gift: RULES.missionGift }).ok) return;
  const rs = co.routes ??= [], partners = near.filter(n => pactWith(st, id, n)); if (!partners.length || rs.length >= 3) return;
  const port = held.find(i => geo.seats[i].coast), free = freeShips(co);
  const ends = st.provinces.flatMap((p, i) => partners.includes(p.controller) && !rs.some(r => r.to === i) ? [i] : []).sort((a, b) => dist(home, geo.seats[a]) - dist(home, geo.seats[b]));
  const sea = port != null && free >= RULES.tradeCap && ends.find(i => geo.seats[i].coast); if (sea != null && sea !== false && command(st, geo, { type: 'trade', by: id, prov: port, to: sea }).ok) return;
  const land = ends.find(i => !geo.seats[i].coast); if (land != null && co.treasury > RULES.caravanCost * 6) command(st, geo, { type: 'trade', by: id, prov: co.capital, to: land, land: true, n: 3 });
}
// war marching, every few days for every realm with auto on: drive invaders out of our land first, then go after enemy armies or enemy land.
// AI realms drop a march to answer an invasion; the player's armies only move when idle. ponytail: no strength check, a small army still answers the call
// would this road land an army in front of enemies it can't beat while fresh off the ferry? The realm's own armies standing with it count too. ponytail: judged by who stands there today, and only the river is weighed, a plain hopeless attack still goes ahead
function badLanding(st, geo, a, p, fs) {
  let from = p[0], since = wet(st, a) ? st.day - a.wet : Infinity; const ours = st.armies.reduce((n, o) => n + (o.owner === a.owner && o.prov === a.prov && !o.retreat ? strength(st, [o]) / (wet(st, o) ? RULES.wetHit : 1) : 0), 0);
  for (const to of p.slice(1)) { since = geo.adj[from].find(e => e[0] === to)?.[2] ? 0 : since + pathDays(geo, { ...a, prov: from }, [to]); from = to;
    if (since <= RULES.wetDays) { const there = strength(st, st.armies.filter(o => o.prov === to && !o.retreat && fs.includes(o.owner))); if (there && ours * RULES.wetHit < there) return true; } }
  return false;
}
function march(st, geo, id) {
  const co = st.countries[id], fs = st.wars.filter(w => w.includes(id)).map(w => w[0] === id ? w[1] : w[0]); if (!fs.length) return;
  const foeAt = new Map(), incoming = new Set(st.armies.filter(o => fs.includes(o.owner) && o.path && !o.retreat).map(o => o.path[0]));
  for (const a of st.armies) if (fs.includes(a.owner) && !a.retreat) { if (!foeAt.has(a.prov)) foeAt.set(a.prov, new Set()); foeAt.get(a.prov).add(a.owner); }
  // the player's land counts as invaded from the moment the line is crossed, not when the town is reached (the user's rule, 29 Dec). ponytail: AI realms still answer when the foe reaches the town, history is tuned to that
  if (id === st.player) for (const a of st.armies) if (a.path && !a.retreat && fs.includes(a.owner)) { const i = RM.inProv(geo, a); if (i !== a.prov && st.provinces[i].controller === id) { if (!foeAt.has(i)) foeAt.set(i, new Set()); foeAt.get(i).add(a.owner); } }
  const invaded = [...foeAt.keys()].filter(i => st.provinces[i].owner === id);
  // co.quota = { ฝ่าย: จำนวนคน } (hero.js ตั้งให้ทัพปราบ): ทัพที่ไปรบฝ่ายนั้นมีตรา a.host และรวมกันไม่เกินเท่านี้ ทัพอื่นไม่ไปยุ่งแม้มีศึกด้านอื่นด้วย ทัพที่ใหญ่เกินถูกแบ่ง
  // คนที่ตายในศึกหักจากโควตาแล้ว (battles) ทัพที่เหลือรวมพลมาใหม่ได้เท่าที่ยังเหลือ. ponytail: รู้จักโควตาทีละฝ่ายเดียว
  const qf = fs.find(f => co.quota?.[f]), quota = qf && co.quota[qf]; let sent = quota ? st.armies.reduce((n, a) => n + (a.owner === id && a.host === qf ? armyMen(a) : 0), 0) : 0;
  for (const a of st.armies) {
    if (quota && a.owner === id && a.host !== qf && a.goal == null && !a.retreat && !engaged(st, a) && st.provinces[a.prov].owner === id && quota - sent >= 50) { const need = quota - sent, men = armyMen(a); a.path = null; a.km = 0;
      if (men > need) { const b = { id: st.nextId++, owner: id, prov: a.prov, units: {}, morale: a.morale, path: null, km: 0 }; for (const [u, v] of Object.entries(a.units)) { const k = Math.round(v * need / men); if (v - k) b.units[u] = v - k; if (k) a.units[u] = k; else delete a.units[u]; }
        if (armyMen(b)) st.armies.push(b); }
      a.host = qf; sent += armyMen(a); }
    const mine = quota && a.host === qf, F = !quota ? fs : mine ? [qf] : fs.filter(f => f !== qf), guard = mine ? [] : invaded; if (a.owner === id && a.goal == null && !F.length && !guard.length) continue;
    if (a.owner !== id || a.front || a.retreat || engaged(st, a) || a.manual > st.day || id === st.player && st.provinces[a.prov].siege?.by === id) continue; // a siege the player started is never pulled off
    if (a.goal != null) { // a scripted campaign marches on its goal until the goal is no longer enemy land; while the garrison is stronger it camps next door
      if (fs.includes(st.provinces[a.goal].controller)) {
        const there = strength(st, st.armies.filter(o => o.prov === a.goal && fs.includes(o.owner))), ours = strength(st, st.armies.filter(o => o.owner === id && o.goal === a.goal));
        const p = route(geo, a.prov, a.goal), to = there * 1.5 > ours && p?.length > 1 ? p.at(-2) : a.goal;
        if (a.prov !== to && a.path?.at(-1) !== to) command(st, geo, { type: 'move', army: a.id, to, by: id }); continue;
      }
      delete a.goal;
    }
    // เมืองที่ตั้งเอง (โหมดตัวละคร): ทัพไม่ยกไปตีแดนเขาเอง อยู่รักษาเมืองหลวง ออกไปช่วยเมืองของเราที่ถูกบุกเมื่อสู้ไหว ผู้เล่นสั่งบุกเองได้เสมอ. โหมดอาณาจักรเดิมไม่เปลี่ยน
    if (co.defensive || id === st.player && st.hero?.town?.live && (!guard.length || F.some(f => might(st, f) > 2 * might(st, id)))) { if (a.prov !== co.capital && a.path?.at(-1) !== co.capital) command(st, geo, { type: 'move', army: a.id, to: co.capital, by: id }); continue; } // holds the capital behind its walls
    if (!a.path && incoming.has(a.prov)) continue; // hold and meet them here; two armies chasing each other just swap provinces. ponytail: armies crossing mid-road don't fight
    if (a.path && !badLanding(st, geo, a, [a.prov, ...a.path], fs) && (id === st.player || !guard.length || guard.includes(a.path.at(-1)))) continue;
    const ok = i => canPass(st, id, i); let p = (guard.length && route(geo, a.prov, i => guard.includes(i), false, ok)) || route(geo, a.prov, i => F.some(f => foeAt.get(i)?.has(f)) || F.includes(st.provinces[i].controller), false, ok);
    if (p && badLanding(st, geo, a, p, fs)) { // go round by dry land, or wait on this bank until rested or joined by more men
      const to = p.at(-1), dry = geo.dry ??= { ...geo, adj: geo.adj.map(l => l.filter(e => !e[2])) }; p = route(dry, a.prov, to, false, ok);
      if (!p || p.length < 2 || badLanding(st, geo, a, p, fs)) { a.path = null; a.km = 0; continue; }
      if (id !== st.player || pathDays(geo, a, p.slice(1)) <= RULES.autoDays) { a.path = p.slice(1); a.km = 0; } continue; // the move order would take the short way over the river again
    }
    if (id === st.player && p && pathDays(geo, a, p.slice(1)) > RULES.autoDays) continue; // the player's automation stays near home; a far campaign is the player's own order
    if (p && p.length > 1 && p.at(-1) !== a.path?.at(-1)) command(st, geo, { type: 'move', army: a.id, to: p.at(-1), by: id });
  }
}
// rulers age and die (co.ruler + co.born, year of birth); the heir is next in co.heirs, else a generic one
function rulers(st, ev) {
  const year = (st.year0 || 1764) + st.day / 365;
  for (const [id, co] of Object.entries(st.countries)) {
    if (!co.ruler || !co.born || co.scripted) continue; const age = year - co.born;
    if (rnd(st) > .0004 * 1.1 ** Math.max(0, age - 45)) continue; // ponytail: one curve for everyone, ~0.5%/yr at 45, ~10%/yr at 75
    const old = co.ruler, h = co.heirs?.shift() || { name: 'รัชทายาทของ' + old, born: Math.round(year) - 20 };
    co.ruler = h.name; co.born = h.born; ev.push({ t: 'succession', by: id, old, ruler: h.name });
  }
  for (const a of st.armies) { const g = a.general; if (!g || a.goal != null) continue; g.since ??= st.day; // generals serve ~15-30 years, then retire or die
    if (rnd(st) < .0008 * 1.15 ** Math.max(0, (st.day - g.since) / 365 - 10)) { delete a.general; ev.push({ t: 'retired', by: a.owner, army: a.id, general: g.name }); } }
}
// world events, a monthly roll per realm: a good harvest fills the treasury, plague hits one town
// the lord of the land and the player, monthly: the envoy comes once we have sat near his land for envoyDays, an ignored envoy or a broken promise to leave is defiance, and a defied lord marches when his patience ends
// ponytail: one lord at a time (the nearest), and only the player is asked; AI realms settle such things by war
function envoy(st, geo, ev) {
  const me = st.player, co = st.countries[me]; if (!co) return;
  if (co.overlord) { co.tie = { to: co.overlord, k: 'vassal' }; delete st.envoy; return; } if (co.tie?.k === 'vassal') delete co.tie;
  const L = landlord(st, geo, me), t = co.tie, defy = (to, d) => { like(st, me, to, -d); co.tie = { to, k: 'defied', due: st.day + RULES.envoyGrace }; delete st.envoy; ev.push({ t: 'envoy', kind: 'defied', by: to, target: me }); };
  if (st.envoy && (st.envoy.by !== L || atWar(st, me, L))) delete st.envoy;
  if (t && (!st.countries[t.to] || t.to !== L && !t.rebel)) { delete co.tie; delete co.seen?.[t.to]; return; } // we moved on, or the lord is gone: the slate is clean
  if (st.envoy) { if (st.day - st.envoy.day >= RULES.envoyWait) defy(L, 15); return; }
  if (t?.k === 'leaving' && st.day >= t.due) { honor(co, -5); return defy(L, 30); }
  if (co.rank === 'camp' || co.rank === 'village' && t?.k === 'defied') return; // nobody marches on a few huts: the quarrel waits until it calls itself a town
  if (t?.k === 'defied' && st.day >= t.due && !atWar(st, me, t.to)) { if (command(st, geo, { type: 'declare', by: t.to, target: me }).ok) { ev.push({ t: 'war', by: t.to, target: me }); delete co.tie; delete co.seen?.[t.to]; } return; }
  if (st.hero?.town?.live && L === 'ayutthaya') return; // the character's town has its own dealings with Ayutthaya (hero.js townMonth)
  if (co.rank === 'village' && co.remote === L) return; // a village far out in his wilds (hero.js IRK): he does not care until it calls itself a town
  if (t || !L || atWar(st, me, L) || blocMight(st, L) < blocMight(st, me) * RULES.envoyMight) return;
  (co.seen ??= {})[L] ??= st.day; if (st.day - co.seen[L] >= RULES.envoyDays / (perksOf(co).marked ? 2 : 1)) { st.envoy = { by: L, day: st.day }; ev.push({ t: 'envoy', by: L, target: me }); }
}
// letters to the player, monthly: tribute rounds, levy calls, two lords at war, offers of friendship; an unanswered letter takes its default answer after letterDays
function letters(st, geo, ev) {
  const me = st.player, co = st.countries[me]; if (!co) return; if (st.day % 360 === 0) { honor(co, 1); for (const k in co.sent || {}) if (--co.sent[k] <= 0) delete co.sent[k]; }
  for (const m of [...(st.mail || [])]) if (st.day - m.day >= RULES.letterDays) { const r = command(st, geo, { type: 'reply', by: me, id: m.id, pick: MAIL[m.kind][2] }); st.mail = st.mail.filter(x => x !== m); ev.push({ t: 'mission', by: m.by, target: me, ok: false, text: `ไม่ได้ตอบสาส์นเรื่อง${MAIL[m.kind][0]} · ${r.note || ''}` }); }
  if (co.lord2 && !st.countries[co.lord2]) delete co.lord2; if (co.lord2 && !co.overlord) { co.overlord = co.lord2; delete co.lord2; }
  for (const L of Object.keys(co.trib || {})) if (![co.overlord, co.lord2].includes(L)) delete co.trib[L];
  for (const L of [co.overlord, co.lord2]) { const T = L && co.trib?.[L]; if (!T) continue; if (st.day >= T.due) post(st, ev, { kind: 'tribute', by: L, gold: Math.round(T.owed) });
    T.called ??= st.day; const w = L === co.overlord && st.wars.filter(x => x.includes(L) && x[2] > T.called).sort((a, b) => b[2] - a[2])[0]; if (w && !small(co)) { T.called = st.day; co.called = (co.called || 0) + 1; post(st, ev, { kind: 'levy', by: L, foe: w[0] === L ? w[1] : w[0] }); } }
  if (small(co)) return; // other realms do not write to a camp or a village
  if (co.overlord && co.lord2 && atWar(st, co.overlord, co.lord2)) post(st, ev, { kind: 'side', by: co.overlord, b: co.lord2 });
  if (aiPerk(co)) { co.crew ??= RULES.crew; const home = st.settlements.some(x => st.provinces[x.prov].controller === me && x.b.press); if (st.sick?.[co.capital]) co.crew = Math.round(co.crew * (1 - RULES.crewSick));
    if (st.day % 360 === 0 && !home) { co.crew = Math.round(co.crew * (1 - RULES.crewAge)); ev.push({ t: 'mission', by: me, target: me, ok: false, text: `คนดั้งเดิมของเราเหลือ ${co.crew} คน ความรู้หายไปกับคนที่จากไป (โรงพิมพ์ช่วยเก็บความรู้ไว้ได้)` }); }
    for (const x of new Set([...(co.pacts || []), ...(co.routes || []).map(r => st.provinces[r.to].controller)])) { const t = st.countries[x]; if (t && x !== me && t.tech.land < co.tech.land - 1 && rnd(st) < RULES.leak) { t.tech.land++; ev.push({ t: 'mission', by: x, target: me, ok: false, text: `ความรู้ของเรารั่วไปถึง${t.name} เทคของเขาขึ้นเป็น ${t.tech.land}` }); } } }
  if (!co.factory) { const port = st.provinces.findIndex((p, i) => p.controller === me && geo.seats[i].coast && GOODS[geo.seats[i].res]?.[2] === 'trade'), all = port >= 0 ? [...WEST].filter(x => st.countries[x]?.ships > 0 && !atWar(st, me, x) && opinion(st, x, me) >= -20) : [], W = all[st.day / 30 % all.length | 0]; if (W && rnd(st) < RULES.factoryChance) post(st, ev, { kind: 'factory', by: W, prov: port }); }
  else if (!st.countries[co.factory.by] || st.provinces[co.factory.prov]?.controller !== me || atWar(st, me, co.factory.by)) delete co.factory;
  if (rnd(st) < RULES.refugeChance) { const h = geo.seats[co.capital], town = st.settlements.find(x => x.prov === co.capital), src = st.settlements.filter(x => { const c = st.provinces[x.prov].controller; return c !== me && x.pop > 1000 && dist(h, x) < 600 && (st.sick?.[x.prov] || st.provinces[x.prov].siege || st.provinces[x.prov].controller !== st.provinces[x.prov].owner); })[0];
    if (town && src) post(st, ev, { kind: 'refuge', by: st.provinces[src.prov].controller || '', n: Math.min(500, Math.round(src.pop * .01)), src: src.id, town: town.id }); }
  for (const x of neighbours(st, geo, me).slice(0, 6)) { const t = st.countries[x]; if (x === me || !t || t.overlord || atWar(st, me, x) || allies(st, me).includes(x) || opinion(st, x, me) < 0) continue;
    if (Object.keys(st.countries).some(f => atWar(st, x, f) && atWar(st, me, f)) && rnd(st) < RULES.friendChance) post(st, ev, { kind: 'friend', by: x }); }
}
function events(st, ev) {
  for (const [id, co] of Object.entries(st.countries)) {
    if (rnd(st) < RULES.harvest) { const gain = 20; co.treasury += gain; ev.push({ t: 'event', kind: 'harvest', by: id, gain }); }
  }
}
// ---------- disease: st.sick = { province: months left }, st.immune = { province: day immunity ends } ----------
export function outbreak(st, i, ev, months = RULES.sickMonths, force = false) { // force: a historical epidemic ignores immunity
  if (st.sick?.[i] || !force && st.immune?.[i] > st.day) return false; delete st.immune?.[i]; (st.sick ??= {})[i] = months; const by = st.provinces[i].controller;
  if (ev && by && !Object.keys(st.sick).some(j => +j !== i && st.provinces[j].controller === by)) ev.push({ t: 'outbreak', by, prov: i }); // logged once per realm, not per town
  return true;
}
const big = (st, i) => st.settlements.some(t => t.prov === i && t.pop >= 10000) ? 2 : 1;
const health = (st, i) => Math.max(.1, 1 - BUILDINGS.hospital.health * Math.max(0, ...st.settlements.filter(t => t.prov === i).map(t => t.b.hospital || 0)));
// how a town lives makes its own outbreaks (no dice per realm any more): crowding, markets, ports, rains, siege, an empty treasury, soldiers camped in it
function riskOf(st, geo, t) {
  const p = st.provinces[t.prov], co = st.countries[p.controller], men = st.armies.reduce((n, a) => n + (a.prov === t.prov ? armyMen(a) : 0), 0);
  return RULES.sickBase * (t.pop >= 10000 ? 3 : t.pop >= 2000 ? 1.5 : .5) * (1 + .5 * (t.b.market || 0)) * (geo.seats[t.prov].coast ? 1.5 : 1) * (monsoon(st, geo.seats[t.prov]) ? 2 : 1)
    * (p.siege ? 3 : 1) * (co && co.treasury <= 0 ? 2 : 1) * (men > 10000 ? 2 : 1) * (p.closed ? .5 : 1) * health(st, t.prov) * (landOf(geo, t.prov).sick ?? 1);
}
function disease(st, geo, ev) {
  for (const t of st.settlements) if (rnd(st) < riskOf(st, geo, t)) outbreak(st, t.prov, ev);
  const sick = Object.keys(st.sick || {}).map(Number), tech = i => st.countries[st.provinces[i].controller]?.tech.land || 2;
  for (const i of sick) {
    const f = 1 - RULES.sickToll * health(st, i) * (tech(i) >= RULES.vaccineTech ? .5 : 1), p = st.provinces[i]; p.pop = Math.round(p.pop * f); for (const t of st.settlements) if (t.prov === i) t.pop = Math.round(t.pop * f);
    const go = (j, k) => !st.provinces[i].closed && !st.provinces[j].closed && rnd(st) < k * big(st, i) * big(st, j) * (tech(j) >= RULES.quarantineTech ? .5 : 1) && outbreak(st, j, ev); // closed gates stop it both ways
    for (const [j] of geo.adj[i]) go(j, RULES.spreadLand);
    if (geo.seats[i].coast) for (const [j] of geo.sea[i]) go(j, RULES.spreadSea);
    if (--st.sick[i] <= 0) { delete st.sick[i]; (st.immune ??= {})[i] = st.day + RULES.immuneDays; }
  }
  for (const a of st.armies) { const g = st.provinces[a.prov].siege, camp = g?.by === a.owner && st.day - (g.since ?? st.day) > RULES.siegeSickDays; // camp fever
    if (st.sick?.[a.prov] || camp) for (const u in a.units) a.units[u] = Math.max(1, Math.round(a.units[u] * (1 - RULES.sickArmy))); }
  if (st.immune) for (const k in st.immune) if (st.immune[k] <= st.day) delete st.immune[k];
}

// ---------- history: notable events and the player's orders, newest last, capped ----------
const LOGGED = new Set(['uprising', 'plot', 'infra', 'plan', 'lord', 'refit', 'fleet', 'lair', 'prospect', 'lore', 'outbreak', 'retired', 'naval', 'offer', 'envoy', 'mail', 'mission', 'succession', 'history', 'war', 'peace', 'occupied', 'shattered', 'destroyed', 'founded', 'built', 'project', 'ships', 'pirate', 'event', 'bankrupt', 'abandoned']);
export const record = (st, list) => { if (!list.length) return; st.log.push(...list.map(e => ({ day: st.day, ...e }))); if (st.log.length > RULES.logMax) st.log.splice(0, st.log.length - RULES.logMax); };

// a realm leaves the world (scripted collapse): everything that points at it goes; its land and armies must already be handed on
export function removeRealm(st, id) {
  st.wars = st.wars.filter(w => !w.includes(id)); st.queue = st.queue.filter(q => q.by !== id); st.offers = (st.offers || []).filter(o => o.by !== id && o.to !== id);
  st.armies = st.armies.filter(a => a.owner !== id);
  for (const p of st.provinces) { if (p.siege?.by === id) delete p.siege; }
  for (const co of Object.values(st.countries)) { if (co.overlord === id) delete co.overlord; if (co.allies) co.allies = co.allies.filter(x => x !== id); if (co.access) co.access = co.access.filter(x => x !== id); }
  if (st.truces) st.truces = st.truces.filter(t => !t.includes(id));
  (st.gone ??= {})[id] = st.countries[id].name; delete st.countries[id]; // the name stays for the history log
}

// ---------- new save: the player founds a realm of their own on unclaimed land ----------
// force: carve the province out of whoever holds it (only at world creation, never in play)
// nomads: the realm whose capital is a player-founded site may move it. campOf = that site (or undefined)
export const campOf = (st, geo, id) => (st.extraSites || []).find(x => geo.index[x.id] === st.countries[id]?.capital);
// realms whose camp arrives today
export const campsDue = st => Object.keys(st.countries).filter(id => st.countries[id].move?.due <= st.day);
// the camp arrives: its site moves, the map is rebuilt around it (mkGeo(extraSites) → geo) and the world is carried over; returns the new geo
// ponytail: migrate() is a world-wide reset of marching armies, sieges and outbreaks, once per move; give camps a mobile province if nomads become common
export function moveCamp(st, og, mkGeo, factions, id) {
  const co = st.countries[id], site = campOf(st, og, id), m = co.move; delete co.move; if (!site || !m) return og;
  site.lon = m.lon; site.lat = m.lat; const geo = mkGeo(st.extraSites); migrate(st, og, geo, factions);
  const town = st.settlements.find(t => t.prov === co.capital && t.seat); if (town) { town.lon = m.lon; town.lat = m.lat; }
  record(st, [{ t: 'camp', by: id, prov: co.capital }]); return geo;
}
export function addRealm(st, geo, { id, name, color = '#8e2b2b', prov, men = 2000, force = false }) {
  if (!/^[a-z][a-z0-9_]{1,23}$/.test(id || '') || st.countries[id]) return { ok: false, reason: 'id ฝ่ายไม่ถูกต้องหรือซ้ำ' };
  const p = st.provinces[prov]; if (!p) return { ok: false, reason: 'ไม่พบจังหวัด' }; if (p.owner && !force) return { ok: false, reason: 'จังหวัดนี้มีเจ้าของแล้ว' }; delete p.siege;
  const s = geo.seats[prov]; p.owner = p.controller = id;
  st.countries[id] = { name, color, treasury: 100, manpower: 2000, tech: { land: 2 }, ships: 0, capital: prov };
  // a free town already standing there becomes our capital; otherwise a new one is founded on the seat
  if (!st.settlements.some(t => t.prov === prov && t.seat)) st.settlements.push({ id: st.nextId++, name: name.slice(0, 20), prov, lon: s.lon, lat: s.lat, pop: 1000, b: {}, seat: true });
  st.armies.push({ id: st.nextId++, owner: id, prov, units: { levy: men }, morale: 1, path: null, km: 0 });
  return { ok: true };
}

// ---------- chat → orders: the host LLM answers with a ```orders JSON block; only the player's realm can be ordered ----------
// our provinces, where our armies stand, and two rings of neighbours (capped)
const near = (st, geo, me) => { const set = new Set(); st.provinces.forEach((p, i) => { if (p.controller === me) set.add(i); }); for (const a of st.armies) if (a.owner === me) set.add(a.prov);
  for (let k = 0; k < 2; k++) for (const i of [...set]) for (const [j] of geo.adj[i]) set.add(j); return [...set].slice(0, 80); };
// realms that matter to us: at war with us, our friends, those next door, then the nearest capitals (a host can't target a realm it never heard of)
const neighbours = (st, geo, me) => { const home = geo.seats[st.countries[me].capital], byDist = Object.keys(st.countries).sort((a, b) => dist(geo.seats[st.countries[a].capital], home) - dist(geo.seats[st.countries[b].capital], home));
  return [...new Set([...st.wars.filter(w => w.includes(me)).flat(), ...allies(st, me), ...near(st, geo, me).map(i => st.provinces[i].controller), ...byDist])].filter(k => k && k !== me && st.countries[k]).slice(0, 15); };
export function orderGuide(st, geo) {
  const me = st.player, co = st.countries[me], named = geo.seats.map((x, i) => i).filter(i => geo.seats[i].name);
  const name = i => geo.seats[i].name || st.settlements.find(t => t.prov === i)?.name || 'ชนบทใกล้' + geo.seats[named.reduce((b, j) => dist(geo.seats[j], geo.seats[i]) < dist(geo.seats[b], geo.seats[i]) ? j : b, named[0])].name; // ponytail: O(n) per filler named
  return [`คำสั่งที่ใช้ได้ (ตอบเป็นบล็อก \`\`\`orders [ ... ] \`\`\` ฝ่าย ${me} เท่านั้น จังหวัดใส่เป็น id ได้):`,
    '{"type":"move","army":ID,"to":"จังหวัด"} · {"type":"retreat","army":ID} · {"type":"recruit","prov":"จังหวัด","unit":"' + [...Object.keys(UNIT_TYPES), ...Object.keys(st.units || {}).filter(u => !st.units[u].by || st.units[u].by === me)].filter(u => unitOf(st, u).tech <= co.tech.land).join('|') + '","men":N} (ยูนิตอื่นต้องรอเทคสูงขึ้นหรือวิจัยด้วย project; ม้าและรถถังชนะทหารราบ หน่วยสกัดชนะม้าและรถถัง ทหารราบชนะหน่วยสกัด ปืนใหญ่ชนะทหารราบกับหน่วยสกัดแต่แพ้ม้าและรถถัง)',
    ...(campOf(st, geo, me) ? [`{"type":"camp","lon":X,"lat":Y} ย้ายค่ายหลวงทั้งค่ายไปตั้งที่ใหม่ (คนไม่เกิน ${RULES.campPop} · วันละ ${RULES.campSpeed} กม. · ทัพในค่ายไปด้วย · ตั้งในแดนคนอื่นได้แต่เขาจะไม่พอใจ)${co.move ? ` · กำลังย้าย ถึงวัน ${co.move.due}` : ''} · "ย้ายค่าย/รื้อค่าย/อพยพไป…" = camp`] : []),
    '{"type":"found","lon":X,"lat":Y,"name":"ชื่อ"} · {"type":"build","settlement":ID,"building":"farm|market|barracks|fort|hospital"} (เมืองละ 1 อย่างต่อครั้ง) · {"type":"ships","prov":"จังหวัด","n":N,"hull":"fast|heavy|raider|carrier"} (เรือเร็ว ชนะเรือซุ่ม · เรือใหญ่ ชนะเรือเร็ว · เรือซุ่ม ชนะเรือใหญ่ · เรือบรรทุกเครื่องบิน เทค 7) · {"type":"lines","focus":"foot|shock|anti|guns"} (โรงงานเน้นผลิตอาวุธแบบไหน ไม่ใส่ focus = แบ่งตามที่ทัพขาด) · {"type":"refit","what":"army|ships"} (เปลี่ยนอาวุธทหารเก่าหรือเรือเก่าทั้งหมดเป็นรุ่นใหม่) · {"type":"trade","prov":"เมืองท่าของเรา","to":"เมืองท่าปลายทาง","n":จำนวนเรือ (0 = เลิก)}',
    '{"type":"declare","target":"ฝ่าย"} (ถ้าเสียเปรียบระบบจะขอ "confirm":true) · {"type":"peace","target":"ฝ่าย","annex":true|false} หรือเรียกเป็นรายเมือง {"type":"peace","target":"ฝ่าย","provs":["จังหวัด",...]} (ได้ไม่เกินจำนวนเมืองที่ยึดได้สุทธิ · สันติภาพทุกแบบ = สงบศึก 5 ปี) · {"type":"project","id":"a-z","name":"ชื่อ","tech":N,"needs":["musket","barracks"]} (needs = ยูนิต/อาคารที่ต้องมีอยู่แล้วก่อนเริ่ม ไม่ใช่สิ่งที่จะได้ ปกติไม่ต้องใส่)',
    'การทูต (อีกฝ่ายอาจปฏิเสธ ระบบจะบอกเหตุผล): {"type":"alliance","target":"ฝ่าย"} · {"type":"vassal","target":"ฝ่าย"} (ให้เขาเป็นประเทศราชเรา) · {"type":"submit","target":"ฝ่าย"} (เรายอมเป็นประเทศราช) · {"type":"break","target":"ฝ่าย"} (ยกเลิกพันธมิตร/สิทธิ์ผ่านแดน) · {"type":"access","target":"ฝ่าย"} (ขอทางผ่านแดนเขา) · {"type":"access","target":"ฝ่าย","give":true} (ให้เขาผ่านแดนเรา) · {"type":"gift","target":"ฝ่าย","gold":N} · ' + `ก่อโรคโดยตั้งใจ 3 ขั้น: 1) ศึกษาตำราโรค {"type":"lore"} (${RULES.loreCost} เงิน ${RULES.loreDays} วัน) 2) เพาะเชื้อจากเมืองเราที่กำลังมีโรคหรือเพิ่งหาย {"type":"strain","prov":"จังหวัด"} (${RULES.strainCost} เงิน · รั่วระบาดในเมืองเรา ${RULES.strainLeak * 100}%) 3) ปล่อยเชื้อ {"type":"plague","prov":"จังหวัด"} (ใช้เชื้อ 1 ชุด · ได้เฉพาะเมืองศัตรูติดแดนเราหรือที่เราล้อมอยู่ · ${RULES.plotCost} เงิน · สำเร็จ ${RULES.plotWorks * 100}% · ถูกจับได้ ${RULES.plotCaught * 100}% แล้วทุกประเทศเกลียดเราและเหยื่อประกาศสงคราม · โรคอาจลามกลับมาแดนเรา · ระบบแจ้งผลให้ผู้เล่นเองหลังคำสั่งทำงาน ห้ามเล่าว่าสำเร็จหรือล้มเหลวล่วงหน้า)` + ' · {"type":"general","army":ID,"name":"ชื่อแม่ทัพ"}',
    'ผู้เล่นพูดภาษาธรรมดา ไม่ใช้ชื่อคำสั่ง ให้ตีความเจตนาแล้วแปลงเอง ตัวอย่าง: "ยกทัพ/เคลื่อนพล/ไปตั้งรับที่…" = move · "ถอย/หนี/ถอนทัพ" = retreat · "เกณฑ์ไพร่/ระดมพล/หาทหารเพิ่ม/ฝึกทหารปืน" = recruit · "สร้าง/ขยาย/ทำนา/เปิดตลาด/ตั้งค่าย/ก่อกำแพง" = build · "ตั้งหมู่บ้าน/บุกเบิก/ส่งคนไปอยู่" = found · "ต่อเรือ/สร้างกองเรือ" = ships · "ส่งเรือไปค้า/เปิดเส้นทางค้า/แต่งสำเภาไป…" = trade · "ตีเมือง/บุก/ทำศึกกับ/ไม่ไว้หน้า…" = declare (+ move ทัพไปเมืองเขา) · "สงบศึก/เจรจา/ขอหย่าศึก/ยอมความ" = peace · "ขอเมือง…/เอาเมือง…มาเป็นของเรา" = peace provs · "ยึดทั้งหมด/ผนวก/กลืนแผ่นดิน" = peace annex · "ผูกมิตร/ทำไมตรี/ขอเป็นพันธมิตร" = alliance · "ให้ยอมสวามิภักดิ์/ให้ส่งบรรณาการมา" = vassal · "ยอมอ่อนน้อม/ขอเป็นเมืองขึ้น" = submit · "ตัดไมตรี/เลิกเป็นพันธมิตร/ปิดด่าน" = break · "ขอทางผ่าน/ขอยืมทาง" = access · "เปิดด่านให้…ผ่าน" = access give · "ส่งของขวัญ/ส่งบรรณาการ/ติดสินบน/ซื้อใจ" = gift · "แต่งตั้งแม่ทัพ/ให้…คุมทัพ" = general · "ค้นคว้า/ให้ช่างฝรั่งคิด/พัฒนาอาวุธ" = project · "แอบปล่อยโรค/วางยา/ส่งคนป่วยเข้าไป" = plague · "ให้หมอหลวงศึกษาโรค/หาวิธีทำให้เกิดโรค" = lore · "เก็บเชื้อ/เพาะเชื้อจากเมือง…" = strain · "ปิดเมือง/ปิดประตูเมือง/กักโรค" = quarantine · "เปิดเมือง" = quarantine open · "สร้างโรงหมอ/โอสถศาลา" = build hospital',
    'ตีความตัวเลขไทย (หมื่น = 10000 · สองพัน = 2000 · ครึ่งหนึ่ง/ทั้งหมด = คำนวณจากที่มี) · "ทัพหลวง/ทัพใหญ่" = กองทัพเราที่ใหญ่สุด · ประโยคเดียวสั่งได้หลายคำสั่ง ให้ใส่ครบทุกข้อ · ถ้ากำกวมจริงหรือไม่มีคำสั่งรองรับ ให้ถามกลับหรือบอกตรงๆ ว่าทำไม่ได้ อย่าแต่งว่าทำให้แล้ว',
    `วัน ${st.day} · กำลังทัพเรา ${Math.round(might(st, me))} · เงิน ${Math.floor(co.treasury)} · กำลังพล ${co.manpower} · เรือ ${co.ships} · เทค ${co.tech.land} · สงคราม: ${st.wars.filter(w => w.includes(me)).map(w => w[0] === me ? w[1] : w[0]).map(f => `${f} (เรือ ${st.countries[f].ships} · เรายึดเขา ${st.provinces.filter(p => p.owner === f && p.controller === me).length} เขายึดเรา ${st.provinces.filter(p => p.owner === me && p.controller === f).length} จังหวัด)`).join(', ') || '-'}${co.blockade > st.day ? ' · ⚓ ถูกปิดอ่าว ภาษีลด' : ''}`,
    'ทัพเรือ: ข้ามทะเลขณะกองเรือศัตรูแรงกว่า (จำนวน ประเภท เทค) และมีท่าในระยะ จะถูกสกัดจมทหารได้ถึง 30% มีกองเรือเราจอดต้นทางหรือปลายทางเสียแค่ครึ่ง · เรือใหญ่เทค 3+ ที่จอดหน้าเมืองยิงช่วยศึกบนฝั่งได้ถึง 25% · แคว้นที่รบกับเราและมีเรือส่งกองเรือมาถึงท่าเราได้ทั้งทางทะเลและแม่น้ำใหญ่ รบกันวันต่อวัน จำนวนเรือ เทค อาวุธจากโรงงาน และแม่ทัพเรือตัดสิน ฝ่ายที่แพ้หน้าท่าตัวเองถูกปิดอ่าว (ต่อเรือเพิ่มด้วย ships) · เส้นทางค้า (trade): เรือแล่นระหว่างเมืองท่า ได้เงินทุกเดือน ยิ่งไกลและสินค้าต่างกันยิ่งได้มาก หยุดจ่ายเมื่อถูกปิดอ่าวหรือรบกับปลายทาง · โจรสลัดปล้นเรือค้าได้ทุกเดือน (เส้นทางไกลเสี่ยงกว่า) เรือที่ไม่ได้ออกค้าคือเรือคุ้มกัน มีเท่าจำนวนเรือค้าก็ปลอดภัย',
    `น้ำหนักทัพ: ทัพไม่เกิน ${RULES.marchFree} นายเดินวันละ ${RULES.armySpeed} กม. ทุก 10 เท่าช้าลง ${RULES.marchDrag * 100}% (หมื่นนาย 15 กม. แสนนาย 10 กม.) ช่วงเดินทัพค่าบำรุงแพงขึ้นสูงสุด ${RULES.roadUpkeep * 100}%`,
    `อาวุธ: โรงงานอาวุธผลิตเข้าคลังทุกเดือน รบแล้วอาวุธสึก ผลิตไม่ทัน = หน่วยปืนอ่อนลงทีละน้อย ไม่มีกระสุนแยกต่างหาก · เสบียง: ทัพนอกแดนเรา/พันธมิตร ค่าบำรุง 2 เท่า · อยู่ได้โดยไม่เสียคน ไพร่ 1 เดือน ปืนคาบศิลา 2 ไรเฟิล 3 ทหารราบ/ยานเกราะ 4 (ทัพผสมนับหน่วยที่แย่สุด) เลยจากนั้นล้มตายเดือนละ ${RULES.attrition * 100}% (×2 ไม่มีแดนเราติดกัน · ×2 หน้าฝน พ.ค.–ต.ค. ในเอเชีย · ×2 ยานเกราะไม่มีน้ำมัน · ×½ มีแหล่งอาหาร) · ทัพริมทะเลไม่เสียคนถ้าเรือเราพอขนทั้งทัพและไม่ถูกปิดอ่าว · ${monsoon(st, geo.seats[co.capital]) ? '🌧 ตอนนี้หน้าฝน ไม่ควรยกทัพลึก' : 'ตอนนี้หน้าแล้ง'} · ทัพเรานอกแดน: ${st.armies.filter(a => a.owner === me && a.abroad).map(a => `${a.id} ${a.abroad}/${supplyOf(st, a)} เดือน`).join(', ') || '-'} · ระบบอัตโนมัติจะไม่ยกทัพไปไกลเกิน ${RULES.autoDays} วันเดิน ศึกไกลต้องสั่ง move เอง`,
    'วัสดุก่อสร้าง (ไม่มีในแดน = ต้องนำเข้า ราคา ×' + RULES.importCost + '): ' + Object.entries(BUILD_NEEDS).map(([k, g]) => `${BUILDINGS[k]?.name || 'เรือ'} ใช้${GOODS[g]?.[0] || (g === 'food' ? 'แหล่งอาหาร' : 'สินค้าการค้า')}${dear(co, k) > 1 ? ' ✗' : ' ✓'}`).join(' · '),
    ...(aiPerk(co) ? ['ทีม AI และหุ่นยนต์ของเรา (มีผลในระบบจริง): วิจัย project และก่อสร้างเร็วขึ้นเท่าตัว ค่าวิจัยครึ่งราคา ภาษี ×1.5 และแรงงานหุ่นได้เงินเพิ่มเดือนละ ' + RULES.aiGold] : []),
    `ตำราโรค: ${co.lore ? 'มีแล้ว' : 'ยังไม่มี'} · เชื้อพร้อมใช้: ${co.strain || 0} ชุด · เมืองที่ปิดประตู: ${st.provinces.map((p, i) => p.closed && p.controller === me ? i : -1).filter(i => i >= 0).map(name).join(', ') || '-'} · ปิดเมือง {"type":"quarantine","prov":"จังหวัด"} (เปิดคืน "open":true) โรคไม่เข้าไม่ออก แต่ไม่มีการค้าและภาษีหาย ${Math.round((1 - RULES.closedTax) * 100)}%`,
    'โรคระบาดในแดนเรา (จังหวัด·เหลือกี่เดือน): ' + (Object.entries(st.sick || {}).filter(([i]) => st.provinces[i].controller === me).map(([i, m]) => `${i} ${name(+i)}·${m}`).join(', ') || '-') + ` · โรคลามไปเมืองติดกันและเมืองท่า โรคเกิดเองง่ายในเมืองแออัด มีตลาด เมืองท่า หน้าฝน ถูกล้อม คลังหมด หรือทหารตั้งค่ายหมื่นขึ้นไป · โอสถศาลา (build hospital) ลดโอกาสเกิดและคนตายระดับละ 30% · เทค ${RULES.quarantineTech} ลามช้าลงครึ่งหนึ่ง เทค ${RULES.vaccineTech} คนตายครึ่งหนึ่ง · ทัพในเมืองที่มีโรคหรือล้อมเมืองนานเกิน ${RULES.siegeSickDays} วัน เสียคนเดือนละ ${RULES.sickArmy * 100}%`,
    'ธรรมเนียมของฝ่ายที่เกี่ยวข้องตอนนี้ (ถ้อยคำที่ผิดธรรมเนียมเขาให้ tone ติดลบ ถูกธรรมเนียมให้ tone บวก):\n' + (cultureBrief([co.cul, ...[st.envoy?.by, co.tie?.to, co.overlord, ...(st.mail || []).map(m => m.by), ...st.wars.filter(w => w.includes(me)).flatMap(w => w.slice(0, 2)), ...near(st, geo, me).map(i => st.provinces[i].owner)].map(peopleOf)].filter(Boolean).slice(0, 8)) || '-'),
    'กองทัพ: ' + st.armies.filter(a => a.owner === me).map(a => `${a.id}@${name(a.prov)} ${armyMen(a)} นาย`).join(' · '),
    'แหล่งใต้ดินที่เทคเราเห็นแล้วแต่ยังไม่ได้คุม (ใกล้สุด): ' + (geo.seats.map((x, i) => i).filter(i => seesDeep(co, geo.seats[i].deep) && st.provinces[i].controller !== me).sort((i, j) => dist(geo.seats[i], geo.seats[co.capital]) - dist(geo.seats[j], geo.seats[co.capital])).slice(0, 6).map(i => `${GOODS[geo.seats[i].deep][0]}@${i} ${name(i)} (${st.provinces[i].controller || 'ว่าง'})`).join(' · ') || '-'),
    'ภูมิประเทศ (มีผลจริง): ' + Object.values(TERRAIN).filter(t => t.note !== 'ไม่มีผลพิเศษ').map(t => `${t.name} = ${t.note}`).join(' · ') + ' · เมืองเรา: ' + [...new Set(st.provinces.flatMap((p, i) => p.controller === me && geo.seats[i].terrain ? [`${name(i)} ${TERRAIN[geo.seats[i].terrain].name}`] : []))].slice(0, 12).join(', '),
    'ทรัพยากรที่เราคุม: ' + ((co.goods || []).map(g => `${GOODS[g][0]} (${goodEffect(g)})`).join(', ') || '-') + ' · แย่งเมืองที่มีทรัพยากรที่เราไม่มีได้ ช้าง/ม้าเพิ่มกำลังทัพ เหล็กทำให้ทหารปืนถูกลง',
    'เมือง (id เมือง ≠ id จังหวัด; build ใช้ settlement = id เมือง, move/recruit ใช้ id จังหวัด): ' + st.settlements.filter(s => st.provinces[s.prov].controller === me).map(s => `เมือง ${s.id} ${s.name} (จังหวัด ${s.prov})`).join(' · '),
    `ผู้ปกครอง: ${co.ruler || '-'}${co.overlord ? ' · เป็นประเทศราชของ ' + co.overlord : ''} · พันธมิตร: ${allies(st, me).join(', ') || '-'} · ผ่านแดนได้: ${Object.keys(st.countries).filter(k => st.countries[k].access?.includes(me)).join(', ') || '-'} · ให้ผ่านแดนเรา: ${(co.access || []).join(', ') || '-'} · สงบศึก: ${(st.truces || []).filter(t => t[2] > st.day && t.includes(me)).map(t => `${t[0] === me ? t[1] : t[0]} อีก ${Math.ceil((t[2] - st.day) / 30)} เดือน`).join(', ') || '-'} · ข้อเสนอรอตอบ: ${(st.offers || []).filter(o => o.to === me).map(o => o.by + ' ขอสงบศึก (สั่ง peace เพื่อรับ)').join(', ') || '-'}`,
    `เจ้าแผ่นดินข้างเคียง: ${st.envoy ? `ข้าหลวงของ ${st.envoy.by} มาถามว่าเราเป็นใครและขึ้นกับใคร รอคำตอบอีก ${Math.max(0, RULES.envoyWait - (st.day - st.envoy.day))} วัน (ไม่ตอบ = แข็งเมือง)` : co.tie ? `${co.tie.to} · สถานะ ${({ vassal: 'เมืองขึ้น', tenant: 'ผู้เช่าที่', free: 'เขารับรองว่าเราอิสระ', defied: 'แข็งเมือง เขาจะยกทัพมา', leaving: 'รับปากว่าจะย้ายออก' })[co.tie.k]}${co.tie.due ? ` ถึงวัน ${co.tie.due}` : ''}` : '-'} · ตอบด้วย {"type":"answer","pick":"submit|rent|free|leave","tone":-10..10} (tone = ถ้อยคำของผู้เล่นสุภาพนอบน้อมแค่ไหน ผลตัดสินด้วยคะแนนของระบบ ห้ามเล่าผลเองก่อนระบบตอบ) · "ยอมขึ้น/ขอส่งส่วย/ขอพึ่งบารมี" = submit · "ขอเช่าที่/ขออาศัยทำกิน/จะจ่ายค่าที่" = rent · "เราไม่ขึ้นกับใคร/เราเป็นอิสระ" = free · "จะย้ายออก/ขอเวลาเก็บของ" = leave`,
    `คณะทูต (เดินทางจริง ตัดสินด้วยคะแนนตอนไปถึง): {"type":"mission","target":"ฝ่าย","ask":"greet|pact|access|alliance|vassal|submit|china","gift":เงิน,"pledge":"oath|hostage|marriage","tone":-10..10} · ต้อง greet ก่อนขออย่างอื่น · pact = สัญญาการค้า (ไม่มีแล้วเส้นทางค้าได้ ${RULES.tradeNoPact * 100}% และส่งคาราวานไม่ได้) · submit ซ้ำกับเจ้าที่สอง = สองฝ่ายฟ้า · china = ทูตบรรณาการไปจีน (target = ผู้ครองกวางโจว ใช้เรือ ${RULES.chinaShips} ลำ ${RULES.chinaDays} วัน) · รู้จักแล้ว: ${(co.known || []).join(', ') || '-'} · สัญญาการค้า: ${(co.pacts || []).join(', ') || '-'} · หลักประกันที่ให้ไว้: ${Object.entries(co.pledge || {}).map(([k, v]) => k + ' ' + v).join(', ') || '-'} · ชื่อเสียงเรื่องรักษาคำ ${co.honor || 0}${co.lord2 ? ' · ขึ้นกับ ' + co.lord2 + ' ด้วย (สองฝ่ายฟ้า)' : ''}`,
    `สาส์นรอคำตอบ: ${(st.mail || []).map(m => `id ${m.id} ${MAIL[m.kind][0]} จาก ${m.by || 'ผู้คน'} (ตอบ ${Object.keys(MAIL[m.kind][1]).join('|')})`).join(' · ') || '-'} · ตอบด้วย {"type":"reply","id":N,"pick":"..."} · คาราวานทางบก: {"type":"trade","prov":เมืองเรา,"to":เมืองเขา,"land":true,"n":1-${RULES.caravanCap}} · สงบศึกแบบกวาดต้อนผู้คน: เพิ่ม "folk":true ใน peace · ฝ่ายของเรา: ${factionBook(st, me).map(f => f.name).join(', ')}`,
    `กองเรือของเรา: ${(co.squads || []).map(q => `กอง ${q.id} ${q.n} ลำ ${q.due ? 'กำลังไป ' + name(q.to) : '@' + q.at + ' ' + name(q.at)}`).join(' · ') || '-'} · เรือว่าง ${freeShips(co)} · รังโจรสลัด: ${(st.lairs || []).map(l => `${l.prov} ${name(l.prov)} ${l.n} ลำ`).join(' · ') || '-'} · {"type":"squad","prov":เมืองท่าเรา,"n":ลำ} ตั้งกอง · {"type":"sail","squad":id,"to":จังหวัดชายฝั่ง} (ถึงรังโจรสลัดแล้วรบเอง ถึงท่าศัตรูด้วยเรือมากกว่าแล้วปิดอ่าว) · {"type":"disband","squad":id} · {"type":"steward","on":true} มอบงานก่อสร้างให้เสนาบดี`,
    ...(st.hero ? [`ผู้เล่นคือ ${st.hero.name} คนจากอนาคต · สุขภาพ ${st.hero.hp ?? 100} · ของที่เหลือ: ${(st.hero.kit || []).join(', ') || 'พังหมด'} แบต ${st.hero.charge ?? 100}% · สหาย AI ชื่อ ${st.hero.ai?.name || 'ไอริส'} (ภักดีและอยู่กับผู้เล่นตลอด ไม่เคยทิ้ง) · เล่าเรื่องให้เห็นของเหล่านี้ แต่ห้ามให้ผลเกินกติกา`, aweBrief(st.hero)].filter(Boolean) : []),
    'เพื่อนบ้าน (id ชื่อ · กำลัง · ความสัมพันธ์ · ผู้ปกครอง): ' + neighbours(st, geo, me).map(k => `${k} ${st.countries[k].name} · ${Math.round(might(st, k))} · ${opinion(st, me, k)}${atWar(st, me, k) ? ' · ⚔' : ''}${st.countries[k].overlord ? ' · ราชของ ' + st.countries[k].overlord : ''}`).join(' | '),
    'ทัพศัตรูใกล้ตัว (อย่าส่งทัพเล็กเดินผ่าน): ' + (st.armies.filter(a => atWar(st, me, a.owner) && near(st, geo, me).includes(a.prov)).map(a => `${a.owner} ${armyMen(a)} นาย@${a.prov} ${name(a.prov)}${a.path ? '→' + name(a.path.at(-1)) : ''}`).join(' · ') || '-'),
    'จังหวัดรอบตัว (ใช้เลขนี้ใน to/prov ได้เลย): ' + near(st, geo, me).map(i => `${i} ${name(i)}${st.provinces[i].owner ? '/' + st.provinces[i].owner : '/ว่าง'}`).join(' · ')].join('\n');
}
// a province from whatever the host wrote: index, site id, {lon,lat}, or a town name that only partly matches ("บางกอก" → "บางกอก (ธนบุรี)")
export function resolveProv(st, geo, v) {
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object') return Number.isFinite(+v.lon) && Number.isFinite(+v.lat) ? geo.provAt(+v.lon, +v.lat) : -1;
  if (typeof v !== 'string') return -1;
  const t = v.trim(); if (/^\d+$/.test(t)) return +t; if (geo.index[t] != null) return geo.index[t];
  const bare = x => x.replace(/\s*\(.*?\)\s*/g, ' ').replace(/^(เมือง|จังหวัด|กรุง)/, '').trim(), b = bare(t);
  const hit = x => !!x.name && (x.name === t || bare(x.name) === b || (b.length > 1 && (x.name.includes(b) || b.includes(bare(x.name)))));
  const i = geo.seats.findIndex(hit); if (i >= 0) return i;
  const town = st.settlements.find(hit); return town ? town.prov : -1;
}
// a realm from whatever the host wrote: id, or a name that partly matches ("อยุธยา" → ayutthaya)
export const resolveRealm = (st, v) => { const t = String(v ?? '').trim(); if (st.countries[t]) return t; return Object.keys(st.countries).find(k => t.length > 1 && (st.countries[k].name.includes(t) || t.includes(st.countries[k].name.split(' ')[0]))) || t; };
// pull every ```orders block out of a reply, run each order as the player, log it, report what happened (for the host to narrate)
export function applyOrders(st, geo, text) {
  const out = [], prov = v => resolveProv(st, geo, v);
  // a host's stray comment line or trailing comma in the block is forgiven
  for (const m of String(text).matchAll(/```orders\s*([\s\S]*?)```/g)) {
    let list; try { try { list = JSON.parse(m[1]); } catch { list = JSON.parse(m[1].replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')); } } catch { out.push({ ok: false, reason: 'อ่านบล็อกคำสั่งไม่ได้ (JSON ผิด)' }); continue; }
    for (const raw of [].concat(list)) {
      if (!raw || typeof raw !== 'object') { out.push({ ok: false, reason: 'คำสั่งไม่ถูกต้อง' }); continue; }
      // no god mode: every order is the player's own, whatever "by" the text claims
      if (raw.by && resolveRealm(st, raw.by) !== st.player) { out.push({ ok: false, reason: 'สั่งแทนฝ่ายอื่นไม่ได้', order: raw }); record(st, [{ t: 'order', by: st.player, order: raw, ok: false, reason: 'สั่งแทนฝ่ายอื่นไม่ได้' }]); continue; }
      const c = { ...raw, by: st.player }; for (const k of ['to', 'prov']) if (k in c) c[k] = prov(c[k]); if ('provs' in c) c.provs = [].concat(c.provs).map(prov); for (const k of ['army', 'settlement', 'squad']) if (typeof c[k] === 'string' && /^\d+$/.test(c[k].trim())) c[k] = +c[k]; if ('target' in c) c.target = resolveRealm(st, c.target);
      // a war we are likely to lose needs a second, explicit yes: the host shows the odds and asks again with "confirm":true
      const weak = c.type === 'declare' && !c.confirm && !!st.countries[c.target] && blocMight(st, c.by) < blocMight(st, c.target) * .7;
      const tr = c.type === 'declare' && !c.confirm && truce(st, c.by, c.target);
      const r = tr ? { ok: false, reason: `🕊 ยังอยู่ในสัญญาสงบศึกกับ ${st.countries[c.target].name} อีก ${Math.ceil((tr[2] - st.day) / 30)} เดือน ถ้าฉีกสัญญา ทุกประเทศจะไม่ไว้ใจเรา (ความสัมพันธ์ -30) ถ้ายืนยันให้สั่งใหม่พร้อม "confirm":true` } : weak ? { ok: false, reason: `⚖ เทียบกำลัง เรา+พันธมิตร ${Math.round(blocMight(st, c.by))} : ${st.countries[c.target].name}+พันธมิตร ${Math.round(blocMight(st, c.target))} (${allies(st, c.target).map(x => st.countries[x].name).join(', ') || 'ไม่มีพันธมิตร'}) เสียเปรียบ ถ้ายืนยันให้สั่งใหม่พร้อม "confirm":true` } : command(st, geo, c); out.push({ ...r, order: c });
      if (r.ok && c.type === 'move') { const a = st.armies.find(x => x.id === c.army); if (a) a.manual = st.day + (r.days || 0) + 30; } // automation leaves an army the player sent alone until a month after it arrives
      record(st, [{ t: 'order', by: st.player, order: c, ok: r.ok, reason: r.reason }]);
    }
  }
  return out;
}

// ---------- invariants: every test run and every published build must return [] ----------
export function invariants(st, geo) {
  const bad = [], n = geo.seats.length;
  if (st.provinces.length !== n) bad.push('province count');
  st.provinces.forEach((p, i) => {
    if (!(p.pop >= 0) || !Number.isFinite(p.pop)) bad.push(`pop ${i}`); if (p.owner && !st.countries[p.owner]) bad.push(`owner ${i} ${p.owner}`);
    if (p.controller && !st.countries[p.controller]) bad.push(`controller ${i} ${p.controller}`);
    if (p.siege && (!atWar(st, p.siege.by, p.controller) || !st.armies.some(a => a.prov === i && a.owner === p.siege.by))) bad.push(`siege ${i}`);
  });
  const wars = st.wars || [];
  for (const w of wars) if ((w.length !== 3 && !(w.length <= 5 && w[3] >= w[2])) || w[0] === w[1] || !st.countries[w[0]] || !st.countries[w[1]] || !(w[2] <= st.day)) bad.push(`war ${w}`);
  if (new Set(wars.map(w => w.slice(0, 2).sort().join())).size !== wars.length) bad.push('dup war');
  const ids = new Set();
  for (const a of st.armies) {
    if (ids.has(a.id)) bad.push(`dup army ${a.id}`); ids.add(a.id);
    if (!(a.prov >= 0 && a.prov < n)) bad.push(`army ${a.id} off map`);
    if (!st.countries[a.owner]) bad.push(`army ${a.id} owner`);
    for (const [u, v] of Object.entries(a.units)) if (!unitOf(st, u) || !(v >= 0) || !Number.isInteger(v)) bad.push(`army ${a.id} unit ${u}=${v}`);
    if (a.path && !edge(geo, a.prov, a.path[0])) bad.push(`army ${a.id} path not adjacent`);
    if (!(armyMen(a) > 0)) bad.push(`army ${a.id} empty`);
    if (!(a.morale >= 0 && a.morale <= 1)) bad.push(`army ${a.id} morale ${a.morale}`);
    // a beaten army never stays put: it is either retreating along a path or gone
    if (a.retreat && !a.path) bad.push(`army ${a.id} retreat without path`);
  }
  const sid = new Set();
  for (const s of st.settlements) {
    if (sid.has(s.id) || ids.has(s.id)) bad.push(`dup settlement ${s.id}`); sid.add(s.id);
    if (!(s.prov >= 0 && s.prov < n)) bad.push(`settlement ${s.id} off map`);
    if (!Number.isInteger(s.pop) || s.pop < 0) bad.push(`settlement ${s.id} pop ${s.pop}`);
    for (const [k, l] of Object.entries(s.b)) if (!BUILDINGS[k] || !(l >= 1 && l <= RULES.maxLevel + 5)) bad.push(`settlement ${s.id} building ${k}=${l}`);
    if (!s.seat) { if (geo.provAt(s.lon, s.lat) !== s.prov) bad.push(`settlement ${s.id} not on its province`); if (st.settlements.some(o => o !== s && dist(o, s) < RULES.spacingKm)) bad.push(`settlement ${s.id} too close`); }
  }
  if (st.log.length > RULES.logMax) bad.push('log too long');
  for (const [id, co] of Object.entries(st.countries)) {
    if (co.overlord && (!st.countries[co.overlord] || co.overlord === id || st.countries[co.overlord].overlord === id)) bad.push(`overlord ${id}`);
    if ((co.allies || []).some(x => !st.countries[x] || x === id || !st.countries[x].allies?.includes(id))) bad.push(`allies ${id}`);
  }
  for (const [id, co] of Object.entries(st.countries)) if (!(co.treasury >= 0) || !(co.manpower >= 0) || !Number.isFinite(co.treasury) || !(co.ships >= 0)) bad.push(`country ${id} money/manpower`);
  return bad;
}

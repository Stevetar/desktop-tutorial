// Simulation core (rewrite, phase 1-2): deterministic world rules with no DOM and no LLM.
// geo = static geography (provinces + adjacency), state = everything that changes. step() advances one day.
// The only ways to change state are step() and command(); both are checked by invariants() in the tests.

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
  const seats = sites.filter(s => s.pop > 0).map(s => ({ id: s.id, name: s.name, lon: s.lon, lat: s.lat, owner: s.owner === 'neutral' ? null : s.owner, pop: s.pop, fort: s.walls || 0, filler: false, comp: compAt(s.lon, s.lat) }));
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
  const adj = adjSet.map((s, i) => [...s].sort((x, y) => x - y).map(j => [j, Math.max(20, dist(seats[i], seats[j]))]));
  return { seats, adj, cell, index: Object.fromEntries(seats.map((s, i) => [s.id, i])) };
}

// shortest land route between provinces (Dijkstra over adjacency, km); null when not connected by land
export function route(geo, from, to) {
  if (from === to) return [from];
  const n = geo.seats.length, d = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n); d[from] = 0;
  for (;;) {
    let u = -1, best = Infinity; for (let i = 0; i < n; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; } // ponytail: O(n²) scan, a heap if provinces grow past a few thousand
    if (u < 0) return null; if (u === to) break; done[u] = 1;
    for (const [v, km] of geo.adj[u]) if (d[u] + km < d[v]) { d[v] = d[u] + km; prev[v] = u; }
  }
  const path = []; for (let u = to; u >= 0; u = prev[u]) path.unshift(u); return path;
}

// ---------- game state ----------
const rnd = st => { let t = st.rng = st.rng + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const UNIT_TYPES = { // tech = weapon level (1-10); cost in treasury per 1000 men; the same scale the old power sheet used
  levy: { name: 'ทหารเกณฑ์', tech: 2, cost: 10 }, musket: { name: 'ทหารปืนคาบศิลา', tech: 3, cost: 25 },
};
export const RULES = { armySpeed: 20, monthDays: 30, taxPerPop: .002, manpowerPerPop: .0005, manpowerCapPerPop: .05, popGrowth: .001, upkeepPer1000: 1, recruitDays: 30 };

export function newGame(geo, factions, { seed = 1771, player = 'fort' } = {}) {
  const st = { v: 1, rng: seed | 0, day: 0, player, nextId: 1, countries: {}, provinces: [], armies: [], queue: [], log: [] };
  st.provinces = geo.seats.map(s => ({ owner: s.owner, controller: s.owner, pop: s.pop, fort: s.fort }));
  for (const [id, f] of Object.entries(factions)) {
    const own = st.provinces.filter(p => p.owner === id); if (!own.length) continue;
    const pop = own.reduce((a, p) => a + p.pop, 0), land = f.army?.land || Math.round(pop * .03);
    st.countries[id] = { name: f.name, color: f.color, treasury: Math.round(pop * RULES.taxPerPop * 12), manpower: Math.round(pop * RULES.manpowerCapPerPop * .5), tech: { land: f.army?.tech || 2 }, capital: geo.index[id] ?? st.provinces.findIndex(p => p.owner === id) };
    if (land > 0) st.armies.push({ id: st.nextId++, owner: id, prov: st.countries[id].capital, units: { [st.countries[id].tech.land >= 3 ? 'musket' : 'levy']: land }, morale: 1, path: null, km: 0 });
  }
  return st;
}
export const armyMen = a => Object.values(a.units).reduce((n, v) => n + v, 0);

// ---------- commands: the only way anything outside the daily rules changes the world ----------
export function command(st, geo, c) {
  const no = reason => ({ ok: false, reason });
  switch (c.type) {
    case 'move': { // { army, to: province index }
      const a = st.armies.find(x => x.id === c.army); if (!a) return no('ไม่พบกองทัพ');
      if (c.by && a.owner !== c.by) return no('ไม่ใช่กองทัพของฝ่ายนี้');
      if (!(c.to >= 0 && c.to < geo.seats.length)) return no('ไม่พบจังหวัดปลายทาง');
      const p = route(geo, a.prov, c.to); if (!p) return no('ไม่มีเส้นทางบกไปถึง (ต้องใช้เรือ)');
      a.path = p.length > 1 ? p.slice(1) : null; a.km = 0; return { ok: true, days: Math.ceil(p.slice(1).reduce((s, v, i) => s + geo.adj[p[i]].find(e => e[0] === v)[1], 0) / RULES.armySpeed) };
    }
    case 'recruit': { // { by, prov, unit, men }
      const co = st.countries[c.by], u = UNIT_TYPES[c.unit], p = st.provinces[c.prov], men = Math.round(c.men);
      if (!co || !u || !p) return no('คำสั่งเกณฑ์ไม่ครบ');
      if (p.controller !== c.by) return no('เกณฑ์ได้เฉพาะในจังหวัดที่เราควบคุม');
      if (!(men >= 100)) return no('เกณฑ์ขั้นต่ำ 100 นาย');
      if (u.tech > co.tech.land) return no(`เทคอาวุธยังไม่ถึงระดับ ${u.tech}`);
      const cost = Math.ceil(men / 1000 * u.cost);
      if (co.manpower < men) return no(`กำลังพลสำรองไม่พอ (มี ${co.manpower})`);
      if (co.treasury < cost) return no(`เงินไม่พอ (ต้องใช้ ${cost} มี ${Math.floor(co.treasury)})`);
      co.manpower -= men; co.treasury -= cost;
      st.queue.push({ kind: 'recruit', by: c.by, prov: c.prov, unit: c.unit, men, due: st.day + RULES.recruitDays }); return { ok: true, days: RULES.recruitDays, cost };
    }
    default: return no('ไม่รู้จักคำสั่ง');
  }
}

// ---------- one day ----------
export function step(st, geo) {
  const ev = []; st.day++;
  for (const a of st.armies) { // movement along the planned route
    if (!a.path) continue;
    a.km += RULES.armySpeed;
    for (;;) { const leg = geo.adj[a.prov].find(e => e[0] === a.path[0]); if (!leg || a.km < leg[1]) break; a.km -= leg[1]; a.prov = a.path.shift(); if (!a.path.length) { a.path = null; a.km = 0; ev.push({ t: 'arrive', army: a.id, prov: a.prov }); break; } }
  }
  for (let i = st.queue.length - 1; i >= 0; i--) { // finished orders
    const q = st.queue[i]; if (q.due > st.day) continue; st.queue.splice(i, 1);
    if (q.kind === 'recruit') { let a = st.armies.find(x => x.owner === q.by && x.prov === q.prov && !x.path); if (!a) st.armies.push(a = { id: st.nextId++, owner: q.by, prov: q.prov, units: {}, morale: 1, path: null, km: 0 }); a.units[q.unit] = (a.units[q.unit] || 0) + q.men; ev.push({ t: 'recruited', by: q.by, prov: q.prov, men: q.men }); }
  }
  if (st.day % RULES.monthDays === 0) { // monthly economy
    const men = {}; for (const a of st.armies) men[a.owner] = (men[a.owner] || 0) + armyMen(a);
    const pop = {}; for (const p of st.provinces) { p.pop = Math.round(p.pop * (1 + RULES.popGrowth)); if (p.controller) pop[p.controller] = (pop[p.controller] || 0) + p.pop; }
    for (const [id, co] of Object.entries(st.countries)) {
      const P = pop[id] || 0; co.treasury += P * RULES.taxPerPop - (men[id] || 0) / 1000 * RULES.upkeepPer1000;
      co.manpower = Math.min(Math.round(P * RULES.manpowerCapPerPop), co.manpower + Math.round(P * RULES.manpowerPerPop));
      if (co.treasury < 0) { co.treasury = 0; ev.push({ t: 'bankrupt', by: id }); } // ponytail: unpaid armies just zero the treasury for now; desertion comes with combat
    }
  }
  return ev;
}

// ---------- invariants: every test run and every published build must return [] ----------
export function invariants(st, geo) {
  const bad = [], n = geo.seats.length;
  if (st.provinces.length !== n) bad.push('province count');
  st.provinces.forEach((p, i) => { if (!(p.pop >= 0) || !Number.isFinite(p.pop)) bad.push(`pop ${i}`); if (p.owner && !st.countries[p.owner]) bad.push(`owner ${i} ${p.owner}`); });
  const ids = new Set();
  for (const a of st.armies) {
    if (ids.has(a.id)) bad.push(`dup army ${a.id}`); ids.add(a.id);
    if (!(a.prov >= 0 && a.prov < n)) bad.push(`army ${a.id} off map`);
    if (!st.countries[a.owner]) bad.push(`army ${a.id} owner`);
    for (const [u, v] of Object.entries(a.units)) if (!UNIT_TYPES[u] || !(v >= 0) || !Number.isInteger(v)) bad.push(`army ${a.id} unit ${u}=${v}`);
    if (a.path && !geo.adj[a.prov].some(e => e[0] === a.path[0])) bad.push(`army ${a.id} path not adjacent`);
  }
  for (const [id, co] of Object.entries(st.countries)) if (!(co.treasury >= 0) || !(co.manpower >= 0) || !Number.isFinite(co.treasury)) bad.push(`country ${id} money/manpower`);
  return bad;
}

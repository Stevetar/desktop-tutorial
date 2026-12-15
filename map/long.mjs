// node long.mjs [1657|1764] — the world left alone until 2026 must stay sane, and Ayutthaya must fall in 2310 in most seeds. Not in npm test (takes minutes).
import assert from 'node:assert/strict';
import { SEED, LAND } from './world.js';
import { eraWorld } from './era.js';
import { landRaster, buildGeo, newGame, step, invariants } from './sim.js';
import { chronicle } from './history.js';
const R = landRaster(LAND), world = era => { const { sites, factions } = eraWorld(SEED, era), geo = buildGeo(sites, R); return { geo, D: y => (Date.UTC(y, 0, 1) - Date.UTC(era, 0, 1)) / 864e5, mk: seed => Object.assign(newGame(geo, factions, { seed, player: null }), { era, year0: era }) }; };
{ const { geo, D, mk } = world(1764); let hit = 0, out = [];
  for (let seed = 1; seed <= 8; seed++) { const st = mk(seed); while (st.day < D(1769)) { step(st, geo); chronicle(st, geo); } const f = st.log.find(e => e.t === 'history' && e.id === 'fall'), y = f ? 1764 + Math.floor(f.day / 365.25) : 0; hit += y === 1767; out.push(y ? y + 543 : 'ไม่แตก'); }
  console.log(`กรุงแตก 8 seed: ${out.join(' ')}`); assert.ok(hit >= 6, `Ayutthaya falls in 2310 in ${hit} of 8 seeds`); }
const era = +process.argv[2] || 1657, { geo, D, mk } = world(era), st = mk(1);
for (const y of [1700, 1767, 1800, 1850, 1900, 1950, 2000, 2026]) { if (D(y) <= 0) continue; while (st.day < D(y)) { step(st, geo); chronicle(st, geo); } assert.deepEqual(invariants(st, geo), []);
  const live = Object.keys(st.countries).filter(k => st.provinces.some(p => p.owner === k)), cap = st.provinces[geo.index.ayutthaya]?.owner, bkk = st.provinces[geo.index.bangkok]?.owner;
  console.log(`${y}: ${live.length} realms · armies ${st.armies.length} · towns ${st.settlements.length} · people ${Math.round(st.provinces.reduce((n, p) => n + p.pop, 0) / 1e6)}M + towns ${Math.round(st.settlements.reduce((n, t) => n + t.pop, 0) / 1e6)}M · อยุธยา: ${cap} · บางกอก: ${bkk}`); }
console.log('long ok');

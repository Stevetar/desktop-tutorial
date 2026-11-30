// node map/sim.test.js — headless checks for the simulation core: geography, routing, a 10-year soak, determinism
import assert from 'node:assert/strict';
import { SEED, LAND } from './world.js';
import { landRaster, buildGeo, route, newGame, step, command, invariants, armyMen, dist } from './sim.js';

const t0 = Date.now(), geo = buildGeo(SEED.sites, landRaster(LAND));
const N = geo.seats.length, P = id => geo.index[id];
console.log(`geo: ${N} provinces (${geo.seats.filter(s => s.filler).length} filler), ${geo.adj.reduce((a, l) => a + l.length, 0) / 2} borders, built in ${Date.now() - t0} ms`);
assert.ok(N >= 250 && N <= 700, 'province count in the planned range');
assert.ok(geo.adj.every((l, i) => l.every(([j, km]) => j !== i && km > 0 && geo.adj[j].some(e => e[0] === i))), 'adjacency is symmetric');

// routing: connected by land vs. needs ships
const r1 = route(geo, P('ava'), P('krung')); assert.ok(r1 && r1[0] === P('ava') && r1.at(-1) === P('krung'), 'Ava → Ayutthaya by land');
assert.equal(route(geo, P('fort'), P('edo')), null, 'no land route to Japan');
assert.equal(route(geo, P('nakhon'), P('perlak')), null, 'no land route across the Malacca Strait');
assert.equal(route(geo, P('sulu'), P('brunei')), null, 'Sulu is an island');
assert.ok(route(geo, P('paris'), P('beijing')), 'Eurasia is connected');
assert.deepEqual(route(geo, P('fort'), P('fort')), [P('fort')]);

// commands are validated
const st = newGame(geo, SEED.factions);
assert.deepEqual(invariants(st, geo), []);
const mine = st.armies.find(a => a.owner === 'fort'), ava = st.armies.find(a => a.owner === 'ava');
assert.equal(command(st, geo, { type: 'move', army: mine.id, to: P('edo') }).ok, false);
assert.equal(command(st, geo, { type: 'move', army: ava.id, to: P('krung'), by: 'fort' }).ok, false, "can't order someone else's army");
assert.equal(command(st, geo, { type: 'recruit', by: 'fort', prov: P('ava'), unit: 'levy', men: 500 }).ok, false, 'recruit only at home');
assert.equal(command(st, geo, { type: 'recruit', by: 'fort', prov: P('fort'), unit: 'levy', men: 9e9 }).ok, false, 'manpower is checked');
const mv = command(st, geo, { type: 'move', army: ava.id, to: P('krung'), by: 'ava' }); assert.ok(mv.ok && mv.days > 20, `Ava marches on Ayutthaya in ${mv.days} days`);
const km = r1.slice(1).reduce((s, v, i) => s + dist(geo.seats[r1[i]], geo.seats[v]), 0);
let arrived = 0; for (let d = 0; d < mv.days + 2 && !arrived; d++) if (step(st, geo).some(e => e.t === 'arrive' && e.army === ava.id)) arrived = st.day;
assert.ok(arrived && Math.abs(arrived - mv.days) <= 1 && ava.prov === P('krung'), `arrived on day ${arrived} after ~${Math.round(km)} km`);

// recruiting conserves men: manpower spent = men that show up
const co = st.countries.fort, before = { mp: co.manpower, men: st.armies.filter(a => a.owner === 'fort').reduce((n, a) => n + armyMen(a), 0) };
const rc = command(st, geo, { type: 'recruit', by: 'fort', prov: P('fort'), unit: 'levy', men: 100 }); assert.ok(rc.ok, rc.reason);
for (let d = 0; d < 31; d++) step(st, geo);
assert.equal(st.armies.filter(a => a.owner === 'fort').reduce((n, a) => n + armyMen(a), 0), before.men + 100);

// soak: 10 years, every country gets random (valid or invalid) orders; the world must never break
function soak(seed) {
  const s = newGame(geo, SEED.factions, { seed }); let r = seed, rej = 0;
  const rand = n => { r = Math.imul(r ^ r >>> 15, 2246822519) + 1 | 0; return Math.abs(r) % n; };
  for (let d = 0; d < 3650; d++) {
    if (d % 7 === 0) for (let k = 0; k < 6; k++) { const a = s.armies[rand(s.armies.length)]; if (!command(s, geo, rand(3) ? { type: 'move', army: a.id, to: rand(N), by: a.owner } : { type: 'recruit', by: a.owner, prov: rand(N), unit: rand(2) ? 'levy' : 'musket', men: 100 + rand(3000) }).ok) rej++; }
    step(s, geo);
    if (d % 365 === 0) assert.deepEqual(invariants(s, geo), [], `invariants at day ${d}`);
  }
  assert.deepEqual(invariants(s, geo), []); return { s, rej };
}
const t1 = Date.now(), a = soak(42), b = soak(42), c = soak(7);
assert.equal(JSON.stringify(a.s), JSON.stringify(b.s), 'same seed + same orders = identical world');
assert.notEqual(JSON.stringify(a.s), JSON.stringify(c.s));
console.log(`soak: 3 × 10 years in ${Date.now() - t1} ms, ${a.s.armies.length} armies, ${a.rej} orders rejected cleanly, day ${a.s.day}`);
console.log('ok');

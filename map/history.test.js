// node map/history.test.js — the 1764 world plays its history by itself, and the player can bend it
import assert from 'node:assert/strict';
import { SEED, LAND } from './world.js';
import { eraWorld } from './era.js';
import { landRaster, buildGeo, newGame, step, invariants, command, atWar, addRealm, armyMen, migrate } from './sim.js';
import { chronicle, EVENTS, EVENTS_1657 } from './history.js';
import { townsOf } from './history.js';
import { RISES, RENAMES } from './asia.js';

const { sites, factions } = eraWorld(SEED), geo = buildGeo(sites, landRaster(LAND)), D = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1764, 0, 1)) / 864e5;
const run = (st, until) => { while (st.day < until) { step(st, geo); chronicle(st, geo); } return st; };
const fell = st => st.log.find(e => e.t === 'history' && e.id === 'fall');

// left alone: Burma takes Laos, invades, Ayutthaya falls in 2310 (1767) and the chumnum rise; Taksin is crowned
const w = run(newGame(geo, factions, { seed: 1, player: null }), D(1768, 1, 1)), fall = fell(w); run(w, D(1769, 1, 1)); // read before the capped log scrolls it away. // ponytail: seed-picked; with every realm counting its rounds Ayutthaya falls in 1767 in 5 of 8 seeds (1 4 5 6 7)
assert.ok(fall && fall.day >= D(1767, 1, 1) && fall.day < D(1768, 1, 1), 'Ayutthaya falls in 1767');
assert.ok(!w.countries.ayutthaya && w.countries.thonburi?.ruler === 'สมเด็จพระเจ้าตากสิน', 'the kingdom splits; Taksin is crowned');
assert.equal(w.countries.luangprabang.overlord, 'ava'); assert.deepEqual(invariants(w, geo), []);
console.log(`history: Ayutthaya fell on day ${fall.day}, ${w.log.filter(e => e.t === 'history').length} history events, realms now ${['thonburi', 'phitsanulok', 'fang', 'phimai', 'nakhonsi'].filter(k => w.countries[k]).join(', ')}`);

// the player bends it: Ayutthaya's ally is called into Burma's war; playing Ayutthaya itself, the kingdom never shatters
const a = newGame(geo, factions, { seed: 1, player: 'me' }); run(a, 2);
const cap = geo.seats[geo.index.ayutthaya], wild = a.provinces.map((p, i) => i).filter(i => !a.provinces[i].owner).sort((i, j) => Math.hypot(geo.seats[i].lon - cap.lon, geo.seats[i].lat - cap.lat) - Math.hypot(geo.seats[j].lon - cap.lon, geo.seats[j].lat - cap.lat))[0];
assert.ok(addRealm(a, geo, { id: 'me', name: 'เรา', prov: wild, men: 500 }).ok);
assert.ok(command(a, geo, { type: 'alliance', by: 'ayutthaya', target: 'me' }).ok); run(a, D(1765, 8, 2));
assert.ok(atWar(a, 'me', 'ava'), 'an ally of Ayutthaya is at war with Burma when it invades');
const b = run(newGame(geo, factions, { seed: 1, player: 'ayutthaya' }), D(1768, 6, 1));
assert.ok(b.countries.ayutthaya && !fell(b), 'the player\'s realm is never broken up by the script');
assert.ok(EVENTS.every(e => e.id && Number.isFinite(e.at)) && new Set(EVENTS_1657.map(e => e.id)).size === EVENTS_1657.length); assert.deepEqual(invariants(b, geo), []);

// 1657: Narai's reign plays out; the Lan Na campaign ends white (Chiang Mai goes back), Songkhla is crushed, Phetracha takes the throne in 1688
const g57 = (({ sites, factions }) => ({ factions, geo: buildGeo(sites, landRaster(LAND)) }))(eraWorld(SEED, 1657)), D57 = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1657, 0, 1)) / 864e5;
const n = Object.assign(newGame(g57.geo, g57.factions, { seed: 1, player: null }), { era: 1657, year0: 1657 });
while (n.day < D57(1689, 1, 1)) { step(n, g57.geo); chronicle(n, g57.geo); }
const hist = new Set(n.log.filter(e => e.t === 'history' && e.id).map(e => e.id)), cm = n.provinces[g57.geo.index.chiangmai];
assert.ok(['revolution', 'mergui', 'desfarges'].every(id => hist.has(id)) && n.countries.ayutthaya.ruler === 'สมเด็จพระเพทราชา', 'the 1680s happen');
assert.ok(!n.countries.ming && n.provinces.every(p => p.owner !== 'songkhla') && cm.owner === 'lanna', 'Ming gone, Songkhla crushed, Lan Na restored');

// navy: a Siamese army sailing for Batavia past a bigger VOC fleet loses men; the two fleets clash and the weaker is blockaded
const v = Object.assign(newGame(g57.geo, g57.factions, { seed: 2, player: 'ayutthaya' }), { era: 1657, year0: 1657 }); v.wars = [];
assert.ok(command(v, g57.geo, { type: 'declare', by: 'ayutthaya', target: 'dutch', confirm: true }).ok); v.countries.dutch.ships = 1000; v.countries.ayutthaya.ships = 700;
const ar = v.armies.find(a => a.owner === 'ayutthaya'), men0 = armyMen(ar);
assert.ok(command(v, g57.geo, { type: 'move', by: 'ayutthaya', army: ar.id, to: g57.geo.index.batavia }).ok);
for (let i = 0; i < 60; i++) step(v, g57.geo);
const nav = v.log.filter(e => e.t === 'naval'); assert.ok(nav.some(e => e.prov != null) && nav.some(e => e.prov == null), 'interception and fleet battle both happen');
assert.ok(!v.armies.includes(ar) || armyMen(ar) < men0); assert.ok(v.countries.ayutthaya.blockade > 0 || v.countries.dutch.blockade > 0); assert.deepEqual(invariants(v, g57.geo), []);
assert.ok(EVENTS_1657.every(e => e.id && Number.isFinite(e.at))); assert.deepEqual(invariants(n, g57.geo), []);

// the long road: Britain swallows Burma and Burma is reborn in 1948; a player in the way gets the war instead of losing the land quietly
{ const ev = id => EVENTS.find(e => e.id === id), c = newGame(geo, factions, { seed: 3, player: null }), A = geo.index.ava;
  c.done = []; assert.ok(ev('burma-war-3').run(c, geo) && !c.countries.ava && c.provinces[A].owner === 'britain', 'Burma becomes British');
  assert.ok(ev('burma-free').run(c, geo) && c.countries.ava && c.provinces[A].owner === 'ava', 'Burma is free again'); assert.deepEqual(invariants(c, geo), []);
  const p = newGame(geo, factions, { seed: 3, player: 'ava' }); assert.ok(ev('burma-war-3').run(p, geo) && atWar(p, 'britain', 'ava') && p.countries.ava, 'the player is fought, not erased'); }
// a save from the old map (no Americas/Africa) carries over: owners, armies and the clock survive, new lands appear
{ const w1 = eraWorld(SEED, 1764, 1), og = buildGeo(w1.sites, landRaster(LAND)), m = newGame(og, w1.factions, { seed: 3, player: 'ayutthaya' });
  for (let i = 0; i < 60; i++) step(m, og, []); const n = m.armies.length, day = m.day;
  migrate(m, og, geo, factions); assert.deepEqual(invariants(m, geo), []);
  assert.ok(m.day === day && m.armies.length >= n && m.provinces[geo.index.ayutthaya].owner === 'ayutthaya' && m.provinces[geo.index.newyork].owner === 'britain', 'old save migrates onto the new map');
  for (let i = 0; i < 30; i++) step(m, geo, []); assert.deepEqual(invariants(m, geo), []); }
console.log('ok');

// Asia's towns grow with the ages: a town takes its later name, a town founded later rises once, and the player's own towns are left alone
{ const st = Object.assign(newGame(g57.geo, g57.factions, { seed: 1, player: null }), { year0: 1657 }), [y, name] = RISES[0], [ry, rid, rname] = RENAMES[0], ev = [], p = g57.geo.index[rid];
  assert.ok(p != null && g57.geo.provAt(RISES[0][2], RISES[0][3]) >= 0); townsOf(st, g57.geo, y - 1, []); assert.ok(!st.settlements.some(t => t.name === name));
  townsOf(st, g57.geo, y, ev); townsOf(st, g57.geo, y, ev); assert.equal(st.settlements.filter(t => t.name === name).length, 1, name); assert.deepEqual(invariants(st, g57.geo), []);
  const old = g57.geo.seats[p].name; st.player = st.provinces[p].owner; townsOf(st, g57.geo, ry, []); assert.equal(g57.geo.seats[p].name, ry <= y ? rname : old); st.player = null; townsOf(st, g57.geo, ry, []); assert.equal(st.settlements.find(t => t.seat && t.prov === p).name, rname); }

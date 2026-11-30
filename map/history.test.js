// node map/history.test.js — the 1764 world plays its history by itself, and the player can bend it
import assert from 'node:assert/strict';
import { SEED, LAND } from './world.js';
import { eraWorld } from './era.js';
import { landRaster, buildGeo, newGame, step, invariants, command, atWar, addRealm } from './sim.js';
import { chronicle, EVENTS, EVENTS_1657 } from './history.js';

const { sites, factions } = eraWorld(SEED), geo = buildGeo(sites, landRaster(LAND)), D = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1764, 0, 1)) / 864e5;
const run = (st, until) => { while (st.day < until) { step(st, geo); chronicle(st, geo); } return st; };
const fell = st => st.log.find(e => e.t === 'history' && e.id === 'fall');

// left alone: Burma takes Laos, invades, Ayutthaya falls in 2310 (1767) and the chumnum rise; Taksin is crowned
const w = run(newGame(geo, factions, { seed: 1, player: null }), D(1769, 1, 1));
assert.ok(fell(w) && fell(w).day >= D(1767, 1, 1) && fell(w).day < D(1768, 1, 1), 'Ayutthaya falls in 1767');
assert.ok(!w.countries.ayutthaya && w.countries.thonburi?.ruler === 'สมเด็จพระเจ้าตากสิน', 'the kingdom splits; Taksin is crowned');
assert.equal(w.countries.luangprabang.overlord, 'ava'); assert.deepEqual(invariants(w, geo), []);
console.log(`history: Ayutthaya fell on day ${fell(w).day}, ${w.log.filter(e => e.t === 'history').length} history events, realms now ${['thonburi', 'phitsanulok', 'fang', 'phimai', 'nakhonsi'].filter(k => w.countries[k]).join(', ')}`);

// the player bends it: Ayutthaya's ally is called into Burma's war; playing Ayutthaya itself, the kingdom never shatters
const a = newGame(geo, factions, { seed: 1, player: 'me' }); run(a, 2);
const cap = geo.seats[geo.index.ayutthaya], wild = a.provinces.map((p, i) => i).filter(i => !a.provinces[i].owner).sort((i, j) => Math.hypot(geo.seats[i].lon - cap.lon, geo.seats[i].lat - cap.lat) - Math.hypot(geo.seats[j].lon - cap.lon, geo.seats[j].lat - cap.lat))[0];
assert.ok(addRealm(a, geo, { id: 'me', name: 'เรา', prov: wild, men: 500 }).ok);
assert.ok(command(a, geo, { type: 'alliance', by: 'ayutthaya', target: 'me' }).ok); run(a, D(1765, 8, 2));
assert.ok(atWar(a, 'me', 'ava'), 'an ally of Ayutthaya is at war with Burma when it invades');
const b = run(newGame(geo, factions, { seed: 1, player: 'ayutthaya' }), D(1768, 6, 1));
assert.ok(b.countries.ayutthaya && !fell(b), 'the player\'s realm is never broken up by the script');
assert.ok(EVENTS.every(e => e.id && e.at >= 0)); assert.deepEqual(invariants(b, geo), []);

// 1657: Narai's reign plays out; the Lan Na campaign ends white (Chiang Mai goes back), Songkhla is crushed, Phetracha takes the throne in 1688
const g57 = (({ sites, factions }) => ({ factions, geo: buildGeo(sites, landRaster(LAND)) }))(eraWorld(SEED, 1657)), D57 = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1657, 0, 1)) / 864e5;
const n = Object.assign(newGame(g57.geo, g57.factions, { seed: 1, player: null }), { era: 1657, year0: 1657 });
while (n.day < D57(1689, 1, 1)) { step(n, g57.geo); chronicle(n, g57.geo); }
const hist = new Set(n.log.filter(e => e.t === 'history' && e.id).map(e => e.id)), cm = n.provinces[g57.geo.index.chiangmai];
assert.ok(['revolution', 'mergui', 'desfarges'].every(id => hist.has(id)) && n.countries.ayutthaya.ruler === 'สมเด็จพระเพทราชา', 'the 1680s happen');
assert.ok(!n.countries.ming && n.provinces.every(p => p.owner !== 'songkhla') && cm.owner === 'lanna', 'Ming gone, Songkhla crushed, Lan Na restored');
assert.ok(EVENTS_1657.every(e => e.id && e.at >= 0)); assert.deepEqual(invariants(n, g57.geo), []);
console.log('ok');

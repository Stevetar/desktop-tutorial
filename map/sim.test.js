// node map/sim.test.js — headless checks for the simulation core: geography, routing, a 10-year soak, determinism
import assert from 'node:assert/strict';
import { SEED, LAND } from './world.js';
import { eraWorld } from './era.js';
import * as S from './sim.js';
import { tradeReach, walkAt, landWay } from './sim.js';
import { PRICE, shoreGuns, pathDays, marchSpeed, armyCost, landRaster, buildGeo, route, newGame, step, command, invariants, armyMen, dist, RULES, kind, atWar, mapColor, addRealm, orderGuide, applyOrders, unitOf, resolveProv, canPass, truce, opinion, supplyOf, outbreak, aiPerk, freeShips, lairOdds, homePort, harbour, waterWay, seaFights, seaWay, migrate, tradeGain, pirateOdds, maxLv, BUILDINGS, goodsBook, landlord, envoyScore, GOODS, might, missionScore, missionDays, MAIL, perksOf, perkK, factionBook, matsFor, honor, pactWith, capOf, REGION, provIn } from './sim.js';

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

// villages: free placement, validated, claim unowned land, grow, buildings pay off
{
  const g = newGame(geo, SEED.factions), fo = g.countries.fort, home = geo.seats[P('fort')];
  Object.values(g.countries).forEach(c => c.auto = false); fo.treasury = 1e4; fo.manpower = 1e4; fo.stock = { wood: 1e4, stone: 1e4 };
  const found = (lon, lat) => command(g, geo, { type: 'found', by: 'fort', lon, lat });
  assert.equal(found(home.lon, home.lat).ok, false, 'too close to the fort itself');
  assert.equal(found(101, 10).ok, false, 'not at sea (Gulf of Siam)');
  const k = geo.seats[P('krung')]; assert.equal(found(k.lon + .2, k.lat + .2).reason, 'จังหวัดนี้เป็นของฝ่ายอื่น');
  const own = st.provinces.map((p, i) => i).filter(i => g.provinces[i].owner === 'fort');
  const spot = own.flatMap(i => [[.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3], [.6, 0], [0, .6]].map(([dx, dy]) => [geo.seats[i].lon + dx, geo.seats[i].lat + dy, i])).find(([lon, lat, i]) => geo.provAt(lon, lat) === i && !g.settlements.some(s => dist(s, { lon, lat }) < RULES.spacingKm));
  assert.ok(spot, 'a free spot in our own land'); const r = found(spot[0], spot[1]); assert.ok(r.ok, r.reason);
  assert.equal(found(spot[0] + .05, spot[1]).ok, false, 'spacing also counts villages still being founded');
  const offs = [[0, 0], [.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3]], free = (lon, lat, i) => geo.provAt(lon, lat) === i && !g.settlements.some(s => dist(s, { lon, lat }) < RULES.spacingKm);
  const wild = own.flatMap(i => geo.adj[i].map(([j]) => j)).filter(j => !g.provinces[j].owner).flatMap(j => offs.map(([dx, dy]) => [geo.seats[j].lon + dx, geo.seats[j].lat + dy, j])).find(x => free(...x));
  assert.ok(wild, 'unowned land next to ours'); const r2 = found(wild[0], wild[1]); assert.ok(r2.ok, r2.reason); const claimed = wild[2];
  for (let d = 0; d < RULES.foundDays + 1; d++) step(g, geo);
  const v = g.settlements.find(s => !s.seat && geo.provAt(s.lon, s.lat) === spot[2]); assert.ok(v && v.pop >= RULES.settlers && kind(v) === 'village', 'village founded');
  assert.equal(g.provinces[claimed].owner, 'fort', 'unowned province is claimed by the new village');
  const poor = newGame(geo, SEED.factions); poor.countries.fort.manpower = 0; assert.equal(command(poor, geo, { type: 'found', by: 'fort', lon: spot[0], lat: spot[1] }).ok, false, 'needs settlers');
  // buildings: a market raises tax income next month
  const b = command(g, geo, { type: 'build', by: 'fort', settlement: v.id, building: 'market' }); assert.ok(b.ok, b.reason);
  assert.equal(command(g, geo, { type: 'build', by: 'fort', settlement: v.id, building: 'farm' }).ok, false, 'one project per town at a time');
  assert.equal(command(g, geo, { type: 'build', by: 'fort', settlement: g.settlements.find(s => g.provinces[s.prov].owner === 'ava').id, building: 'farm' }).ok, false);
  for (let d = 0; d < 91; d++) step(g, geo); assert.equal(v.b.market, 1);
  for (let d = 0; d < 365 * 5; d++) step(g, geo); assert.ok(v.pop > 500, `village grew to ${v.pop} in 5 years`);
  assert.deepEqual(invariants(g, geo), []);
}

// combat: EU-style dice, multi-day battles, retreat, reinforcements, sieges, occupation
{
  const W = geo.seats.findIndex((s, i) => !newGame(geo, SEED.factions).provinces[i].owner && route(geo, P('fort'), i)); // wilderness reachable from home
  const field = seed => { const g = newGame(geo, SEED.factions, { seed }); Object.values(g.countries).forEach(c => c.auto = false); g.armies = []; command(g, geo, { type: 'declare', by: 'fort', target: 'ava' }); return g; };
  const army = (g, owner, prov, units) => { const a = { id: g.nextId++, owner, prov, units, morale: 1, path: null, km: 0 }; g.armies.push(a); return a; };
  // run until nobody fights at W; winner = who still stands there
  const fight = (g, days = 120) => { let n = 0; for (let d = 0; d < days; d++) { if (!step(g, geo).some(e => e.t === 'battle')) break; n++; } assert.deepEqual(invariants(g, geo), []); return { days: n, win: g.armies.find(a => a.prov === W && !a.retreat)?.owner }; };

  const g0 = field(1);
  assert.equal(command(g0, geo, { type: 'declare', by: 'fort', target: 'fort' }).ok, false);
  assert.equal(command(g0, geo, { type: 'declare', by: 'fort', target: 'nope' }).ok, false);
  assert.equal(command(g0, geo, { type: 'declare', by: 'ava', target: 'fort' }).ok, false, 'already at war');
  assert.ok(atWar(g0, 'ava', 'fort') && !atWar(g0, 'fort', 'krung'));

  // luck matters between equals, numbers win between unequals, better weapons win more often
  // returns [fort wins, ava wins] of 30; the rest broke on the same day
  const odds = (fu, au) => { const w = [0, 0]; for (let s = 1; s <= 30; s++) { const g = field(s); army(g, 'fort', W, { ...fu }); army(g, 'ava', W, { ...au }); const o = fight(g).win; if (o) w[o === 'fort' ? 0 : 1]++; } return w; };
  const even = odds({ levy: 10000 }, { levy: 10000 }), big = odds({ levy: 20000 }, { levy: 10000 }), gun = odds({ musket: 10000 }, { levy: 10000 });
  console.log(`combat (fort-ava of 30): even ${even.join('-')}, 2:1 ${big.join('-')}, musket vs levy ${gun.join('-')}`);
  assert.ok(even[0] >= 3 && even[1] >= 3, 'dice decide even battles'); assert.ok(big[0] >= 27, 'numbers win'); assert.ok(gun[0] >= 20 && gun[1] === 0, 'per-unit tech counts');

  // a battle lasts days; the loser breaks and retreats home, never stays on the field
  { const g = field(3), f = army(g, 'fort', W, { levy: 20000 }), a = army(g, 'ava', W, { levy: 5000 }); let broke = null;
    for (let d = 0; d < 60 && !broke; d++) { const ev = step(g, geo); broke = ev.find(e => e.t === 'shattered' || e.t === 'destroyed'); if (!broke) assert.equal(a.prov, W); }
    assert.ok(broke && broke.army === a.id, 'small army breaks'); assert.ok(g.day > 2, `battle lasted ${g.day} days`);
    assert.ok(armyMen(f) < 20000 && armyMen(f) > armyMen(a), 'both sides bleed, loser more');
    if (g.armies.includes(a)) { assert.ok(a.retreat && a.path, 'broken army retreats'); for (let d = 0; d < 200 && a.retreat; d++) step(g, geo); assert.ok(!a.retreat && g.provinces[a.prov].controller === 'ava' && a.prov !== W, 'reaches its own land'); }
  }

  // reinforcements marching in join the fight
  { const g = field(4), f = army(g, 'fort', W, { levy: 8000 }); army(g, 'ava', W, { levy: 10000 }); const j = geo.adj[W][0][0], r = army(g, 'fort', j, { levy: 8000 });
    step(g, geo); assert.ok(command(g, geo, { type: 'move', army: r.id, to: W, by: 'fort' }).ok);
    assert.equal(command(g, geo, { type: 'move', army: f.id, to: j, by: 'fort' }).ok, false, 'engaged armies must retreat, not march');
    let joined = false; for (let d = 0; d < 60; d++) if (step(g, geo).some(e => e.t === 'battle' && [...e.att, ...e.def].includes(r.id))) joined = true;
    assert.ok(joined && g.armies.find(a => a.prov === W && !a.retreat)?.owner === 'fort', 'reinforced side wins');
  }

  // retreat mid-battle: leave, take no more losses, end up home
  { const g = field(5), f = army(g, 'fort', W, { levy: 5000 }); army(g, 'ava', W, { levy: 30000 }); step(g, geo);
    assert.equal(command(g, geo, { type: 'retreat', army: g.armies.find(a => a.owner === 'ava').id, by: 'fort' }).ok, false);
    const rt = command(g, geo, { type: 'retreat', army: f.id, by: 'fort' }); assert.ok(rt.ok, rt.reason); const men = armyMen(f);
    for (let d = 0; d < rt.days + 2; d++) step(g, geo);
    assert.equal(armyMen(f), men, 'no losses while retreating'); assert.ok(!f.retreat && g.provinces[f.prov].controller === 'fort', 'home');
    assert.equal(command(g, geo, { type: 'retreat', army: f.id, by: 'fort' }).ok, false, 'not in a battle');
  }

  // siege: an uncontested army takes control (not ownership); forts take longer; peace hands it back
  { const g = field(6), A = P('ava'), f = army(g, 'fort', A, { levy: 30000 }), fortLv = g.provinces[A].fort; let took = 0;
    for (let d = 0; d < 200 && !took; d++) if (step(g, geo).some(e => e.t === 'occupied' && e.prov === A)) took = g.day;
    assert.ok(took >= RULES.occupyDays + fortLv * RULES.siegeDaysPerFort * .7 - 1, `Ava (fort ${fortLv}) fell on day ${took}`);
    assert.ok(g.provinces[A].controller === 'fort' && g.provinces[A].owner === 'ava', 'occupied, still owned by Ava');
    assert.deepEqual(mapColor(g, A), { fill: g.countries.fort.color, stripe: g.countries.ava.color });
    assert.equal(command(g, geo, { type: 'recruit', by: 'ava', prov: A, unit: 'levy', men: 500 }).ok, false, 'no drafting in occupied land');
    const k = geo.adj[W].find(([j]) => !g.provinces[j].owner)?.[0] ?? W; army(g, 'fort', k, { levy: 1000 }); let quick = 0;
    for (let d = 0; d < 20 && !quick; d++) quick = step(g, geo).some(e => e.t === 'occupied' && e.prov === k);
    assert.ok(!quick, 'wilderness has no controller to besiege');
    assert.ok(command(g, geo, { type: 'peace', by: 'ava', target: 'fort' }).ok); assert.equal(g.provinces[A].controller, 'ava', 'white peace returns land');
    assert.equal(command(g, geo, { type: 'peace', by: 'ava', target: 'fort' }).ok, false); assert.deepEqual(invariants(g, geo), []);
  }

  // annex: keep what we hold, only while the enemy holds none of ours
  { const g = field(7), A = P('ava'); army(g, 'fort', A, { levy: 30000 });
    assert.equal(command(g, geo, { type: 'peace', by: 'fort', target: 'ava', annex: true }).ok, false, 'nothing occupied yet');
    for (let d = 0; d < 200 && g.provinces[A].controller !== 'fort'; d++) step(g, geo);
    const r = command(g, geo, { type: 'peace', by: 'fort', target: 'ava', annex: true }); assert.ok(r.ok, r.reason);
    assert.ok(g.provinces[A].owner === 'fort' && g.provinces[A].controller === 'fort' && !atWar(g, 'fort', 'ava'), 'Ava annexed'); assert.deepEqual(invariants(g, geo), []);
  }
}

// sea: no land route = ships; transports are built in ports; villages across a strait need ships
{
  assert.ok(route(geo, P('fort'), P('edo'), true), 'Japan by sea');
  const g = newGame(geo, SEED.factions); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort; fo.treasury = 1e4; fo.manpower = 1e4; fo.stock = { wood: 1e4, stone: 1e4 };
  const a = g.armies.find(x => x.owner === 'fort'); a.units = { levy: 1000 }; fo.ships = 9;
  assert.match(command(g, geo, { type: 'move', army: a.id, to: P('edo'), by: 'fort' }).reason, /เรือ 10 ลำ/);
  const inland = g.provinces.findIndex((p, i) => p.controller === 'fort' && !harbour(geo, i)), port = g.provinces.findIndex((p, i) => p.controller === 'fort' && geo.seats[i].coast);
  if (inland >= 0) assert.equal(command(g, geo, { type: 'ships', by: 'fort', prov: inland, n: 1 }).ok, false, 'no shipyard inland');
  assert.ok(command(g, geo, { type: 'ships', by: 'fort', prov: port, n: 1 }).ok); for (let d = 0; d <= RULES.shipDays; d++) step(g, geo); assert.equal(fo.ships, 10);
  const jp = g.provinces[P('edo')].controller; assert.match(command(g, geo, { type: 'move', army: a.id, to: P('edo'), by: 'fort' }).reason, /ผ่านแดน/, 'a closed border needs access');
  g.countries[jp].access = ['fort'];
  const mv = command(g, geo, { type: 'move', army: a.id, to: P('edo'), by: 'fort' }); assert.ok(mv.ok, mv.reason);
  for (let d = 0; d < mv.days + 2 && a.prov !== P('edo'); d++) step(g, geo); assert.equal(a.prov, P('edo'), `sailed to Edo in ~${mv.days} days`);
  // some realm with wild land just over the water (not reachable by land)
  const [who, j] = Object.keys(g.countries).flatMap(id => g.provinces.flatMap((p, i) => p.owner === id ? geo.sea[i].map(([k]) => [id, k]) : [])).find(([id, k]) => !g.provinces[k].owner && geo.seats[k].filler && !geo.adj[k].some(([m]) => g.provinces[m].owner === id));
  const co = g.countries[who], spot = geo.seats[j], found = () => command(g, geo, { type: 'found', by: who, lon: spot.lon, lat: spot.lat }); co.treasury = co.manpower = 1e4; co.stock = { wood: 1e4, stone: 1e4 };
  co.ships = 0; assert.equal(found().ok, false, 'overseas needs ships'); co.ships = 1; const r = found(); assert.ok(r.ok, `${who}: ${r.reason}`);
  assert.deepEqual(invariants(g, geo), []);
}

// projects: time + money + prerequisites + one tech level at a time → a new unit only its inventor can raise
{
  const g = newGame(geo, SEED.factions); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort; fo.treasury = 1e4; fo.manpower = 1e5; fo.stock = { wood: 1e4, stone: 1e4 }; fo.tech.land = 3;
  const pj = c => command(g, geo, { type: 'project', by: 'fort', ...c });
  assert.match(pj({ id: 'tank', name: 'รถถัง', tech: 9 }).reason, /ระดับ 3/, 'tanks are far beyond musket tech');
  assert.equal(pj({ id: 'levy', name: 'x', tech: 3 }).ok, false, 'no overriding built-in units');
  assert.match(pj({ id: 'rifle', name: 'ปืนไรเฟิล', tech: 4, needs: ['musket', 'nope'] }).reason, /nope/, 'missing prerequisite');
  const r = pj({ id: 'rifle', name: 'ปืนไรเฟิล', tech: 4, needs: ['musket'] }); assert.ok(r.ok, r.reason); assert.equal(r.cost, 300);
  assert.equal(pj({ id: 'cannon', name: 'ปืนใหญ่', tech: 4 }).ok, false, 'one project at a time');
  assert.equal(command(g, geo, { type: 'recruit', by: 'fort', prov: P('fort'), unit: 'rifle', men: 500 }).ok, false, 'not invented yet');
  for (let d = 0; d <= r.days; d++) step(g, geo);
  assert.ok(unitOf(g, 'rifle')?.tech === 4 && fo.tech.land === 4, 'invented; realm tech rises');
  assert.ok(command(g, geo, { type: 'recruit', by: 'fort', prov: P('fort'), unit: 'rifle', men: 500 }).ok);
  assert.equal(command(g, geo, { type: 'recruit', by: 'ava', prov: P('ava'), unit: 'rifle', men: 500 }).reason, 'ยูนิตนี้เป็นของฝ่ายอื่น');
  assert.ok(pj({ id: 'tank1', name: 'รถถังรุ่นแรก', tech: 5, needs: ['rifle'] }).ok, 'chains onward one level at a time');
  for (let d = 0; d < 31; d++) step(g, geo); assert.deepEqual(invariants(g, geo), []);
  assert.ok(g.log.some(e => e.t === 'project' && e.unit === 'rifle'), 'history records the invention');
}

// new save: the player founds their own realm on free land, then gives orders from chat
{
  const g = newGame(geo, SEED.factions, { player: 'me' }), wild = g.provinces.findIndex(p => !p.owner);
  assert.equal(addRealm(g, geo, { id: 'me', name: 'อาณาจักรใหม่', prov: P('krung') }).ok, false, 'not on someone else\'s land');
  assert.equal(addRealm(g, geo, { id: 'ava', name: 'x', prov: wild }).ok, false, 'id taken');
  assert.ok(addRealm(g, geo, { id: 'me', name: 'อาณาจักรใหม่', prov: wild }).ok); assert.deepEqual(invariants(g, geo), []);
  { const tot = s => s.countries.me.manpower + s.armies.filter(a => a.owner === 'me').reduce((n, a) => n + armyMen(a), 0) + s.queue.filter(q => q.by === 'me' && q.kind === 'recruit').reduce((n, q) => n + q.men, 0), c = structuredClone(g);
    for (let d = 0; d < RULES.monthDays; d++) step(c, geo); assert.ok(tot(c) >= tot(g), `a small new realm keeps its starting draft past the first month (${tot(g)} → ${tot(c)})`); }
  const mine = g.armies.find(a => a.owner === 'me'), theirs = g.armies.find(a => a.owner === 'ava'), to = geo.adj[wild][0][0];
  assert.equal(canPass(g, 'me', to), false, 'a neighbour\'s land is closed to the player'); g.countries[g.provinces[to].controller].access = ['me'];
  assert.match(orderGuide(g, geo), new RegExp(`${mine.id}@`), 'the host sees our army ids');
  const reply = `ท่านสั่งเดินทัพและเกณฑ์ไพร่\n\`\`\`orders\n[{"type":"move","army":${mine.id},"to":${to}},{"type":"move","army":${theirs.id},"to":${to},"by":"ava"},{"type":"recruit","prov":${wild},"unit":"levy","men":300}]\n\`\`\`\nและ\n\`\`\`orders\n{oops\n\`\`\``;
  const res = applyOrders(g, geo, reply);
  assert.deepEqual(res.map(r => r.ok), [true, false, true, false], 'own orders run; other realms\' armies and broken JSON are refused');
  assert.equal(res[1].reason, 'สั่งแทนฝ่ายอื่นไม่ได้', 'no god mode even if the text claims another realm');
  assert.deepEqual(applyOrders(g, geo, '{"type":"declare","target":"ava"}'), [], 'orders only count inside an orders block');
  const first = applyOrders(g, geo, '```orders\n{"type":"declare","target":"อังวะ"}\n```')[0]; assert.ok(!first.ok && first.reason.startsWith('⚖') && !atWar(g, 'me', 'ava'), 'a losing war needs a second yes; realm names resolve');
  assert.ok(applyOrders(g, geo, '```orders\n{"type":"declare","target":"ava","confirm":true}\n```')[0].ok && atWar(g, 'me', 'ava'));
  assert.equal(g.log.filter(e => e.t === 'order').length, 5);
  { // diplomacy: a strong enemy refuses a white peace, takes our submission, and honours its own offer
    const o = s => '```orders\n' + JSON.stringify(s) + '\n```', c = structuredClone(g), ask = applyOrders(c, geo, o({ type: 'peace', target: 'ava' }))[0];
    assert.ok(!ask.ok && ask.reason.includes('ปฏิเสธ'), ask.reason);
    assert.ok(applyOrders(c, geo, o({ type: 'submit', target: 'ava' }))[0].ok && c.countries.me.overlord === 'ava' && !atWar(c, 'me', 'ava'), 'submitting ends the war');
    assert.equal(applyOrders(c, geo, o({ type: 'declare', target: 'ava', confirm: true }))[0].ok && c.countries.me.overlord, undefined, 'declaring on the overlord is a war of independence');
    const d = structuredClone(g); (d.offers ??= []).push({ by: 'ava', to: 'me', day: d.day });
    assert.ok(applyOrders(d, geo, o({ type: 'peace', target: 'ava' }))[0].ok && !atWar(d, 'me', 'ava'), 'their own offer is accepted');
    assert.deepEqual(invariants(c, geo), []);
  }
  { // two enemy armies marching at each other on one road meet and fight, they don't swap provinces
    const c = structuredClone(g), x = c.armies.find(a => a.owner === 'me'), y = c.armies.find(a => a.owner === 'ava'), [u, v] = [x.prov, geo.adj[x.prov][0][0]];
    y.prov = v; y.path = [u]; y.km = 0; x.path = [v]; x.km = 0; c.armies = c.armies.filter(a => a === x || a === y || a.owner !== 'ava');
    for (let d = 0; d < 5 && (x.path || y.path); d++) step(c, geo);
    assert.ok(x.prov === y.prov || !c.armies.includes(x) || !c.armies.includes(y), 'they met on the road');
  }
  { // the enemy answers within days, not at the next month: an invader in their land draws their armies
    const c = structuredClone(g), inv = c.armies.find(a => a.owner === 'me'), home = c.provinces.findIndex(p => p.owner === 'ava' && p.controller === 'ava');
    inv.prov = home; inv.path = null; c.armies.filter(a => a.owner === 'ava').forEach(a => { a.path = null; });
    for (let d = 0; d < RULES.marchDays * 2; d++) step(c, geo);
    assert.ok(c.armies.some(a => a.owner === 'ava' && (a.prov === home || a.path?.at(-1) === home)), 'ava marches on the invader');
  }
  // town names the host writes loosely still find the province
  const ay = geo.seats.findIndex(x => x.name === 'ซากกรุง (อยุธยา)');
  for (const v of ['ซากกรุง (อยุธยา)', 'อยุธยา', 'krung', String(ay), ay, { lon: geo.seats[ay].lon, lat: geo.seats[ay].lat }]) assert.equal(resolveProv(g, geo, v), ay, `resolve ${JSON.stringify(v)}`);
  assert.equal(resolveProv(g, geo, 'ไม่มีเมืองนี้'), -1);
  assert.match(orderGuide(g, geo), /จังหวัดรอบตัว/);
  for (let d = 0; d < 365; d++) step(g, geo); assert.deepEqual(invariants(g, geo), []);
  assert.ok(g.log.length > 0 && g.log.length <= RULES.logMax && g.log.every((e, i) => !i || e.day >= g.log[i - 1].day), 'history is capped and in order');
}

// soak: 10 years, every country gets random (valid or invalid) orders; the world must never break
function soak(seed) {
  const s = newGame(geo, SEED.factions, { seed }); let r = seed, rej = 0; const seen = { battle: 0, occupied: 0, shattered: 0, destroyed: 0, war: 0, peace: 0, annex: 0, event: 0 };
  const rand = n => { r = Math.imul(r ^ r >>> 15, 2246822519) + 1 | 0; return Math.abs(r) % n; }, ids = Object.keys(s.countries);
  for (let d = 0; d < 3650; d++) {
    // wars break out and end at random; armies at war head for enemy land half the time
    if (d % 30 === 0) { const x = ids[rand(ids.length)], y = ids[rand(ids.length)]; if (!command(s, geo, { type: atWar(s, x, y) && rand(3) === 0 ? 'peace' : 'declare', by: x, target: y }).ok) rej++; }
    if (d % 45 === 0) { const x = ids[rand(ids.length)], y = ids[rand(ids.length)]; if (!command(s, geo, { type: ['alliance', 'vassal', 'submit', 'break', 'gift'][rand(5)], by: x, target: y, gold: rand(50) }).ok) rej++; }
    if (d % 7 === 0 && s.armies.length) for (let k = 0; k < 6; k++) {
      const a = s.armies[rand(s.armies.length)], foe = s.provinces.map((p, i) => i).filter(i => atWar(s, a.owner, s.provinces[i].controller)), to = foe.length && rand(2) ? foe[rand(foe.length)] : rand(N);
      const c = rand(5) === 0 ? { type: 'retreat', army: a.id, by: a.owner } : rand(3) ? { type: 'move', army: a.id, to, by: a.owner } : { type: 'recruit', by: a.owner, prov: rand(N), unit: rand(2) ? 'levy' : 'musket', men: 100 + rand(3000) };
      if (!command(s, geo, c).ok) rej++;
    }
    if (d % 7 === 0) { const t = s.settlements[rand(s.settlements.length)], o = s.provinces[t.prov].owner; if (o && !command(s, geo, { type: 'build', by: o, settlement: t.id, building: ['farm', 'market', 'barracks', 'fort'][rand(4)] }).ok) rej++; }
    for (const e of step(s, geo)) { if (e.t in seen) seen[e.t]++; if (e.annex) seen.annex++; }
    if (d % 365 === 0) assert.deepEqual(invariants(s, geo), [], `invariants at day ${d}`);
  }
  assert.deepEqual(invariants(s, geo), []); return { s, rej, seen };
}
const t1 = Date.now(), a = soak(42), b = soak(42), c = soak(7);
assert.equal(JSON.stringify(a.s), JSON.stringify(b.s), 'same seed + same orders = identical world');
assert.notEqual(JSON.stringify(a.s), JSON.stringify(c.s));
const founded = a.s.settlements.filter(x => !x.seat).length, ownedNow = a.s.provinces.filter(p => p.owner).length, ownedStart = newGame(geo, SEED.factions).provinces.filter(p => p.owner).length;
assert.ok(founded > 20 && ownedNow > ownedStart, 'the world settles itself');
console.log(`settle: ${founded} new villages, owned provinces ${ownedStart} → ${ownedNow}, biggest new ${Math.max(...a.s.settlements.filter(x => !x.seat).map(x => x.pop))}`);
console.log(`soak: 3 × 10 years in ${Date.now() - t1} ms, ${a.s.armies.length} armies, ${a.rej} orders rejected cleanly, day ${a.s.day}`);
assert.ok(a.seen.battle > 50 && a.seen.occupied > 5 && a.seen.shattered > 0, 'wars actually get fought');
assert.ok(a.seen.war > 3 && a.seen.peace > 3 && a.seen.annex > 0 && a.seen.event > 5, 'AI declares, makes peace, annexes; events happen');
console.log(`ai: ${a.seen.war} wars declared, ${a.seen.peace} peace deals (${a.seen.annex} annexing), ${a.seen.event} world events`);
console.log(`war soak: ${a.s.wars.length} wars open, battle-days ${a.seen.battle}, occupied ${a.seen.occupied}, broken ${a.seen.shattered}, destroyed ${a.seen.destroyed}, held by an enemy now ${a.s.provinces.filter(p => p.controller !== p.owner).length}`);
// diplomacy: access through a neighbour, peace that takes chosen towns, a truce that costs trust to break
{ const g = newGame(geo, SEED.factions, { player: 'fort' }), fo = g.countries.fort; fo.treasury = 1e4; const av = g.provinces.flatMap((p, i) => p.owner === 'ava' ? [i] : []);
  assert.equal(canPass(g, 'fort', av[0]), false); g.rel = {}; assert.equal(command(g, geo, { type: 'access', by: 'fort', target: 'ava' }).ok, false, 'a stranger says no');
  command(g, geo, { type: 'gift', by: 'fort', target: 'ava', gold: 300 }); assert.ok(command(g, geo, { type: 'access', by: 'fort', target: 'ava' }).ok); assert.ok(canPass(g, 'fort', av[0]));
  assert.ok(command(g, geo, { type: 'declare', by: 'fort', target: 'ava' }).ok); assert.ok(!g.countries.ava.access.includes('fort'), 'war ends access');
  g.provinces[av[0]].controller = g.provinces[av[1]].controller = 'fort';
  assert.equal(command(g, geo, { type: 'peace', by: 'fort', target: 'ava', provs: [av[0], av[1], av[2]] }).ok, false, 'only towns we hold');
  assert.ok(command(g, geo, { type: 'peace', by: 'fort', target: 'ava', provs: [av[0]] }).ok);
  assert.deepEqual([g.provinces[av[0]].owner, g.provinces[av[1]].owner, g.provinces[av[1]].controller], ['fort', 'ava', 'ava'], 'the named town is ours, the rest goes back'); assert.ok(truce(g, 'fort', 'ava'));
  assert.match(applyOrders(g, geo, '```orders\n[{"type":"declare","target":"ava"}]\n```')[0].reason, /สงบศึก/); const o = opinion(g, 'nakhon', 'fort');
  assert.ok(applyOrders(g, geo, '```orders\n[{"type":"declare","target":"ava","confirm":true}]\n```')[0].ok); assert.ok(opinion(g, 'nakhon', 'fort') <= o - 30, 'breaking a truce costs trust everywhere');
  assert.deepEqual(invariants(g, geo), []); }
// supply and materials: an army abroad wastes away and costs double; building without the material costs the import price
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort; fo.treasury = 1e4;
  const a = g.armies.find(x => x.owner === 'fort'), home = armyMen(a), port = g.provinces.findIndex((p, i) => p.controller === 'fort' && geo.seats[i].coast);
  for (let d = 0; d < RULES.monthDays; d++) step(g, geo); assert.equal(armyMen(a), home, 'no attrition at home');
  a.prov = g.provinces.findIndex((p, i) => p.controller === 'ava' && !geo.seats[i].coast); a.path = null; a.units = { levy: home };
  for (let d = 0; d < RULES.monthDays; d++) step(g, geo); assert.equal(armyMen(a), home, 'levies carry a month of rice');
  for (let d = 0; d < RULES.monthDays; d++) step(g, geo); assert.ok(armyMen(a) < home && armyMen(a) >= home * (1 - RULES.attrition * 4) - 1, `then the army wastes away (${home} → ${armyMen(a)})`);
  a.units = { levy: 1000, musket: 1000 }; assert.equal(supplyOf(g, a), 1, 'a mixed army goes by its worst unit');
  a.prov = g.provinces.findIndex((p, i) => p.controller === 'ava' && geo.seats[i].coast); a.abroad = 5; fo.ships = 100; const n = armyMen(a);
  for (let d = 0; d < RULES.monthDays; d++) step(g, geo); assert.equal(armyMen(a), n, 'a coastal army is fed from the sea');
  fo.goods = ['rice']; const dearShips = command(g, geo, { type: 'ships', by: 'fort', prov: port, n: 10 }).cost; fo.goods = ['rice', 'teak']; const ships = command(g, geo, { type: 'ships', by: 'fort', prov: port, n: 10 }).cost;
  assert.deepEqual([ships, dearShips], [10 * RULES.shipCost, 10 * RULES.shipCost * RULES.importCost], 'no teak, dearer ships'); assert.deepEqual(invariants(g, geo), []); }
// disease: an outbreak kills, may spread, ends in immunity; an army in a sick town loses men too
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const a = g.armies.find(x => x.owner === 'fort'), i = a.prov, ev = [];
  const p0 = g.provinces[i].pop, m0 = armyMen(a); assert.ok(outbreak(g, i, ev) && ev[0].t === 'outbreak' && ev[0].by === 'fort');
  for (let d = 0; d < RULES.monthDays * (RULES.sickMonths + 1); d++) step(g, geo);
  assert.ok(!g.sick[i] && g.immune[i] > g.day && !outbreak(g, i, []), 'an outbreak burns out and leaves immunity');
  assert.ok(g.provinces[i].pop < p0 * (1 + RULES.popGrowth) ** 5 && armyMen(a) < m0, 'the town and the army there both lost people'); assert.deepEqual(invariants(g, geo), []); }
// the player's covert plague: only on a reachable enemy town, costs gold, maybe works, maybe found out
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); const fo = g.countries.fort; fo.treasury = 1e4; const far = g.provinces.findIndex((p, i) => p.controller === 'ava' && !geo.adj[i].some(([j]) => g.provinces[j].controller === 'fort'));
  g.countries.fort.strain = 1;   assert.match(applyOrders(g, geo, '```orders\n{"type":"plague","prov":' + far + '}\n```')[0].reason, /เข้าไม่ถึง/); g.countries.fort.strain = 0;
  const near = g.provinces.findIndex((p, i) => p.controller && p.controller !== 'fort' && geo.adj[i].some(([j]) => g.provinces[j].controller === 'fort')); let sick = 0, caught = 0;
  assert.match(applyOrders(g, geo, '```orders\n{"type":"plague","prov":' + near + '}\n```')[0].reason, /ยังไม่มีเชื้อ/, 'no strain, no plot');
  const home = g.provinces.findIndex(p => p.controller === 'fort'); assert.match(command(g, geo, { type: 'strain', by: 'fort', prov: home }).reason, /ตำราโรค/);
  assert.ok(command(g, geo, { type: 'lore', by: 'fort' }).ok); for (let d = 0; d <= RULES.loreDays; d++) step(g, geo); assert.ok(fo.lore, 'physicians learned');
  delete g.sick?.[home]; delete g.immune?.[home]; assert.match(command(g, geo, { type: 'strain', by: 'fort', prov: home }).reason, /ไม่มีเชื้อ/, 'a healthy town has nothing to cultivate');
  outbreak(g, home, []); assert.ok(command(g, geo, { type: 'strain', by: 'fort', prov: home }).ok && fo.strain === 1);
  assert.ok(command(g, geo, { type: 'quarantine', by: 'fort', prov: home }).ok && g.provinces[home].closed); fo.treasury = 1e4; fo.strain = 40;
  for (let k = 0; k < 40; k++) { delete g.sick; delete g.immune; const r = applyOrders(g, geo, '```orders\n{"type":"plague","prov":' + near + '}\n```')[0]; assert.ok(r.ok, r.reason); sick += r.sick; caught += r.caught; }
  assert.ok(sick > 15 && sick < 39 && caught > 5 && caught < 35 && fo.treasury === 1e4 - 40 * RULES.plotCost, `works ${sick}/40, caught ${caught}/40`);
  assert.equal(command(g, geo, { type: 'plague', by: 'ava', prov: near }).ok, false, 'the AI does not plot plagues'); assert.deepEqual(invariants(g, geo), []); }
{ // AI/robot founding story: research half price and twice as fast
  const g = newGame(geo, SEED.factions), co = g.countries.fort; co.treasury = 1e4;
  const plain = command(g, geo, { type: 'project', by: 'fort', id: 'pa', name: 'ก', tech: co.tech.land + 1 }); g.queue = [];
  co.story = 'มีหุ่นยนต์และ AI'; assert.ok(aiPerk(co));
  const fast = command(g, geo, { type: 'project', by: 'fort', id: 'pb', name: 'ข', tech: co.tech.land + 1 });
  assert.ok(fast.cost * 2 === plain.cost && fast.days * 2 === plain.days, JSON.stringify([plain, fast])); }
// terrain: every province has one, and it changes roads, town size and growth, battles and sieges (numbers in sim.js TERRAIN)
{ const { terrainAt } = await import('./terrain.js'), { TERRAIN, landOf } = await import('./sim.js');
  assert.deepEqual([terrainAt(100.56, 14.35), terrainAt(85.32, 27.7), terrainAt(5, 25)], ['plain', 'valley', 'desert']);
  assert.ok(geo.seats.every(x => TERRAIN[x.terrain]), 'every province has a terrain');
  const V = geo.seats.findIndex((x, i) => x.terrain === 'valley' && geo.adj[i].length), [J, km, fer] = geo.adj[V][0], slow = i => landOf(geo, i).march ?? 1;
  assert.ok(Math.abs(km - fer * RULES.ferryKm - Math.max(20, dist(geo.seats[V], geo.seats[J])) * (slow(V) + slow(J)) / 2) < 1e-6 && km > dist(geo.seats[V], geo.seats[J]), 'roads through hills are longer');
  const g = newGame(geo, SEED.factions, { seed: 5, player: null }), PL = geo.seats.findIndex(x => x.terrain === 'plain'), town = (prov, pop) => { const t = { id: g.nextId++, name: 't', prov, lon: 0, lat: 0, pop, b: {} }; g.settlements.push(t); return t; };
  const a = town(V, 1000), b = town(PL, 1000), full = town(V, 1300); g.wars = []; for (const c of Object.values(g.countries)) { c.passive = true; c.treasury = 100; }
  for (let i = 0; i < 30; i++) step(g, geo);
  assert.ok(b.pop > a.pop && a.pop > 1000 && full.pop <= 1300 * 1.02, `river plain outgrows the valley (${b.pop} > ${a.pop}); a valley town stops at 40% of the cap (${full.pop})`);
  // the same fight on the same dice: the defender of a valley loses fewer men and is besieged longer than on open land
  const fight = land => { const w = newGame(geo, SEED.factions, { seed: 9, player: null }), was = geo.seats[V].terrain; geo.seats[V].terrain = land;
    const d = w.provinces[V].controller || (w.provinces[V].owner = w.provinces[V].controller = 'fort'), f = Object.keys(w.countries).find(k => k !== d); w.wars = [[f, d]]; w.provinces[V].fort = 1;
    w.armies = [{ id: 1, owner: d, prov: V, units: { levy: 5000 }, morale: 1, path: null, km: 0 }, { id: 2, owner: f, prov: V, units: { levy: 5000 }, morale: 1, path: null, km: 0 }];
    const lost = step(w, geo).find(e => e.t === 'battle').lost[1]; w.armies = [w.armies.find(x => x.id === 2) || { id: 2, owner: f, prov: V, units: { levy: 5000 }, morale: 1, path: null, km: 0 }]; step(w, geo);
    geo.seats[V].terrain = was; return [lost, w.provinces[V].siege.need]; };
  const [hl, hs] = fight('valley'), [gl, gs] = fight('grass'); assert.ok(hl < gl && hs > gs, `valley defender lost ${hl} vs ${gl}, siege ${hs} vs ${gs} days`);
  console.log(`terrain: ${Object.keys(TERRAIN).map(k => k + ' ' + geo.seats.filter(x => x.terrain === k).length).join(', ')} · town 1000 → plain ${b.pop} / valley ${a.pop} · valley defender lost ${hl} (open land ${gl}), siege ${hs} (open ${gs}) days`); }
// tech builds higher and faster: tech 2 stops at level 3, tech 8 reaches level 6 and builds in under half the time; forts stay at 3
{
  const g = newGame(geo, SEED.factions); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort, s = g.settlements.find(x => g.provinces[x.prov].controller === 'fort'); fo.treasury = 1e6; fo.goods = ['rice', 'iron', 'silk']; fo.manpower = 1e5; fo.stock = { wood: 1e4, stone: 1e4 };
  for (const [k, B] of Object.entries(BUILDINGS)) assert(B.note, k + ' has no note: the build page shows it as the effect');
  const b = k => command(g, geo, { type: 'build', by: 'fort', settlement: s.id, building: k }); fo.tech.land = 2; s.b = { farm: 3, fort: 3 }; const slow = BUILDINGS.farm.days;
  assert.equal(b('farm').ok, false, 'tech 2 stops at level 3'); fo.tech.land = 8; assert.equal(maxLv(fo, 'farm'), 6); assert.equal(b('fort').ok, false, 'forts stay at 3');
  const r = b('farm'); assert.ok(r.ok && r.days < slow / 1.8, `tech 8 builds in ${r.days} days`); for (let d = 0; d <= r.days; d++) step(g, geo); assert.equal(s.b.farm, 4); assert.deepEqual(invariants(g, geo), []);
}
// trade routes: ships on a route pay monthly, the far port's realm earns a share, war with it or lost ships stop the pay
{
  const g = newGame(geo, SEED.factions); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort; fo.ships = 4;
  const risk = RULES.pirateRisk; RULES.pirateRisk = 0;
  const port = g.provinces.findIndex((p, i) => p.controller === 'fort' && geo.seats[i].coast && geo.sea[i].some(([j]) => ![undefined, 'fort'].includes(g.provinces[j].controller))), to = geo.sea[port].find(([j]) => ![undefined, 'fort'].includes(g.provinces[j].controller))[0], host = g.provinces[to].controller;
  const inland = geo.seats.findIndex(x => !x.coast); assert.equal(command(g, geo, { type: 'trade', by: 'fort', prov: port, to: inland }).ok, false, 'a port is needed');
  const r = command(g, geo, { type: 'trade', by: 'fort', prov: port, to }); assert.ok(r.ok, r.reason); assert.equal(r.ships, 4, 'only the ships we have');
  assert.match(command(g, geo, { type: 'trade', by: 'fort', prov: port, to: geo.sea[port].find(([j]) => j !== to)?.[0] ?? to, n: 1 }).reason || 'เรือว่าง', /เรือว่าง/, 'no free ships');
  const month = w => { const c = structuredClone(w), a = c.countries.fort.treasury, b = c.countries[host].treasury; c.day = RULES.monthDays - 1; step(c, geo); return [c.countries.fort.treasury - a, c.countries[host].treasury - b, c]; };
  const cold = month(g)[0]; fo.pacts = [host]; // without a trade pact the route pays tradeNoPact of its worth
  const bare = structuredClone(g); bare.countries.fort.routes = []; const [f0, h0] = month(bare), [f1, h1, after] = month(g), gain = tradeGain(geo, fo.routes[0]);
  assert.ok(f1 - f0 > gain * .9 && f1 - f0 <= gain + 1e-6 && Math.abs((h1 - h0) - (f1 - f0) * RULES.tradeShare) < 1e-6, `route pays ${f1 - f0} / ${h1 - h0}, expected ${gain}`); assert.deepEqual(invariants(after, geo), []); assert.ok(Math.abs((cold - f0) - (f1 - f0) * RULES.tradeNoPact) < 1e-6, 'no pact, less pay');
  const sold = geo.seats[to].res, had = bare.countries.fort; step(Object.assign(bare, { day: RULES.monthDays - 1 }), geo); // goods come home with the ships, and the book says how we got them
  if (!had.goods.includes(sold)) { assert.ok(after.countries.fort.goods.includes(sold) && after.countries.fort.bought.includes(sold), 'the route brings the port\'s good'); assert.equal(goodsBook(after, geo, 'fort').find(x => x.g === sold).have, 'buy'); }
  const war = structuredClone(g); war.wars.push(['fort', host]); war.countries.fort.ships = 4; war.countries[host].ships = 0; assert.ok(Math.abs(month(war)[0] - f0) < 1e-6, 'no pay at war with the other port');
  assert.ok(!month(war)[2].countries.fort.bought, 'no goods from a port we are at war with');
  const sunk = structuredClone(g); sunk.countries.fort.ships = 1; assert.equal(month(sunk)[2].countries.fort.routes[0].n, 1, 'lost ships leave the route');
  // pirates: a certain raid sinks one trade ship and takes the month's pay; as many escorts as trade ships keep the route safe
  const cap = RULES.pirateMax; RULES.pirateRisk = 1e9; RULES.pirateMax = 1; const raid = month(g); assert.ok(Math.abs(raid[0] - f0) < 1e-6 && raid[2].countries.fort.ships === 3 && raid[2].countries.fort.routes[0].n === 3, 'a raid costs a ship and the pay');
  const safe = structuredClone(g); safe.countries.fort.ships = 8; assert.equal(pirateOdds(safe.countries.fort, safe.countries.fort.routes[0]), 0); assert.equal(month(safe)[2].countries.fort.ships, 8, 'escorts keep pirates away');
  RULES.pirateRisk = risk; RULES.pirateMax = cap; const odds = pirateOdds(fo, fo.routes[0]);
  assert.ok(command(g, geo, { type: 'trade', by: 'fort', prov: port, to, n: 0 }).ok); assert.equal(fo.routes.length, 0);
  console.log(`trade: ${geo.seats[port].name} → ${geo.seats[to].name} ${fo.ships} ลำ ${r.gain}฿ ต่อเดือน · เสี่ยงโจรสลัด ${(odds * 100).toFixed(1)}% ต่อเดือน`);
}
// the resource book: every good is listed, deep ones stay locked until our tech sees them, and each open row says where the nearest source is
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); g.day = RULES.monthDays - 1; step(g, geo); g.countries.fort.tech.land = 2; const low = goodsBook(g, geo), row = k => low.find(x => x.g === k);
  assert.equal(low.length, Object.keys(GOODS).length); assert.equal(row('oil').lock, 6); assert.ok(g.countries.fort.goods.every(k => GOODS[k][3] || row(k).have === 'own'), 'what we hold is marked ours');
  const far = low.find(x => !x.lock && !x.have && (x.port || x.held || x.free)); assert.ok(far, 'a good we lack has a source'); g.countries.fort.tech.land = 9; assert.equal(goodsBook(g, geo).find(x => x.g === 'uranium').lock, 0); }
// the lord of the land: his envoy comes after envoyDays, each answer is scored by the formula, a tenant pays rent and is left alone, and an ignored envoy means defiance and, in time, war
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort, L = landlord(g, geo); assert.ok(L, 'someone owns land nearby');
  g.armies = g.armies.filter(a => a.owner !== 'fort' || !(a.units = { levy: 100 })); assert.ok(might(g, L) > might(g, 'fort') * RULES.envoyMight); const run = (w, days) => { for (let k = 0; k < days; k++) step(w, geo); return w; };
  assert.equal(command(g, geo, { type: 'answer', by: 'fort', pick: 'rent' }).ok, false, 'nobody asked yet'); run(g, RULES.envoyDays + 2 * RULES.monthDays); assert.equal(g.envoy?.by, L, 'the envoy came'); assert.ok(g.log.some(e => e.t === 'envoy'));
  const sc = envoyScore(g, geo, L, 'free'); assert.ok(!sc.ok && envoyScore(g, geo, L, 'free', 99).score === sc.score + RULES.envoyTone, 'words move the score by envoyTone at most');
  const rent = structuredClone(g); rent.rel = {}; let r = command(rent, geo, { type: 'answer', by: 'fort', pick: 'rent' }); assert.ok(r.ok && rent.countries.fort.tie.k === 'tenant' && !rent.envoy, r.reason);
  const t0 = rent.countries[L].treasury, idle = structuredClone(rent); delete idle.countries.fort.tie; run(rent, RULES.monthDays); run(idle, RULES.monthDays); assert.ok(rent.countries[L].treasury > idle.countries[L].treasury, 'rent reaches the lord'); assert.deepEqual(invariants(rent, geo), []);
  const sub = structuredClone(g); assert.ok(command(sub, geo, { type: 'answer', by: 'fort', pick: 'submit' }).ok); assert.equal(sub.countries.fort.overlord, L);
  const no = structuredClone(g); no.rel = {}; r = command(no, geo, { type: 'answer', by: 'fort', pick: 'free' }); assert.equal(r.tie, 'defied'); assert.ok(opinion(no, L, 'fort') <= -30);
  run(g, RULES.envoyWait + RULES.monthDays); assert.equal(fo.tie?.k, 'defied', 'an ignored envoy is defiance'); run(g, RULES.envoyGrace + RULES.monthDays); assert.ok(atWar(g, 'fort', L), 'the lord marches when patience ends');
  console.log(`envoy: ${g.countries[L].name} · อ้างอิสระได้ ${sc.score}/${sc.need} (${sc.parts.map(x => x.join(' ')).join(', ')})`); }
// missions: an embassy travels, the formula decides on arrival, a greeting must come first; pledges and gifts add points, and breaking a pledge costs honor
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort, L = landlord(g, geo); fo.treasury = 1e4; RULES.missionRob = 0;
  const run = (w, days) => { for (let k = 0; k < days; k++) step(w, geo); return w; }, send = (ask, x = {}) => command(g, geo, { type: 'mission', by: 'fort', target: L, ask, ...x }), days = missionDays(g, geo, 'fort', L);
  assert.equal(send('pact').ok, false, 'strangers must greet first'); assert.equal(send('greet').ok, false, 'a first embassy needs a gift'); assert.ok(send('greet', { gift: 30 }).ok); assert.equal(send('greet', { gift: 30 }).ok, false, 'one embassy at a time');
  run(g, days + 1); assert.ok(fo.known.includes(L) && g.log.some(e => e.t === 'mission' && e.ok), 'the greeting arrived');
  const plain = missionScore(g, geo, 'fort', L, 'pact'), rich = missionScore(g, geo, 'fort', L, 'pact', { gift: 60, pledge: 'hostage', tone: 99 }); assert.ok(rich.score >= plain.score + 15 + RULES.envoyTone, 'gift, pledge and words add points');
  command(g, geo, { type: 'gift', by: 'fort', target: L, gold: 120 }); assert.ok(send('pact', { gift: 60, pledge: 'hostage', tone: 10 }).ok); run(g, days + 1); assert.ok(fo.pacts?.includes(L) && pactWith(g, 'fort', L) && fo.pledge[L] === 'hostage', 'the pact is made and the pledge stands: ' + JSON.stringify(g.log.at(-1)));
  honor(fo, 5); const h = fo.honor; assert.ok(command(g, geo, { type: 'declare', by: 'fort', target: L, confirm: true }).ok); assert.ok(fo.honor < h && !fo.pacts.includes(L), 'war on a realm we swore to costs honor and ends the pact');
  console.log(`mission: ${days} วันถึง${g.countries[L].name} · สัญญาการค้า ${plain.score}/${plain.need} · พร้อมของกำนัลและตัวประกัน ${rich.score}`); }
// a vassal player: tribute adds up and is asked for by letter each round; paying keeps the peace, refusing is revolt; the lord's wars bring a levy call and dodging twice is revolt too
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort, L = landlord(g, geo), run = (w, days) => { for (let k = 0; k < days; k++) step(w, geo); return w; };
  fo.overlord = L; fo.treasury = 1e5; const t0 = g.countries[L].treasury; run(g, 3 * RULES.monthDays); assert.ok(fo.trib[L].owed > 0 && !g.mail?.length, 'tribute adds up, no letter yet'); fo.trib[L].due = g.day; run(g, RULES.monthDays);
  const m = g.mail.find(x => x.kind === 'tribute'); assert.ok(m, 'the round ended: a letter'); const no = structuredClone(g); assert.ok(command(no, geo, { type: 'reply', by: 'fort', id: m.id, pick: 'refuse' }).ok); assert.ok(!no.countries.fort.overlord && no.countries.fort.tie.k === 'defied' && no.countries.fort.honor <= -10, 'refusing is revolt');
  const late = structuredClone(g); late.day += RULES.letterDays; late.day -= late.day % RULES.monthDays + 1; step(late, geo); assert.ok(!late.countries.fort.overlord, 'an unanswered demand is a refusal');
  const owed = fo.trib[L].owed; assert.ok(command(g, geo, { type: 'reply', by: 'fort', id: m.id, pick: 'pay' }).ok); assert.ok(fo.trib[L].owed < 1 && fo.trib[L].due > g.day + 900 && !g.mail.length && fo.overlord === L, `paid ${owed}`);
  const foe = Object.keys(g.countries).find(x => x !== L && x !== 'fort' && !g.countries[x].overlord); g.wars.push([L, foe, g.day]); run(g, RULES.monthDays + 1); const lv = g.mail.find(x => x.kind === 'levy'); assert.ok(lv, 'the lord calls us to his war');
  const mp = fo.manpower; assert.ok(command(structuredClone(g), geo, { type: 'reply', by: 'fort', id: lv.id, pick: 'gold' }).ok); assert.ok(command(g, geo, { type: 'reply', by: 'fort', id: lv.id, pick: 'excuse' }).ok); assert.equal(fo.shirk, 1); assert.equal(fo.manpower, mp);
  g.mail = [{ id: 9e9, kind: 'levy', by: L, day: g.day }]; command(g, geo, { type: 'reply', by: 'fort', id: 9e9, pick: 'excuse' }); assert.ok(!fo.overlord, 'dodging the levy twice is revolt'); assert.deepEqual(invariants(g, geo), []); }
// people have a source: with every realm idle, a year adds no more than births could, and folk who come to a town left somewhere else
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); RULES.harvest = 0; const total = w => w.settlements.reduce((n, t) => n + t.pop, 0) + w.provinces.reduce((n, p) => n + p.pop, 0), t0 = total(g);
  const town = g.settlements.find(x => x.prov === g.countries.fort.capital); town.b.farm = 3; town.b.market = 3; const p0 = town.pop, cap = capOf(town); for (let k = 0; k < 360; k++) step(g, geo); const t1 = total(g);
  assert.ok(t1 < t0 * (1 + RULES.birth * 2 * 12 + .01) && t1 > t0 * .9, `the world grew from ${t0} to ${t1}`); assert.ok(town.flow && town.pop <= Math.max(p0, cap) * 1.3, `our town ${p0} → ${town.pop}`);
  console.log(`people: โลก ${t0} → ${t1} ใน 1 ปี (+${((t1 / t0 - 1) * 100).toFixed(2)}%) · เมืองเราที่มีไร่นาและตลาดระดับ 3: ${p0} → ${town.pop} (เดือนล่าสุด เกิด ${town.flow.born} ชนบท ${town.flow.rural} ย้ายเข้า ${Object.values(town.flow.in).reduce((a, b) => a + b, 0)})`); }
// the time travellers: an edge that shrinks with the crew, a price in every embassy, and tech buildings that need the right tech, a port, and iron
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort; assert.equal(perkK(fo), 0); assert.equal(factionBook(g).length, 1); fo.story = 'ทีม AI และหุ่นยนต์จากอนาคต';
  assert.equal(perkK(fo), 1); fo.crew = RULES.crew / 2; assert.equal(perkK(fo), .5); assert.equal(perksOf(fo).strange, -RULES.strange); assert.ok(factionBook(g)[0].cons.length >= 4); g.day = 359; step(g, geo); assert.ok(fo.crew < RULES.crew / 2, 'the crew ages');
  const town = g.settlements.find(x => x.prov === fo.capital); fo.treasury = 1e5; fo.tech.land = 2; assert.match(command(g, geo, { type: 'build', by: 'fort', settlement: town.id, building: 'works' }).reason, /เทค 5/); fo.tech.land = 8; fo.goods = [];
  assert.match(command(g, geo, { type: 'build', by: 'fort', settlement: town.id, building: 'works' }).reason, /เหล็ก/); assert.deepEqual(matsFor(BUILDINGS.power, 1), ['iron', 'coal']); fo.goods = ['iron']; fo.manpower = 1e5; fo.stock = { wood: 1e4, stone: 1e4 }; assert.ok(command(g, geo, { type: 'build', by: 'fort', settlement: town.id, building: 'works' }).ok);
  const c0 = capOf(town); town.b.mill = 1; assert.equal(capOf(town), c0 + BUILDINGS.mill.cap); town.b.press = 1; const crew = fo.crew; g.day = 719; step(g, geo); assert.equal(fo.crew, crew, 'a press keeps the knowledge'); assert.deepEqual(invariants(g, geo), []); }
// a day in two halves: calling nightfall at 18:00 or letting step do it gives the same world; a new battle waits for the morning unless the attacker sees in the dark; the night half goes against whoever has no lamps
{ const run = eve => { const g = newGame(geo, SEED.factions, { seed: 5 }); command(g, geo, { type: 'declare', by: 'ava', target: 'fort' }); for (let d = 0; d < 400; d++) { if (eve) S.nightfall(g, geo); step(g, geo); } return JSON.stringify([g.armies, g.provinces, g.rng]); }; assert.equal(run(true), run(false), 'หัวค่ำแยกหรือรวมได้โลกเดียวกัน');
  const field = land => { const g = newGame(geo, SEED.factions, { player: 'fort' }), i = g.countries.fort.capital; for (const c of Object.values(g.countries)) c.auto = false; g.wars = [['fort', 'ava']]; g.countries.ava.tech.land = land; g.armies = [{ id: 1, owner: 'fort', prov: i, units: { levy: 5000 }, morale: 1, path: null, km: 0 }, { id: 2, owner: 'ava', prov: i, units: { levy: 5000 }, morale: 1, path: null, km: 0 }]; g.nextId = 9; return g; }, fights = ev => ev.filter(e => e.t === 'battle');
  const g = field(2); assert.equal(fights(S.nightfall(g, geo)).length, 0, 'ศึกใหม่รอเช้า'); const day = fights(step(g, geo)); assert.ok(day.length === 1 && !day[0].dark); const eve = fights(S.nightfall(g, geo)); assert.ok(eve.length === 1 && eve[0].dark, 'ศึกที่ติดพันรบต่อกลางคืน');
  assert.equal(fights(S.nightfall(field(RULES.nightTech), geo)).length, 1, 'ผู้บุกที่มองเห็นตอนกลางคืนเข้าตีได้เลย');
  const st = field(2), l = [st.armies[1]], c = field(RULES.nightTech), night = s => S.nightK(s, [s.armies[1]], true, 1) / S.nightK(s, [s.armies[1]], true, 0); assert.ok(Math.abs(night(st) - (1 - RULES.nightAtt)) < 1e-9 && night(c) > night(st) && Math.abs((S.nightK(st, l, true, 0) + S.nightK(st, l, true, 1)) / 2 - S.nightK(st, l, true)) < 1e-9); }
// the night outside battle: walls make a caravan's nights safe, vehicles drive on, radar ends the edge of small ships, the works open a night shift only in need
{ const g = newGame(geo, SEED.factions, { player: 'fort' }), r = { path: [0, 1], km: 1000, from: 0, land: true }, odds = f => { g.provinces[0].fort = f[0]; g.provinces[1].fort = f[1]; return S.banditOdds(g, 'nobody', r); };
  assert.ok(Math.abs(odds([1, 0]) - RULES.banditRisk) < 1e-9 && odds([1, 1]) < odds([1, 0]) && odds([0, 0]) > odds([1, 0]), 'ค้างคืนในเมืองมีป้อมปลอดภัยกว่า');
  assert.ok(S.marchSpeed({ units: { armor: 500 } }) === RULES.armySpeed * RULES.nightRoad && S.marchSpeed({ units: { armor: 500, levy: 1 } }) === RULES.armySpeed, 'มีทหารเดินเท้าด้วยต้องหยุดพัก');
  const [x, y] = Object.keys(g.countries);
  const q = k => [{ id: 1, n: 10, at: 0, k: { [k]: 10 } }], even = () => S.seaOdds(g, x, q('raider2'), y, [{ id: 2, n: 3, at: 0, k: { heavy2: 3 } }]); g.countries[x].tech.land = g.countries[y].tech.land = 2; const blind = even(); g.countries[y].tech.land = RULES.radarTech; assert.ok(even() < blind, 'เรดาร์เห็นเรือซุ่มตอนกลางคืน'); 
  const w = newGame(geo, SEED.factions, { player: 'fort' }), co = w.countries.fort, home = w.settlements.find(t => t.prov === co.capital); Object.values(w.countries).forEach(c => c.auto = false); home.b.arsenal = 2; co.tech.land = RULES.nightTech; co.goods = ['iron', 'coal', 'oil']; co.arms = { foot: 0, shock: 0, anti: 0, guns: 0 }; co.stock = { wood: 0, stone: 0, fuel: 1e5 }; w.armies.find(a => a.owner === 'fort').units = { musket: 5000 };
  const month = z => { const c = structuredClone(z); c.day = RULES.monthDays - 1; step(c, geo); return c.countries.fort; }; assert.ok(!month(w).shift, 'ยามสงบไม่เปิดกะกลางคืน'); w.wars.push(['fort', Object.keys(w.countries).find(k => k !== 'fort')]); const on = month(w); assert.ok(on.shift && on.stock.fuel < 1e5, 'ศึกและอาวุธขาดจึงเปิดกะ'); co.stock.fuel = 0; assert.ok(!month(w).shift, 'ไม่มีเชื้อเพลิงก็ปิด'); }
// caravans: a land route needs a pact, pays less than ships, and stops when the road crosses an enemy
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort; RULES.banditRisk = 0; fo.treasury = 1e4;
  const from = fo.capital, to = geo.adj[from].map(([j]) => j).find(j => g.provinces[j].controller && g.provinces[j].controller !== 'fort'), host = g.provinces[to].controller;
  assert.match(command(g, geo, { type: 'trade', by: 'fort', prov: from, to, land: true }).reason, /สัญญาการค้า/); fo.pacts = [host]; const r = command(g, geo, { type: 'trade', by: 'fort', prov: from, to, land: true, n: 2 }); assert.ok(r.ok && r.cost === 2 * RULES.caravanCost, r.reason);
  const pay = w => { const c = structuredClone(w), a = c.countries.fort.treasury; c.day = RULES.monthDays - 1; step(c, geo); return [c.countries.fort.treasury - a, c]; }, idle = structuredClone(g); idle.countries.fort.routes = [];
  const [p1, after] = pay(g), [p0] = pay(idle); assert.ok(p1 > p0, 'the caravans pay'); assert.equal(after.countries.fort.ships, fo.ships, 'no ships are used'); const war = structuredClone(g); war.wars.push(['fort', host, 0]); assert.ok(Math.abs(pay(war)[0] - p0) < 1 , 'no pay through enemy land');
  console.log(`caravan: ${geo.seats[from].name} → ${geo.seats[to].name || to} ${r.gain}฿ ต่อเดือน`); }
// the tribute voyage to Canton: three ships away for a year, then profit and the seal
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); Object.values(g.countries).forEach(c => c.auto = false); const fo = g.countries.fort; fo.ships = 5; fo.treasury = 1e3; RULES.chinaWreck = 0;
  assert.equal(command(g, geo, { type: 'mission', by: 'fort', target: 'ava', ask: 'china', gift: 20 }).ok, false); const r = command(g, geo, { type: 'mission', by: 'fort', target: 'qing', ask: 'china', gift: 20 }); assert.ok(r.ok, r.reason); assert.equal(fo.ships, 5 - RULES.chinaShips);
  const t = fo.treasury; for (let k = 0; k <= RULES.chinaDays; k++) step(g, geo); assert.equal(fo.ships, 5); assert.ok(fo.seal > g.day && g.log.some(e => e.t === 'mission' && e.ask === 'china' && e.ok), 'the seal came home'); }
// the player's world ends at the region's edge: no marching, settling, trading or envoys beyond it, while the realms out there still exist and may come to us
{ const g = newGame(geo, SEED.factions, { player: 'fort' }); const fo = g.countries.fort; fo.treasury = 1e4; fo.ships = 5; const out = geo.seats.findIndex((x, i) => !provIn(geo, i) && x.coast && !x.filler), a = g.armies.find(x => x.owner === 'fort'), port = g.provinces.findIndex((p, i) => p.controller === 'fort' && geo.seats[i].coast);
  for (const c of [{ type: 'move', army: a.id, to: out }, { type: 'trade', prov: port, to: out }, { type: 'found', lon: geo.seats[out].lon, lat: geo.seats[out].lat }, { type: 'mission', target: 'sweden', ask: 'greet', gift: 20 }]) assert.match(command(g, geo, { by: 'fort', ...c }).reason, /โลกที่เรารู้จัก/, c.type);
  assert.ok(g.countries.sweden && g.countries.dutch && command(g, geo, { type: 'mission', by: 'fort', target: 'dutch', ask: 'greet', gift: 20 }).ok, 'the Dutch hold land in the region, so an envoy reaches them'); assert.ok(goodsBook(g, geo).every(r => [r.free, r.port, r.held].every(x => !x || provIn(geo, x[0]))));
  console.log(`region: ${geo.seats.filter((x, i) => provIn(geo, i)).length} จาก ${geo.seats.length} จังหวัดอยู่ในเขต (ลองจิจูด ${REGION.lon0} ถึง ${REGION.lon1})`); }
// prospecting: one try per province we hold; a find joins the realm's goods and the goods book
for (const odds of [RULES.prospectOdds, 9]) { const o0 = RULES.prospectOdds; RULES.prospectOdds = odds; const g = newGame(geo, SEED.factions, { player: 'fort' }), fo = g.countries.fort; fo.treasury = 1e4; const home = g.provinces.findIndex(p => p.controller === 'fort');
  assert.ok(!command(g, geo, { type: 'prospect', by: 'fort', prov: g.provinces.findIndex(p => p.controller && p.controller !== 'fort') }).ok, 'only our own land');
  const r = command(g, geo, { type: 'prospect', by: 'fort', prov: home }); assert.ok(r.ok && !command(g, geo, { type: 'prospect', by: 'fort', prov: home }).ok, 'one party at a time');
  for (let d = 0; d <= RULES.prospectDays; d++) step(g, geo); const p = g.provinces[home]; assert.ok(p.mine || p.dug, 'the party came back');
  if (p.mine) assert.ok(g.countries.fort.goods.includes(p.mine) && goodsBook(g, geo, 'fort').find(x => x.g === p.mine).have === 'own', 'a find counts as our own source');
  assert.ok(!command(g, geo, { type: 'prospect', by: 'fort', prov: home }).ok, 'no second try');
  RULES.prospectOdds = o0; console.log(`prospect ok: โอกาส ${Math.round(r.odds * 100)}% · ${p.mine ? 'เจอ ' + p.mine : 'ไม่เจอ'}`); }
// squadrons and pirate lairs
{ const g = newGame(geo, SEED.factions, { player: 'fort' }), fo = g.countries.fort; fo.ships = 20; const port = g.provinces.findIndex((p, i) => p.controller === 'fort' && geo.seats[i].coast), go = c => command(g, geo, { by: 'fort', ...c });
  const r = go({ type: 'squad', prov: port, n: 12 }); assert.ok(r.ok && freeShips(fo) === 8); assert.ok(!go({ type: 'squad', prov: port, n: 9 }).ok, 'only free ships');
  const lairAt = geo.seats.findIndex((s, i) => s.coast && provIn(geo, i) && !g.provinces[i].controller && i !== port && seaWay(geo, port, i)); g.lairs = [{ prov: lairAt, n: 1 }]; const gold = fo.treasury, sail = go({ type: 'sail', squad: r.squad, to: lairAt }); assert.ok(sail.ok, sail.reason); assert.ok(!go({ type: 'sail', squad: r.squad, to: port }).ok && !go({ type: 'disband', squad: r.squad }).ok, 'at sea');
  for (let d = 0; d <= sail.days; d++) step(g, geo); assert.ok(!g.lairs.some(l => l.prov === lairAt), '12 ships beat a lair of 1'); assert.ok(g.log.some(e => e.t === 'lair' && e.won)); assert.equal(fo.squads[0].at, lairAt);
  fo.ships = 5; step(g, geo); assert.ok(fo.squads.reduce((n, q) => n + q.n, 0) <= 5, 'lost ships leave the squadron'); assert.ok(go({ type: 'disband', squad: r.squad }).ok);
  const route = { km: 1000, n: 5, way: [[geo.seats[lairAt].lon, geo.seats[lairAt].lat]] }, co = { ships: 5, routes: [route] }; assert.ok(pirateOdds(co, route, { lairs: [{ prov: lairAt, n: 3 }] }, geo) > pirateOdds(co, route)); assert.ok(lairOdds(4, 4) === .5);
  // the steward builds; a pact offer can be taken; routes and squadrons survive a map rebuild
  g.countries.fort.treasury = 5000; go({ type: 'steward', on: true }); const q0 = g.queue.length; for (let d = 0; d < 31; d++) step(g, geo); assert.ok(g.queue.length > q0 || g.settlements.some(t => g.provinces[t.prov].controller === 'fort' && Object.keys(t.b).length), 'the steward builds');
  g.mail = [{ id: 9e6, kind: 'offer', by: 'sin', day: g.day }]; if (g.countries.sin && !g.wars.some(w => w.includes('sin') && w.includes('fort'))) { assert.ok(go({ type: 'reply', id: 9e6, pick: 'accept' }).ok); assert.ok(fo.pacts.includes('sin')); }
  const extra = [{ id: 'zz-new', name: 'ใหม่', lon: 101.9, lat: 15.9, owner: 'neutral', pop: 1000, walls: 0, reach: 1 }], g2 = buildGeo([extra[0], ...SEED.sites], landRaster(LAND)); fo.squads = [{ id: 1, n: 1, at: port }]; fo.routes = [{ from: port, to: lairAt, n: 1, way: [], km: 1 }]; migrate(g, geo, g2, SEED.factions);
  assert.equal(g2.seats[fo.squads[0].at].id, geo.seats[port].id); assert.equal(g2.seats[fo.routes[0].from].id, geo.seats[port].id); console.log('squadrons and lairs ok'); }
// squadrons fight on the sea and on a big river: tech with rounds beats numbers, without rounds it loses; the beaten home fleet is blockaded; a realm at war sends its own
{ const fight = (n, m, tech, ammo) => { const g = newGame(geo, SEED.factions, { player: 'fort' }); for (const c of Object.values(g.countries)) c.auto = false; const fo = g.countries.fort, av = g.countries.ava, at = homePort(g, geo, 'fort'), from = homePort(g, geo, 'ava');
    g.wars = [['fort', 'ava', 0]]; fo.ships = n; av.ships = m; fo.manpower = av.manpower = 1e5; fo.tech.land = tech; av.tech.land = 2; (fo.stock ??= {}).ammo = ammo; const r = command(g, geo, { type: 'squad', by: 'ava', prov: from, n: m }); assert.ok(r.ok, r.reason); assert.ok(waterWay(geo, from, at), 'the river and the sea join'); const q = av.squads[0]; q.at = at;
    let saw = false; for (let d = 0; d < 40 && !g.log.some(e => e.t === 'naval'); d++) { step(g, geo); saw ||= seaFights(g, geo).length > 0; } const e = g.log.find(e => e.t === 'naval'); assert.ok(e && saw, 'a battle of days'); assert.deepEqual(invariants(g, geo), []); assert.ok(e.by === 'fort' || fo.blockade > g.day - 40); return e.by; };
  assert.equal(fight(10, 25, 3, 1e4), 'fort', 'guns with rounds beat 2.5 times the ships'); assert.equal(fight(10, 10, 3, 0), 'ava', 'guns without rounds lose'); assert.equal(fight(10, 25, 2, 0), 'ava');
  const g = newGame(geo, SEED.factions, { player: 'fort' }), fo = g.countries.fort; g.wars = [['fort', 'ava', 0]]; fo.ships = 6; g.countries.ava.ships = 40; g.countries.ava.manpower = 1e5; const men = g.countries.ava.manpower; for (let d = 0; d < 31; d++) step(g, geo); const q = g.countries.ava.squads?.[0]; assert.ok(q && g.log.some(e => e.t === 'fleet'), 'the enemy sails'); assert.ok(q.n === 9 && q.crew === 90 || q.n0);
  const inland = g.provinces.findIndex((p, i) => !geo.seats[i].coast && harbour(geo, i)); assert.ok(inland >= 0, 'river ports exist'); console.log('sea battles ok'); }
// kinds of ships (navy.js) beat each other in a ring for the same money, escorts guard big ships, and like soldiers a ship keeps the tech it was built with and needs its goods
{ const { doctrine, hits, mixVal, HULLS } = await import('./navy.js'), { seaOdds, freeMix, hullTech } = await import('./sim.js'), g = newGame(geo, SEED.factions, { player: 'fort' }), fo = g.countries.fort, sq = k => [{ n: Object.values(k).reduce((a, b) => a + b, 0), k }], odds = (a, b) => seaOdds(g, 'fort', sq(a), 'fort', sq(b));
  assert.ok(odds({ fast3: 24 }, { raider3: 24 }) > 1.1); assert.ok(odds({ raider3: 24 }, { heavy3: 8 }) > 1.1); assert.ok(odds({ heavy3: 8 }, { fast3: 24 }) > 1.1); assert.ok(odds({ fast3: 12, heavy3: 4 }, { raider3: 24 }) > 1.1, 'escorts'); assert.ok(odds({ fast4: 10 }, { fast3: 10 }) > 1.5, 'tech');
  for (const id of ['ava', 'fort', 'x', 'yy']) assert.equal(mixVal(doctrine(id, 8, 37).k), 37); const at = homePort(g, geo, 'fort'); for (const c of Object.values(g.countries)) c.auto = false; fo.squads = []; fo.routes = []; fo.ships = 3; fo.treasury = 1e6; fo.manpower = 1e5; fo.tech.land = 5; fo.goods = []; step(g, geo); assert.deepEqual(freeMix(fo), { fast5: 3 }, 'an old save has fast ships');
  fo.tech.land = 7; assert.equal(hullTech(fo), 5, 'no oil'); assert.ok(!command(g, geo, { type: 'ships', by: 'fort', prov: at, n: 1, hull: 'carrier' }).ok); fo.goods = ['oil']; assert.equal(hullTech(fo), 7); for (const hull of ['carrier', 'heavy']) { const r = command(g, geo, { type: 'ships', by: 'fort', prov: at, n: 2, hull }); assert.ok(r.ok, r.reason); }
  for (let d = 0; d <= RULES.shipDays; d++) step(g, geo); assert.deepEqual(freeMix(fo), { fast5: 3, carrier7: 2, heavy7: 2 }, 'old ships stay old'); const r = command(g, geo, { type: 'squad', by: 'fort', prov: at, n: 4 }); assert.ok(r.ok, r.reason); assert.deepEqual(fo.squads[0].k, { carrier7: 2, heavy7: 2 }); assert.deepEqual(invariants(g, geo), []); console.log('ship kinds ok'); }
// kinds of soldiers (arms.js) beat each other in a ring, men who guard the guns keep the horses off, foot against foot is the old sum, and a realm run by the game retrains the same men
{ const { strength } = await import('./sim.js'), st = { day: 1, player: 'a', countries: { a: { stock: { ammo: 9 } }, b: { stock: { ammo: 9 } } } }, A = (owner, units) => [{ owner, units }], k = (x, y) => strength(st, A('a', x), A('b', y)) / strength(st, A('b', y), A('a', x));
  assert.equal(strength(st, A('a', { musket: 1000 }), A('b', { levy: 500 })), strength(st, A('a', { musket: 1000 }))); for (const [f, s, p, g] of [['musket', 'dragoon', 'stakes', 'cannon'], ['digital', 'armor', 'atgm', 'mlrs']]) { st.countries.a.stock.fuel = st.countries.b.stock.fuel = 9; const n = u => ({ [u]: 1000 });
    assert.ok(k(n(s), n(f)) > 1.2 && k(n(p), n(s)) > 1.2 && k(n(f), n(p)) > 1.2 && k(n(g), n(f)) > 1.1 && k(n(s), n(g)) > 1.2, f); assert.ok(k({ [f]: 700, [g]: 300 }, n(s)) > k(n(g), n(s))); }
  const w = newGame(geo, SEED.factions), men = () => w.armies.filter(a => a.owner === 'ava').reduce((n, a) => n + armyMen(a), 0); w.wars = []; const m0 = men(); for (const c of Object.values(w.countries)) c.passive = true; for (let d = 0; d < 125; d++) step(w, geo); const kinds = new Set(w.armies.filter(a => a.owner === 'ava').flatMap(a => Object.keys(a.units))); assert.ok(kinds.size > 1, [...kinds].join()); assert.ok(men() <= m0 * 1.6); assert.deepEqual(invariants(w, geo), []); console.log('arms ok'); }
console.log('ok');
// weight on the road: a big army is slower and dearer on the march, by land only
{ const st = newGame(geo, SEED.factions), a = st.armies.find(x => x.owner === 'ava'), u = Object.keys(a.units)[0], to = geo.adj[a.prov].map(e => e[0]).find(j => command(structuredClone(st), geo, { type: 'move', army: a.id, to: j, by: 'ava' }).ok);
  const run = men => { const g = structuredClone(st), x = g.armies.find(y => y.id === a.id); x.units = { [u]: men }; x.km = 0; x.path = [to]; step(g, geo); return [x.km, armyCost(x), marchSpeed(x)]; }, s = run(1000), b = run(10000);
  assert.equal(s[2], RULES.armySpeed); assert.equal(b[2], RULES.armySpeed * .75); assert.ok(s[0] > b[0] && b[0] > 0); assert.ok(armyCost({ units: { x: 1000 }, road: 30 }) === 1.5 * armyCost({ units: { x: 1000 } })); assert.ok(pathDays(geo, { ...a, units: { [u]: 1e5 } }, [to]) > pathDays(geo, { ...a, units: { [u]: 500 } }, [to]));
  console.log('march weight ok'); }
// high mountains are closed to everyone on foot, and still no two neighbouring towns of the South-East are cut off
{ const { sites } = eraWorld(SEED, 1657), g = buildGeo(sites, landRaster(LAND)), I = n => g.index[n]; let w = null; for (let x = 98; x < 99.5 && !w; x += .1) for (let y = 17.5; y < 19.5; y += .1) if (g.provAt(x, y) >= 0 && !walkAt(g, x, y)) { w = [x, y]; break; }
  assert.ok(w, 'there are mountains round Chiang Mai'); const p = landWay(g, I('chiangmai'), I('ayutthaya')); assert.ok(p && p.length > 3); assert.ok(p.slice(1, -1).every(q => walkAt(g, ...q)), 'the way never climbs a wall');
  g.seats.forEach((a, i) => { if (a.lon > 97 && a.lon < 109 && a.lat > 8 && a.lat < 22) for (const [j] of g.adj[i]) if (j > i) assert.ok(landWay(g, i, j), `${a.name}-${g.seats[j].name}`); }); }
// trade envoys come from those who can reach us: an inland realm on the Khorat plateau hears from Lan Xang or Ayutthaya, not from Arakan or Assam beyond the mountains
{ const { sites, factions } = eraWorld(SEED, 1657), g = buildGeo(sites, landRaster(LAND)), st = newGame(g, factions, { seed: 1, player: null }), p = g.index.phimai ?? g.index.khorat; st.provinces[p].owner = st.provinces[p].controller = 'me'; st.countries.me = { ...structuredClone(st.countries.khmer), capital: p }; st.player = 'me';
  assert.ok(tradeReach(st, g, 'ayutthaya', 'me') && tradeReach(st, g, 'lanxang', 'me')); for (const far of ['arakan', 'ahom', 'manipur', 'tripura']) assert.ok(!tradeReach(st, g, far, 'me'), far); }
// the player's realm builds from its own stock: no wood, no farm; a sawmill first, its wood then pays for the farm; a smithy's tools cut the labour; AI realms never build hand buildings
{ const { PRICE, BUILDINGS, RULES } = await import('./sim.js'), co = { goods: [], fx: {} }, s = { b: {} };
  assert.deepEqual(PRICE.mats(co, s, 'sawmill'), {}); assert.deepEqual(PRICE.mats(co, s, 'farm'), { wood: 15 }); assert.deepEqual(PRICE.mats(co, { b: { farm: 1 } }, 'farm'), { wood: 30, stone: 15 }); assert.deepEqual(PRICE.mats(co, s, 'fort'), { wood: 50, stone: 25 });
  const w0 = PRICE.work(co, s, 'farm'); co.fx.smithy = 2; assert.equal(PRICE.work(co, s, 'farm'), Math.ceil(w0 * (1 - 2 * RULES.toolCut))); assert(BUILDINGS.sawmill.hand && BUILDINGS.quarry.out[0] === 'stone'); console.log('stock ok'); }
// a missing material tells what to do from what stands: never "build a sawmill first" to a town that has one (user's bug, 27 Dec)
{ const { getMat } = await import('./sim.js'), st = { day: 5, queue: [], countries: { a: {} }, provinces: [{ controller: 'a' }], settlements: [{ prov: 0, b: {} }] }; assert.match(getMat(st, 'a', 'wood'), /ต้องสร้างโรงเลื่อยก่อน/);
  st.queue.push({ kind: 'build', by: 'a', building: 'sawmill', due: 25 }); assert.match(getMat(st, 'a', 'wood'), /อีก 20 วัน/); st.settlements[0].b.sawmill = 1; assert.match(getMat(st, 'a', 'wood'), /^รอโรงเลื่อยส่งไม้ เดือนละ 20$/); assert.match(getMat(st, 'a', 'stone'), /ต้องสร้างบ่อหินก่อน/); }
// tech tree: a study needs its building, the earlier studies and stock; when done its effect shows; era needs all the rest and raises tech by one
{ const { TREE, studyBlock, PRICE } = await import('./sim.js'), g = newGame(geo, SEED.factions); Object.values(g.countries).forEach(c => c.auto = false); g.player = 'fort'; const fo = g.countries.fort, s = g.settlements.find(x => g.provinces[x.prov].controller === 'fort'), go = id => command(g, geo, { type: 'study', by: 'fort', id });
  const run = n => { for (let d = 0; d <= n; d++) step(g, geo); }; fo.stock = { wood: 0, stone: 0 }; s.b = {}; assert.match(go('forestry').reason, /โรงเลื่อย/); s.b = { sawmill: 1, quarry: 1, smithy: 1, market: 2, barracks: 1 }; assert.match(go('forestry').reason, /วัตถุดิบ/); assert.match(go('tools').reason, /ป่าไม้/);
  fo.stock = { wood: 1e4, stone: 1e4 }; const w0 = PRICE.work(fo, s, 'farm'), t0 = fo.tech.land; assert.ok(go('forestry').ok); assert.match(go('masonry').reason, /กำลังศึกษา/); assert.equal(fo.stock.wood, 1e4 - 40); run(TREE.forestry.days); assert.ok(fo.know.forestry); assert.equal(studyBlock(g, 'fort', 'forestry'), 'รู้แล้ว');
  assert.match(go('era').reason, /ต้องรู้/); for (const id of ['masonry', 'tools', 'rig', 'plan', 'drill']) { fo.stock = { wood: 1e4, stone: 1e4 }; assert.ok(go(id).ok, id); run(TREE[id].days); } assert.ok(PRICE.work(fo, s, 'farm') < w0); fo.goods = ['iron', 'coal', 'oil', 'rubber', 'saltpeter', 'horse'];
  fo.stock = { wood: 1e4, stone: 1e4 }; const e = go('era'); assert.ok(e.ok, e.reason); run(TREE.era.days); assert.equal(fo.tech.land, t0 + 1); assert.equal(command(g, geo, { type: 'study', by: 'ayutthaya', id: 'forestry' }).ok, false); assert.deepEqual(invariants(g, geo), []); console.log('tree ok'); }
// กระสุน: หน่วยปืนของผู้เล่นมีกระสุนแรงขึ้น RULES.volley เท่า หมดแล้วเหลือ RULES.dry · รบหนึ่งวันใช้กระสุนตามจำนวนคนถือปืน · ฝ่ายอื่นและทหารเกณฑ์ไม่เกี่ยว
{ const { strength, gunMen, RULES: R } = await import('./sim.js'), st = { player: 'a', countries: { a: { stock: { ammo: 50 } }, b: {} } }, gun = { owner: 'a', units: { musket: 1000, levy: 500 } }, foe = { owner: 'b', units: { musket: 1000 } };
  assert.equal(gunMen(st, gun), 1000); const full = strength(st, [gun]); st.countries.a.stock.ammo = 0; const dry = strength(st, [gun]);
  assert(Math.abs(full - (500 + 1000 * 1.3 * R.volley)) < 1e-6 && Math.abs(dry - (500 + 1000 * 1.3 * R.dry)) < 1e-6 && Math.abs(strength(st, [foe]) - 1300 * R.dry) < 1e-6, `${full} ${dry}`);
  st.countries.b.stock = { ammo: 5 }; assert(Math.abs(strength(st, [foe]) - 1300 * R.volley) < 1e-6, 'ฝ่ายอื่นมีกระสุนก็ยิงแรงเท่าเรา'); console.log('ammo ok'); }
// fuel: vehicles without fuel stall (RULES.stall), the foot soldiers in the same army fight on; a fight burns the store of the army's own realm
{ const { strength, fuelUse, RULES: R } = await import('./sim.js'), st = { player: 'a', countries: { a: { stock: { ammo: 50, fuel: 10 } } } }, tanks = { owner: 'a', units: { armor: 100, levy: 500 } }, k = 1.3 ** 7 * R.volley;
  assert.equal(fuelUse(st, tanks), 10); const full = strength(st, [tanks]); st.countries.a.stock.fuel = 0; const out = strength(st, [tanks]);
  assert(Math.abs(full - (500 + 100 * k)) < 1e-6 && Math.abs(out - (500 + 100 * k * R.stall)) < 1e-6, `${full} ${out}`); console.log('fuel ok'); }
// นิสัยแม่ทัพ: ใจร้อนตีแรงกว่า สุขุมตีเท่าเดิม · แม่ทัพเซฟเก่า (ไม่มีนิสัย) เท่าเดิม
{ const { strength, NATURE } = await import('./sim.js'), st = { countries: { b: {} } }, A = g => [{ owner: 'b', units: { levy: 1000 }, general: g }];
  assert(Math.abs(strength(st, A({ skill: 1, trait: 'bold' })) - 1100 * NATURE.bold.hit) < 1e-6 && Math.abs(strength(st, A({ skill: 1 })) - 1100) < 1e-6 && strength(st, A()) === 1000); console.log('traits ok'); }
// แม่น้ำใหญ่กั้นทาง: ถนนที่ข้ามแม่น้ำใหญ่ต้องลงเรือข้ามฟาก ยาวขึ้น RULES.ferryKm ต่อครั้ง · จุดสองจุดบนฝั่งเดียวกันไม่ต้อง
{ const { ferries } = await import('./terrain.js'), { RIVERS_BIG } = await import('./elev.js'), rv = RIVERS_BIG[0], m = rv.length >> 1, a = rv[m], b = rv[m + 1], nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], P = k => ({ lon: mid[0] + nx / L * k, lat: mid[1] + ny / L * k });
  assert(ferries(P(-.02), P(.02)) === 1 && ferries(P(.01), P(.02)) === 0, 'ข้ามฟากนับ ฝั่งเดียวกันไม่นับ'); const n = geo.adj.reduce((n, l) => n + l.filter(e => e[2]).length, 0); assert(n > 0 && geo.adj.every(l => l.every(e => !e[2] || e[1] >= e[2] * RULES.ferryKm)), 'มีถนนที่ต้องข้ามฟาก'); console.log(`ferry ok: ${n / 2} roads cross a big river`); }
// แม่น้ำกันเมือง: ทัพที่เพิ่งลงเรือข้ามแม่น้ำใหญ่แรงตกและล้อมนานขึ้น จนได้พัก · มาทางฝั่งเดียวกันไม่โดน
{ const { wet, strength } = await import('./sim.js'), { sites, factions } = eraWorld(SEED, 1657), g = buildGeo(sites, landRaster(LAND)), I = n => g.seats.findIndex(s => s.name.startsWith(n)), A = I('กรุงศรีอยุธยา');
  const go = from => { const st = newGame(g, factions, { seed: 4, player: null }); for (const c of Object.values(st.countries)) c.auto = false; st.armies = [{ id: 1, owner: 'ayutthaya', prov: I(from), units: { levy: 1000 }, morale: 1, path: null, km: 0 }]; const s0 = strength(st, st.armies); assert(command(st, g, { type: 'move', army: 1, to: A }).ok); for (let i = 0; i < 40 && st.armies[0].prov !== A; i++) step(st, g); assert.equal(st.armies[0].prov, A); return [st, strength(st, st.armies) / s0]; };
  const [st, w] = go('สุพรรณบุรี'), [, d] = go('ลพบุรี'); assert(Math.abs(w - RULES.wetHit) < .02 && Math.abs(d - 1) < .02, `ข้ามน้ำ ${w} ไม่ข้าม ${d}`); for (let i = 0; i <= RULES.wetDays; i++) step(st, g); assert(!wet(st, st.armies[0]), 'พักแล้วหาย'); console.log('wet ok'); }
// AI ไม่บุกข้ามแม่น้ำใส่ทัพที่ตนสู้ไม่ได้ตอนเพิ่งขึ้นฝั่ง: อ้อมทางบกหรือรอ · ถ้าแข็งพอก็ข้ามได้
{ const { sites, factions } = eraWorld(SEED, 1657), g = buildGeo(sites, landRaster(LAND)), I = n => g.seats.findIndex(s => s.name.startsWith(n)), A = I('กรุงศรีอยุธยา'), F = I('สุพรรณบุรี');
  const go = (men, days) => { const st = newGame(g, factions, { seed: 1, player: null }); for (const c of Object.values(st.countries)) c.auto = false; const co = st.countries.ava; co.auto = true; co.capital = F; st.wars = [['ava', 'ayutthaya']]; for (const n of ['สุพรรณบุรี', 'ชัยนาท', 'นครสวรรค์', 'ราชบุรี', 'กาญจนบุรี']) st.provinces[I(n)].owner = st.provinces[I(n)].controller = 'ava'; st.armies = [[1, 'ayutthaya', A, 5000], [2, 'ava', F, men]].map(([id, owner, prov, levy]) => ({ id, owner, prov, units: { levy }, morale: 1, path: null, km: 0 })); let fight = 0; for (let i = 0; i < days; i++) fight += step(st, g).filter(e => e.t === 'battle' && e.prov === A).length; return fight; };
  assert.equal(go(6000, 25), 0, 'คนไม่พอไม่ข้ามไปชน'); assert(go(20000, 50) > 0, 'แข็งพอก็ข้าม'); console.log('landing ok'); }
// ของเก่าเปลี่ยนเป็นรุ่นใหม่ได้โดยจ่ายส่วนต่าง · ข้ามทะเลเทียบกองเรือที่เทคไม่ใช่แค่จำนวน และกองคุ้มกันลดความเสียหาย · เรือใหญ่ยิงช่วยบนฝั่ง
{ const { sites, factions } = eraWorld(SEED, 1657), g = buildGeo(sites, landRaster(LAND)), st = newGame(g, factions, { seed: 3, player: 'ayutthaya' }), co = st.countries.ayutthaya; for (const c of Object.values(st.countries)) c.auto = false; const port = homePort(st, g, 'ayutthaya');
  co.tech.land = 3; co.goods = ['iron', 'horses']; co.treasury = 5000; (co.stock ??= {}).ammo = 500; co.ships = 6; co.kinds = { heavy2: 2, fast2: 4 }; co.squads = []; st.armies = [{ id: 90001, owner: 'ayutthaya', prov: co.capital, units: { levy: 900, pike: 300 }, morale: 1, path: null, km: 0 }];
  assert(command(st, g, { type: 'squad', by: 'ayutthaya', prov: port, n: 3 }).ok); const q = co.squads[0], men = 1200, gold = co.treasury; assert(command(st, g, { type: 'refit', by: 'ayutthaya', what: 'army' }).ok); assert(co.treasury < gold, 'จ่ายส่วนต่าง'); assert(!command(st, g, { type: 'refit', by: 'ayutthaya', what: 'army' }).ok, 'ไม่จ่ายซ้ำ'); assert(command(st, g, { type: 'refit', by: 'ayutthaya', what: 'ships' }).ok);
  for (let i = 0; i <= RULES.refitDays; i++) step(st, g); const u = st.armies.find(a => a.id === 90001).units; assert(!u.levy && !u.pike && u.musket + u.stakes === men, JSON.stringify(u)); assert.deepEqual(co.kinds, { heavy3: 2, fast3: 4 }); assert(Object.keys(q.k).every(c => c.endsWith('3'))); assert(!command(st, g, { type: 'refit', by: 'ayutthaya', what: 'ships' }).ok, 'ไม่มีของเก่าแล้ว');
  co.arms = { foot: 2000, shock: 0, anti: 2000, guns: 2000 }; const side = [st.armies.find(a => a.id === 90001)], big = shoreGuns(st, side, q.at); assert(big > 1 && big <= 1 + RULES.shore); co.arms.guns = 0; assert.equal(shoreGuns(st, side, q.at), 1, 'ไม่มีอาวุธไม่ช่วย'); assert.deepEqual(invariants(st, g), []);
  const cross = (kinds, n, escort) => { const w = newGame(g, factions, { seed: 3, player: 'ayutthaya' }), c = w.countries.ayutthaya, J = Object.keys(w.countries).find(f => f !== 'ayutthaya' && w.provinces.some((p, i) => p.controller === f && g.sea[i].some(e => !g.adj[i].some(l => l[0] === e[0])))), to = w.provinces.findIndex((p, i) => p.controller === J && g.sea[i].some(e => !g.adj[i].some(l => l[0] === e[0]))), from = g.sea[to].find(e => !g.adj[to].some(l => l[0] === e[0]))[0];
    for (const x of Object.values(w.countries)) x.auto = false; w.provinces[from].owner = w.provinces[from].controller = 'ayutthaya'; w.wars = [['ayutthaya', J]]; c.tech.land = 7; c.goods = ['iron', 'oil']; (c.stock ??= {}).ammo = 999; w.countries[J].ships = 20; w.countries[J].tech.land = 2; c.ships = n; c.kinds = kinds; c.squads = escort ? [{ id: 77, n: 1, k: { fast2: 1 }, at: from, crew: 10 }] : []; w.armies = [{ id: 1, owner: 'ayutthaya', prov: from, units: { levy: 1000 }, morale: 1, path: [to], km: 0 }];
    for (let i = 0; i < 60 && w.armies[0]?.prov === from; i++) step(w, g); const e = w.log.find(e => e.t === 'naval' && e.men != null); return e ? e.men : 0; };
  assert.equal(cross({ fast7: 5 }, 5), 0, 'เรือใหม่ 5 ลำคุมทะเลเหนือเรือเก่า 20'); const bare = cross({ fast2: 5 }, 5), held = cross({ fast2: 5 }, 5, true); assert(bare > 0 && held > 0 && held < bare * .7, `${bare} ${held}`); console.log('refit ok'); }
// โรงงานและเสบียงแบบ Hearts of Iron 4: รบแล้วอาวุธสึก สำรองหมดปืนอ่อนลงทีละน้อย โรงงานผลิตมาเติม สายใหม่ช้ากว่าสายเก่า ขาดเหล็กได้น้อยลง · เกณฑ์คนใช้ของในคลังก่อนจึงถูกลง · เซฟเก่ากระสุนกลายเป็นชุดอาวุธ · ทัพที่ถูกตัดขาดอ่อนแรง
{ const { armed, lineMakes, needOf, recruitCost, spareArms, strength, netOf, UNIT_TYPES } = await import('./sim.js'), { sites, factions } = eraWorld(SEED, 1657), g = buildGeo(sites, landRaster(LAND)), st = newGame(g, factions, { seed: 3, player: 'ayutthaya' }), co = st.countries.ayutthaya; for (const c of Object.values(st.countries)) c.auto = false; const cap = co.capital, town = st.settlements.find(t => t.prov === cap && t.seat);
  co.tech.land = 3; co.ships = 0; co.treasury = 1e4; co.stock = { ammo: 100 }; town.pop = 5000; st.armies = [{ id: 90001, owner: 'ayutthaya', prov: cap, units: { musket: 1000 }, morale: 1, path: null, km: 0 }]; const a = st.armies[0]; step(st, g); assert.equal(co.arms.foot, 1500, 'กระสุนเก่า 100 = 500 ชุด'); assert.equal(co.stock.ammo, undefined);
  const dear = recruitCost(st, 'ayutthaya', UNIT_TYPES.cannon, 100).cost, U = UNIT_TYPES.musket; assert(recruitCost(st, 'ayutthaya', U, 500).cost < PRICE.recruit(co, U, 500) && dear === PRICE.recruit(co, UNIT_TYPES.cannon, 100), 'มีของในคลังจึงถูกลง');
  const full = strength(st, [a]); co.arms.foot = 500; const half = strength(st, [a]); co.arms.foot = 0; const none = strength(st, [a]); assert(full > half && half > none && Math.abs(half * 2 - full - none) < 1e-6, 'อ่อนลงตามสัดส่วน');
  const month = () => { const was = co.arms.foot; do step(st, g); while (st.day % 30); return co.arms.foot - was; }; while (st.day % 30) step(st, g); co.arms.foot = 0; assert.equal(month(), 0, 'ไม่มีโรงงานไม่มีของ'); town.b.arsenal = 2; const m1 = month(), m2 = month(), m3 = month(); assert(m1 > 0 && m2 > m1 && m3 > m2, `ชำนาญขึ้น ${m1} ${m2} ${m3}`);
  const w = co.goods, ore = [...new Set([...w, 'iron'])]; co.goods = w.filter(x => x !== 'iron'); const poor = lineMakes(st, 'ayutthaya', 'foot'); co.goods = ore; assert(Math.abs(poor / lineMakes(st, 'ayutthaya', 'foot') - RULES.short) < 1e-6, 'ขาดเหล็ก'); assert(command(st, g, { type: 'lines', by: 'ayutthaya', focus: 'guns' }).ok); for (let i = 0; i < 8; i++) month(); assert(co.lines.guns.s > .6 && co.arms.guns > 0, 'เน้นปืนใหญ่');
  assert(netOf(st, g, 'ayutthaya')(cap)); const far = st.provinces.findIndex((p, i) => p.controller && p.controller !== 'ayutthaya' && !g.seats[i].coast && !g.adj[i].some(([j]) => st.provinces[j].controller === 'ayutthaya')); co.arms.foot = 5000; a.prov = far; const near = strength(st, [a]); for (let i = 0; i < 4; i++) month(); assert.equal(a.low, 2, 'ถูกตัดขาด'); assert(strength(st, [a]) < near * .6 && armyMen(a) < 1000); a.prov = cap; month(); assert(!a.low, 'กลับบ้านแล้วหาย');
  assert(Number.isFinite(spareArms(st)) && needOf(st, 'ayutthaya').foot === a.units.musket && armed(st, 'ayutthaya').foot === 1); assert.deepEqual(invariants(st, g), []); console.log('works ok'); }

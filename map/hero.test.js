import assert from 'node:assert';
import { newHero, act, monthEnd, choose, EVENTS, PEOPLE, ACTS } from './hero.js';
import { SEED, LAND } from './world.js';
import { landRaster, buildGeo, newGame, step, invariants } from './sim.js';
import { eraWorld } from './era.js';
import { chronicle } from './history.js';

// กติกาตัวละคร
let h = newHero('กล้า', 0, 1);
assert(act(h, 'work').ok && act(h, 'teach').ok); assert.equal(act(h, 'work').ok, false, 'เดือนละ 2 อย่าง');
assert.equal(act(newHero('x', 0), 'befriend', 'narai').ok, false, 'สามัญชนเข้าเฝ้าไม่ได้');
assert.equal(act(Object.assign(newHero('x', 0), { money: 5 }), 'trade').ok, false, 'ค้าขายต้องมีทุน');
h = newHero('x', 0); h.event = 'witch'; assert.equal(act(h, 'work').ok, false); assert.equal(choose(h, 0).ok, false, 'พระยังไม่สนิท'); assert(choose(h, 2).ok && !h.event);
// ทุกเหตุการณ์ ทุกตัวเลือก เล่นได้และค่าอยู่ในช่วง
for (const id in EVENTS) EVENTS[id].choices.forEach((c, k) => { for (let s = 0; s < 5; s++) { const x = Object.assign(newHero('x', 0, s), { money: 50, fame: 50, event: id }); x.rel.monk = 30; const r = choose(x, k); assert(r.ok && r.text, id); assert(x.money >= 0 && x.fame >= 0 && x.fame <= 100); } });
// เล่น 20 ปีแบบสุ่ม: เดินได้ ไม่ค้าง ซ้ำได้ด้วย seed เดิม
const play = seed => { const x = newHero('x', 0, seed); let evs = 0; for (let m = 0; m < 240; m++) { for (const a of ['trade', 'teach', 'work']) act(x, a); act(x, 'befriend', Object.keys(PEOPLE)[m % 6]); if (monthEnd(x, m * 30)) { evs++; let k = 0; while (!choose(x, k).ok) k++; } assert(x.acts === ACTS && x.money >= 0 && Number.isFinite(x.money + x.fame)); } return [x, evs]; };
const [a, evs] = play(7); assert.deepEqual(a, play(7)[0]); assert(evs > 40 && a.fame > 25, `เหตุการณ์ ${evs} ชื่อเสียง ${a.fame}`);
// โลกเดิมยังเดินได้เมื่อไม่มีอาณาจักรของผู้เล่น (player null) และตัวละครไม่แตะโลก
const w = eraWorld(SEED, 1657, 2), geo = buildGeo(w.sites, landRaster(LAND));
const mk = () => Object.assign(newGame(geo, w.factions, { seed: 5, player: null }), { era: 1657, year0: 1657, layout: 2 });
const s1 = mk(), s2 = mk(); s2.hero = newHero('กล้า', geo.index.ayutthaya ?? 0, 5);
for (let d = 0; d < 720; d++) { step(s1, geo); chronicle(s1, geo); step(s2, geo); chronicle(s2, geo); if (s2.day % 30 === 0) { act(s2.hero, 'work'); if (monthEnd(s2.hero, s2.day)) choose(s2.hero, EVENTS[s2.hero.event].choices.length - 1); } }
assert.deepEqual(invariants(s2, geo), []); const hero = s2.hero; delete s2.hero; assert.deepEqual(s2, s1, 'ตัวละครต้องไม่เปลี่ยนโลก'); assert(s1.log.some(e => e.t === 'war' || e.t === 'declare' || e.t === 'history'), 'โลกยังมีเหตุการณ์');
console.log(`hero ok: 20 ปี ${evs} เหตุการณ์ เงิน ${a.money} ชื่อเสียง ${a.fame} · โลก 2 ปี player=null ผ่าน (ตัวละคร เงิน ${hero.money})`);

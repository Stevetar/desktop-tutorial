import assert from 'node:assert';
import { slots, palOf, fitKit, power, PAST, TRAITS, ITEMS, KEYS, POINTS, PICK, HARD, SKILLS, says, persona, embody, perks, mul, realmMe } from './persona.js';
import { newHero, apply, gearUp, lostKit, monthEnd } from './hero.js';
import { nightK, RULES, lineShares, FUTURE } from './sim.js';
// ทุกตัวเลือกใช้คีย์ที่มีจริง มีทั้งข้อดีและข้อเสียบอกบนจอ และค่าตั้งต้นของทุกอดีตถูกกติกา
for (const T of [...Object.values(PAST), ...Object.values(TRAITS), ...Object.values(ITEMS), ...Object.values(HARD), ...SKILLS]) for (const k in T.fx || {}) assert(KEYS[k], k);
for (const T of Object.values(TRAITS)) assert(says(T.fx, true) && says(T.fx, false), T.name);
for (const [k, P] of Object.entries(PAST)) { assert.equal(P.sk.reduce((a, b) => a + b, 0), POINTS, k); assert.equal(P.tr.length, PICK.tr); assert.equal(P.kit.length, PICK.kit); for (const t of P.tr) assert(TRAITS[t], t); for (const i of P.kit) assert(ITEMS[i], i); }
// คำตอบมั่ว ๆ จาก AI ถูกตัดให้อยู่ในกติกา
const bad = persona({ past: '__proto__', sk: [99, 99, 99, 99, 99], tr: ['constructor', 'kind', 'kind', 'cool', 'hard', 'lazy'], kit: 'x', age: 'NaN', look: [9, -1] }); assert.equal(bad.past, 'engineer'); assert(bad.sk.reduce((a, b) => a + b, 0) <= POINTS); assert.deepEqual(bad.tr, ['kind', 'cool', 'hard']); assert.equal(bad.kit.length, 4); assert.deepEqual(bad.look, [2, 0, 0]);
// เซฟเก่าไม่มี h.me: ทุกอย่างเป็นค่ากลาง
const old = gearUp(newHero('ก', 1)); assert.deepEqual(perks(old), {}); assert.deepEqual(old.kit, ['med', 'drone', 'tablet', 'solar']); apply(old, { fame: 5, rel: { chan: 4 } }); assert.equal(old.fame, 5); assert.equal(old.rel.chan, 14);
// ของที่พกมามีผล หายแล้วผลหาย และซ่อมได้เฉพาะของที่พกมาแต่แรก
const h = embody(newHero('', 1), { past: 'trader', kit: ['gold', 'bike', 'pills', 'nvg'], sk: [3, 3, 3, 3, 3], tr: [] }, 100); assert.equal(h.money, 160); assert(Math.abs(mul(h, 'walk') - 1.3) < 1e-9); assert(realmMe(h).night < 0); h.kit = ['gold']; assert.equal(mul(h, 'walk'), 1); assert.deepEqual(lostKit(h), ['bike', 'nvg']);
{ const h = embody(newHero('', 1), { kit: ['pills'] }); h.hp = 5; h.money = 0; h.me.hard = 'hard'; for (let i = 0; i < 12 && h.kit.length; i++) { h.hp = 5; h.money = 0; h.event = null; monthEnd(h, 30 * (i + 1)); } assert(!h.kit.length && !h.dead); }
// ช่องของ: ของใหญ่กินสองช่อง คู่หูได้หนึ่ง และเป็นสหาย AI ในเรื่อง · ของกินแบตหยุดเมื่อแบตหมด เตาปฏิกรณ์เลี้ยงได้
{ const p = persona({ kit: ['suit', 'nurse', 'robodog', 'tank', 'med'] }); assert.deepEqual(p.kit, ['suit', 'nurse', 'med']); assert(slots(p.kit) === PICK.kit && p.ai === 'มะลิ' && p.mood === 'warm' && palOf(p.kit) === 'nurse'); assert.deepEqual(persona({ kit: ['constructor', 'tank', 'robots', 'med'] }).kit, ['tank', 'robots']);
  for (const [k, I] of Object.entries(ITEMS)) { if (I.unit) assert(FUTURE[I.unit[0]], k); assert(fitKit([k]).length === 1); }
  const h = embody(newHero('', 1), { kit: ['android', 'med'], tr: [], sk: [3, 3, 3, 3, 3] }), on = mul(h, 'earn'); h.charge = 0; assert(on > mul(h, 'earn'), 'แบตหมด ของที่กินแบตไม่มีผล'); assert(power({ kit: ['suit', 'reactor'] }) > 0 && power(h) < 0); h.charge = 20; h.money = 50; h.event = null; monthEnd(h, 30); assert.equal(h.charge, 14); }
// กลางคืน: ไม่มีไฟส่องทั้งคู่ ฝ่ายบุกเสียเปรียบ แรงรวมเท่าเดิม · มีกล้องกลางคืนแล้วบุกได้แรงขึ้น
{ const st = { countries: { a: { tech: { land: 3 } }, b: { tech: { land: 3 } }, c: { tech: { land: 6 }, me: { night: -.3 } } } }, s = o => [{ owner: o }], att = nightK(st, s('a'), true), def = nightK(st, s('b'), false); assert(att < 1 && def > 1 && Math.abs(att + def - 2) < 1e-9); assert(nightK(st, s('c'), true) > att); }
console.log('persona ok');

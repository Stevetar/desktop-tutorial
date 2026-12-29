import assert from 'node:assert';
import { newHero, act, monthEnd, choose, EVENTS, PEOPLE, ACTS } from './hero.js';
import { SEED, LAND } from './world.js';
import { landRaster, buildGeo, newGame, step, invariants, RULES } from './sim.js';
import { eraWorld } from './era.js';
import { chronicle } from './history.js';

// กติกาตัวละคร
let h = newHero('กล้า', 0, 1);
assert(act(h, 'work').ok && act(h, 'teach').ok); assert.equal(act(h, 'work').ok, false, 'เดือนละ 2 อย่าง');
assert.equal(act(newHero('x', 0), 'befriend', 'narai').ok, false, 'สามัญชนเข้าเฝ้าไม่ได้');
assert.equal(act(Object.assign(newHero('x', 0), { money: 5 }), 'trade').ok, false, 'ค้าขายต้องมีทุน');
h = newHero('x', 0); h.event = 'witch'; assert.equal(act(h, 'work').ok, false); assert.equal(choose(h, 0).ok, false, 'พระยังไม่สนิท'); assert(choose(h, 2).ok && !h.event);
// ทุกเหตุการณ์ ทุกตัวเลือก เล่นได้และค่าอยู่ในช่วง
for (const id in EVENTS) if (!EVENTS[id].auto) EVENTS[id].choices.forEach((c, k) => { for (let s = 0; s < 5; s++) { const x = Object.assign(newHero('x', 0, s), { money: 50, fame: 50, event: id }); x.rel.monk = 30; const r = choose(x, k); assert(r.ok && r.text, id); assert(x.money >= 0 && x.fame >= 0); } });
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

// ---------- เมืองของตัวเอง ----------
import { townBlock, planTown, townSite, settle, townMonth, rule, recog, weak, TOWN, CARE, KIN, ageOf, setHeir, heirOf, SKIP, skipMonth, skipBlock, skipRisks, sureness, foresee, fateMonth, TURNS, legit, voice, COURT, throneOdds, gearUp, kitNeed, KIT, LORE, FOREIGN, MOTIONS } from './hero.js';
import { atWar, opinion, command, armyMen } from './sim.js';
const command0 = (st, by, target) => command(st, geo, { type: 'declare', by, target }).ok;
const R = landRaster(LAND), ready = (x, o = {}) => Object.assign(x, { money: 1500, folk: 250, rice: 6, fame: 40 }, o);
// ตั้งเมืองที่ (lon, lat) แล้วเดินโลกจนเมืองเสร็จ คืน [st, geo, hero]
function found(mode, lon, lat, o) {
  let st = mk(), g = geo; st.hero = ready(newHero('กล้า', g.index.ayutthaya, 9), o); const h = st.hero;
  const r = planTown(st, g, h, mode, lon, lat); assert(r.ok, r.reason); assert.equal(h.money, 1500 - TOWN.money - (mode === 'vassal' && h.rel.narai < TOWN.favor ? TOWN.bribe : 0)); assert.equal(h.folk, 50);
  while (st.day < h.town.due) { step(st, g); chronicle(st, g); }
  const ng = buildGeo([...w.sites, townSite(h)], R), s = settle(st, g, ng, w.factions, h); assert(s.ok, s.reason);
  assert.deepEqual(invariants(st, ng), []); assert.equal(st.player, 'hero'); assert.equal(st.provinces[h.prov].owner, 'hero'); assert(st.settlements.some(t => t.prov === h.prov && t.seat && t.pop === 1000));
  return [st, ng, h];
}
const run = (st, g, h, months, pick = 1) => { for (let d = 0; d < months * 30; d++) { step(st, g); chronicle(st, g); if (st.day % 30 === 0) { monthEnd(h, st.day); townMonth(st, g, h); if (h.event) choose(h, h.event === 'tribute' ? pick : EVENTS[h.event].choices.length - 1, st.day, st, g); } } assert.deepEqual(invariants(st, g), []); };
{ // เงื่อนไข
  const st = mk(), h = newHero('x', geo.index.ayutthaya); assert.match(townBlock(st, geo, h, 'free'), /เงิน 1000/); ready(h, { folk: 10 }); assert.match(townBlock(st, geo, h, 'free'), /ครัวเรือน/); ready(h, { rice: 2 }); assert.match(townBlock(st, geo, h, 'free'), /ข้าว/);
  ready(h, { money: 1100 }); assert.match(townBlock(st, geo, h, 'vassal'), /สินบน/); h.rel.narai = 30; assert.equal(townBlock(st, geo, h, 'vassal'), undefined);
  assert.match(townBlock(st, geo, h, 'free', 100.5, 8), /ทะเล/); assert.equal(townBlock(st, geo, h, 'free', 96.2, 21.5), undefined, 'ตั้งในแดนฝ่ายอื่นได้'); assert.match(townBlock(st, geo, h, 'free', 100.6, 14.4), /มีเมืองอยู่แล้ว/); assert.match(townBlock(st, geo, h, 'vassal', 96.2, 21.5), /กรุงศรี/);
  assert.equal(rule(st, geo, h, 'tax', 'high').ok, false, 'ยังไม่มีเมือง');
}
{ // ป่าซ่อนเมืองอิสระ: เมืองไกลกรุงในป่าถูกรู้ช้ากว่าที่โล่ง (sim.js TERRAIN.forest.hide)
  const [st, g, h] = found('free', 99.6, 17.6), T = h.town; assert(!T.near && !T.known, 'ต้องไกลกรุง');
  const seen = land => { g.seats[h.prov].terrain = land; let n = 0; for (let i = 0; i < 2000; i++) { T.known = false; townMonth(st, g, h); n += T.known; delete T.demand; } return n; };
  const open = seen('grass'), wood = seen('forest'); assert(wood < open * .6, `ป่า ${wood} ที่โล่ง ${open}`); console.log(`  ป่าซ่อนเมือง: 2000 เดือนถูกรู้ ${wood} ครั้ง (ที่โล่ง ${open})`);
}
{ // 2ก เมืองขึ้น: ส่งส่วย ไม่ถูกเรียกส่วยซ้ำ แล้วประกาศอิสระ = สงครามกู้เอกราชของระบบเดิม
  const [st, g, h] = found('vassal', 101.6, 15.6); const co = st.countries.hero; assert.equal(co.overlord, 'ayutthaya'); assert.equal(co.tribute, .2);
  assert(rule(st, g, h, 'tax', 'high').ok && co.taxRate === 1.3 && rule(st, g, h, 'levy', 8).ok && co.levy === 8); assert(rule(st, g, h, 'chest').ok && co.treasury === 30);
  assert(rule(st, g, h, 'recruit', 100).ok, 'เกณฑ์ไพร่'); const f = rule(st, g, h, 'fort'); assert(f.ok || /เงินไม่พอ|วัตถุดิบไม่พอ/.test(f.reason), f.reason);
  const pop0 = st.settlements.find(t => t.prov === h.prov).pop; run(st, g, h, 12); assert(!h.town.asked && !atWar(st, 'hero', 'ayutthaya'), 'เมืองขึ้นปลอดภัย');
  assert(st.armies.some(a => a.owner === 'hero' && a.units.levy >= 100));
  assert(rule(st, g, h, 'free').ok && atWar(st, 'hero', 'ayutthaya') && !co.overlord); townMonth(st, g, h); assert.equal(h.town.mode, 'free');
  console.log(`  เมืองขึ้น 12 เดือน: พลเมือง ${pop0} → ${st.settlements.find(t => t.prov === h.prov)?.pop} (ภาษีหนัก เกณฑ์ 8 เดือน) คลัง ${co.treasury.toFixed(1)}`);
}
{ // 2ข อิสระใกล้กรุง: ถูกรู้ทันที ถูกเรียกส่วยใน 3 เดือน ปฏิเสธ = กรุงศรีประกาศสงคราม แล้วโลกยังเดินต่อได้ 3 ปี
  const [st, g, h] = found('free', 101.6, 15.6); assert(h.town.near && opinion(st, 'hero', 'ayutthaya') < 0); // ระยะเคืองใช้กับกรุงศรีด้วย (IRK)
  // เตือน > ปรับ > ยกทัพ: ปฏิเสธครั้งแรกยังไม่มีสงคราม ครั้งที่สองเสียค่าปรับ ครั้งที่สามรู้วันยกทัพล่วงหน้าหนึ่งฤดู
  run(st, g, h, 4); assert(h.town.defy === 1 && !atWar(st, 'hero', 'ayutthaya') && !h.town.lost, `ครั้งแรกแค่เตือน ${h.town.defy}`);
  const m1 = h.money; run(st, g, h, 3); assert(h.town.defy === 2 && !atWar(st, 'hero', 'ayutthaya') && h.log.some(l => /ปรับเงิน/.test(l.text)), `ครั้งที่สองโดนปรับ ${h.town.defy} ${m1} ${h.money}`);
  run(st, g, h, 3); assert(h.town.defy === 3 && h.town.punish > st.day && !atWar(st, 'hero', 'ayutthaya'), 'ครั้งที่สามรู้ล่วงหน้าหนึ่งฤดู');
  run(st, g, h, 4); assert(atWar(st, 'hero', 'ayutthaya') || h.town.lost, 'ปฏิเสธครบสามครั้งแล้วต้องเป็นสงคราม'); run(st, g, h, 36);
  assert(h.town.lost && st.player === null && !st.provinces.some(p => p.owner === 'hero'), 'เมือง 100 คนต้านทัพกรุงศรีไม่ได้'); assert.equal(act(h, 'work').ok, true);
  console.log(`  อิสระใกล้กรุง ปฏิเสธส่วย: ${h.log.filter(l => /ยึด|สามัญชน/.test(l.text)).map(l => `วัน ${l.day} ${l.text}`).join(' / ')}`);
  // ยอมเป็นเมืองขึ้น
  const [s2, g2, h2] = found('free', 101.6, 15.6); run(s2, g2, h2, 6, 0); assert(s2.countries.hero.overlord === 'ayutthaya' && h2.town.mode === 'vassal' && !atWar(s2, 'hero', 'ayutthaya'));
}
{ // ฮอลันดาคุ้มครอง หรือการยอมรับถึง 80: ไม่ถูกเรียกส่วย · ส่งทูตเพิ่มการยอมรับ
  const [st, g, h] = found('free', 101.6, 15.6); h.rel.voc = 50; run(st, g, h, 12); assert(!h.town.asked && !atWar(st, 'hero', 'ayutthaya'), 'VOC คุ้มครอง');
  h.money = 5000; for (let k = 0; k < 20; k++) { h.acts = 1; assert(act(h, 'envoy', 'ayutthaya', st.day, st).ok); } assert(recog(st, 'ayutthaya') >= 80, String(recog(st, 'ayutthaya')));
  h.rel.voc = 0; townMonth(st, g, h); assert(h.town.asked && /ยอมรับ/.test(h.log.at(-1).text));
}
{ // ทาง 3: กรุงศรีอ่อนแอ ตั้งเมืองอิสระใกล้กรุงได้โดยไม่ถูกเรียกส่วย และตั้งเป็นเมืองขึ้นไม่ได้
  const st = mk(); assert(!weak(st)); st.provinces[st.countries.ayutthaya.capital].controller = 'ava'; assert(weak(st));
  assert.match(townBlock(st, geo, ready(newHero('x', 0)), 'vassal'), /ไม่มีอำนาจ/);
  const [s3, g3, h3] = found('free', 101.6, 15.6); s3.provinces[s3.countries.ayutthaya.capital].controller = 'ava'; s3.wars.push(['ava', 'ayutthaya', s3.day]);
  for (let m = 0; m < 6; m++) { s3.provinces[s3.countries.ayutthaya.capital].controller = 'ava'; townMonth(s3, g3, h3); } assert(!h3.town.asked && !h3.town.known);
}
{ // ค่าเมืองละเอียด: ภาษีหนัก+เกณฑ์ 8 เดือน ความสงบตก ไพร่หนี กำลังพลรั่ว · ข้าวหมด = อดอยาก · สงบต่ำกว่า 30 โจรปล้นคลัง · คำสั่งดูแลเมือง
  const year = (tax, levy) => { const [st, g, h] = found('vassal', 101.6, 15.6), co = st.countries.hero; rule(st, g, h, 'tax', tax); rule(st, g, h, 'levy', levy); co.manpower = 1000; for (let m = 0; m < 12; m++) townMonth(st, g, h); return [h.town, co, st, g, h]; };
  const [hard, hc] = year('high', 8), [soft, sc, st, g, h] = year('low', 4), T = h.town;
  assert(hard.calm < CARE.bandit && soft.calm > CARE.calm0 && hard.flee > soft.flee && hc.manpower < sc.manpower && hard.bandits && !soft.bandits, `สงบ ${hard.calm}/${soft.calm} หนี ${hard.flee}/${soft.flee}`);
  console.log(`  ค่าเมือง 12 เดือน: หนัก สงบ ${hard.calm} หนี ${hard.flee}% กำลังพล ${hc.manpower} · เบา สงบ ${soft.calm} หนี ${soft.flee}% กำลังพล ${sc.manpower}`);
  const cap = st.settlements.find(t => t.prov === h.prov), day = st.day; T.rice = .5; T.calm = 60; let pop = cap.pop; townMonth(st, g, h); assert(T.starve && T.rice === 0 && T.calm < 60 && cap.pop < pop, 'ข้าวหมดต้องอดอยาก');
  st.day = 3600; townMonth(st, g, h); st.day = day; assert(T.rice > 5 && !T.starve && /เก็บเกี่ยว/.test(h.log.map(l => l.text).join()), 'ต้นปีต้องได้ข้าว');
  T.calm = 20; sc.treasury = 100; townMonth(st, g, h); assert(T.bandits && sc.treasury < 100, 'โจรต้องปล้นคลัง');
  h.money = 1000; sc.manpower = Math.max(sc.manpower, 200); const mp = sc.manpower, calm = T.calm, fame = h.fame, rice = T.rice;
  assert(rule(st, g, h, 'census').ok && sc.manpower > mp && T.calm === calm - 5 && h.money === 1000); assert.match(rule(st, g, h, 'census').reason, /ปีละครั้ง/);
  const men = st.armies.filter(a => a.owner === 'hero'), keep = men.map(a => a.prov); men.forEach(a => a.prov = -1); assert.match(rule(st, g, h, 'patrol').reason, /ทหาร/); men.forEach((a, i) => a.prov = keep[i]); assert(rule(st, g, h, 'patrol').ok && T.calm === calm + 5); assert.match(rule(st, g, h, 'patrol').reason, /เดือนนี้/);
  const mp2 = sc.manpower; assert(rule(st, g, h, 'temple').ok && h.money === 1000 && sc.manpower === mp2 - CARE.temple.work && h.fame === fame + 5 && T.calm === calm + 10); assert(rule(st, g, h, 'grain').ok && T.rice === rice + 2 && h.money === 900);
}
{ // ตั้งเมืองใหม่หลังเสียเมือง: จุดใหม่ได้ id ไม่ซ้ำ ประเทศ hero ถูกตั้งใหม่ได้
  const [st, g, h] = found('free', 101.6, 15.6); run(st, g, h, 42); assert(h.town.lost, 'ต้องเสียเมืองก่อน'); const old = townSite(h);
  ready(h); assert.equal(townBlock(st, g, h, 'free', 99.6, 17.6), undefined); assert(planTown(st, g, h, 'free', 99.6, 17.6).ok && h.town.site === 'hero2' && !h.town.lost);
  while (st.day < h.town.due) { step(st, g); chronicle(st, g); } const ng = buildGeo([...w.sites, old, townSite(h)], R), r = settle(st, g, ng, w.factions, h); assert(r.ok, r.reason);
  assert(st.player === 'hero' && st.provinces[ng.index.hero2].owner === 'hero' && st.provinces[ng.index.hero].owner !== 'hero' && h.town.live); assert.deepEqual(invariants(st, ng), []); run(st, ng, h, 3);
  console.log(`  ตั้งเมืองใหม่หลังเสียเมือง: ${h.town.name} จังหวัด ${h.prov}`);
}
console.log('town ok');

// ---------- ครอบครัว ความตาย ทายาท ----------
{
  const keep = { ...KIN }, mkH = o => Object.assign(newHero('กล้า', 0, 7), { money: 1000, fame: 200 }, o), go = (h, id, day = 0) => { h.acts = 1; return act(h, id, undefined, day); };
  const year = (h, y) => { h.event = null; return monthEnd(h, y * 360); };
  let h = mkH(); assert.equal(ageOf(h, 0), 25); assert.equal(ageOf(h, 3600), 35); assert.match(go(mkH({ fame: 5 }), 'marry').reason, /ชื่อเสียง/); assert(go(h, 'marry').ok && h.wife && h.money === 900); assert.match(go(h, 'marry').reason, /แต่งงานแล้ว/);
  // ไม่มีใครตาย 200 ปี: ลูกเกิดราว 14% ต่อปี (20% × รอด 70%)
  KIN.sick = 0; KIN.oldRate = 0; for (let y = 1; y <= 200; y++) year(h, y); assert(h.kids.length > 15 && h.kids.length < 45 && h.log.some(l => /ไม่รอด/.test(l.text)), `ลูก ${h.kids.length}`); const born = h.kids.length;
  // ตายแน่: ทายาทที่เลือกไว้รับช่วง เงิน 80% ชื่อเสียง 50% + 100 เพราะพ่อเป็นขุนนาง มิตรเหลือครึ่ง ศัตรูอยู่ครบ ยศหาย
  h = mkH({ rank: 3, patron: 'lek', rel: { chan: 40, phet: -30 } }); assert(go(h, 'pupil', 720).ok && h.kids[0].pupil && ageOf(h, 720, h.kids[0]) === 15); assert.match(go(h, 'pupil').reason, /อยู่แล้ว/); h.kids.push({ name: 'น้อย', born: 700 });
  assert(setHeir(h, 1).ok && heirOf(h).name === 'น้อย' && !setHeir(h, 5).ok); KIN.sick = 1; const m = h.money, f = h.fame; assert.equal(year(h, 3), null);
  assert(h.name === 'น้อย' && !h.dead && h.gen === 1 && h.rank === 0 && !h.patron && h.kids.length === 0 && h.rel.chan === 20 && h.rel.phet === -30 && h.fame === Math.round(f * .5) + 100 && ageOf(h, 1080) === 15, JSON.stringify([h.name, h.fame, h.rel]));
  assert(h.money <= Math.round(m * .8) && /รับช่วง/.test(h.log.at(-1).text)); assert(h.tree.length === 1 && h.tree[0].kids.filter(k => k.heir).length === 1 && h.tree[0].kids.find(k => k.heir).name === h.name && h.tree[0].died > h.tree[0].born, 'ผังตระกูลจำรุ่นก่อนและคนที่รับช่วง'); assert(go(h, 'work', 1080).ok, 'ทายาทเล่นต่อได้');
  // ไม่มีทายาท = จบเกม
  assert.equal(year(h, 4), null); assert(h.dead && /สิ้นสุด/.test(h.log.at(-1).text)); assert.match(go(h, 'work').reason, /สิ้นสุด/); assert.equal(year(h, 5), null);
  Object.assign(KIN, keep);
  // โอกาสรอดถึงอายุ 60 ของรุ่นแรก (ค่าตั้งต้น) ต้องไม่ต่ำหรือสูงเกิน
  let alive = 0; for (let i = 0; i < 300; i++) { const x = newHero('x', 0, i + 1); x.money = 1e6; for (let y = 1; y <= 35 && !x.dead; y++) year(x, y); alive += !x.dead; } assert(alive > 60 && alive < 200, `รอด ${alive}/300`);
  // ข้ามยุค: รายได้ 70% ของค่าเฉลี่ย ความสัมพันธ์จางปีละ 5 (เก็บตัวไม่จาง) รับราชการได้เลื่อนยศ สร้างกำลังได้คนและข้าว ทายาทรับช่วงระหว่างข้าม
  const sk = (o, policy, years) => { const x = mkH(o); for (let m = 1; m <= years * 12; m++) skipMonth(x, policy, m * 30); return x; }; KIN.sick = 0; KIN.oldRate = 0;
  let a = sk({ avg: 10, money: 0, rel: { chan: 40, phet: -12 } }, 'trade', 2); assert.equal(a.money, Math.round(.7 * 10 * 1.3) * 24); assert(a.rel.chan === 30 && a.rel.phet === -2 && a.acts === 0);
  a = sk({ avg: 10, money: 0, rel: { chan: 40, phet: -3 } }, 'hide', 2); assert(a.money === Math.round(.7 * 10 * .5) * 24 && a.rel.chan === 40 && a.rel.phet === -3);
  a = sk({ avg: -5, money: 50, patron: 'lek', rank: 1, fame: 500, rel: { lek: 60, chan: 20 } }, 'serve', 10); assert(a.money === 50 && a.rank > 1 && a.rel.lek === 60 && a.rel.chan === 0, `ยศ ${a.rank}`);
  a = sk({ avg: 0, fame: 100 }, 'build', 3); assert(a.folk === 3 * (SKIP.folk + 10) && a.rice === 3);
  KIN.sick = 1; a = mkH({ avg: 10, kids: [{ name: 'น้อย', born: 0 }] }); for (let m = 1; m <= 24; m++) skipMonth(a, 'trade', m * 30); assert(a.dead && a.gen === 1 && /รับช่วง/.test(a.log.map(l => l.text).join()), 'ลูกรับช่วงปีแรก แล้วสิ้นตระกูลปีที่สอง'); Object.assign(KIN, keep);
  const st = mk(); st.hero = a = mkH(); assert.equal(skipBlock(st, a), undefined); assert.match(skipRisks(st, a).join(), /ทายาท/); a.event = 'fever'; assert.match(skipBlock(st, a), /ตัดสินใจ/); a.event = null; st.wars.push(['hero', 'ayutthaya', 0]); assert.match(skipBlock(st, a), /สงคราม/);
  // monthEnd เก็บรายได้สุทธิเฉลี่ย
  a = mkH({ money: 100 }); a.event = null; monthEnd(a, 30); a.event = null; a.money += 120; monthEnd(a, 60); assert(a.avg > 5 && a.avg < 12, String(a.avg));
  console.log(`kin ok: 200 ปีมีลูก ${born} คน · รุ่นแรกรอดถึงอายุ 60 ${alive}/300`);
}

// ---------- ประวัติศาสตร์บิดเบี้ยว ----------
{
  const day = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1657, 0, 1)) / 864e5, mkH = o => Object.assign(newHero('กล้า', 0, 3), { money: 500, fame: 300 }, o);
  let st = mk(), h = st.hero = mkH(); assert.equal(sureness(h), 100); assert.equal(sureness(mkH({ gen: 2, warp: 30 })), 50);
  assert.deepEqual(foresee(st, h).map(k => k.id), ['narai-chiangmai', 'voc', 'lopburi']); assert(!foresee(st, mkH({ warp: 60 })).some(k => k.id === 'voc') && !foresee(st, mkH({ warp: 100 })).length);
  fateMonth(st, h); assert.equal(h.event, null, 'ยังไม่ถึงเวลา');
  // สามเดือนก่อน 18 พ.ค. 2231: เสนอจุดเปลี่ยน ต้องเข้าถึงองค์ได้ก่อน สำเร็จแล้วรัฐประหารไม่เกิด
  const cure = seed => { const s2 = mk(), x = s2.hero = mkH({ rng: seed, rel: { ...mkH().rel, narai: 50 } }); s2.day = day(1688, 3, 1); fateMonth(s2, x); assert.equal(x.event, 'turn_revolution'); x.rel.narai = 10; assert.match(choose(x, 0, s2.day, s2, geo).reason, /เข้าถึง/); x.rel.narai = 50; assert(choose(x, 0, s2.day, s2, geo).ok); return [s2, x]; };
  let won, lost; for (let i = 1; i < 40 && !(won && lost); i++) { const r = cure(i); if (r[1].warp) won ??= r; else lost ??= r; } assert(won && lost, 'ต้องมีทั้งสำเร็จและพลาด');
  [st, h] = won; assert(h.warp === 20 && st.done.includes('revolution') && h.bent[0] === 'revolution' && h.rel.phet < 0); fateMonth(st, h); assert.equal(h.event, null, 'ไม่เสนอซ้ำ');
  assert(!foresee(st, h).some(k => k.id === 'revolution')); assert(!lost[0].done?.includes('revolution') && !lost[1].warp);
  // ค่าบิดเบี้ยวจางปีละ 0.5 · คนที่ไม่รู้เรื่องแล้ว (บิดเบี้ยวสูง) ไม่ถูกเสนอ
  st.day = 360 * 40; fateMonth(st, h); assert.equal(h.warp, 19.5); const s3 = mk(), blind = s3.hero = mkH({ warp: 100 }); s3.day = day(1688, 3, 1); fateMonth(s3, blind); assert.equal(blind.event, null);
  // โลกจริง: เดินจาก 2200 ถึงกลางปี 2231 แล้วรักษาพระนารายณ์ กรุงศรียังเป็นของพระนารายณ์เมื่อสิ้นปี
  if (process.env.LONG) { const s4 = mk(); s4.hero = mkH({ rel: { ...mkH().rel, narai: 50 } }); while (s4.day < day(1688, 3, 1)) { step(s4, geo); chronicle(s4, geo); } let s5, k = 0;
    do { s5 = structuredClone(s4); s5.hero.rng = ++k; fateMonth(s5, s5.hero); assert(choose(s5.hero, 0, s5.day, s5, geo).ok); } while (!s5.hero.warp); while (s5.day < day(1689, 1, 1)) { step(s5, geo); chronicle(s5, geo); }
    while (s4.day < day(1689, 1, 1)) { step(s4, geo); chronicle(s4, geo); } assert(/นารายณ์/.test(s5.countries.ayutthaya.ruler) && /เพทราชา/.test(s4.countries.ayutthaya.ruler)); assert.deepEqual(invariants(s5, geo), []);
    console.log(`  โลกจริงสิ้นปี 2231: แทรกแซง = ${s5.countries.ayutthaya.ruler} · ไม่แทรกแซง = ${s4.countries.ayutthaya.ruler}`); }
  console.log(`warp ok: รักษาพระนารายณ์สำเร็จ ค่าบิดเบี้ยว 20 → ${h.warp} · ความแม่น ${sureness(h)}%`);
}

// ---------- สภาขุนนางและความชอบธรรม ----------
{
  const mkH = o => Object.assign(newHero('กล้า', 0, 3), { money: 5000, fame: 1000 }, o), base = mkH().rel;
  // ความชอบธรรม: พระสงฆ์หนุน +20 บุญเกิน 50 +10 แต่งเข้าราชวงศ์ +20 เลือดกษัตริย์ +40 พึ่งต่างชาติ −20 กบฏ −10
  assert.equal(legit(mkH()), 0); assert.equal(legit(mkH({ rel: { ...base, monk: 50 }, merit: 55 })), 30); assert.equal(legit(mkH({ rel: { ...base, voc: 40 }, rebel: true })), -30); assert.equal(legit(mkH({ blood: true, wife: 'royal' })), 60);
  let h = mkH({ rank: 6, rel: { ...base, narai: 60 } }); h.acts = 1; assert(act(h, 'marry').ok && h.wife === 'royal' && legit(h) === 20); h = mkH(); h.acts = 1; act(h, 'marry'); assert.equal(h.wife, true);
  // ลูกของเจ้านายฝ่ายในสืบเลือดกษัตริย์
  const keep = { ...KIN }; KIN.baby = 1; KIN.infant = 0; KIN.sick = 0; KIN.oldRate = 0; h = mkH({ wife: 'royal' }); h.event = null; monthEnd(h, 360); assert(h.kids[0].royal); KIN.sick = 1; h.event = null; monthEnd(h, 720); assert(h.blood && legit(h) === 40 && h.gen === 1); Object.assign(KIN, keep);
  // สภา: ยศพระขึ้นไปได้ญัตติกลางปี เสียง = ศักดินา ÷ 1000 + ชื่อเสียง ÷ 500
  assert.equal(voice(mkH({ rank: 5 })), 5); assert.equal(voice(mkH({ rank: 7, fame: 5000 })), 20);
  const st = mk(); chronicle(st, geo); h = st.hero = mkH({ rank: 4 }); st.day = 180; fateMonth(st, h); assert.equal(h.event, null, 'ยศหลวงยังไม่มีที่นั่ง'); h.rank = 5; fateMonth(st, h); assert.match(h.event, /^council_/);
  // เสียงเราชี้ขาด: ญัตติ north (ทุกคนเห็นด้วย) ค้านด้วยเสียง 26 ญัตติก็ตก แต่ทรงค้านมติได้ครึ่งหนึ่ง ความไม่พอใจ +5 ทุกครั้ง
  let over = 0, kept = 0; for (let i = 1; i <= 60; i++) { const x = mkH({ rank: 7, fame: 8000, rng: i }); x.event = 'council_north'; const r = choose(x, 1, 0, st, geo); assert(r.ok && /ไม่เห็นชอบ/.test(r.text), r.text); assert(x.rel.phet === -5 && x.rel.lek === -5 && x.rel.narai === -3); if (x.court) { assert.equal(x.court, 5); assert.match(r.text, /ทรงค้าน/); over++; } else { assert.equal(x.fame, 8002); kept++; } }
  assert(over > 15 && kept > 15, `ค้าน ${over} ตาม ${kept}`);
  h = mkH({ rank: 5, fame: 0 }); h.event = 'council_north'; let r = choose(h, 0, 0, st, geo); assert(/เห็นชอบ/.test(r.text) && !h.court && h.rel.phet === 5 && h.rel.narai === 3, r.text); h.event = 'council_french'; r = choose(h, 2, 0, st, geo); assert(h.rel.phet === 5, 'งดออกเสียงไม่กระทบใคร');
  // ช่วยพระนารายณ์ไว้แล้ว แต่ขุนนางไม่พอใจถึง 30: พระเพทราชายึดอำนาจได้ในไม่กี่ปี · ไม่ถึง 30 ไม่เกิด
  const coup = court => { const s2 = mk(); chronicle(s2, geo); const x = s2.hero = mkH({ bent: ['revolution'], court }); for (let y = 1; y <= 40 && !x.coup; y++) { s2.day = y * 360; fateMonth(s2, x); } return [x.coup, s2.countries.ayutthaya.ruler]; };
  assert.deepEqual(coup(30), [true, 'สมเด็จพระเพทราชา']); assert(!coup(25)[0] && /นารายณ์/.test(coup(25)[1]));
  // ความชอบธรรมลดเกณฑ์การยอมรับเมืองอิสระ
  { const [s3, g3, h3] = found('free', 99.6, 17.6); h3.town.known = true; h3.town.demand = 1e9; h3.money = 5000; for (let k = 0; k < 16; k++) { h3.acts = 1; act(h3, 'envoy', 'ayutthaya', s3.day, s3); } const rc = recog(s3, 'ayutthaya'); assert(rc >= 50 && rc < 80, String(rc));
    townMonth(s3, g3, h3); assert(!/ยอมรับ/.test(h3.log.at(-1).text)); h3.blood = true; assert.equal(legit(h3), 40); townMonth(s3, g3, h3); assert(h3.town.asked && /ยอมรับ/.test(h3.log.at(-1).text), h3.log.at(-1).text); }
  // มติมีผลจริง: ญัตติ temples ผ่าน กรุงศรีได้ไพร่ 2,000 · ชิงราชย์: เกิดต้นปีเมื่อมีที่นั่งและความชอบธรรมถึง สำเร็จแล้วครองกรุงศรี พลาดแล้วถูกถอดยศ
  { const s4 = mk(); chronicle(s4, geo); const m0 = s4.countries.ayutthaya.manpower; let x, k = 0; do { x = mkH({ rank: 7, fame: 8000, rng: ++k }); x.event = 'council_temples'; choose(x, 0, 0, s4, geo); } while (s4.countries.ayutthaya.manpower === m0 && k < 20); assert.equal(s4.countries.ayutthaya.manpower, m0 + 2000);
    const y = s4.hero = mkH({ rank: 5, blood: true }); s4.day = 90; fateMonth(s4, y); assert.equal(y.event, 'throne'); assert(throneOdds(y) > .3);
    let won = 0, lost = 0; for (let i = 1; i <= 40; i++) { const s5 = mk(); chronicle(s5, geo); const z = mkH({ rank: 5, blood: true, rng: i }); z.event = 'throne'; choose(z, 0, 0, s5, geo); if (z.throne) { won++; assert.equal(s5.countries.ayutthaya.ruler, z.name); } else { lost++; assert(z.rank === 0 && z.rebel); } }
    assert(won && lost, `${won}/${lost}`); console.log(`throne ok: ชิงราชย์ 40 ครั้ง สำเร็จ ${won}`); }
  console.log(`court ok: ญัตติที่เราชี้ขาด 60 ครั้ง ทรงค้านมติ ${over} ครั้ง`);
}

// ---------- ยศและรับราชการ ----------
import { campaign, secede, serviceMonth, RANKS, SERVE, title } from './hero.js';
{ // ไต่ยศ: ต้องมีมูลนาย ชื่อเสียง และตำแหน่งว่าง
  const h = newHero('กล้า', 0, 3), go = (id, arg, st) => { h.acts = 1; return act(h, id, arg, 0, st); };
  assert.match(go('promote').reason, /มูลนาย/); assert.match(go('patron', 'lek').reason, /สนิท/); assert.match(go('patron', 'chan').reason, /รับลูกน้องไม่ได้/); assert.match(go('duty').reason, /ยศ/);
  h.rel.lek = 40; assert(go('patron', 'lek').ok && h.patron === 'lek'); assert.match(go('promote').reason, /ชื่อเสียง 50/);
  h.fame = 5000; h.rel.narai = 0; let tries = 0; while (h.rank < 4) { assert(go('promote').ok); assert(++tries < 60); } assert.equal(title(h), 'หลวง กล้า');
  assert.match(go('promote').reason, /พระนารายณ์/, 'ตั้งแต่พระขึ้นไปกษัตริย์ต้องเห็นชอบ'); h.rel.narai = 30; while (h.rank < 7) go('promote'); assert.match(go('promote').reason, /สูงสุด/);
  assert(go('duty').ok); while (h.men < RANKS[7].men) assert(go('muster').ok); assert.match(go('muster').reason, /เต็ม/);
  assert.equal(townBlock(mk(), geo, Object.assign(h, { money: 1000, folk: 200, rice: 6, rel: { ...h.rel, narai: 0 } }), 'vassal'), undefined, 'ยศหลวงขึ้นไปไม่ต้องติดสินบน');
}
{ // ออกศึกด้วยระบบรบเดิม แล้วไพร่กลับมาพร้อมชื่อเสียง
  const st = mk(), h = st.hero = Object.assign(newHero('กล้า', geo.index.ayutthaya, 4), { rank: 4, patron: 'lek', men: 1000, fame: 600 });
  assert.match(campaign(st, geo, h).reason, /ไม่ได้มีศึก/); assert(command0(st, 'ayutthaya', 'lanna'));
  const r = campaign(st, geo, h); assert(r.ok, r.reason); assert(h.men === 0 && st.armies.some(a => a.id === h.camp.army && a.general.name === 'หลวง กล้า')); assert.deepEqual(invariants(st, geo), []);
  let news; for (let d = 0; d < 1080 && h.camp; d++) { step(st, geo); chronicle(st, geo); if (st.day % 30 === 0) news = serviceMonth(st, geo, h) || news; }
  assert(!h.camp && news, 'ศึกต้องจบภายใน 3 ปี'); assert.deepEqual(invariants(st, geo), []); console.log(`  ออกศึก: ${news} · วัน ${st.day}`);
}
{ // เจ้าเมืองแล้วแยกตัว (ทาง 1): เสียยศ กรุงศรีมาปราบใน 2-6 เดือน
  const st = mk(), h = st.hero = Object.assign(newHero('กล้า', geo.index.ayutthaya, 4), { rank: 3, patron: 'lek', men: 300, fame: 400 }), go = (id, arg) => { h.acts = 1; return act(h, id, arg, st.day, st); };
  assert.match(secede(st, geo, h).reason, /เจ้าเมือง/); assert(go('post').ok); const prov = h.post.prov; assert(st.provinces[prov].owner === 'ayutthaya' && prov !== st.countries.ayutthaya.capital);
  assert.match(secede(st, geo, h).reason, /ภักดี/); while (h.post.loyal < SERVE.loyal) assert(go('tend').ok); const m0 = h.money; serviceMonth(st, geo, h); assert.equal(h.money, m0 + SERVE.pay + RANKS[3].sakdina / 100, "ส่วยเจ้าเมือง + เบี้ยหวัดต้นปี");
  const r = secede(st, geo, h); assert(r.ok, r.reason); assert(st.player === 'hero' && st.provinces[prov].owner === 'hero' && h.rank === 0 && !h.patron && h.rel.lek === -30 && h.town.rebel); assert.deepEqual(invariants(st, geo), []);
  // ทัพปราบไม่เกิน 1.5 เท่าของกำลังเรา (ขั้นต่ำ TOWN.forceMin): ทัพกรุงศรีที่ออกนอกแดนตัวเองต้องไม่เกินโควตา ที่เหลือเฝ้าบ้าน
  let most = 0, q = 0; const out = () => st.armies.reduce((n, a) => n + (a.owner === 'ayutthaya' && (st.provinces[a.prov].owner !== 'ayutthaya' || a.path && st.provinces[a.path.at(-1)].owner !== 'ayutthaya') ? armyMen(a) : 0), 0);
  for (let d = 0; d < 240; d++) { step(st, geo); chronicle(st, geo); if (st.wars.filter(w => w.includes('ayutthaya')).length === 1 && atWar(st, 'hero', 'ayutthaya') && out() > most) { most = out(); q = st.countries.ayutthaya.quota.hero; } if (st.day % 30 === 0) { monthEnd(h, st.day); h.event = null; townMonth(st, geo, h); } }
  const all = st.armies.reduce((n, a) => n + (a.owner === 'ayutthaya' ? armyMen(a) : 0), 0); assert(most > 0 && most <= q + 50 && most < all / 2, `ทัพปราบ ${most} โควตา ${q} ทั้งกองทัพ ${all}`); console.log(`  ทัพปราบมากสุด ${most} คน (โควตา ${q} · กรุงศรีมีทั้งหมด ${all})`);
  assert(atWar(st, 'hero', 'ayutthaya') || h.town.lost, 'กรุงศรีต้องมาปราบ'); assert.deepEqual(invariants(st, geo), []);
  console.log(`  แยกตัวที่${h.town.name}: ${h.log.filter(l => /กบฏ|ยึด|สามัญชน|แยก/.test(l.text)).map(l => `วัน ${l.day} ${l.text}`).join(' / ').slice(0, 300)}`);
}
console.log('service ok');

// ---------- ฝ่ายกู้เอกราช ----------
import { FREE, colonizer, freeMonth, riseNeed, uprise } from './hero.js';
import { removeRealm } from './sim.js';
{ // กรุงถูกฝรั่งเศสยึดระหว่างสงคราม: เสียยศ เข้าโหมด · งานใต้ดินเพิ่มแรงสนับสนุนและความสงสัย · ลุกฮือได้เมื่อแรงสนับสนุนและอาวุธถึงเกณฑ์ (สงบศึกคืนดินแดนของระบบเดิม)
  const st = mk(), cap = geo.index.ayutthaya, h = st.hero = Object.assign(newHero('กล้า', cap, 6), { rank: 4, patron: 'lek', men: 200, fame: 300, money: 5000 }), go = (id, arg) => { h.acts = 1; return act(h, id, arg, st.day, st); };
  assert.equal(colonizer(st, geo), null); assert.equal(freeMonth(st, geo, h), undefined); assert(!h.free && h.rank === 4); assert.match(go('aid').reason, /ต่างชาติ/); assert.match(uprise(st, geo, h).reason, /ยังไม่มีใคร/);
  st.wars.push(['france', 'ayutthaya']); st.provinces[cap].controller = 'france'; st.armies.push({ id: st.nextId++, owner: 'france', prov: cap, units: { levy: 1000 }, morale: 1, path: null, km: 0 });
  assert.match(freeMonth(st, geo, h), /ฝ่ายกู้เอกราช/); assert(h.free.by === 'france' && h.rank === 0 && !h.patron && h.men === 0 && h.free.support === FREE.support0);
  assert.match(go('raid').reason, /อาวุธ/); assert(go('aid').ok && h.free.support > FREE.support0 && h.free.heat === 0); assert(go('cell').ok && go('arms').ok && h.free.cells === 1 && h.free.arms === FREE.armsMen && h.free.heat === FREE.cellHeat + FREE.armsHeat);
  const N = riseNeed(st, geo, h); assert.deepEqual(N, { busy: false, support: FREE.rise, arms: 500 }); assert.match(uprise(st, geo, h).reason, /แรงสนับสนุน/);
  // ฝรั่งเศสติดศึกที่อื่น: เกณฑ์ลดครึ่ง
  st.wars.push(['france', 'britain']); assert.deepEqual(riseNeed(st, geo, h), { busy: true, support: 30, arms: 250 }); st.wars.pop();
  // ความสงสัยสูง = ถูกกวาดล้าง: 24 เดือนที่ความสงสัยเต็ม ต้องโดนอย่างน้อยครั้งหนึ่ง และแรงสนับสนุนไม่หลุดช่วง
  { const x = structuredClone(h); let hit = 0; for (let m = 0; m < 24; m++) { x.free.heat = 100; x.free.arms = 400; const a = x.free.arms; freeMonth(st, geo, x); if (x.free.arms < a) hit++; assert(x.free.support >= 0 && x.free.support <= 100); } assert(hit > 2 && hit < 20, `ถูกกวาดล้าง ${hit}/24`); }
  while (h.free.support < FREE.rise) assert(go('aid').ok); assert.match(uprise(st, geo, h).reason, /อาวุธ/); while (h.free.arms < N.arms) assert(go('arms').ok);
  let wins = 0; for (let i = 0; i < 20; i++) { const s0 = h.free.support; assert(go('raid').ok); if (h.free.support > s0) wins++; h.free.arms = Math.max(h.free.arms, N.arms); } assert(wins > 3 && wins < 18, `ปะทะชนะ ${wins}/20`);
  const f0 = h.fame, r = uprise(st, geo, h); assert(r.ok, r.reason); assert(!h.free && h.freed === 1 && h.fame === f0 + FREE.fame && st.provinces[cap].controller === 'ayutthaya' && !atWar(st, 'france', 'ayutthaya')); assert.deepEqual(invariants(st, geo), []);
  for (let d = 0; d < 60; d++) { step(st, geo); chronicle(st, geo); } assert.deepEqual(invariants(st, geo), []); assert.equal(freeMonth(st, geo, h), undefined);
  console.log(`  กู้กรุงจากฝรั่งเศส: ปะทะชนะ ${wins}/20 · ${r.text.slice(0, 80)}`);
}
{ // ถูกผนวกไปแล้ว: คืนเมืองให้กรุงศรีที่ยังเหลือ · กรุงศรีไม่เหลือแล้ว = ตั้งขึ้นใหม่ · มีเมืองของตัวเองอยู่ไม่เข้าโหมด · กรุงศรีตีคืนเอง = ออกจากโหมด
  for (const gone of [false, true]) { const st = mk(), cap = geo.index.ayutthaya, h = Object.assign(newHero('กล้า', cap, 7), { fame: 100 });
    if (gone) { for (const p of st.provinces) if (p.owner === 'ayutthaya') p.owner = p.controller = 'dutch'; removeRealm(st, 'ayutthaya'); } else st.provinces[cap].owner = st.provinces[cap].controller = 'dutch';
    h.town = { live: true }; assert.equal(freeMonth(st, geo, h), undefined); h.town = null; assert(freeMonth(st, geo, h) && h.free.by === 'dutch'); h.acts = 1; assert(act(h, 'rival', null, st.day, st).ok);
    h.free.support = 100; h.free.arms = 1e5; const r = uprise(st, geo, h); assert(r.ok, r.reason); assert(st.provinces[cap].owner === 'ayutthaya' && st.countries.ayutthaya && !h.free); assert.deepEqual(invariants(st, geo), []);
    for (let d = 0; d < 60; d++) { step(st, geo); chronicle(st, geo); } assert.deepEqual(invariants(st, geo), []); }
  const st = mk(), cap = geo.index.ayutthaya, h = newHero('กล้า', cap, 8); st.provinces[cap].controller = 'britain'; freeMonth(st, geo, h); assert(h.free); st.provinces[cap].controller = 'ayutthaya'; assert.match(freeMonth(st, geo, h), /พ้นมือ/); assert(!h.free);
}
console.log('resistance ok');

// ---------- ย้ายค่าย (sim.js camp / moveCamp) ----------
import { campOf, campsDue, moveCamp } from './sim.js';
{
  const [st, g, h] = found('free', 101.6, 15.6), cmd = c => command(st, g, { type: 'camp', by: 'hero', ...c }); h.rel.voc = 50;
  assert.match(command(st, g, { type: 'camp', by: 'ayutthaya', lon: 101, lat: 16 }).reason, /ถาวร/); assert.match(cmd({ lon: 101, lat: 16 }).reason, /ถาวร/, 'ยังไม่มี extraSites');
  st.extraSites = [townSite(h)]; assert(campOf(st, g, 'hero'));
  assert.match(cmd({ lon: 100.5, lat: 8 }).reason, /บนบก/); assert.match(cmd({ lon: 100.6, lat: 14.4 }).reason, /ใกล้เมืองอื่น/); assert.match(cmd({ lon: 114, lat: 1 }).reason, /ไม่มีทาง/);
  const town = st.settlements.find(t => t.prov === h.prov && t.seat), men = st.armies.filter(a => a.owner === 'hero').length, r = cmd({ lon: 99.6, lat: 16.9 }); assert(r.ok && r.days > 20 && r.note, JSON.stringify(r)); assert.match(cmd({ lon: 99, lat: 17 }).reason, /กำลังย้าย/);
  let ng = g; while (!campsDue(st).length) { step(st, ng); chronicle(st, ng); } assert.equal(st.day, st.countries.hero.move.due);
  ng = moveCamp(st, g, x => buildGeo([...w.sites, ...x], R), w.factions, 'hero'); const cap = st.countries.hero.capital;
  assert.deepEqual(invariants(st, ng), []); assert(!st.countries.hero.move && ng.provAt(99.6, 16.9) === cap && st.provinces[cap].owner === 'hero' && town.prov === cap && town.lon === 99.6);
  assert.equal(st.armies.filter(a => a.owner === 'hero' && a.prov === cap).length, men, 'ทัพไปกับค่าย'); assert(!st.provinces.some((p, i) => i !== cap && p.owner === 'hero'), 'ที่เก่าไม่ใช่ของเราแล้ว');
  for (let d = 0; d < 360; d++) { step(st, ng); chronicle(st, ng); } assert.deepEqual(invariants(st, ng), []);
  town.pop = 6000; assert.match(command(st, ng, { type: 'camp', by: 'hero', lon: 101, lat: 16 }).reason, /ใหญ่เกิน/);
  console.log(`camp ok: ย้าย ${r.days} วัน · ${r.note}`);
}
import { talk, talkBlock, talkScore, talkPrompt, TALK, ASKS } from './hero.js';
{ // คุยกับตัวละคร: AI บอกแค่ว่าขออะไร เกมตัดสินด้วยสูตร ความสัมพันธ์จึงเป็นตัวชี้ขาด ไม่ใช่คำพูดของ AI
  const mkH = o => Object.assign(newHero('กล้า', 0, 3), { fame: 30, money: 50 }, o), sweet = { ask: 'loan', offer: 0, tone: 1, say: 'อืม', yes: 'เอาไปเถิด', no: 'ยังไม่ได้' };
  const cold = mkH(), r0 = talk(cold, 'voc', 'ขอยืมเงินหน่อย', sweet, 10); assert(r0.ok && r0.yes === false && cold.money === 50 && /ยังไม่ได้/.test(r0.line), 'คนแปลกหน้าไม่ให้ยืม แม้ AI จะว่าพูดดี');
  const pal = mkH(); pal.rel.voc = 40; const r1 = talk(pal, 'voc', 'ขอยืมเงินหน่อย', sweet, 10); assert(r1.yes === true && pal.money === 250 && pal.debts[0].owe === 240 && /เอาไปเถิด/.test(r1.line), 'คนสนิทให้ยืม');
  assert.equal(talk(pal, 'voc', 'ขออีก', sweet, 40).yes, false, 'หนี้เก่ายังค้าง ไม่ให้ยืมซ้ำ'); assert.equal(pal.money, 250);
  // AI ที่เชื่อไม่ได้: ค่าเกินขอบเขตถูกตัด คำขอที่ไม่รู้จักกลายเป็นคุยทั่วไป เสนอเงินเกินที่มีไม่ได้
  const odd = mkH(); assert(talkScore(odd, 'voc', 'loan', 0, 99) === talkScore(odd, 'voc', 'loan', 0, 1)); const r2 = talk(odd, 'chan', 'x', { ask: 'crown', tone: 50, offer: 1e9, say: 7 }, 1); assert(r2.ok && r2.yes === null && odd.money === 50 && odd.rel.chan === 10 + TALK.chat && r2.line === '...');
  assert(talk(odd, 'chan', 'x', null, 1).ok && talk(odd, 'chan', 'x', {}, 1).ok); assert.match(talkBlock(odd, 'chan'), /ครบ 3/); assert.match(talkBlock(odd, 'narai'), /ชื่อเสียง 60/); monthEnd(odd, 30); assert.equal(talkBlock(odd, 'chan'), undefined);
  // เงินที่เสนอช่วยได้แต่มีเพดาน และจ่ายจริงเมื่อเขายอมเท่านั้น · พระไม่มีเงินให้ยืมไม่ว่าจะสนิทแค่ไหน
  const buy = mkH({ money: 200 }); assert(talkScore(buy, 'lek', 'vouch', 0, 0) <= 0 && talkScore(buy, 'lek', 'vouch', 100, 0) > 0); const f0 = buy.fame, r3 = talk(buy, 'lek', 'ฝากตัวด้วย', { ask: 'vouch', offer: 100 }, 5); assert(r3.yes && buy.money === 100 && buy.fame === f0 + 7);
  const dev = mkH(); dev.rel.monk = 100; assert.equal(talk(dev, 'monk', 'ขอยืม', { ask: 'loan' }, 1).yes, false);
  // หนี้ครบกำหนด: มีเงินก็ใช้คืนและได้ความไว้ใจ ไม่มีก็เสียชื่อ
  pal.money = 500; monthEnd(pal, 390); assert(!pal.debts.length && pal.trust.voc === TALK.repay && pal.money === 500 - 240 - 4, 'ใช้หนี้');
  const bad = mkH(); bad.rel.voc = 60; talk(bad, 'voc', 'ยืม', { ask: 'loan' }, 0); bad.money = 0; const f1 = bad.fame; monthEnd(bad, 360); assert(bad.trust.voc === -TALK.cheat && bad.rel.voc === 30 && bad.fame < f1 && !bad.debts.length, 'เบี้ยวหนี้');
  const p = talkPrompt(pal, 'voc', 'สวัสดี', 'พ.ศ. 2200'); assert(/นายห้างฮอลันดา/.test(p) && /ผูกขาด/.test(p) && /เขา: ขอยืมเงินหน่อย/.test(p) && Object.keys(ASKS).every(k => p.includes(k)));
  console.log(`talk ok: คะแนนยืมเงิน VOC คนแปลกหน้า ${talkScore(cold, 'voc', 'loan').toFixed(1)} คนสนิท ${talkScore(mkH({ rel: { ...cold.rel, voc: 40 } }), 'voc', 'loan').toFixed(1)}`);
}

// ---------- สภาครอบครัวประจำปี ----------
import { HOME, estate } from './hero.js';
{ // ต้นปีมีเรื่องเข้าสภาครอบครัวเมื่อมีครอบครัว ไม่ซ้ำปีติดกัน ทุกทางเลือกเล่นได้ · ลูกช่วยงานได้เงิน · ส่งเรียน = ชื่อเสียงตกทอดมากขึ้น · พินัยกรรมและความกลมเกลียวกำหนดมรดก · บอกความลับ = ความรู้ไม่จาง
  const Y = 360, sick = KIN.sick, old = KIN.oldRate, baby = KIN.baby; KIN.sick = KIN.oldRate = KIN.baby = 0;
  const mkF = o => Object.assign(newHero('กล้า', 0, 9), { money: 500, fame: 100, wife: true, kids: [{ name: 'พี่', born: -14 * Y }, { name: 'น้อง', born: -17 * Y }] }, o);
  let h = newHero('โสด', 0, 9); monthEnd(h, Y); assert(!/^home_/.test(h.event || ''), 'คนโสดไม่มีสภาครอบครัว');
  h = mkF(); const seen = new Set(); let last;
  for (let y = 1; y <= 40; y++) { h.event = null; h.money = 500; monthEnd(h, y * Y); if (!/^home_/.test(h.event || '')) { last = null; continue; } assert(h.event !== last, 'ไม่ซ้ำปีติดกัน'); last = h.event; seen.add(h.event);
    const E = EVENTS[h.event]; assert((typeof E.text === 'function' ? E.text(h, y * Y) : E.text).length > 10); const k = y % E.choices.length, r = choose(h, k, y * Y); assert(r.ok && r.title && Array.isArray(r.changes), h.event + ' ' + r.reason); assert(h.warm >= -100 && h.warm <= 100); }
  assert(seen.size >= 5, `เรื่องหลากหลาย ${[...seen]}`);
  // ไม่สุ่ม: เรือนที่สภาพเหมือนกันได้เรื่องเดียวกันเสมอ ไม่ว่าเมล็ดสุ่มใด · ไม่มีเรื่องจริงก็ไม่มีสภา (ลูกโตออกเรือนหมด ไม่มีชื่อเสียง เพิ่งทำบุญ)
  { const pick = seed => { const x = Object.assign(newHero('ก', 0, seed), { money: 500, fame: 100, wife: true, kids: [{ name: 'พี่', born: -14 * Y }] }); monthEnd(x, Y); return x.event; }; assert(pick(1) === 'home_path' && pick(2) === 'home_path' && pick(77) === 'home_path', 'ไม่ขึ้นกับการสุ่ม');
    const q = Object.assign(newHero('ก', 0, 5), { money: 500, fame: 0, wife: true, kids: [], riteDay: 0 }); monthEnd(q, Y); assert(!q.event, 'ไม่มีสภาพจริงก็ไม่มีเรื่อง'); monthEnd(q, 3 * Y); assert.equal(q.event, 'home_rite', 'สามปีไม่ทำบุญ ผู้ใหญ่ทวง'); }
  // ลูกช่วยงาน + ญาติที่รับไว้ = รายได้ต้นปี
  h = mkF({ hands: 1 }); h.kids[0].work = true; h.lastHome = 'x'; const m0 = h.money; monthEnd(h, Y); assert(h.log.some(l => /คนในบ้านช่วยกัน/.test(l.text)) && h.money >= m0 + 2 * HOME.help - 4, 'รายได้จากคนในบ้าน');
  // มรดก: ยกให้คนเดียว > ปกติ > แบ่งเท่ากัน และบ้านแตกแยกได้น้อยลง
  assert(estate(mkF({ will: 'heir' })) > estate(mkF()) && estate(mkF()) > estate(mkF({ will: 'split' })) && estate(mkF({ warm: -100 })) < estate(mkF()) && estate(mkF({ warm: 100, will: 'heir' })) <= 1);
  // ตาย: ทายาทที่เรียนหนังสือรักษาชื่อเสียงได้มากกว่า และทายาทที่รู้ความลับทำให้ความแม่นไม่ตก
  KIN.sick = 1; const die = kid => { const x = mkF({ kids: [{ name: 'ทายาท', born: -20 * Y, ...kid }], lastHome: 'x' }); monthEnd(x, Y); assert(x.gen === 1 && x.name === 'ทายาท'); return x; };
  const plain = die({}), school = die({ school: true }), told = die({ told: true }); assert(school.fame > plain.fame, 'ส่งเรียนแล้วชื่อเสียงตกทอดมากขึ้น'); assert(sureness(told) === 100 && sureness(plain) === 90, 'บอกความลับแล้วความรู้ไม่จาง');
  Object.assign(KIN, { sick, oldRate: old, baby }); console.log(`home ok: 40 ปีเจอ ${seen.size} เรื่อง · มรดก ยกให้คนเดียว ${estate(mkF({ will: 'heir' }))} ปกติ ${estate(mkF())} แบ่ง ${estate(mkF({ will: 'split' }))}`);
}

// บทนักเดินทางข้ามเวลา: อุปกรณ์ แบต สหาย AI เอาตัวรอด ความรู้อนาคต จุดเปลี่ยนชุดสอง และผลของค่าบิดเบี้ยว
{
  const H = o => Object.assign(gearUp(newHero('กล้า', 0, 9)), o);
  // อดอยากทุกเดือน สุขภาพลดจนชุดแพทย์ช่วย แบตลด
  { const h = H({ money: 0 }); for (let m = 1; m <= 5; m++) monthEnd(h, m * 30); assert(h.hp < 100 || h.charge < 100, `${h.hp} ${h.charge}`);
    const k = Object.assign(gearUp(newHero('ก', 0, 1)), { money: 0, hp: 10, charge: 0, kit: [] }); KIN.oldRate = KIN.oldRate; monthEnd(k, 30); assert(k.dead || k.hp === 60, 'สุขภาพหมดแล้วตาย (หรือทายาทรับช่วง)'); }
  // มีเมืองแล้วไม่อด
  { const h = H({ money: 0, town: { live: true } }); monthEnd(h, 30); assert((h.hp ?? 100) >= 95 || h.log.some(l => /ป่วย/.test(l.text))); }
  // สหาย AI อยู่กับเราตลอด: ทางโหดร้ายไม่ทำให้เสียใจ แต่เมืองของเราสงบน้อยลง
  { const h = H({ town: { live: true, calm: 50 } }), i = EVENTS.drought.choices.findIndex(c => c.harsh); h.event = 'drought'; if (i >= 0) { choose(h, i, 30); assert(h.town.calm <= 50 + KIT.harsh && h.ai.trust === undefined && !kitNeed(h, 'drone')); } }
  // ความรู้อนาคต: เทคอาณาจักรเรา +1 ปีละครั้ง
  { const st = mk(); chronicle(st, geo); const h = st.hero = H({ throne: 'ayutthaya', acts: 2 }), t0 = st.countries.ayutthaya.tech.land; let r = act(h, 'future', null, st.day, st); assert(r.ok, r.reason); assert.equal(st.countries.ayutthaya.tech.land, t0 + 1); assert.equal(h.charge, 100 - KIT.use);
    r = act(h, 'future', null, st.day, st); assert(!r.ok && /ปีละครั้ง/.test(r.reason)); }
  // จุดเปลี่ยนชุดสองเสนอได้ และผลค่าบิดเบี้ยวขั้น 60 ให้กรุงศรีเทค +1 ครั้งเดียว ขั้น 85 ปิดเหตุการณ์ที่เหลือ
  { assert(['narai-chiangmai', 'voc', 'songkhla', 'chaumont', 'makassar'].every(id => EVENTS['turn_' + id]?.choices.length >= 2));
    const st = mk(); chronicle(st, geo); const h = st.hero = H({ warp: 61 }), t0 = st.countries.ayutthaya.tech.land; st.day = 30; fateMonth(st, h); fateMonth(st, h); assert.equal(st.countries.ayutthaya.tech.land, t0 + 1); assert.deepEqual(h.warped, [30, 60]);
    h.warp = 90; fateMonth(st, h); assert(LORE.every(([id]) => st.done.includes(id))); }
  console.log('traveller ok: อุปกรณ์ แบต สหาย AI เอาตัวรอด ความรู้อนาคต จุดเปลี่ยน 10 เรื่อง ค่าบิดเบี้ยวมีผลกับโลก');
}

// ยุคอาณานิคม: ตะวันตกที่เทคนำกรุงศรี 2 ขั้นและมีท่าในเขต ยกทัพมาขึ้นบกแล้วประกาศสงคราม (sim.js colonial)
{ const st = mk(); chronicle(st, geo); const R = { ...RULES }; Object.assign(RULES, { colonyYear: 1657, colonyChance: 1, westTech: [[1657, 6]] }); for (const [k, c] of Object.entries(st.countries)) if (k !== 'ayutthaya') c.tech.land = 6;
  for (let d = 0; d <= 360 && !st.wars.some(w => w.includes('ayutthaya') && w.some(x => FOREIGN.includes(x))); d++) { st.countries.ayutthaya.tech.land = 2; step(st, geo); } Object.assign(RULES, R);
  const w = st.wars.find(w => w.includes('ayutthaya') && w.some(x => FOREIGN.includes(x))); assert(w, 'ตะวันตกประกาศสงคราม'); const x = w.find(k => k !== 'ayutthaya');
  assert(st.armies.some(a => a.owner === x && armyMen(a) >= RULES.colonyMin * .3), 'มีทัพขึ้นบกในเขต'); console.log(`colonial ok: ${st.countries[x].name} ยกทัพมาขึ้นบก`); }
// อังกฤษกับฝรั่งเศสล่าอาณานิคมต่างกัน (culture.js COLONY): สาส์นถึงผู้เล่น ผลของแต่ละคำตอบ และสิ่งที่เก็บเมื่อชนะ
{ const { WEST } = await import('./sim.js'), ASK = ['treaty', 'cession', 'threat'], R0 = { ...RULES }; Object.assign(RULES, { colonyYear: 1657, colonyChance: 1, westTech: [[1657, 6]] });
  const go = x => { const st = mk(); st.player = 'ayutthaya'; for (const k of WEST) if (k !== x) delete st.countries[k]; st.armies = st.armies.filter(a => st.countries[a.owner]); for (const p of st.provinces) if (p.owner && !st.countries[p.owner]) p.owner = p.controller = x; for (const [k, c] of Object.entries(st.countries)) if (k !== 'ayutthaya' && k !== x) c.tech.land = 9; st.countries.ayutthaya.treasury = 400;
    for (let d = 0; d < 1100 && !st.mail?.some(m => ASK.includes(m.kind)); d++) { st.countries.ayutthaya.tech.land = 2; step(st, geo); } return st; };
  const say = (st, pick) => { const m = st.mail.find(m => ASK.includes(m.kind)), r = command(st, geo, { type: 'reply', by: 'ayutthaya', id: m.id, pick }); assert(r.ok, r.reason); return m; };
  let st = go('britain'); assert.equal(say(st, 'sign').kind, 'treaty'); const co = st.countries.ayutthaya; assert.equal(co.treaty, 'britain'); assert(co.pacts.includes('britain')); for (let d = 0; d < 800; d++) { co.tech.land = 2; step(st, geo); } assert(!atWar(st, 'ayutthaya', 'britain') && !st.mail.some(m => m.by === 'britain' && ASK.includes(m.kind)), 'ลงนามแล้วไม่ยกมา');
  st = go('britain'); say(st, 'refuse'); for (let d = 0; d < 800 && !st.mail.some(m => m.kind === 'threat'); d++) { st.countries.ayutthaya.tech.land = 2; step(st, geo); } assert(say(st, 'fight').men >= RULES.colonyMin); assert(atWar(st, 'ayutthaya', 'britain'));
  st = go('france'); const before = st.countries.ayutthaya.treasury, m = say(st, 'give'); assert.equal(m.kind, 'cession'); assert.equal(st.provinces[m.prov].owner, 'france'); assert(st.countries.ayutthaya.treasury < before); assert(!atWar(st, 'ayutthaya', 'france')); assert.deepEqual(invariants(st, geo), []);
  st = go('france'); const n0 = st.armies.filter(a => a.owner === 'france').length; say(st, 'fight'); assert(atWar(st, 'ayutthaya', 'france')); assert.equal(st.armies.filter(a => a.owner === 'france').length, n0 + 1);
  // ชนะศึก: เจ้าเดิมของแคว้นเล็กอยู่ต่อใต้อารักขา อังกฤษเก็บเฉพาะชายฝั่ง ฝรั่งเศสเก็บทุกเมือง แคว้นใหญ่ถูกบังคับลงนามแทน แล้วได้คืนเมื่อหมดยุค
  const win = (x, T) => { const s = mk(); s.player = null; const own = s.provinces.flatMap((p, i) => p.owner === T ? [i] : []), c = () => s.countries[T]; assert(command(s, geo, { type: 'declare', by: x, target: T }).ok); s.day = 389; for (const w of s.wars) w[2] = 0; for (let d = 0; d < 32 && atWar(s, x, T); d++) { for (const i of own) s.provinces[i].controller = x; step(s, geo); } assert(!atWar(s, x, T)); return [s, own.filter(i => s.provinces[i].owner === x), c(), own]; };
  const [, , B] = win('britain', 'ava'), [fs, fk, F] = win('france', 'ava'), [, bk] = win('britain', 'ayutthaya'), [, bf, big, all] = win('france', 'ayutthaya'); assert.equal(B.tutor, 'britain'); assert.equal(F.overlord, 'france'); assert(bk.every(i => geo.seats[i].coast)); assert(bf.length > bk.length && bf.length < all.length, `${bk.length} ${bf.length} ${all.length}`); assert(F.tribute > B.tribute); assert(!big.tutor && big.treaty === 'france');
  Object.assign(RULES, R0, { colonyYear: 1657, westTech: [[1657, 6]], colonyOut: 1657 }); for (let d = 0; d < 370; d++) step(fs, geo); assert(!fs.countries.ava.overlord && fk.every(i => fs.provinces[i].owner !== 'france'), 'ได้เอกราชคืน'); Object.assign(RULES, R0); console.log('colony ways ok'); }

// งานเมืองชุดสอง: คลอง กรมการ ส่วยแทนแรง
{ const [st, g, h] = found('free', 99.6, 17.6), co = st.countries[TOWN.id]; h.money = 5000;
  assert(rule(st, g, h, 'canal').ok && h.town.canal === 1 && !rule(st, g, h, 'canal').ok, 'คลองปีละสาย'); assert(rule(st, g, h, 'office').ok && h.town.office === 1);
  h.town.rice = 1; co.treasury = 500; townMonth(st, g, h); assert(h.town.rice > 1 && co.treasury < 500, 'กรมการซื้อข้าวเอง');
  assert(rule(st, g, h, 'suai').ok && h.town.suai); const t0 = co.treasury, m0 = co.manpower; townMonth(st, g, h); assert(co.manpower < m0 || co.treasury > t0, 'ส่วยแทนแรง');
  // ก่อนมีเมือง แท็บเล็ตเลี้ยงตัวได้ · รุ่นแรกไม่มีทายาทเฉียดตายก่อน ไม่จบเกมทันที
{ const h = gearUp(newHero('ก', 1, 3)), m = h.money; assert(act(h, 'future', null, 30, { countries: {} }).ok && h.money >= m + KIT.sell[0] && h.charge === 100 - KIT.use);
  const s = KIN.sick; KIN.sick = 1; h.event = null; monthEnd(h, 360); assert(!h.dead && h.log.some(l => /เกือบไม่รอด/.test(l.text))); h.event = null; h.hp = 40; h.kit = []; monthEnd(h, 720); KIN.sick = s; assert(h.dead); }
console.log('town2 ok: คลอง กรมการ ส่วยแทนแรง'); }

// เดินบนแผนที่จริง (trek.js): เดินถึงจุดไกลโดยไม่จำกัดระยะ ลงเรือ ถูกไล่และปะทะ เมืองปลอดภัย แรงฟื้น ตั้งเมืองฟรี
{ const T = await import('./trek.js'), { goTo, trekDay, place, TREK, fightOdds, claimOre } = T;
  const st = mk(), h = st.hero = gearUp(newHero('ก', geo.index.ayutthaya, 7)), s = geo.seats[geo.index.ayutthaya]; h.beat = 1e9; delete h.pos; place(st, geo, h); assert.equal(h.inTown, geo.index.ayutthaya, 'เซฟเก่าเริ่มที่เมืองที่อาศัย');
  const cm = geo.seats.find(x => x.id === 'chiangmai') || geo.seats[geo.index.chiangmai], r = goTo(st, geo, h, cm.lon, cm.lat); assert(r.ok && r.km > 400, 'เดินไกลได้'); const max = TREK.max; TREK.max = 0;
  let d = 0; while (h.way && d++ < 200) { st.day++; h.event = null; trekDay(st, geo, h); } assert(!h.way && Math.abs(h.pos[0] - cm.lon) < .01 && d >= r.days, `ถึงเชียงใหม่ใน ${d} วัน`);
  assert(!goTo(st, geo, h, 0, 50).ok, 'นอกเขต'); assert(goTo(st, geo, h, s.lon, s.lat).ok);
  // โจรไล่ทันนอกเมือง แต่ไม่เข้าเมือง
  h.way = null; h.pos = h.was = [100.9, 16.3]; h.guards = 0; const band = () => ({ id: 1, k: 'rider', n: 5, pos: [101.1, 16.3], was: [101.1, 16.3], born: st.day, dir: 0 }); assert.equal(T.townAt(st, geo, h.pos), null);
  h.bands = [band()]; for (let i = 0; i < 4 && !h.event; i++) { st.day++; trekDay(st, geo, h); } assert.equal(h.event, 'ambush'); const p0 = fightOdds(h); h.guards = 30; assert(fightOdds(h) > p0 + .3, 'คนคุ้มกันช่วย');
  for (const [k] of EVENTS.ambush.choices.entries()) for (let n = 0; n < 6; n++) { const g = structuredClone(h); g.seed = (g.seed || 1) + n * 77; g.guards = n; const o = choose(g, k, st.day, st, geo); if (o.ok) assert(g.money >= 0 && (g.hp ?? 100) > 0 && g.guards >= 0 && !g.event && !/undefined|NaN/.test(o.text), o.text); }
  h.event = null; h.pos = h.was = [s.lon, s.lat]; h.bands = [{ ...band(), pos: [s.lon + .05, s.lat], was: [s.lon, s.lat] }]; st.day++; trekDay(st, geo, h); assert(!h.event, 'ในเมืองปลอดภัย');
  // ทุกเรื่องที่เจอ ทุกตัวเลือก
  for (const id of ['meetTrader', 'meetFolk', 'meetPatrol', 'meetMonk', 'meetLocal', 'meetNoble', 'meetArmy', 'rescue', ...Object.keys(T.FINDS)]) for (const [k] of EVENTS[id].choices.entries()) { const g = structuredClone(h); g.event = id; g.foe = 1; const o = choose(g, k, st.day, st, geo); assert(o.ok || o.reason); if (o.ok) assert(!/undefined|NaN/.test(o.text), o.text); }
  // กองบนแผนที่: โลกเต็มตั้งแต่ต้น ตามไปหาแล้วได้คุย เดินไปด้วยแล้วได้ค่าจ้าง ทหารไล่โจร และเข้าหากองทัพจริงได้
  { TREK.max = max; const g = st.hero = gearUp(newHero('ข', geo.index.ayutthaya, 11)); g.beat = 1e9; place(st, geo, g); assert(g.bands.length >= 8 && new Set(g.bands.map(b => b.k)).size >= 4, 'มีหลายชนิด'); TREK.max = 0;
    const at = [100.9, 16.3], put = (k, n, dx, x = {}) => ({ id: 50 + dx * 10, k, n, pos: [at[0] + dx, at[1]], was: at, born: st.day, dir: 0, rest: 1e9, ...x }), run = (n, stop) => { for (let i = 0; i < n && !stop(); i++) { st.day++; trekDay(st, geo, g); } };
    g.pos = g.was = at; g.bands = [put('trader', 8, .4)]; run(3, () => g.event); assert(!g.event, 'กองมิตรไม่บังคับให้คุย'); assert(T.seek(st, geo, g, 54).ok); run(6, () => g.event); assert.equal(g.event, 'meetTrader');
    const way = [[at[0] + 1, at[1]]]; Object.assign(g.bands[0], { way, to: geo.index.ayutthaya }); const m = g.money, i = EVENTS.meetTrader.choices.findIndex(c => /รับจ้าง/.test(c.label)); assert(choose(g, i, st.day, st, geo).ok && g.ride?.pay > 0); const pay = g.ride.pay; run(12, () => !g.ride); assert.equal(g.money, m + pay, 'ถึงแล้วได้ค่าจ้าง');
    g.pos = g.was = [at[0] + 1.5, at[1]]; g.bands = [put('patrol', 30, 0), put('forest', 5, .3)]; run(15, () => g.bands.length < 2); assert.deepEqual(g.bands.map(b => b.k), ['patrol'], 'ทหารปราบโจร');
    g.pos = g.was = [at[0] - .5, at[1]]; g.bands = [put('forest', 5, .1), put('trader', 6, .12)]; run(2, () => g.bands[0].fight); assert(g.bands[0].fight, 'โจรปล้นคาราวาน'); assert(T.seek(st, geo, g, 51).ok); g.event = null; run(3, () => g.event); assert.equal(g.event, 'rescue'); assert(choose(g, 0, st.day, st, geo).ok);
    const a = st.armies.find(a => a.owner === 'ayutthaya'), sp = geo.seats[a.prov]; g.event = null; g.bands = []; g.pos = g.was = [sp.lon + .3, sp.lat]; assert(T.seek(st, geo, g, 'a' + a.id).ok); run(5, () => g.event); assert.equal(g.event, 'meetArmy'); assert(!choose(g, 3, st.day, st, geo).ok, 'ไม่ใช่ทัพของเรา'); st.player = 'ayutthaya'; const n0 = armyMen(a); assert(choose(g, 3, st.day, st, geo).ok && g.guards > 0 && armyMen(a) === n0 - g.guards); st.player = null; st.hero = h; }
  h.acts = 0; h.bands = []; st.day = 15; trekDay(st, geo, h); assert.equal(h.acts, 1, 'แรงฟื้นทุก 15 วัน'); TREK.max = max;
  // ข่าวเล่าเฉพาะศึกที่สองฝ่ายอยู่แถวนี้ · กองใหญ่เดินช้า · เดินทางแล้วจ่ายค่าเสบียง
  { const w = st.wars, g = structuredClone(h); g.pos = [s.lon, s.lat]; g.bands = []; st.wars = [['france', 'britain'], ['ayutthaya', 'ava']]; const t = T.newsOf(st, geo, g, 'ayutthaya'); assert.match(t, /กำลังรบกับ/); assert(!t.includes(st.countries.france?.name || 'france'), t); st.wars = [['france', 'britain']]; assert.match(T.newsOf(st, geo, g, 'ayutthaya'), /ไม่มีศึก/); st.wars = w;
    assert(T.bandSpeed({ k: 'trader', n: 14 }) < T.bandSpeed({ k: 'trader', n: 6 }) && T.heroSpeed({ guards: 100 }) < T.heroSpeed({ guards: 0 })); const cost = road => { const x = { guards: 20, money: 100, road, log: [] }; T.wages(x, 0); return 100 - x.money; }; assert.equal(cost(0), 4); assert.equal(cost(30), 10); }
  // ตั้งเมืองฟรี: ไม่มีเงินไม่มีคนก็ตั้งได้ แบบเสียเงินยังเหมือนเดิม
  Object.assign(h, { money: 0, folk: 0, rice: 0, charge: 100 }); assert.match(townBlock(st, geo, h, 'free'), /ต้องมีเงิน/); h.fame = 0; h.charge = 0; assert.equal(townBlock(st, geo, h, 'self'), undefined, 'ตั้งเองด้วย AI ได้เสมอ ไม่มีเงื่อนไข'); h.fame = 30; h.charge = 100;
  const pl = planTown(st, geo, h, 'self', 101.3, 16.6); assert(pl.ok, pl.reason); assert(h.money === 0 && h.charge === 100 && h.town.mode === 'free' && townSite(h).pop === 75, 'พลเมืองมาจากชื่อเสียง 30 = 15 ครัวเรือน');
  console.log('trek ok: เดินไม่จำกัดระยะ โจรไล่ เมืองปลอดภัย เรื่องระหว่างทาง ตั้งเมืองฟรี กองบนแผนที่'); }
import * as T from './trek.js'; import { dist } from './sim.js';
// ทุกกองมีที่มา: เติมโลกแล้วทุกกองบอกได้ว่ามาจากไหน โจรเริ่มที่ซ่องในป่า (ไม่ใช่ข้างตัวเรา) ชาวบ้านอพยพมีเฉพาะตอนมีเมืองถูกล้อม และกองที่ถึงปลายทางเข้าเมืองไป
{ const { sites, factions } = eraWorld(SEED, 1657), geo = buildGeo(sites, landRaster(LAND)), st = Object.assign(newGame(geo, factions, { seed: 2, player: null }), { era: 1657, year0: 1657 }), h = st.hero = gearUp(newHero('ก', geo.index.phitsanulok, 5));
  T.place(st, geo, h); assert(h.bands.length >= 6 && h.bands.every(b => b.why && (b.den || b.from != null)), 'ทุกกองมีต้นทาง'); assert(!h.bands.some(b => b.k === 'folk' || b.k === 'desert'), 'บ้านเมืองสงบ ไม่มีคนอพยพหรือทหารแตกทัพ');
  const lair = T.lairOf(geo, geo.index.phitsanulok); assert(lair && !geo.seats.some(x => !x.filler && dist({ lon: lair[0], lat: lair[1] }, x) < T.TREK.wild), 'ซ่องอยู่ห่างเมือง'); for (const b of h.bands) if (T.BANDS[b.k].foe) assert(dist({ lon: b.pos[0], lat: b.pos[1] }, { lon: h.pos[0], lat: h.pos[1] }) > T.TREK.near);
  st.provinces[geo.index.phitsanulok].siege = { by: 'ava', days: 1, need: 99 }; h.bands = h.bands.filter(b => b.k !== 'trader'); let folk; for (let i = 0; i < 400 && !folk; i++) { st.day++; T.trekDay(st, geo, h); h.event = null; folk = h.bands.find(b => b.k === 'folk'); } assert(folk && /หนีภัยจากพิษณุโลก/.test(folk.why), 'คนอพยพออกจากเมืองที่ถูกล้อม');
  const t = h.bands.find(b => b.way && !T.BANDS[b.k].foe && !b.round && !b.wander && !T.BANDS[b.k].local); if (t) { const id = t.id; h.pos = h.was = t.pos; for (let i = 0; i < 60 && h.bands.some(b => b.id === id); i++) { st.day++; h.pos = h.was = (h.bands.find(b => b.id === id) || t).pos; T.trekDay(st, geo, h); h.event = null; } assert(!h.bands.some(b => b.id === id), 'ถึงเมืองแล้วเข้าเมืองไป'); } }
// ซ่องโจร: เดินไปบุกได้ ชนะแล้วซ่องร้าง โจรของซ่องนั้นหายและไม่มีกองใหม่ออกมา · คาราวานขนของขึ้นชื่อของเมืองต้นทาง ซื้อไปขายเมืองไกลได้กำไร
{ const { sites, factions } = eraWorld(SEED, 1657), geo = buildGeo(sites, landRaster(LAND)), st = Object.assign(newGame(geo, factions, { seed: 2, player: null }), { era: 1657, year0: 1657 }), h = st.hero = gearUp(newHero('ก', geo.index.phitsanulok, 5)), i = geo.index.phitsanulok, lair = T.lairOf(geo, i);
  T.place(st, geo, h); h.bands = []; const max = T.TREK.max; T.TREK.max = 0; h.guards = 200; assert(T.raid(st, geo, h, i).ok); for (let d = 0; d < 30 && !h.event; d++) { st.day++; T.trekDay(st, geo, h); } assert.equal(h.event, 'raid'); assert(h.dens.includes(i), 'เห็นซ่องแล้วจำได้');
  h.bands.push({ id: 999, k: 'forest', n: 4, pos: lair, was: lair, born: st.day, dir: 0, den: lair, from: i }); const m = h.money, q = choose(h, 0, st.day, st, geo); assert(q.ok && h.money > m && h.razed[i] === st.day && !h.bands.some(b => b.from === i), 'ซ่องแตก โจรของซ่องหาย'); assert(T.dens(st, geo, h).find(d => d.i === i).razed && !T.raid(st, geo, h, i).ok);
  const cm = geo.index.chiangmai, good = geo.seats[cm].res; h.event = null; h.load = { good, from: cm, paid: 20 }; assert(T.loadPrice(geo, h, geo.index.ayutthaya) > T.loadPrice(geo, h, geo.index.lampang ?? geo.index.phrae) && T.loadPrice(geo, h, geo.index.ayutthaya) > 20, 'ยิ่งไกลยิ่งได้ราคา');
  T.TREK.max = max; h.bands = []; h.bv = 0; h.pos = h.was = [geo.seats[cm].lon, geo.seats[cm].lat]; h.load = null; T.place(st, geo, h); const tr = h.bands.find(b => b.k === 'trader'); assert(tr && tr.cargo === geo.seats[tr.from].res && tr.why.includes(geo.seats[tr.from].name), 'คาราวานขนของเมืองต้นทาง'); }
// พิมพ์เองในเหตุการณ์: คำตอบของ AI แค่เลือกทางและให้คะแนนความเข้าท่า สูตรยังตัดสิน · ทางที่ทำไม่ได้หรือคำตอบเพี้ยนถูกปัดทิ้ง · edge มีผลเฉพาะการตัดสินครั้งนั้น
{ const { actPrompt, actRead, scenePrompt, TYPED } = await import('./hero.js'), h = gearUp(newHero('ก', 0, 3)); h.bands = [{ id: 1, k: 'forest', n: 6, pos: [100, 14], was: [100, 14], born: 0, dir: 0 }]; h.pos = h.was = [100, 14]; h.foe = 1; h.event = 'ambush'; h.money = 0;
  const p = actPrompt(h, null, 'ส่องไฟฉายใส่หน้ามัน'); assert(p.includes('ส่องไฟฉายใส่หน้ามัน') && p.includes('0: ⚔ สู้') && !p.includes('จ่ายค่าผ่านทาง'), 'ทางที่ทำไม่ได้ไม่อยู่ในรายการ');
  assert.equal(actRead(h, null, { pick: 2, fit: 2 }), null); assert.equal(actRead(h, null, { pick: 'x' }), null); assert.deepEqual(actRead(h, null, { pick: 0, fit: 9 }), { k: 0, fit: 0, edge: 0 }); assert.equal(actRead(h, null, { pick: 0, fit: 2 }).edge, TYPED.edge[2]);
  const o = T.fightOdds(h); h.edge = TYPED.edge[2]; assert(Math.abs(T.fightOdds(h) - o - TYPED.edge[2]) < 1e-9); delete h.edge; const r = choose(h, 0, 1, { day: 1, settlements: [] }, null, .15); assert(r.ok && !('edge' in h)); assert(scenePrompt(h, 'ฉาก', 'ทำ', r).includes(r.said)); console.log('typed ok'); }
// เหตุการณ์ตามสถานการณ์: ไม่มีการสุ่มวน · ไม่มีเรื่องจริงก็ไม่มีเหตุการณ์ · เรื่องมาเมื่อสภาพเรียกร้อง พร้อมตัวเลขจริง และไม่กลับมาซ้ำเร็ว · ทางเลือกสั่งงานเมืองจริง
{ const { scene, cues, raise, livelihood, STORY, cuePrompt, tellPrompt, TOWN, TAX } = await import('./hero.js'), h = gearUp(newHero('ก', 0, 3)), st = { day: 1, countries: {}, settlements: [], wars: [], armies: [] }; h.pos = [100, 14]; h.inTown = null;
  assert.equal(scene(st, h), null, 'นอกเมืองไม่มีเรื่อง'); h.inTown = 0; assert.equal(scene(st, h), 'calling'); assert(choose(h, 0, 1, st, null).ok && h.job === 'work');
  const m = h.money; assert(livelihood(h, 30) && h.money > m); h.inTown = null; assert.equal(livelihood(h, 60), null, 'เดินทางอยู่ไม่มีรายได้'); h.inTown = 0;
  h.fame = 0; h.money = 5; for (st.day = 20; st.day < 400; st.day++) assert.equal(scene(st, h), null, 'ไม่มีสถานการณ์ก็ไม่มีเหตุการณ์');
  h.fame = 30; h.money = 500; const c = cues(st, h); assert(c.some(x => x.id === 's_rally' && /30/.test(x.why)) && cuePrompt(h, st, c).includes(c[0].why)); assert.equal(raise(st, h, 'fever'), null, 'ยกเรื่องนอกรายการไม่ได้');
  assert.equal(raise(st, h, 's_rally'), 's_rally'); assert(tellPrompt(h, st).includes('คนมาขอตามไปด้วย')); const f = h.folk || 0; assert(choose(h, 0, st.day, st, null).ok && h.folk > f); st.day += STORY.gap; assert(!cues(st, h).some(x => x.id === 's_rally'), 'ไม่วนกลับมาเร็ว');
  // เมืองของตัวเอง: ข้าวใกล้หมดและไพร่หนีมาก เรื่องข้าวมาก่อน แล้วเรื่องไพร่หนีลดภาษีได้จริง
  st.countries[TOWN.id] = { manpower: 50, treasury: 0, taxRate: 1, levy: 6 }; h.town = { live: true, rice: 1, flee: 40, calm: 70 }; st.day += 200; const t = cues(st, h).map(x => x.id); assert(t[0] === 's_grain' && t.includes('s_flee'), t.join());
  raise(st, h, 's_flee'); assert(/40%/.test(h.why)); assert(choose(h, 0, st.day, st, null).ok && st.countries[TOWN.id].taxRate === TAX.low[0], 'ลดภาษีจริง'); console.log('situation ok'); }
// ตัวเอกเป็น NPC: อยู่นอกเมืองก็เดินกลับเมืองที่ใกล้ที่สุดเอง · มีเมืองของตัวเองแล้วก็กลับไปอยู่เมืองนั้น
{ const { sites, factions } = eraWorld(SEED, 1657), geo = buildGeo(sites, landRaster(LAND)), st = Object.assign(newGame(geo, factions, { seed: 2, player: null }), { era: 1657, year0: 1657 }), h = st.hero = gearUp(newHero('ก', geo.index.phitsanulok, 5)), s = geo.seats[geo.index.phitsanulok];
  h.beat = 1e9; T.place(st, geo, h); h.pos = h.was = [s.lon + .4, s.lat + .3]; h.bands = []; let d = 0; while (d++ < 60 && (h.inTown == null || h.way)) { st.day++; h.event = null; h.bands = h.bands.filter(b => !T.BANDS[b.k].foe); T.trekDay(st, geo, h); }
  assert(h.inTown != null && !h.way && d < 60, 'กลับเข้าเมืองเอง'); const c = geo.seats[geo.index.ayutthaya]; h.town = { live: true, lon: c.lon, lat: c.lat }; const far = () => Math.hypot(h.pos[0] - c.lon, h.pos[1] - c.lat); d = 0; while (d++ < 200 && far() > .05) { st.day++; h.event = null; h.bands = h.bands.filter(b => !T.BANDS[b.k].foe); T.trekDay(st, geo, h); }
  assert(far() <= .05, `กลับไปอยู่เมืองของตัวเอง: ห่าง ${far()} องศา หลัง ${d} วัน`); console.log('npc ok'); }
// เงินกองเดียว: มีเมืองแล้ว เงินของตัวเอกกับคลังเมืองเท่ากันเสมอ ใครได้หรือจ่ายก็เข้าออกกองเดียว · งานก่อสร้างใช้แรงงาน ไม่ใช้เงิน
{ const { purse, rule, CARE, TOWN } = await import('./hero.js'), h = gearUp(newHero('ก', 0, 3)), st = { day: 400, countries: { [TOWN.id]: { treasury: 20.5, manpower: 100, capital: 0 } }, settlements: [], armies: [], wars: [] }; h.money = 30; h.town = { live: true };
  purse(st, h); assert(h.money === 50 && st.countries.hero.treasury === 50.5, 'รวมกอง'); st.countries.hero.treasury -= 10.25; h.money += 5; purse(st, h); assert(h.money === 45 && Math.abs(st.countries.hero.treasury - 45.25) < 1e-9, 'สองฝั่งจ่ายและได้ในกองเดียว');
  const m = h.money; assert(rule(st, null, h, 'canal').ok && h.money === m && st.countries.hero.manpower === 100 - CARE.canal.work, 'ขุดคลองใช้แรงงาน'); st.countries.hero.manpower = 5; assert.match(rule(st, null, h, 'office').reason, /แรงงาน/); console.log('purse ok'); }
// ว่าราชการ: เรื่องมาจากสภาพจริงพร้อมกัน รับได้ฤดูละ AUD.orders เรื่อง เรื่องที่เมินทำให้เมืองสงบน้อยลง คนจำได้และมาก่อนครั้งหน้า ไม่ถึงรอบไม่เปิด
{ const { audience, hear, adjourn, AUD, TOWN } = await import('./hero.js'), h = gearUp(newHero('ก', 0, 3)); h.job = 'work'; h.inTown = 0; h.money = 0;
  const st = { day: 400, player: TOWN.id, queue: [], wars: [], armies: [], provinces: [{ controller: TOWN.id }], settlements: [{ id: 's', prov: 0, seat: true, b: {} }], countries: { [TOWN.id]: { treasury: 0, manpower: 500, capital: 0, taxRate: 1, levy: 6, stock: {}, tech: { land: 2 } } } };
  assert.equal(audience(st, h), null, 'ไม่มีเมืองไม่มีว่าราชการ'); h.town = { live: true, flee: 40, calm: 40, name: 'ทดสอบ' };
  const list = audience(st, h).map(c => c.id); assert(list.includes('s_flee') && list.includes('s_temple') && list.includes('a_saw') && list.length <= AUD.seats, list.join());
  assert.equal(audience(st, h), null, 'เปิดอยู่แล้วไม่เปิดซ้ำ'); assert.equal(hear(st, h, 'a_saw'), 'a_saw'); assert.equal(hear(st, h, 's_flee'), null, 'ทีละเรื่อง');
  assert(choose(h, 0, st.day, st, { seats: [{}] }).ok && st.queue.some(q => q.building === 'sawmill'), 'สั่งสร้างโรงเลื่อยจริง');
  assert.equal(hear(st, h, 's_flee'), 's_flee'); assert(choose(h, 0, st.day, st, null).ok); assert.equal(hear(st, h, 's_temple'), null, 'หมดคำสั่งของฤดู');
  const calm = h.town.calm, n = h.aud.open.length; adjourn(st, h); assert(n >= 1 && h.town.calm === calm - n * AUD.calm && h.aud.snubs.s_temple === 1 && h.aud.loyal.abbot === AUD.loyal0 - AUD.snub * (await import('./hero.js')).MOOD[h.aud.mood.abbot].snub, 'ถูกเมินแล้วจำ');
  st.day += AUD.every - 1; assert.equal(audience(st, h), null, 'ยังไม่ถึงรอบ'); st.day++; assert.equal(audience(st, h)[0].id, 's_temple', 'คนที่ถูกเมินมาก่อน'); console.log('audience ok'); }
// ขุนนางมีชื่อ ถูกเมินจนใจต่ำกว่า AUD.quit แล้วทิ้งตำแหน่ง · เรื่องกระสุนและสั่งทำศึกมาจากสภาพจริง สั่งแล้วทัพเดินจริง
{ const { audience, hear, adjourn, officer, AUD, TOWN } = await import('./hero.js'), h = gearUp(newHero('ก', 0, 3)); h.job = 'work'; h.inTown = 0; h.money = 0; h.kids = [{ name: 'ข' }]; h.town = { live: true, calm: 40, name: 'ทดสอบ' };
  const st = { day: 400, player: TOWN.id, queue: [], wars: [], log: [], armies: [], provinces: [{ controller: TOWN.id }], settlements: [{ id: 's', prov: 0, seat: true, b: { sawmill: 1, quarry: 1, smithy: 1, arsenal: 1 } }], countries: { [TOWN.id]: { treasury: 0, manpower: 500, capital: 0, taxRate: 1, levy: 6, stock: { ammo: 0 }, tech: { land: 2 } } } };
  let quit = 0; for (let i = 0; i < 5; i++) { const l = audience(st, h); assert(l.some(c => c.id === 's_temple')); const name = officer(st, h, 'abbot'); assert(/^หลวงพ่อ./.test(name)); (h.aud.mood ??= {}).abbot = 'proud'; if (/ทิ้งตำแหน่ง/.test(adjourn(st, h))) quit++; st.day += AUD.every; }
  assert(quit >= 1 && h.aud.loyal.abbot < AUD.loyal0, `ลาออกแล้วคนใหม่มาแทน ${quit} ${h.aud.loyal.abbot}`); // คนทะเยอทะยานถูกเมินเสียใจ 1.5 เท่า
  st.armies.push({ id: 1, owner: TOWN.id, prov: 0, units: { musket: 1000 }, morale: 1 }); assert(audience(st, h).some(c => c.id === 'a_ammo' && /พอรบ 0 วัน/.test(c.why)), 'กระสุนหมดมีคนมาทูล'); adjourn(st, h); console.log('court ok'); }
// เมืองคนเดียวกับ AI: ไม่มีผู้ติดตามหรือชื่อเสียงก็ตั้งได้ พลเมือง 1 คน มีแรงเครื่องจักร TOWN.self.bots ให้สร้างโรงเลื่อยหลังแรก
{ const { planTown, townSite, selfPop, TOWN } = await import('./hero.js'), h = gearUp(newHero('ก', 0, 3)); h.fame = 0; h.folk = 0; h.money = 0; h.charge = 0; assert.equal(selfPop(h), 1);
  const geo = { provAt: () => 0, seats: [{ lon: 0, lat: 0 }] }, st = { day: 0, provinces: [{}], countries: {} }, r = planTown(st, geo, h, 'self', 5, 5); assert(r.ok && townSite(h).pop === 1 && /แค่คุณกับ/.test(r.text), r.reason); assert(TOWN.self.bots >= 60); console.log('alone ok'); }
{ // ขั้นการปกครอง: เมืองที่ตั้งเองเริ่มเป็นค่าย (ไม่มีว่าราชการ ไม่ถูกทวงส่วย ตัวเอกอดได้) สถาปนาเองแล้วจึงเป็นเมือง กรุงศรีรู้และนัดทวงส่วยในหนึ่งฤดู · เซฟเก่าที่ไม่มี stage เป็นเมือง
  const { camp, foundTown: found, audience, campDen, RAID, appoint, crown, POSTS, postCap, MOOD, moodOf, loyalOf, hear, adjourn, AUD: AU, vassals, VASSAL, postName } = await import('./hero.js'), SIM = await import('./sim.js'), W = await import('./world.js'), { eraWorld } = await import('./era.js');
  // โตพอจะเป็นอาณาจักร: เมืองลูก 2 แห่ง คน 5,000 ข้าราชการครบ มีชื่อเสียง (คืนฟังก์ชันเอาเมืองลูกออก)
  const grown = (s, hh) => { const p = s.countries.hero.capital, seat = s.settlements.find(t => t.prov === p && t.seat), pop = seat.pop, fame = hh.fame, posts = hh.town.posts; seat.pop = 6000; for (const n of [1, 2]) s.settlements.push({ id: 'kid' + n, name: 'ลูก', prov: p, lon: seat.lon, lat: seat.lat, pop: 100, b: {} }); hh.fame = 200; hh.town.posts = ['general', 'mason', 'clerk']; return () => { s.settlements = s.settlements.filter(t => !/^kid/.test(t.id)); seat.pop = pop; hh.fame = fame; hh.town.posts = posts; }; };
  const { sites, factions } = eraWorld(W.SEED, 1657), RR = SIM.landRaster(W.LAND), g0 = SIM.buildGeo(sites, RR), st = SIM.newGame(g0, factions, { seed: 2, player: null }), h = newHero('กล้า', 0, 4);
  const r = planTown(st, g0, h, 'self', 101.6, 15.6, 'ค่ายทดสอบ'); assert(r.ok, r.reason); st.day = h.town.due; const g = SIM.buildGeo([...sites, townSite(h)], RR), s0 = settle(st, g0, g, factions, h); assert(s0.ok && camp(h) && h.town.stage === 'camp', s0.reason);
  h.aud = { loyal: {}, snubs: {} }; assert.equal(audience(st, h), null, 'ค่ายไม่มีว่าราชการ');
  for (let m = 0; m < 8; m++) { st.day += 30; townMonth(st, g, h); } assert(!h.town.asked && !h.town.known && h.event !== 'tribute', 'กรุงศรีไม่ทวงส่วยจากค่าย');
  // อาวุธหนักที่พกมาเข้าประจำการครั้งเดียว มีเชื้อเพลิง ซื้อเพิ่มไม่ได้ เรือรอจนมีท่า
  { const { unload, lostKit } = await import('./hero.js'), s = structuredClone(st), hh = structuredClone(h), c = s.countries.hero; hh.kit = ['tank', 'battleship']; hh.pack = hh.kit.slice(); const port = SIM.homePort(s, g, 'hero') >= 0, ships = c.ships; unload(s, g, hh); unload(s, g, hh);
    assert.equal(s.armies.filter(a => a.units.xtank).length, 1); assert(SIM.fuelOf(s, 'hero') >= 400 && c.ships === ships + port && hh.kit.includes('battleship') === !port && !lostKit(hh).includes('tank')); assert.deepEqual(SIM.invariants(s, g), []); assert.match(SIM.command(s, g, { type: 'recruit', by: 'hero', prov: c.capital, unit: 'xtank', men: 100 }).reason, /อนาคต/); assert(SIM.armour(s, [{ owner: 'hero', units: { xtank: 100 } }]) < .3); c.stock.fuel = 0; assert.equal(SIM.armour(s, [{ owner: 'hero', units: { xtank: 100 } }]), 1); }
  // ชุดเกราะ: บินไปปราบซ่องและถล่มทัพที่รบกันอยู่ด้วยแบต ออกรบกับทัพของเราทุกวันศึก แบตหมดก็หยุด
  { const T = await import('./trek.js'), s = structuredClone(st), hh = structuredClone(h), c = s.countries.hero; s.hero = hh; s.player = 'hero'; hh.kit = ['suit', 'med']; hh.charge = 100; T.place(s, g, hh); hh.pos = [hh.town.lon, hh.town.lat]; const d = campDen(s, g, hh);
    if (d) { const m = hh.money; assert(T.sortie(s, g, hh, { den: d.i }).ok && hh.charge === 80 && hh.money > m && campDen(s, g, hh)?.i !== d.i, 'ปราบซ่อง'); assert(!T.sortie(s, g, hh, { den: d.i }).ok); }
    const foe = { id: s.nextId++, owner: 'ayutthaya', prov: c.capital, units: { musket: 1000 }, morale: 1, path: null, km: 0 }; s.armies.push(foe); hh.charge = 20; assert(/ไม่ได้รบ/.test(T.sortie(s, g, hh, { army: foe.id }).reason)); s.wars.push(['ayutthaya', 'hero']);
    const r = T.sortie(s, g, hh, { army: foe.id }); assert(r.ok && Math.abs(SIM.armyMen(foe) - 580) < 3 && hh.awe.fled === 100 && foe.morale < 1 && hh.charge === 0, r.reason || SIM.armyMen(foe)); assert(/แบต/.test(T.sortie(s, g, hh, { army: foe.id }).reason));
    const run = charge => { const x = structuredClone(s); x.hero.charge = charge; x.armies = x.armies.filter(a => a.id === foe.id); x.armies.push({ id: x.nextId++, owner: 'hero', prov: c.capital, units: { musket: 600 }, morale: 1, path: null, km: 0 }); SIM.step(x, g); return [SIM.armyMen(x.armies.find(a => a.id === foe.id) || { units: {} }), x.hero.charge, x.hero.sky?.n]; }, [no, , nk] = run(0), [yes, left, n] = run(100); assert(nk === undefined && no - yes === 80 && left === 95 && n === 80, `${no} ${yes} ${left} ${n}`); }
  // โจรปล้นค่าย: มาจากซ่องจริงใกล้ค่าย หุ่นแรงงานไม่นับเป็นคนเฝ้า ต้องมีคนคุ้มกัน ทหาร ป้อม หรือชาวค่ายจริง ไม่มีก็ถูกปล้นและเจ็บ
  { const d = campDen(st, g, h), co = st.countries.hero; if (d) { assert(d.n >= 8 && d.km <= RAID.km && h.town.raidAt != null, 'รู้ตัวล่วงหน้า'); h.money = 100; h.hp = 100; co.stock = { wood: 40, stone: 10 };
      st.day = h.town.raidAt; h.guards = 0; const g0 = campDen(st, g, h).guard; co.manpower += 500; assert.equal(campDen(st, g, h).guard, g0, 'หุ่นแรงงานไม่ใช่คนเฝ้า'); h.guards = d.n; townMonth(st, g, h); assert(h.money === 100 && h.hp === 100 && /ถอยกลับ/.test(h.log.at(-1).text), 'เฝ้าพอ โจรถอย');
      st.day = h.town.raidAt; h.guards = 0; const keep = [h.fame, h.folk]; h.fame = h.folk = 0; st.settlements.find(t => t.prov === co.capital && t.seat).pop = 1; townMonth(st, g, h); [h.fame, h.folk] = keep; assert(h.money === 50 && co.stock.wood === 20 && h.hp === 100 - RAID.hurt, `ถูกปล้น ${h.money} ${co.stock.wood} ${h.hp}`); console.log(`  ซ่องโจร ${d.n} คน ห่าง ${d.km} กม.`); } else console.log('  ไม่มีซ่องใกล้ค่ายทดสอบ'); }
  // บันไดขั้น: ค่าย > หมู่บ้าน (เองเมื่อคนครบและมีไร่นา) > เมือง (ครบเงื่อนไขตามทาง) และโลกมองเราตามขั้น · เซฟเก่าจัดขั้นตามคนจริง
  { const { stepNeeds, restage, STEP } = await import('./hero.js'), co = st.countries.hero, seat = st.settlements.find(t => t.prov === co.capital && t.seat), P = st.provinces[co.capital], miss = way => stepNeeds(st, h, way).filter(n => !n.ok).length, X = (s, k) => structuredClone(s); h.event = null; h.money = 0;
    assert(co.rank === 'camp' && SIM.faceOf(st, 'hero') === co.host && SIM.mapColor(st, co.capital).fill === st.countries[co.host].color, 'ค่ายไม่มีสีของตัวเอง'); assert(/ยังเป็นค่าย/.test(found(st, g, h, 'vassal').reason));
    seat.pop = STEP.village.pop; delete seat.b.farm; h.fame = 0; h.folk = 0; st.day += 30; townMonth(st, g, h); assert(h.town.stage === 'camp', 'ไม่มีไร่นายังไม่เป็นหมู่บ้าน'); seat.b.farm = 1; seat.pop = STEP.village.pop + 5; st.day += 30; townMonth(st, g, h); assert(h.town.stage === 'village' && co.rank === 'village' && camp(h) && h.town.known && !h.town.posts, 'เป็นหมู่บ้านเอง');
    // ข้าหลวงถามหมู่บ้าน: ปฏิเสธได้แค่ถูกเตือนกับปรับ ไม่ยกทัพ
    { const h2 = X(h), s2 = X(st); assert.equal(s2.countries.hero.remote, 'ayutthaya', 'ป่าไกลกรุง: หมู่บ้านไม่มีใครมาทวง'); delete s2.countries.hero.remote; for (let m = 0; m < 12; m++) { s2.day += 30; s2.settlements.find(t => t.id === seat.id).pop = 60; townMonth(s2, g, h2); if (h2.event === 'tribute') choose(h2, 1, s2.day, s2, g); h2.event = null; } assert(h2.town.defy === 2 && !h2.town.punish && !SIM.atWar(s2, 'hero', 'ayutthaya'), `หมู่บ้าน ${h2.town.defy}`); }
    // แคว้นอื่นไม่ประกาศศึก เราก็ประกาศไม่ได้ ไม่มีทูต
    const k = Object.keys(st.countries).find(k => k !== 'hero' && k !== 'ayutthaya'); assert(/ยังไม่เป็นอาณาจักร/.test(SIM.command(X(st), g, { type: 'declare', by: 'hero', target: k, confirm: true }).reason) && /หมู่บ้าน/.test(SIM.command(X(st), g, { type: 'mission', by: 'hero', target: k, ask: 'greet', gift: 20 }).reason));
    { const s2 = X(st); s2.countries.hero.overlord = 'ayutthaya'; SIM.command(s2, g, { type: 'declare', by: 'ayutthaya', target: k, confirm: true }); assert(!s2.wars.some(w => w.includes('hero')), 'หมู่บ้านที่ขึ้นตรงไม่ถูกลากเข้าศึก'); }
    // เมือง: ขึ้นตรงใช้คนน้อยกว่า อิสระต้องมีป้อมกับทหาร รับรองต้องมีไมตรีกับของกำนัล
    st.armies = st.armies.filter(a => a.owner !== 'hero'); seat.pop = STEP.town.vassalPop; seat.b.market = 1; h.town.rice = STEP.town.rice; h.town.calm = 60; assert(miss('vassal') === 0 && miss('self') === 3 && miss('recog') >= 2, `${miss('vassal')} ${miss('self')} ${miss('recog')}`); { const h2 = X(h), s2 = X(st); assert(found(s2, g, h2, 'vassal').ok && s2.countries.hero.overlord === 'ayutthaya' && s2.countries.hero.rank === 'town'); }
    assert(!found(st, g, h, 'self').ok); seat.pop = STEP.town.pop; P.fort = 1; st.armies.push({ id: st.nextId++, owner: 'hero', prov: co.capital, units: { levy: 100 }, morale: 1, path: null, km: 0 });
    // เซฟเก่า: เมืองที่คนน้อยกลับเป็นค่ายหรือหมู่บ้าน อาคารอยู่ครบ เมืองเต็มขั้นที่ไม่มี posts เหลือข้าราชการ 3 คน จัดครั้งเดียว
    for (const [pop, market, want] of [[5, 0, 'camp'], [90, 1, 'village'], [400, 1, 'town']]) { const h2 = X(h), s2 = X(st), t2 = s2.settlements.find(t => t.id === seat.id); delete h2.town.stage; delete h2.town.ladder; delete h2.town.posts; delete s2.countries.hero.rank; t2.pop = pop; if (!market) delete t2.b.market; h2.event = 'a_saw'; h2.town.punish = 1; s2.wars.push(['ayutthaya', 'hero', s2.day]); const b = JSON.stringify(t2.b);
      assert(restage(s2, h2) && h2.town.stage === want && s2.countries.hero.rank === want && JSON.stringify(t2.b) === b && !restage(s2, h2), `${pop} ${h2.town.stage}`); assert(want === 'town' ? h2.town.posts.length === 3 : !h2.event && !h2.town.punish && !SIM.atWar(s2, 'hero', 'ayutthaya') && !h2.town.posts); assert.deepEqual(SIM.invariants(s2, g), []); }
    console.log('ladder ok'); }
  h.money = 0; assert(!found(st, g, h, 'recog').ok, 'ไม่มีของกำนัลขอรับรองไม่ได้'); const f = found(st, g, h, 'self'); assert(f.ok && !camp(h) && h.town.stage === 'town' && h.town.known && h.town.demand === st.day + TOWN.season, f.reason);
  // ข้าราชการ 3 ตำแหน่ง: ตำแหน่งที่ว่างไม่มีเรื่องมาเสนอ · อาณาจักร: ประกาศเองถูกนัดปราบในหนึ่งฤดู ได้ 5 ตำแหน่ง
  assert.deepEqual(h.town.posts, []); for (const w of ['general', 'mason', 'clerk']) assert(appoint(st, h, w).ok); assert(!appoint(st, h, 'abbot').ok && postCap(h) === POSTS.town, 'เกิน 3 ไม่ได้');
  { h.event = null; h.aud.at = -1e9; st.countries.hero.stock = { wood: 0 }; const l = audience(st, h) || []; assert(l.length && l.every(c => ['general', 'mason', 'clerk', 'ai', 'kin', 'folk'].includes(c.who)), `เฉพาะตำแหน่งที่ตั้งไว้ ${l.map(c => c.who)}`); h.aud.open = null; }
  // เมืองที่รู้วิชาพื้นฐานครบแล้ว นายช่างต้องขอสิ่งก่อสร้างที่วิชาถัดไปใช้ (ตลาด) และไม่มีใครเสนอโรงกระสุนตอนเทคยังไม่ถึง
  { const co = st.countries.hero, seat = st.settlements.find(t => t.prov === co.capital && t.seat), keep = [structuredClone(seat.b), co.know, co.stock, co.manpower]; seat.b = { sawmill: 1, quarry: 1, smithy: 1 }; co.know = { forestry: true, masonry: true, tools: true, rig: true }; co.stock = { wood: 900, stone: 900 }; co.manpower = 900; co.tech.land = 2;
    h.event = null; h.aud.at = -1e9; const l = audience(st, h) || [], n = l.find(c => c.id === 'a_need'); assert(n && /ตลาด/.test(n.why) && !l.some(c => c.id === 'a_arsenal'), l.map(c => c.id).join()); assert.equal(hear(st, h, 'a_need'), 'a_need'); choose(h, 0, st.day, st, g);
    assert(st.queue.some(q => q.kind === 'build' && q.building === 'market' && q.by === 'hero'), 'สั่งสร้างตลาด'); st.queue = st.queue.filter(q => q.building !== 'market'); h.event = null; h.aud.open = null; [seat.b, co.know, co.stock, co.manpower] = keep; }
  // ตลาดขายไม้กับหินส่วนที่เกิน SELL.keep เป็นเงินทุกเดือน ไม่มีตลาดไม่ขาย; เมืองขึ้นขอเป็นประเทศราชได้โดยยังขึ้นกับเจ้าเหนือหัว
  { const { SELL, purse } = await import('./hero.js'), co = st.countries.hero, seat = st.settlements.find(t => t.prov === co.capital && t.seat), g2 = structuredClone(h), s2 = structuredClone(st), c2 = s2.countries.hero, t2 = s2.settlements.find(t => t.id === seat.id); g2.event = null; delete g2.town.punish;
    c2.stock = { wood: SELL.keep + 100, stone: SELL.keep + 20 }; delete t2.b.market; let m0 = g2.money; townMonth(s2, g, g2); assert(c2.stock.wood >= SELL.keep + 100, 'ไม่มีตลาดไม่ขาย');
    { const { keepOf } = await import('./hero.js'), { TREE } = await import('./sim.js'), wise = { tech: { land: 3 }, know: Object.fromEntries(TREE.era.after.map(a => [a, true])) }; assert.deepEqual([keepOf(wise, 'wood'), keepOf(wise, 'stone')], [300, 200], 'ตลาดไม่ขายของที่ต้องใช้ขึ้นยุค'); }
    t2.b.market = 1; c2.stock = { wood: SELL.keep + 100, stone: SELL.keep + 20 }; purse(s2, g2); m0 = g2.money; townMonth(s2, g, g2); purse(s2, g2); assert(c2.stock.wood < SELL.keep + 100 && g2.money > m0 && h.log.length, `ขายของ ${m0} > ${g2.money}`);
    g2.town.stage = 'town'; c2.overlord = 'ayutthaya'; g2.money = 0; assert(!crown(s2, g, g2, 'self').ok && !crown(s2, g, g2, 'raj').ok, 'เมืองขึ้นไม่มีของกำนัลยังไม่ได้'); grown(s2, g2); g2.money = TOWN.rajGift; assert(/ส่งส่วย/.test(crown(s2, g, g2, 'raj').reason), 'ยังไม่เคยส่งส่วยครบรอบ'); c2.paid = 1; c2.called = 1; assert(/ช่วยศึก/.test(crown(s2, g, g2, 'raj').reason), 'ถูกเรียกแล้วไม่ช่วย'); c2.helped = 1; const r = crown(s2, g, g2, 'raj'); assert(r.ok && g2.town.stage === 'realm' && c2.overlord === 'ayutthaya' && g2.money === 0 && !g2.town.punish, r.reason); }
  // นิสัยข้าราชการ: ทะเยอทะยานถูกเมินเสียใจ 1.5 เท่า · เจียมตัวไม่ลาออก · ใจถึง devoted เรื่องของเขาไม่กินคำสั่ง
  { const A = h.aud; A.mood = { general: 'proud', mason: 'meek' }; A.loyal = { general: 60, mason: 20 }; A.open = [{ id: 'a_saw', who: 'mason' }, { id: 'a_general', who: 'general' }]; A.snubs = {}; adjourn(st, h);
    assert(A.loyal.general === 60 - AU.snub * MOOD.proud.snub && h.town.posts.includes('mason') && A.mood.mason === 'meek', `${A.loyal.general}`);
    A.loyal.mason = AU.devoted; A.open = [{ id: 'a_saw', who: 'mason', why: 'x' }]; A.left = 2; h.event = null; assert(hear(st, h, 'a_saw') && A.left === 2, 'คนที่ภักดีมากไม่กินคำสั่ง'); h.event = null; A.open = null; }
  assert(appoint(st, h, 'clerk').ok && h.town.posts.length === 2, 'ปลดได้'); assert(/หัวเมือง.*คนทั้งหมด.*ข้าราชการ/.test(crown(st, g, h, 'self').reason)); { const back = grown(st, h); assert(/ทัพปราบ/.test(crown(st, g, h, 'self').reason)); h.town.won = true; assert(crown(st, g, h, 'self').ok && !h.town.punish && !st.countries.hero.rank); back(); } const c = { ok: h.town.stage === 'realm' }; assert(c.ok && h.town.stage === 'realm' && postCap(h) === POSTS.realm); assert(!crown(st, g, h, 'self').ok);
  // อาณาจักร: จตุสดมภ์ (ชื่อตำแหน่งเปลี่ยน มีกรมวัง) · เมืองขึ้นที่บาดหมางถูกกรมวังนำมาเสนอ เมินครบ VASSAL.snubs ครั้งเขาเลิกขึ้น
  { assert(/กรมนา/.test(postName(h, 'granary')) && appoint(st, h, 'wang').ok); const k = Object.keys(st.countries).find(k => k !== 'hero' && k !== 'ayutthaya' && !st.countries[k].overlord); st.countries[k].overlord = 'hero'; SIM.like(st, k, 'hero', -40 - SIM.opinion(st, k, 'hero'));
    assert.deepEqual(vassals(st), [k]); const A = h.aud; for (let i = 0; i < VASSAL.snubs; i++) { h.event = null; A.at = -1e9; A.open = null; const l = audience(st, h) || []; assert(l.some(c => c.id === 'a_vassal' && c.who === 'wang'), `กรมวังนำเรื่องเมืองขึ้นมา ${l.map(c => c.id)}`); adjourn(st, h); }
    assert(!vassals(st).length && /เลิกส่งส่วย/.test(h.log.map(l => l.text).join()), 'เมินครบแล้วเมืองขึ้นแข็งเมือง'); }
  // อาณาจักรที่ทหารน้อยกว่า 1 ใน 20 ของพลเมือง นายกองขอเกณฑ์; มีแคว้นอ่อนกว่าเราสี่เท่าและสัมพันธ์ดี กรมวังขอส่งทูตชวนมาขึ้น (ไม่รู้จักกันก็ทำความรู้จักก่อน)
  { const co = st.countries.hero, seat = st.settlements.find(t => t.prov === co.capital && t.seat), open = () => { h.event = null; h.aud.at = -1e9; h.aud.open = null; return audience(st, h) || []; }; if (!h.town.posts.includes('general')) { h.town.posts = ['general', 'wang']; }
    st.wars = st.wars.filter(w => !w.includes('hero')); st.armies = st.armies.filter(a => a.owner !== 'hero'); seat.pop = 4000; co.manpower = 600; h.money = 300; (await import('./hero.js')).purse(st, h); townMonth(st, g, h); h.town.stage = 'realm'; st.wars = st.wars.filter(w => !w.includes('hero'));
    let l = open(); assert(l.some(c => c.id === 'a_levy') && !l.some(c => c.id === 'a_envoy'), `นายกองขอเกณฑ์ ${l.map(c => c.id)}`); assert.equal(hear(st, h, 'a_levy'), 'a_levy'); choose(h, 0, st.day, st, g); assert(st.queue.some(q => q.kind === 'recruit' && q.by === 'hero' && q.men >= 100), 'เกณฑ์จริง'); st.queue = st.queue.filter(q => q.kind !== 'recruit');
    const k = Object.keys(st.countries).find(k => k !== 'hero' && k !== 'ayutthaya' && !st.countries[k].overlord && st.provinces.some((p, i) => p.owner === k && SIM.provIn(g, i))); st.armies = st.armies.filter(a => a.owner !== k); st.armies.push({ id: st.nextId++, owner: 'hero', prov: co.capital, units: { levy: 30000 }, morale: 1 });
    co.known = (co.known || []).filter(x => x !== k); l = open(); let e = l.find(c => c.id === 'a_envoy'); assert(e && /ยังไม่เคยติดต่อ/.test(e.why), `กรมวังขอทำความรู้จัก ${l.map(c => c.id)}`);
    for (const x of Object.keys(st.countries)) if (x !== 'hero') { (co.known ??= []).push(x); SIM.like(st, x, 'hero', x === k ? 100 - SIM.opinion(st, x, 'hero') : -100); } co.treasury = h.money = 200; if (h.purse) h.purse.t = 200; l = open(); e = l.find(c => c.id === 'a_envoy'); assert(e && /น่าจะยอม/.test(e.why), `กรมวังขอชวนมาขึ้น ${e?.why}`); assert.equal(hear(st, h, 'a_envoy'), 'a_envoy'); choose(h, 0, st.day, st, g);
    assert(st.queue.some(q => q.kind === 'mission' && q.by === 'hero' && q.ask === 'vassal' && q.target === k), 'ส่งทูตจริง'); assert(!open().some(c => c.id === 'a_envoy'), 'ทูตยังไม่กลับไม่ขอซ้ำ'); h.event = null; h.aud.open = null; }
  // อาณาจักรโตสองทาง: เจ้าเมืองเล็กติดแดนมาขึ้นกับเรา (เจ้านายเดิมขุ่นเคือง ใจเจ้าเมืองต้องรักษา หมดใจก็พาเมืองกลับ) และส่งคนไปตั้งเมืองลูกในแดนเรา
  { const { FIEF, people } = await import('./hero.js'), co = st.countries.hero, open = () => { h.event = null; h.aud.at = -1e9; h.aud.open = null; return audience(st, h) || []; }; h.town.posts = ['wang']; st.queue = st.queue.filter(q => q.by !== 'hero'); for (const k of Object.keys(st.rel)) if (k.split('|').includes('hero')) st.rel[k] = 0; h.fame = FIEF.fame; h.money = 500; (await import('./hero.js')).purse(st, h); h.town.calm = 60; h.town.starve = false; co.manpower = 900;
    let l = open(); const j = l.find(c => c.id === 'a_join'); assert(j && l.some(c => c.id === 'a_found'), `กรมวังเสนอทั้งสองทาง ${l.map(c => c.id)}`); const n0 = st.provinces.filter(p => p.owner === 'hero').length, p0 = people(st), m0 = h.money; assert.equal(hear(st, h, 'a_join'), 'a_join'); choose(h, 0, st.day, st, g);
    const [fi, f] = Object.entries(h.town.fiefs)[0]; assert(st.provinces.filter(p => p.owner === 'hero').length === n0 + 1 && people(st) > p0 && h.money < m0 && f.loyal === FIEF.loyal0 && SIM.opinion(st, 'hero', f.from) <= -FIEF.anger, 'ได้หัวเมืองและเจ้านายเดิมขุ่นเคือง');
    h.town.calm = 20; for (let m = 0; m < 8; m++) { st.day += 30; townMonth(st, g, h); } h.event = null; assert(h.town.fiefs[fi].loyal < FIEF.low && open().some(c => c.id === 'a_fief'), 'บ้านเมืองวุ่น ใจเจ้าเมืองตก กรมวังมาทูล'); const lo = h.town.fiefs[fi].loyal; adjourn(st, h); assert.equal(h.town.fiefs[fi].loyal, lo - FIEF.snub, 'เมินแล้วใจตกอีก');
    for (let m = 0; m < 12 && h.town.fiefs?.[fi]; m++) { st.day += 30; h.town.calm = 20; townMonth(st, g, h); } assert(!h.town.fiefs[fi] && st.provinces[fi].owner === f.from, 'หมดใจ พาเมืองกลับไปหาเจ้านายเดิม');
    h.event = null; h.town.calm = 60; co.manpower = 900; h.money = 500; l = open(); assert(l.some(c => c.id === 'a_found'), l.map(c => c.id).join()); assert.equal(hear(st, h, 'a_found'), 'a_found'); choose(h, 0, st.day, st, g); const q = st.queue.find(q => q.kind === 'found' && q.by === 'hero'); assert(q && st.provinces[q.prov].owner === 'hero', 'ส่งคนไปตั้งเมืองลูกในแดนเรา'); assert(!open().some(c => c.id === 'a_found'), 'ตั้งทีละเมือง'); h.event = null; h.aud.open = null; }
  // ตั้งเมืองลูกไม่ถามซ้ำจนกว่าเมืองหลวงแน่นขึ้นอีก FIEF.again เท่า และเจ้านายเดิมจำเรื่องเสียเมือง: ครบปีส่งคนมาทวง ปฏิเสธแล้วนัดยกทัพอีกหนึ่งฤดู จ่ายค่าทำขวัญแล้วจบ
  { const { FIEF } = await import('./hero.js'), co = st.countries.hero, seat = st.settlements.find(t => t.prov === co.capital && t.seat), open = () => { h.event = null; h.aud.at = -1e9; h.aud.open = null; return audience(st, h) || []; };
    st.queue = st.queue.filter(q => q.by !== 'hero'); co.manpower = 900; h.money = 5000; h.town.calm = 60; assert(!open().some(c => c.id === 'a_found'), 'เพิ่งถามไป เมืองยังไม่แน่นขึ้น'); seat.pop *= FIEF.again + .05; assert(open().some(c => c.id === 'a_found'), 'แน่นขึ้นจริงจึงเสนออีก'); seat.pop /= FIEF.again + .05;
    for (const k of Object.keys(st.rel)) if (k.split('|').includes('hero')) st.rel[k] = 0; h.fame = Math.max(h.fame, FIEF.fame); h.town.starve = false; (await import('./hero.js')).purse(st, h); st.wars = st.wars.filter(w => !w.includes('hero')); assert(open().some(c => c.id === 'a_join'), open().map(c => c.id + ':' + c.why).join(' | ')); assert.equal(hear(st, h, 'a_join'), 'a_join'); choose(h, 0, st.day, st, g); const [fi, f] = Object.entries(h.town.fiefs)[0]; SIM.like(st, 'hero', f.from, 60); assert(!open().some(c => c.id === 'a_claim'), 'ยังไม่ครบปี');
    for (let m = 0; m < 15; m++) { st.day += 30; h.town.calm = 60; h.event = null; townMonth(st, g, h); } assert(SIM.opinion(st, f.from, 'hero') <= FIEF.watch / 2, `ผ่านไปปีหนึ่งยังเคือง ${SIM.opinion(st, f.from, 'hero')}`); assert(open().some(c => c.id === 'a_claim'), 'ครบปีมาทวง');
    assert.equal(hear(st, h, 'a_claim'), 'a_claim'); choose(h, 2, st.day, st, g); assert(h.town.fiefs[fi].war > st.day, 'ปฏิเสธ: นัดยกทัพ'); delete h.town.fiefs[fi].war; open(); assert.equal(hear(st, h, 'a_claim'), 'a_claim'); const m0 = h.money; choose(h, 0, st.day, st, g);
    assert(h.town.fiefs[fi].paid && h.money < m0 && !open().some(c => c.id === 'a_claim'), 'จ่ายค่าทำขวัญแล้วจบ'); h.event = null; h.aud.open = null; console.log('claim ok'); }
  // ความสงบ: เรื่องในเรือนหรือชาวบ้านที่ถูกเมินลดความสงบ AUD.calmSmall เรื่องของข้าราชการลด AUD.calm และเดือนที่ไม่มีศึกไม่อดความสงบฟื้น CARE.mend จนถึงค่าตั้งต้น
  { const { CARE } = await import('./hero.js'); h.event = null; h.aud.at = -1e9; h.aud.open = null; h.town.calm = 50; const l = audience(st, h) || []; assert(l.length); const want = l.reduce((n, c) => n + (['ai', 'kin', 'folk'].includes(c.who) ? AU.calmSmall : AU.calm), 0); adjourn(st, h); assert.equal(h.town.calm, 50 - want, 'เมินเรื่องเล็กเสียน้อยกว่า');
    st.wars = st.wars.filter(w => !w.includes('hero')); h.town.calm = 40; h.town.rice = 12; h.event = null; townMonth(st, g, h); assert(h.town.calm > 40 || h.town.starve, `เดือนสงบความสงบฟื้น ${h.town.calm}`); h.event = null; h.aud.open = null; }
  assert(!found(st, g, h, 'self').ok); const old = { town: { live: true } }; assert(!camp(old), 'เซฟเก่าเป็นเมือง'); console.log('camp ok'); }

// ทีละเรื่อง: เรื่องใหม่ไม่ทับเรื่องที่เปิดอยู่ ต่อคิวใน h.wait และขึ้นเมื่อเรื่องแรกถูกตอบ ไม่มีเรื่องไหนหาย
{ const { ask, raise } = await import('./hero.js'); const h = newHero('คิว', 0, 7); h.event = 'home_rite'; assert(!ask(h, 'tribute') && !ask(h, 'tribute') && !ask(h, 'parley'));
  assert.equal(h.event, 'home_rite'); assert.deepEqual(h.wait, ['tribute', 'parley']); assert.equal(raise({ day: 0, countries: {}, settlements: [], provinces: [], armies: [], wars: [] }, h, 'calling'), null, 'AI เปิดเรื่องทับไม่ได้');
  const r = choose(h, EVENTS.home_rite.choices.findIndex(c => !c.need?.(h)), 0); assert(r.ok); assert.equal(h.event, 'tribute'); assert.deepEqual(JSON.parse(JSON.stringify(h)).wait, ['parley']); console.log('queue ok'); }

{ // ทางอิสระ: กรุงศรียกมาทัพเดียว คนตายไม่มีมาแทน. เตรียมปืนกับกระสุนมาก็ชนะ มีแต่หอกก็แพ้ และปุ่มเกณฑ์ให้อาวุธดีที่สุดที่มีกระสุน
  const { armsOf } = await import('./hero.js');
  const fight = (tech, ammo, other, foe = 'ayutthaya') => { const st = newGame(geo, w.factions, { seed: 1, player: null }), h = newHero('กล้า', 0, 1); planTown(st, geo, h, 'self', 101.9, 15.9); st.day = h.town.due; const g = buildGeo([...w.sites, townSite(h)], landRaster(LAND)); settle(st, geo, g, w.factions, h); st.hero = h;
    const co = st.countries.hero, cap = co.capital; st.settlements.find(t => t.prov === cap && t.seat).pop = 650; Object.assign(h.town, { stage: "town", ladder: true }); co.rank = "town"; h.town.known = h.town.asked = true; Object.assign(co, { treasury: 300, stock: { wood: 100, stone: 100, ammo } }); co.tech.land = tech; st.provinces[cap].fort = 1; const unit = armsOf(st, 300);
    st.armies = st.armies.filter(a => a.owner !== 'hero'); st.armies.push({ id: st.nextId++, owner: 'hero', prov: cap, units: { [unit]: 300 }, morale: 1, path: null, km: 0, manual: 1e9 }); if (foe === 'ayutthaya') h.town.punish = st.day; else { h.town.known = false; townMonth(st, g, h); h.event = null; st.wars.push([foe, 'hero', st.day]); } if (other) st.wars.push(['ayutthaya', other, st.day, st.day + 9999]); let most = 0;
    for (let d = 0; d < 600 && h.town.live && !h.town.won; d++) { step(st, g); most = Math.max(most, st.armies.reduce((n, a) => n + (a.owner === foe && a.prov === cap ? armyMen(a) : 0), 0)); if (st.day % 30 === 0) { h.event = null; townMonth(st, g, h); } } assert(most > 100 && most <= 500, `ทัพปราบ ${most}`); return [unit, foe === 'ayutthaya' ? !!h.town.won : h.town.live && !atWar(st, 'hero', foe)]; };
  { const st = mk(), h = newHero('x', 0, 1); st.countries.hero = { name: 'x' }; assert.match(EVENTS.a_envoy.choices[0].e({ ...st, countries: {}, settlements: [] }, geo, { ...h, town: { live: false } })[0], /ยังทำเรื่องนี้ไม่ได้/, 'เรื่องที่เงื่อนไขหายไปแล้วต้องไม่ค้าง'); }
  assert.deepEqual([fight(3, 100), fight(3, 0), fight(2, 0)], [['musket', true], ['levy', false], ['levy', false]]); assert.deepEqual(fight(3, 100, 'lanna'), ['musket', true], 'กรุงศรีติดศึกอื่นอยู่ก็ยังส่งมาแค่ทัพปราบ'); assert.deepEqual(fight(3, 100, null, 'ava'), ['musket', true], 'พม่ามาตีเมืองเราก็มาเป็นทัพจำกัด'); console.log('  ทัพปราบ: ปืนมีกระสุนชนะ หอกแพ้');
}

{ // เสียงลือ: คนต้องเห็นก่อน ข่าวเดินตามระยะทาง เห็นซ้ำแล้วชิน เรื่องมาจากใจคนจริง และ AI ขยับได้ไม่เกินขอบ
  const SIM = await import('./sim.js'), { eraWorld } = await import('./era.js'), W = await import('./world.js'), A = await import('./awe.js'), { tales, tell, talePrompt } = await import('./hero.js'), { trekDay, place } = await import('./trek.js');
  const { sites, factions } = eraWorld(W.SEED, 1657), R = SIM.landRaster(W.LAND), g0 = SIM.buildGeo(sites, R), st = SIM.newGame(g0, factions, { seed: 2, player: null }), h = newHero('กล้า', 0, 4); planTown(st, g0, h, 'self', 101.6, 15.6, 'บ้านลือ'); st.day = h.town.due; const g = SIM.buildGeo([...sites, townSite(h)], R); assert(settle(st, g0, g, factions, h).ok); st.hero = h; st.player = 'hero'; h.event = null; place(st, g, h);
  h.kit = ['tablet']; A.aweDay(st, g, h); assert(!h.awe.tales.length && !tales(st, g, h).length, 'ของธรรมดาไม่มีใครเล่า');
  h.kit = ['suit']; h.charge = 100; A.aweDay(st, g, h); const cap = g.seats[st.countries.hero.capital], ay = g.seats[st.countries.ayutthaya.capital]; assert(A.feelAt(h, cap).fear >= 15 && !A.feelAt(h, ay).fear, 'บ้านเรารู้ก่อน กรุงศรียังไม่รู้');
  h.beat = -1e9; const first = tales(st, g, h).map(c => c.id); assert(first.includes('w_panic') && !first.includes('w_king')); assert.match(talePrompt(h, st, tales(st, g, h)), /ชุดเกราะ/);
  for (let d = 0; d < 8; d++) { st.day++; A.aweDay(st, g, h); } assert(A.feelAt(h, ay).fear > 5 && A.feelAt(h, ay).fear < A.feelAt(h, cap).fear, 'ข่าวถึงกรุงศรีและจางลง');
  const f0 = A.feelAt(h, cap).faith, t = tell(st, g, h, { pick: 'w_kneel', name: 'x'.repeat(99), rumor: 5, lean: 99, text: 'ฉาก' }); assert(t.text === 'ฉาก' && h.event === 'w_kneel' && h.awe.name.length === 40 && A.feelAt(h, cap).faith === f0 + 12, 'ตัดคำตอบ AI ให้อยู่ในกติกา'); assert(!tell(st, g, h, null), 'ไม่เปิดเรื่องทับ');
  const co = st.countries.hero, m = co.manpower; assert(choose(h, 2, st.day, st, g).ok && co.manpower > m); h.event = null; h.beat = -1e9; assert(!tales(st, g, h).some(c => c.id === 'w_kneel'), 'ไม่มีใครเห็นอะไรใหม่ก็ไม่มาซ้ำ');
  const a = { owner: 'ayutthaya', units: { musket: 1000 }, morale: 1 }, b = structuredClone(a); assert.equal(A.panic(h, a), 100); assert.equal(A.panic(h, a), 0); assert(A.panic(h, b) < 100 && b.morale > a.morale, 'แคว้นที่เคยเห็นแล้วตกใจน้อยลง');
  h.beat = -1e9; h.awe.tales.push({ day: st.day, id: cap.id, name: cap.name, item: 'suit', how: 'battle', s: 20 });
  for (const id of ['w_panic', 'w_kneel', 'w_monk', 'w_king', 'w_farang', 'w_deserter']) for (const k of [0, 1, 2]) { if (!EVENTS[id].choices[k]) continue; const s = structuredClone(st), x = structuredClone(h); s.hero = x; tales(s, g, x); x.charge = 100; x.event = id; const r = choose(x, k, s.day, s, g); assert(r.ok, id + k); assert.deepEqual(SIM.invariants(s, g), []); }
  // ศึกจริง: ทัพที่ไม่เคยเห็นขวัญหายและทิ้งทัพในวันแรก
  { const s = structuredClone(st), x = structuredClone(h), cap = s.countries.hero.capital, foe = { id: s.nextId++, owner: 'ayutthaya', prov: cap, units: { musket: 900 }, morale: 1, path: null, km: 0 }; s.hero = x; x.charge = 100; x.event = null; x.awe.know = {}; s.wars.push(['ayutthaya', 'hero']); s.armies.push(foe, { id: s.nextId++, owner: 'hero', prov: cap, units: { musket: 600 }, morale: 1, path: null, km: 0 }); const was = x.awe.fled; SIM.step(s, g); assert(foe.awed && x.awe.fled === was + 90 && x.fright.n === 90 && x.awe.tales.at(-1).how === 'defend', JSON.stringify(x.fright)); assert.match(EVENTS.w_deserter.text(x), /คนเดินมา/); }
  // คนย้ายเพราะศรัทธา จำนวนรวมไม่เปลี่ยน
  { const s = structuredClone(st), x = structuredClone(h), sum = () => s.settlements.reduce((n, t) => n + t.pop, 0), p = sum(), own = () => s.settlements.find(t => t.prov === s.countries.hero.capital && t.seat).pop, o = own(); for (const [i] of g.adj[s.countries.hero.capital]) A.sway(x, g.seats[i], -100, 60); while (s.day % 30) s.day++; assert.match(A.aweDay(s, g, x), /ผู้ศรัทธา/); assert(own() > o && Math.abs(sum() - p) < 1e-6, 'คนไม่เกิดจากอากาศ'); }
  while (st.day % 30) st.day++; for (let i = 0; i < 40; i++) { h.kit = ['tablet']; st.day += 30; A.aweDay(st, g, h); } assert(!Object.keys(h.awe.feel).length, 'ไม่มีอะไรใหม่ คนก็ลืม'); console.log('awe ok');
}

{ // ตั้งในแดนฝ่ายอื่น: โลกไม่พัง กรุงศรีไม่ทวง เจ้าของที่มาถามเมื่อเลิกเป็นค่าย
  const SIM = await import('./sim.js'), { eraWorld } = await import('./era.js'), W = await import('./world.js'), { abroad, irkOf, IRK } = await import('./hero.js'), { sites, factions } = eraWorld(W.SEED, 1657), R = SIM.landRaster(W.LAND), g0 = SIM.buildGeo(sites, R);
  for (const [lon, lat, own] of [[96.2, 21.4, 'ava'], [96.1, 21.9, 'ava'], [105.8, 20.7, 'trinh'], [139.4, 36, 'japan']]) {
    const st = SIM.newGame(g0, factions, { seed: 3, player: null }), h = newHero('กล้า', 0, 4), n = st.provinces.filter(p => p.owner === own).length, r = planTown(st, g0, h, 'self', lon, lat, 'แดนไกล'); assert(r.ok, r.reason); assert.equal(h.town.host, own); st.day = h.town.due;
    const g = SIM.buildGeo([...sites, townSite(h)], R); assert(settle(st, g0, g, factions, h).ok); assert.deepEqual(SIM.invariants(st, g), []); assert(abroad(st, h) === own && st.provinces.filter(p => p.owner === own).length >= n - 1 && st.countries[own] && g.cell.some(c => c === g.index.hero), own);
    st.hero = h; h.town.stage = st.countries.hero.rank = 'village'; st.settlements.find(t => t.prov === h.prov && t.seat).pop = 200; let asked = false; for (let d = 0; d < 300 && !asked; d++) { SIM.step(st, g); if (st.day % 30 === 0) { h.event = null; townMonth(st, g, h); assert.notEqual(h.event, 'tribute'); } asked = st.envoy?.by; } assert.equal(asked, own); }
  // ระยะเคือง: ใกล้เมืองหลวง > ใกล้เมืองอื่น > ป่าไกล และหมู่บ้านในป่าไกลไม่มีใครมาถามจนกว่าจะเป็นเมือง
  const st = SIM.newGame(g0, factions, { seed: 3, player: null }), ava = g0.seats[st.countries.ava.capital], at = (own, lo, hi) => { for (let x = 92.5; x < 101; x += .3) for (let y = 11; y < 27; y += .3) { const i = g0.provAt(x, y), n = i >= 0 && st.provinces[i].owner === own && irkOf(st, g0, own, { lon: x, lat: y }); if (n === lo && !townBlock(st, g0, newHero('x', 0, 1), 'self', x, y)) return [x, y]; } };
  assert.equal(irkOf(st, g0, 'ava', { lon: ava.lon + .5, lat: ava.lat }), IRK.court[1]); assert(at('ava', IRK.town[1])); const spot = at('ava', IRK.wild), h = newHero('กล้า', 0, 4); assert(spot); assert(planTown(st, g0, h, 'self', ...spot, 'ป่าไกล').ok); st.day = h.town.due;
  const g = SIM.buildGeo([...sites, townSite(h)], R); assert(settle(st, g0, g, factions, h).ok); st.hero = h; const co = st.countries.hero; assert.equal(co.remote, 'ava'); h.town.stage = co.rank = 'village'; const run = n => { for (let d = 0; d < n; d++) SIM.step(st, g); };
  run(240); assert.notEqual(st.envoy?.by, 'ava'); h.town.stage = co.rank = 'town'; let asked = false; for (let d = 0; d < 300 && !asked; d++) { SIM.step(st, g); asked = !!st.envoy; } assert(asked, 'เป็นเมืองแล้วต้องมีคนมาถาม');
  console.log('abroad ok');
{ // กรุงศรีใช้ระยะเคืองเดียวกับทุกอาณาจักร และค่ายที่เกมวางให้ตอนเริ่มไม่โดนเต็ม
  const { TOWN } = await import('./hero.js'), C = await import('./culture.js');
  const st = SIM.newGame(g0, factions, { seed: 3, player: null }), cap = g0.seats[st.countries.ayutthaya.capital]; assert.equal(irkOf(st, g0, TOWN.lord, { lon: cap.lon + .4, lat: cap.lat }), IRK.court[1]);
  let near; for (let x = -1.2; x < 1.2 && !near; x += .2) for (let y = .4; y < 1.2; y += .2) if (!townBlock(st, g0, newHero('x', 0, 1), 'self', cap.lon + x, cap.lat + y)) { near = [cap.lon + x, cap.lat + y]; break; }
  const go = given => { const s = SIM.newGame(g0, factions, { seed: 3, player: null }), h = newHero('กล้า', 0, 4); assert(planTown(s, g0, h, 'self', ...near, 'ใกล้กรุง').ok); h.town.given = given; s.day = h.town.due; const g = SIM.buildGeo([...sites, townSite(h)], R); assert(settle(s, g0, g, factions, h).ok); s.hero = h; return [s, g, h]; };
  assert.equal(SIM.opinion(go(false)[0], 'hero', 'ayutthaya'), IRK.court[1]); assert.equal(SIM.opinion(go(true)[0], 'hero', 'ayutthaya'), IRK.given); console.log('irk ok');
  // วัฒนธรรมของเมืองเราได้จากคนที่อยู่จริง: คนกรุงศรีเกินครึ่ง = ครึ่งค่า แล้วกลายเป็นชาวเมืองใหม่ช้า ๆ เรียนจากครูช่างได้เต็มค่า
  const [s, g, h] = go(true), co = s.countries.hero, seat = s.settlements.find(t => t.prov === co.capital && t.seat); seat.pop = 400; co.treasury = 500; co.auto = false; const run = n => { for (let i = 0; i < n; i++) SIM.step(s, g); };
  run(30); assert.equal(co.cul, 'siam'); assert.equal(co.culw, .5); assert(Math.abs(Object.values(seat.from).reduce((a, b) => a + b, 0) - seat.pop) < 2); assert.equal(+C.bonus(co, 'shock').toFixed(3), .075);
  assert.match(SIM.studyBlock(s, 'hero', 'nat_lanna'), /ครูช่าง/); (co.allies ??= []).push('lanna'); (s.countries.lanna.allies ??= []).push('hero'); Object.assign(co.stock, { wood: 500, stone: 500 });
  assert(SIM.command(s, g, { type: 'study', by: 'hero', id: 'nat_lanna' }).ok); run(150); assert.equal(co.cul, 'lanna'); assert.equal(co.culw, 1); assert.equal(SIM.studyBlock(s, 'hero', 'nat_lanna'), 'ใช้อยู่แล้ว'); assert(SIM.factionBook(s).some(f => /กำแพงเวียง/.test(f.name)));
  delete co.nat; seat.from = { siam: seat.pop * .4, new: seat.pop * .6 }; run(30); assert.equal(co.cul, 'new'); assert(co.odd); assert.equal(co.culw, 1); assert(SIM.studyDays(co, 'tools') < 90); run(30); assert.deepEqual(SIM.invariants(s, g), []);
  // ยึดเมืองคนล้านนา: ความสงบลดครั้งเดียว แล้วมีเรื่องให้เลือก รักษาธรรมเนียมแล้วได้คืน
  const i = s.countries.lanna.capital, before = h.town.calm = 60; s.provinces[i].owner = s.provinces[i].controller = 'hero'; SIM.step(s, g); s.settlements.filter(t => t.prov === i).forEach(t => t.from = { lanna: t.pop }); townMonth(s, g, h); assert.equal(typeof h.town.rites.lanna, 'string'); assert(h.town.calm < before); const low = h.town.calm;
  h.event = 's_rite'; h.money = co.treasury = 200; choose(h, 0, s.day, s, g); assert.equal(h.town.rites.lanna, 'keep'); assert(h.town.calm > low); townMonth(s, g, h); assert.equal(h.town.rites.lanna, 'keep');
  // แคว้นอื่นถือของตัวเองเต็มค่า และเสียงลือแรงต่างกันตามคน
  assert.equal(SIM.meOf(s.countries.dutch, 'trade'), 1.15); const { sway, feelAt } = await import('./awe.js'), H = newHero('x', 0, 1), at = id => g.seats[s.countries[id].capital]; sway(H, at('khmer'), 10, 10); sway(H, at('dutch'), 10, 10); assert(feelAt(H, at('khmer')).faith > 3 * feelAt(H, at('dutch')).faith); assert(SIM.opinion(s, 'hero', 'khmer') < 0); console.log('culture ok'); }
}

// แผ่นดินกรุงศรี 2200, ต้นแบบชิ้นแรก: ตัวละครผู้เล่นคนเดียว (สามัญชนจากอนาคต) อยู่บนโลกของ sim.js
// pure: ไม่มี DOM ไม่แตะ state ของ sim เลย ตัวละครเก็บใน sim.hero (JSON ล้วน) และมี RNG ของตัวเอง
// โลก (รบ ล้อมเมือง ทัพเรือ) จึงเดินเหมือนเดิมทุกประการไม่ว่าผู้เล่นจะทำอะไร
// ตัวละครแตะโลกทางเดียว: ตั้งเมืองของตัวเอง (ครึ่งล่างของไฟล์) ซึ่งทำให้เกิดฝ่ายใหม่ id 'hero' ที่ใช้ระบบรบ ล้อมเมือง และคำสั่งเดิมทั้งหมด
import { migrate, removeRealm, addRealm, command, route, edge, like, opinion, atWar, armyMen, allies, RULES, landOf, monsoon, might, TREE, studyBlock, studyMats, BUILDINGS, gunMen, canArm, gearDays, armedAll, spareArms, fuelUse, fuelOf, missionScore, provIn, PRICE, UNIT_TYPES, FUTURE, homePort, dist, lacks as lacks0 } from './sim.js';
import { mul, plus, power, realmMe, nature, ITEMS, BASE } from './persona.js';
import { RK, roleOf } from './arms.js'; import { CULT, CULTURES, peopleOf, bonus, natName, cultureBrief, mainOf } from './culture.js'; import { AWE, aweOf, aweBrief, taleText, feelAt, sway, dread } from './awe.js';

export const MONTH = 30, ACTS = 2, LIVING = 4, TRADE_CAP = 500, RICE = 40;
// need = ชื่อเสียงขั้นต่ำที่จะเข้าหาได้
export const PEOPLE = {
  chan: { name: 'ยายจัน', role: 'แม่ค้าตลาดน้ำ', need: 0 },
  monk: { name: 'พระอาจารย์พรหม', role: 'พระเถระผู้ใหญ่', need: 5 },
  voc: { name: 'นายห้างฮอลันดา', role: 'หัวหน้าสถานีการค้า VOC', need: 10 },
  phet: { name: 'ออกพระเพทราชา', role: 'กรมช้าง', need: 20 },
  lek: { name: 'ขุนเหล็ก', role: 'แม่ทัพคนสนิท (ต่อมาคือโกษาเหล็ก)', need: 25 },
  narai: { name: 'สมเด็จพระนารายณ์', role: 'พระเจ้าแผ่นดิน', need: 60 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function rnd(h) { // mulberry32, state ใน h.rng
  let t = h.rng = h.rng + 0x6D2B79F5 | 0;
  t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
export const int = (h, a, b) => a + Math.floor(rnd(h) * (b - a + 1));

export function newHero(name, prov, seed = 2200) {
  return { name: String(name || 'กล้า').slice(0, 30), prov, rng: seed | 0, money: 10, fame: 0, rel: { chan: 10, monk: 0, voc: 0, phet: 0, lek: 0, narai: 0 }, folk: 0, rice: 0, town: null, rank: 0, patron: null, men: 0, post: null, camp: null, acts: ACTS, event: null, done: [], log: [] };
}
// ทางเดียวที่ค่าของตัวละครเปลี่ยน: e = { money, fame, rel: {id: n} } คืนข้อความสรุปสิ่งที่เปลี่ยน
export function apply(h, e = {}) {
  // นิสัยและความถนัดของตัวเอกคูณเฉพาะสิ่งที่ได้มา (persona.js) ของที่เสียยังเสียเท่าเดิม
  const out = [], sign = n => (n > 0 ? '+' : '') + n, gain = (n, k) => n > 0 && h.me ? Math.max(1, Math.round(n * mul(h, k))) : n;
  e = { ...e }; if (e.fame) e.fame = gain(e.fame, 'fame'); if (e.folk) e.folk = gain(e.folk, 'folk'); if (e.rel) e.rel = Object.fromEntries(Object.entries(e.rel).map(([k, n]) => [k, gain(n, 'rel')]));
  if (e.money) { h.money = Math.max(0, h.money + e.money); out.push(`เงิน ${sign(e.money)}`); }
  if (e.fame) { h.fame = clamp(h.fame + e.fame, 0, 9999); out.push(`ชื่อเสียง ${sign(e.fame)}`); }
  if (e.men) { h.men = clamp((h.men || 0) + e.men, 0, RANKS[h.rank || 0].men); out.push(`ไพร่ในสังกัด ${sign(e.men)}`); }
  if (e.folk) { h.folk = Math.max(0, (h.folk || 0) + e.folk); out.push(`ครัวเรือน ${sign(e.folk)}`); }
  if (e.warm) { h.warm = clamp((h.warm || 0) + e.warm, -100, 100); out.push(`ความกลมเกลียว ${sign(e.warm)}`); }
  if (e.guard) { h.guards = Math.max(0, (h.guards || 0) + e.guard); out.push(`คนคุ้มกัน ${sign(e.guard)}`); }
  if (e.hp) { h.hp = clamp((h.hp ?? 100) + e.hp, 1, 100); out.push(`สุขภาพ ${sign(e.hp)}`); }
  if (e.charge) { h.charge = clamp((h.charge ?? 100) + e.charge, 0, 100); out.push(`แบต ${sign(e.charge)}`); }
  if (e.merit) { h.merit = (h.merit || 0) + e.merit; out.push(`บุญบารมี ${sign(e.merit)}`); }
  if (e.rice) { h.rice = Math.max(0, (h.rice || 0) + e.rice); out.push(`ข้าว ${sign(e.rice)} เดือน`); }
  for (const [k, n] of Object.entries(e.rel || {})) if (PEOPLE[k] && n) { h.rel[k] = clamp((h.rel[k] || 0) + n, -100, 100); out.push(`${PEOPLE[k].name} ${sign(n)}`); }
  return out.join(' · ');
}
export const note = (h, day, text) => { h.log.push({ day, text }); if (h.log.length > 40) h.log.shift(); return text; };

// การกระทำรายเดือน: run คืน [ข้อความ, ผล] · can คืนเหตุผลที่ทำไม่ได้ (หรือ undefined)
// ---------- อุปกรณ์จากอนาคตและสหาย AI (บทนักเดินทางข้ามเวลา) ----------
// ตัวละครพกของมาสี่ชิ้น ใช้แบตชิ้นละ KIT.use ต่อครั้ง แผงโซลาร์ชาร์จเดือนละ KIT.solar ใช้แล้วมีโอกาสพังถาวร KIT.wear
// สหาย AI (h.ai) อยู่ในแท็บเล็ต: บอกโอกาสสำเร็จของทางเลือกเสมอ อยู่กับเราตลอด ไม่มีค่าความไว้ใจ (ผู้ใช้สั่ง 28 ธ.ค.)
// ทางโหดร้าย (choice.harsh หรือการกระทำ HARSH) ทำให้ความสงบของเมืองลด KIT.harsh
export const KIT = { sell: [18, 32], use: 20, solar: 8, wear: .04, harsh: -3, techCap: 7, techWarp: 5,
  items: Object.fromEntries(Object.entries(ITEMS).map(([k, I]) => [k, I.name])) };
// ของที่เขาพกมาแต่แรก (h.pack ตอนสร้างตัวละคร เซฟเก่า = สี่ชิ้นเดิม) หาอะไหล่หรือซ่อมได้เฉพาะของเหล่านี้ ของที่ใช้แล้วหมดไม่กลับมา
export const lostKit = h => (h.pack || BASE).filter(k => !gearUp(h).kit.includes(k) && !ITEMS[k]?.once);
export const batt = h => Math.round(KIT.use * mul(h, 'batt')), living = h => Math.max(1, Math.round(LIVING * mul(h, 'eat')));
// เวลาจริง (h.pos มีค่า = เดินบนแผนที่ trek.js): แรงฟื้นทีละ 1 ทุก REST วัน แทนการแจกใหม่ทั้งเดือน · IN_TOWN = งานที่ต้องอยู่ในเมือง
export const REST = 15, IN_TOWN = ['work', 'trade', 'teach', 'rally', 'rice', 'guard'];
const HARSH = ['raid', 'rival'];
export const gearUp = h => { h.kit ??= BASE.slice(); h.charge ??= 100; h.ai ??= { name: 'ไอริส' }; return h; };
export const kitNeed = (h, item) => !h.kit?.includes(item) ? (h.pack && !h.pack.includes(item) ? `ไม่ได้พก${KIT.items[item]}มา` : `${KIT.items[item]}พังไปแล้ว`) : h.charge < batt(h) ? `แบตไม่พอ (${h.charge}%)` : null;
const useKit = (h, item, day) => { h.charge -= batt(h); if (rnd(h) < KIT.wear) { h.kit = h.kit.filter(x => x !== item); note(h, day, `${KIT.items[item]}พังถาวร ไม่มีอะไหล่ในยุคนี้`); } };
export const kitChoice = (item, label, odds, win, lose) => ({ label: `🔋 ${label}`, kit: item, need: h => kitNeed(h, item), odds: [odds, win, lose], run: (st, geo, h) => useKit(h, item, st?.day || 0) });
// เอาตัวรอด: สุขภาพ h.hp 0-100 · อดอยาก (เงินไม่พอกิน) −15 ต่อเดือน · ป่วย SURV.sick (คนจากอนาคตไม่มีภูมิ: รุ่นแรก SURV.sick0) −25 · กินอิ่ม +5
// ต่ำกว่า SURV.patch และมีชุดแพทย์กับแบต: สหาย AI ปฐมพยาบาลให้ +40 · ถึง 0 ตาย (ทายาทรับช่วง)
// สเกล: มีเมืองของตัวเองหรือครองราชย์แล้ว คนในเรือนดูแลเรื่องกินอยู่ ไม่อดอีก และมีหมอหลวง ป่วยน้อยลงครึ่งหนึ่ง เรื่องระดับตัวคนจางไป เหลือเรื่องเมืองและอาณาจักร
export const SURV = { hunger: -15, sick: .03, sick0: .08, ill: -25, fed: 5, patch: 50, heal: 40 };
function survive(h, day, hungry) {
  const big = !!(h.town?.live && h.town.stage !== 'camp' || h.throne), was = h.hp ?? 100; let hp = was;
  if (hungry && !big) hp += SURV.hunger; else hp += SURV.fed;
  if (rnd(h) < (h.gen ? SURV.sick : SURV.sick0) * (big ? .5 : 1) * mul(h, 'ill')) { hp += SURV.ill; note(h, day, 'ล้มป่วยด้วยไข้ของยุคนี้ที่ร่างกายไม่เคยเจอ'); }
  if (hp < SURV.patch && !kitNeed(gearUp(h), 'med')) { useKit(h, 'med', day); hp += SURV.heal; note(h, day, `${h.ai?.name || 'ชุดแพทย์'}ปฐมพยาบาลด้วยชุดแพทย์สนาม (สุขภาพ +${SURV.heal})`); }
  if (hp <= 0 && h.kit?.includes('pills')) { h.kit = h.kit.filter(k => k !== 'pills'); hp = 50; note(h, day, 'ไข้หนักจนเกือบไม่รอด ยาปฏิชีวนะชุดสุดท้ายช่วยชีวิตไว้'); }
  h.hp = Math.max(0, Math.min(100, hp)); return h.hp <= 0;
}
const cruel = h => { if (h.town?.live && h.town.calm != null) h.town.calm = clamp(h.town.calm + KIT.harsh, 0, 100); };
export const ACTIONS = {
  work: { name: '💪 รับจ้างที่ท่าเรือ', hint: 'ได้เงินแน่นอน 3-6', run: h => ['แบกสินค้าขึ้นลงสำเภาทั้งเดือน', { money: int(h, 3, 6) }] },
  // ลงทุนเท่าที่มี (ไม่เกิน TRADE_CAP ต่อเที่ยว): ขาดทุน 20% หรือกำไร 10-30% ตามเอกสารออกแบบ
  trade: { name: '⚖ ค้าขาย', hint: `ลงทุนเท่าที่มี (ไม่เกิน ${TRADE_CAP}) กำไร 10-30% เสี่ยงขาดทุน 20%`, can: h => h.money < 10 && 'ต้องมีทุน 10',
    run: h => { const stake = Math.min(h.money, TRADE_CAP); return rnd(h) < .25 ? ['เรือสินค้าล่าช้า ของเน่าคามือ', { money: -Math.round(stake * .2) }] : ['ซื้อถูกขายแพง อาศัยที่รู้ว่าของอะไรจะขาดตลาด', { money: Math.max(4, Math.round(stake * (.1 + .2 * rnd(h)))) + Math.floor(Math.max(0, h.rel.voc) / 20) }]; } },
  teach: { name: '📖 สอนความรู้', hint: 'เลข การรักษา สุขอนามัย: ได้ชื่อเสียง', run: h => ['เปิดสอนเลขและการรักษาแบบที่คนยุคนี้ไม่เคยเห็น', { fame: int(h, 2, 4), rel: { monk: 2 } }] },
  befriend: { name: '🤝 ผูกมิตร', hint: 'ของกำนัล 3 เงิน คนใหญ่คนโตต้องมีชื่อเสียงถึงก่อน',
    can: (h, who) => !PEOPLE[who] ? 'ไม่รู้จักคนนี้' : h.fame < PEOPLE[who].need ? `ต้องมีชื่อเสียง ${PEOPLE[who].need} จึงเข้าหา${PEOPLE[who].name}ได้` : h.money < 3 && 'ต้องมีเงิน 3 เป็นของกำนัล',
    run: (h, who) => [`นำของกำนัลไปเยี่ยม${PEOPLE[who].name}`, { money: -3, rel: { [who]: int(h, 4, 8) } }] },
};
Object.assign(ACTIONS, {
  // ความรู้จากอนาคตเป็นทรัพยากร: เปิดคลังในแท็บเล็ตสอนช่างของอาณาจักรเรา เทคทัพบก +1 ปีละครั้ง ไม่เกิน KIT.techCap โลกเบี้ยวจากที่เรารู้ทีละ KIT.techWarp
  future: { name: '🔋 เปิดคลังความรู้อนาคต', hint: `ใช้แบต ${KIT.use}% · ยังไม่มีเมือง: ขายความรู้เลี้ยงตัว ${KIT.sell.join('-')} บาท · มีเมืองแล้ว: สอนช่าง เทค +1 ปีละครั้ง (ถึง ${KIT.techCap})`,
    can: (h, arg, st) => { const co = st?.countries[h.throne || (h.town?.live && TOWN.id)]; return kitNeed(gearUp(h), 'tablet') || (!co ? '' : co.tech.land >= KIT.techCap ? `เทคถึง ${KIT.techCap} แล้ว ที่เหลือยุคนี้ทำไม่ได้` : st.day - (h.taught ?? -1e9) < 360 && 'ช่างยังเรียนของเมื่อปีก่อนไม่จบ (ปีละครั้ง)'); },
    run: (h, arg, st, day) => { const co = st?.countries[h.throne || (h.town?.live && TOWN.id)]; if (!co) { useKit(h, 'tablet', day); return ['เปิดแท็บเล็ตหาสูตรสบู่ ปูนตำรา และวิธีซ่อมหางเสือ แล้วขายวิธีทำให้พ่อค้าในตลาด', { money: int(h, ...KIT.sell), fame: 1 }]; } co.tech.land++; h.taught = st.day; useKit(h, 'tablet', day); h.warp = Math.min(100, (h.warp || 0) + KIT.techWarp); return [`${h.ai?.name || 'แท็บเล็ต'}ฉายแบบเขียนให้ช่างหลวงลอกตาม ${co.name}ขึ้นเป็นเทค ${co.tech.land}`, { fame: 10 }]; } },
  // อะไหล่: ของที่พังซ่อมได้เมื่ออาณาจักรของเรามีเหล็กและเทคถึง 5 (ช่างทำชิ้นส่วนแทนได้)
  fix: { name: '🔧 ซ่อมอุปกรณ์', hint: 'ต้องมีอาณาจักรที่มีเหล็กและเทค 5 ขึ้นไป ค่าช่าง 100', can: (h, arg, st) => { const co = st?.countries[h.throne || (h.town?.live && TOWN.id)], lost = lostKit(h);
      return !lost.length ? 'ของยังครบ' : !co ? 'ต้องมีเมืองหรืออาณาจักรของตัวเองก่อน' : !co.goods?.includes('iron') ? 'ต้องมีเหล็ก (คุมแหล่ง สำรวจ หรือค้า)' : co.tech.land < 5 ? 'ช่างต้องมีเทค 5' : h.money < 100 && 'ต้องมีเงิน 100'; },
    run: h => { const k = lostKit(h)[0]; h.kit.push(k); return [`ช่างหลวงหล่อชิ้นส่วนใหม่ ${KIT.items[k]}กลับมาใช้ได้`, { money: -100 }]; } },
  rally: { name: '📣 ชักชวนผู้คน', hint: 'หาครัวเรือนที่ยอมตามไปตั้งเมือง ยิ่งมีชื่อเสียงยิ่งได้มาก', can: h => h.fame < 10 && 'ต้องมีชื่อเสียง 10 คนจึงจะยอมตาม',
    run: h => ['ชวนชาวบ้านที่ศรัทธาให้ตามไปตั้งถิ่นฐานใหม่', { folk: int(h, Math.ceil(h.fame / 4), Math.ceil(h.fame / 2)) }] },
  rice: { name: '🌾 ตุนข้าว', hint: `${RICE} บาทต่อข้าวพอกินหนึ่งเดือนสำหรับคนที่จะพาไป`, can: h => h.money < RICE && `ต้องมีเงิน ${RICE}`, run: () => ['ซื้อข้าวเปลือกเก็บเข้ายุ้ง', { money: -RICE, rice: 1 }] },
});
export function act(h, id, arg, day = 0, st = null) {
  const A = ACTIONS[id]; if (!A) return { ok: false, reason: 'ไม่มีการกระทำนี้' }; if (h.dead) return { ok: false, reason: 'ตระกูลสิ้นสุดแล้ว' };
  if (h.event) return { ok: false, reason: 'ต้องตัดสินใจเรื่องตรงหน้าก่อน' };
  if (h.acts < 1) return { ok: false, reason: h.pos ? `หมดแรงแล้ว แรงฟื้นทุก ${REST} วัน` : 'เดือนนี้ทำครบแล้ว รอเดือนหน้า' };
  if (h.pos && IN_TOWN.includes(id) && h.inTown == null) return { ok: false, reason: 'ต้องอยู่ในเมืองก่อน เดินเข้าเมืองที่ใกล้ที่สุด' };
  const no = A.can?.(h, arg, st); if (no) return { ok: false, reason: no };
  const [text, e] = A.run(h, arg, st, day); h.acts--; if (HARSH.includes(id)) cruel(h);
  return { ok: true, text: note(h, day, `${text} (${apply(h, e)})`) };
}

// เหตุการณ์: when = เงื่อนไขที่จะเกิด, once = เกิดครั้งเดียว, ตัวเลือก: need = เงื่อนไขของตัวเลือก (คืนเหตุผลถ้าเลือกไม่ได้),
// แล้วเป็น e (ผลแน่นอน) หรือ odds [โอกาสสำเร็จ, ผลดี, ผลร้าย] โดยผล = [ข้อความ, e]
export const EVENTS = {
  fever: { title: 'ไข้ระบาดในชุมชน', text: 'คนแถวตลาดล้มป่วยท้องร่วงกันทีละบ้าน หมอยาบอกว่าผีห่าลง แต่คุณรู้ว่าเป็นเพราะน้ำ',
    choices: [
      { label: 'สอนให้ต้มน้ำและแยกผู้ป่วย', odds: [.75, ['คนป่วยลดลงจริง ชาวบ้านเริ่มเรียกคุณว่าหมอ', { fame: 5, rel: { monk: 4, chan: 4 } }], ['คนไม่เชื่อ หาว่าคุณลบหลู่ผี', { fame: -2 }]] },
      { label: 'ทำน้ำเกลือแร่ขาย', e: ['ขายดี แต่ยายจันว่าคุณหากินกับคนเจ็บ', { money: 8, fame: 1, rel: { chan: -4 } }] },
      { label: 'อยู่เฉย ๆ ไม่เสี่ยงเป็นจุดสนใจ', e: ['โรคซาไปเองในเดือนถัดมา', {}] }] },
  ledger: { title: 'ฮอลันดาหาคนทำบัญชี', text: 'เรือ VOC เทียบท่า เสมียนล้มป่วย นายห้างประกาศหาคนที่คิดเลขเร็วและเชื่อถือได้',
    choices: [
      { label: 'รับทำบัญชีให้', e: ['คุณคิดเลขเร็วกว่าเสมียนสามคนรวมกัน', { money: 10, rel: { voc: 8 } }] },
      { label: 'แอบบอกราคาจริงให้ยายจัน', e: ['พ่อค้าไทยต่อราคาได้ ฮอลันดาสงสัยว่าใครปากโป้ง', { rel: { chan: 8, voc: -5 }, fame: 1 }] },
      { label: 'ไม่ยุ่งกับฝรั่ง', e: ['คุณเดินผ่านไป', {}] }] },
  drought: { title: 'ฝนแล้ง ข้าวแพง', text: 'คุณจำได้จากหนังสือว่าปีนี้น้ำน้อย ราคาข้าวจะขึ้นอีกเท่าตัว และคุณมีข้าวที่ซื้อเก็บไว้',
    when: h => h.money >= 6,
    choices: [
      { label: 'กักไว้ขายตอนแพงสุด', harsh: true, e: ['ได้กำไรงาม แต่คนทั้งตลาดจำหน้าคุณได้', { money: 12, fame: -4, rel: { chan: -5 } }] },
      { label: 'แจกข้าวที่วัด', e: ['พระอาจารย์พรหมเอ่ยชื่อคุณกลางศาลา', { money: -6, fame: 6, rel: { monk: 5 } }] }] },
  robber: { title: 'โจรดักปล้น', text: 'ขากลับจากท่าเรือ ชายสองคนถือมีดขวางทางในตรอก',
    when: h => h.money >= 8,
    choices: [
      { label: 'สู้', odds: [.5, ['คุณทุ่มคนหนึ่งลงคลอง อีกคนวิ่งหนี เรื่องเล่ากันทั้งย่าน', { fame: 3 }], ['คุณโดนฟันแขนและเสียถุงเงิน', { money: -8 }]] },
      { label: 'ยอมให้เงินไป', e: ['คุณรอดมาได้โดยไม่มีแผล', { money: -5 }] }] },
  witch: { title: 'ถูกหาว่าเล่นของ', text: 'มีคนไปฟ้องกรมเมืองว่าคุณรู้เรื่องที่คนธรรมดาไม่ควรรู้ ต้องเป็นหมอผีหรือไส้ศึก', when: h => h.fame >= 15,
    choices: [
      { label: 'ขอให้พระอาจารย์พรหมรับรอง', need: h => h.rel.monk < 20 && 'พระอาจารย์ยังไม่สนิทพอ (ต้อง 20)', e: ['พระอาจารย์ว่าเป็นวิชาจากตำราเก่า เรื่องเงียบและคนยิ่งนับถือ', { fame: 3, rel: { monk: 2 } }] },
      { label: 'จ่ายสินบน 10', need: h => h.money < 10 && 'เงินไม่พอ', e: ['นายหมวดรับเงินแล้วฉีกคำฟ้อง', { money: -10 }] },
      { label: 'หลบไปอยู่นอกเมืองสักพัก', e: ['คุณหายหน้าไปหนึ่งเดือน คนเริ่มลืมชื่อคุณ', { fame: -6 }] }] },
  elephant: { title: 'ช้างหลวงเป็นแผลเน่า', text: 'ช้างศึกของกรมช้างเป็นแผลลึกที่ขา ควาญบอกว่าไม่รอด ออกพระเพทราชาประกาศหาคนรักษา', when: h => h.fame >= 15, once: true,
    choices: [
      { label: 'ล้างแผลด้วยเหล้ากลั่นและน้ำต้ม', odds: [.7, ['ช้างรอด ออกพระเพทราชาจำหน้าคุณได้', { fame: 3, rel: { phet: 12 } }], ['ช้างตาย คุณโชคดีที่ไม่ถูกโบย', { rel: { phet: -4 } }]] },
      { label: 'ไม่ยุ่งกับของหลวง', e: ['คุณถอยออกมาเงียบ ๆ', {}] }] },
  cannon: { title: 'ขุนเหล็กหาคนคำนวณ', text: 'ขุนเหล็กกำลังลองปืนใหญ่ที่ซื้อจากฝรั่ง ยิงไม่เคยตรงเป้า มีคนเล่าให้ท่านฟังว่าคุณเก่งเลข', when: h => h.fame >= 25, once: true,
    choices: [
      { label: 'ทำตารางมุมยิงให้', e: ['นัดที่สามตรงเป้า ขุนเหล็กหัวเราะลั่นและให้รางวัล', { money: 5, fame: 4, rel: { lek: 10 } }] },
      { label: 'ปฏิเสธ กลัวเข้าไปพัวพันกับทหาร', e: ['ขุนเหล็กไม่พอใจที่ถูกปฏิเสธ', { rel: { lek: -5 } }] }] },
  royal: { title: 'ขบวนเสด็จผ่านตลาด', text: 'สมเด็จพระนารายณ์เสด็จทางชลมารค ทรงโปรดของแปลกจากต่างแดน คุณมีแผนที่โลกที่วาดจากความจำ', when: h => h.fame >= 40, once: true,
    choices: [
      { label: 'ฝากขุนนางถวายแผนที่โลก', odds: [.6, ['ทรงทอดพระเนตรอยู่นาน และรับสั่งถามว่าใครวาด', { fame: 8, rel: { narai: 10 } }], ['แผนที่ไปค้างอยู่ที่ขุนนางคนหนึ่ง ไม่ถึงพระเนตร', { fame: 1 }]] },
      { label: 'หมอบเงียบ ๆ เหมือนคนอื่น', e: ['ขบวนเรือผ่านไป', {}] }] },
};
const open = (h, id) => { const E = EVENTS[id]; return !E.auto && !(E.once && h.done.includes(id)) && (!E.when || E.when(h)); };
// เรียกเมื่อขึ้นเดือนใหม่: หักค่ากินอยู่ คืนจำนวนการกระทำ และอาจมีเหตุการณ์ (คืน id, เก็บใน h.event จนกว่าจะเลือก)
export function monthEnd(h, day = 0) {
  if (h.dead) return null; if (h.event) return h.event;
  // รายได้สุทธิเฉลี่ยต่อเดือน (ถ่วง 12 เดือน) ใช้ตอนข้ามยุค
  h.avg = +(((h.avg ?? 0) * 11 + h.money - (h.m0 ?? h.money)) / 12).toFixed(2); h.m0 = h.money;
  debts(h, day); if (day > 0 && day % 360 === 0) { if (kin(h, day)) return null; homeYear(h, day); if (h.event) { h.acts = ACTS; return h.event; } }
  const cost = living(h), hungry = h.money < cost; if (!hungry) h.money -= cost; else { h.money = 0; apply(h, { fame: -2 }); note(h, day, 'เงินไม่พอกิน ต้องขอข้าววัด (ชื่อเสียง -2)'); }
  if (survive(h, day, hungry)) { h.hp = 60; kin(h, day, true); if (h.dead) return null; }
  h.acts = h.pos ? Math.min(ACTS, h.acts + 1) : ACTS; gearUp(h); if (h.kit.includes('solar')) h.charge = Math.min(100, h.charge + KIT.solar); h.charge = clamp(h.charge + power(h), 0, 100);
  livelihood(h, day);
  // เดินบนแผนที่จริง (h.pos): ฉากมาจาก scene() แทนการสุ่มรายเดือน
  if (rnd(h) < .4 && !h.pos) { const ids = Object.keys(EVENTS).filter(id => open(h, id) && id !== h.last); if (ids.length) h.event = h.last = ids[int(h, 0, ids.length - 1)]; }
  return h.event;
}
// ---------- พิมพ์เองแทนกดปุ่ม: AI อ่านว่าผู้เล่นทำอะไร (เลือกทางที่ใกล้สุด + ให้คะแนนความเข้าท่า) สูตรเดิมตัดสิน แล้ว AI เล่าผลเป็นฉาก ----------
// edge: โอกาสที่บวกลบให้ตามความเข้าท่าของสิ่งที่พิมพ์ (fit -1..2) ค่าตั้งต้น
export const TYPED = { edge: { '-1': -.1, 0: 0, 1: .07, 2: .15 }, max: 400 };
const sceneOf = (h, E, st) => `${E.title}: ${typeof E.text === 'function' ? E.text(h, st?.day || 0) : E.text}`;
const selfOf = h => `${title(h)} คนจากอนาคตที่หลงมาสมัยอยุธยา ${nature(h)} ชื่อเสียง ${h.fame} เงิน ${h.money} บาท สุขภาพ ${h.hp ?? 100} คนคุ้มกัน ${h.guards || 0} คน อุปกรณ์จากอนาคตที่ยังใช้ได้: ${(h.kit || []).map(k => KIT.items[k]).join(' ') || 'ไม่มี'} (แบต ${h.charge ?? 0}%)${h.awe?.tales.length ? '\n' + aweBrief(h) : ''}`;
export function actPrompt(h, st, said) {
  const E = EVENTS[h.event], open = E.choices.map((c, k) => c.need?.(h, st) ? null : `${k}: ${c.label}`).filter(Boolean);
  return `คุณเป็นผู้ช่วยผู้คุมเกมโรลเพลย์ประวัติศาสตร์ไทย อ่านสิ่งที่ผู้เล่นพิมพ์แล้วจับคู่กับทางเลือกของเกม ห้ามตัดสินผล เกมตัดสินเองด้วยสูตร
ฉาก: ${sceneOf(h, E, st)}
ตัวผู้เล่น: ${selfOf(h)}
ทางเลือกที่ทำได้ (เลขนำหน้า):
${open.join('\n')}
ผู้เล่นพิมพ์ว่า: "${String(said).slice(0, TYPED.max)}"

ตอบเป็น JSON object เท่านั้น: {"pick": เลขของทางเลือกที่ใกล้กับสิ่งที่ผู้เล่นทำมากที่สุด, "fit": -1 ถ้าวิธีของเขาไม่เข้าท่า เป็นไปไม่ได้ หรือใช้ของที่เขาไม่มี · 0 ถ้าธรรมดา · 1 ถ้ารอบคอบหรือเข้ากับสถานการณ์ · 2 ถ้าฉลาดมากและใช้สิ่งที่เขามีจริงได้เหมาะกับคนสมัยนั้น}`;
}
// คำตอบของ AI -> ทางเลือกและโอกาสที่บวกลบ · null ถ้าอ่านไม่ได้หรือเลือกทางที่ทำไม่ได้
export function actRead(h, st, r) { const E = EVENTS[h.event], k = Number(r?.pick), c = E?.choices[k]; if (!Number.isInteger(k) || !c || c.need?.(h, st)) return null; return { k, fit: [-1, 0, 1, 2].includes(r.fit) ? r.fit : 0, edge: TYPED.edge[[-1, 0, 1, 2].includes(r.fit) ? r.fit : 0] }; }
export const scenePrompt = (h, scene, said, out) => `คุณเป็นผู้เล่าเรื่องของเกมโรลเพลย์ประวัติศาสตร์ไทยสมัยอยุธยา เล่าฉากสั้น ๆ 3 ถึง 5 ประโยค เป็นภาษาไทย บุรุษที่สอง ("คุณ") มีภาพ เสียง และคำพูดของคนในฉาก
ฉาก: ${scene}
ตัวผู้เล่น: ${selfOf(h)}
สิ่งที่ผู้เล่นทำ (คำของเขาเอง): "${String(said).slice(0, TYPED.max)}"
ผลที่เกมตัดสินแล้ว ห้ามเปลี่ยน: ${out.said}${out.changes.length ? ` (${out.changes.join(' · ')})` : ''}

เล่าให้สิ่งที่ผู้เล่นทำนำไปสู่ผลนี้อย่างสมเหตุสมผล ห้ามเพิ่มของ รางวัล ความเสียหาย หรือตัวละครสำคัญที่ผลไม่ได้บอก ไม่ต้องบอกตัวเลข ตอบเป็นข้อความล้วน ไม่มีหัวข้อ`;
// edge = โอกาสที่บวกให้ทางเลือกนี้ (จากการพิมพ์เอง) มีผลกับทุกสูตรโอกาสระหว่างการตัดสินครั้งนี้เท่านั้น
// ทีละเรื่อง (ผู้ใช้แจ้งบั๊ก 27 ธ.ค.: เรื่องใหม่ขึ้นทับเรื่องที่กำลังอ่าน): ทุกที่ที่จะเปิดเหตุการณ์ใช้ ask ถ้ามีเรื่องเปิดอยู่เรื่องใหม่ไปต่อคิวใน h.wait (อยู่ในเซฟ) แล้ว choose0 หยิบเรื่องถัดไปเมื่อตอบเรื่องที่เปิดอยู่
export const ask = (h, id) => h.event ? ((h.wait ??= []).includes(id) || h.event === id || h.wait.push(id), false) : (h.event = id, true);
export function choose(h, k, day = 0, st = null, geo = null, edge = 0) { h.edge = edge; try { return choose0(h, k, day, st, geo); } finally { delete h.edge; } }
function choose0(h, k, day, st, geo) {
  const E = EVENTS[h.event], c = E?.choices[k]; if (!c) return { ok: false, reason: 'ไม่มีตัวเลือกนี้' };
  const no = c.need?.(h, st); if (no) return { ok: false, reason: no };
  const [text, e] = c.odds ? c.odds[rnd(h) < c.odds[0] + (h.edge || 0) + plus(h, 'luck') ? 1 : 2] : typeof c.e === 'function' ? c.e(st, geo, h) : c.e, id = h.event;
  h.event = null; c.run?.(st, geo, h); if (c.harsh) cruel(h); if (e.bend && st) bend(st, h, e.bend); h.done.push(id); if (h.done.length > 60) h.done.shift();
  const d = apply(h, e); h.event ||= !h.dead && h.wait?.shift() || null; return { ok: true, title: E.title, said: text, changes: d ? d.split(' · ') : [], text: note(h, day, `${E.title}: ${text}${d ? ` (${d})` : ''}`) };
}

// ---------- เมืองของตัวเองและเมืองอิสระ (เอกสารออกแบบหัวข้อเดียวกัน) ตัวเลขเป็นค่าตั้งต้น ยังไม่ได้จูน ----------
// ทาง 2ก เมืองขึ้น · 2ข อิสระตั้งแต่แรก · ทาง 3 ฉวยจังหวะตอนกรุงศรีอ่อนแอ (ตั้งแบบ 2ข โดยไม่ถูกเรียกส่วย)
// ponytail: ทาง 1 (เจ้าเมืองแยกตัว) รอระบบยศ · เมืองขึ้นประกาศอิสระทีหลังได้ด้วยสงครามกู้เอกราชของ sim (declare ใส่เจ้าเหนือหัว)
export const TOWN = { self: { days: 90, bots: 90, house: 5, fame: 2, arm: .1, call: .2, gold: 5 }, money: 1000, folk: 200, rice: 6, days: 180, bribe: 300, favor: 20, nearDays: 15, spot: .05, gap: .1, protect: 40, tribute: .2, fall: 3, parley: 12, force: 1.5, forceMin: 300, forcePop: .05, broken: .3, season: 90, fine: 50, recogGift: 100, heads: 30, crownGift: 300, rajGift: 200, crownFame: 50, foundFame: 20, equal: 80, post: 50, postGold: 2, envoy: 50, envoyGain: 5, chest: 100, chestGold: 10, lord: 'ayutthaya', id: 'hero' };
export const FOREIGN = ['dutch', 'france', 'britain', 'portugal'];
export const TAX = { low: [.7, 'เบา', .005], mid: [1, 'ปกติ', 0], high: [1.3, 'หนัก', -.01] }, LEVY = { 4: [4, .0025], 6: [6, 0], 8: [8, -.005] };
// กรุงศรีอ่อนแอ = ไม่มีฝ่ายนี้แล้ว หรือเมืองหลวงตกอยู่ในมือคนอื่น
// หน่วยดีที่สุดที่เทคถึง มีอาวุธให้ใช้ และคลังจ่ายไหว: ปุ่มเกณฑ์ในจอเมืองใช้อันนี้ เทคที่ค้นคว้ามาจึงถึงมือทหาร
export const armsOf = (st, men) => { const co = st.countries[TOWN.id]; return ['infantry', 'rifles', 'musket'].find(u => UNIT_TYPES[u].tech <= co.tech.land && canArm(st, TOWN.id) && !lacks0(co, UNIT_TYPES[u].tech).length && co.treasury >= PRICE.recruit(co, UNIT_TYPES[u], men)) || 'levy'; };
export const weak = st => { const c = st.countries[TOWN.lord]; return !c || st.provinces[c.capital]?.controller !== TOWN.lord; };
const travelDays = (st, geo, from, to) => { const r = route(geo, from, to); if (!r) return Infinity; let km = 0; for (let i = 1; i < r.length; i++) km += edge(geo, r[i - 1], r[i])[1]; return km / RULES.armySpeed; };
// ขออนุญาตตั้งเมืองขึ้น: ยศหลวงขึ้นไป หรือเป็นที่โปรดปราน ไม่งั้นต้องติดสินบน
export const needBribe = (h, mode) => mode === 'vassal' && (h.rank || 0) < 4 && h.rel.narai < TOWN.favor ? TOWN.bribe : 0;
// เหตุผลที่ยังตั้งเมืองไม่ได้ (หรือ undefined) · mode: 'vassal' | 'free' · ไม่ใส่ lon/lat = เช็กแค่ความพร้อม
export function townBlock(st, geo, h, mode, lon, lat) {
  if (h.town && !h.town.lost) return 'มีเมืองอยู่แล้ว';
  // ผู้ใช้สั่ง 26 ธ.ค.: ตั้งเองด้วย AI ได้เสมอ ฟรี ไม่มีเงื่อนไข (ไม่ต้องมีคน เงิน หรือแบต) เริ่มจากอยู่คนเดียวกับ AI
  if (mode === 'self') gearUp(h);
  const self = mode === 'self', bribe = needBribe(h, mode);
  if (mode === 'vassal' && weak(st)) return 'กรุงศรีไม่มีอำนาจจะรับเมืองขึ้นแล้ว';
  if (!self && h.money < TOWN.money + bribe) return `ต้องมีเงิน ${TOWN.money + bribe} บาท${bribe ? ` (รวมสินบนขออนุญาต ${bribe} เพราะยศยังไม่ถึงหลวงและยังไม่เป็นที่โปรดปราน)` : ''}`;
  if (!self && (h.folk || 0) < TOWN.folk) return `ต้องมีคนตาม ${TOWN.folk} ครัวเรือน`; if (!self && (h.rice || 0) < TOWN.rice) return `ต้องมีข้าวพอ ${TOWN.rice} เดือน`;
  if (lon == null) return;
  const i = geo.provAt(lon, lat), o = st.provinces[i]?.owner; if (i < 0) return 'ตรงนั้นเป็นทะเล';
  // ผู้ใช้สั่ง 28 ธ.ค.: ตั้งตรงไหนก็ได้บนบก รวมแผ่นดินของฝ่ายอื่น เจ้าของที่จะไม่พอใจและส่งข้าหลวงมาถามเอง (settle, sim.js envoy)
  if (mode === 'vassal' && o !== TOWN.lord) return 'เมืองขึ้นต้องตั้งในแผ่นดินของกรุงศรี';
  if (geo.seats.some(s => !s.filler && Math.hypot(s.lon - lon, s.lat - lat) < TOWN.gap)) return 'ตรงนั้นมีเมืองอยู่แล้ว ขยับออกมาอีกนิด';
}
// เจ้าของแผ่นดินที่เมืองเราตั้งอยู่ ถ้าไม่ใช่กรุงศรี: เขาเป็นคนมาถามและยกทัพ (sim.js envoy) กรุงศรีไม่มาทวงส่วยจากแดนคนอื่น
// ระยะที่เจ้าของที่เคือง (ผู้ใช้สั่ง 28 ธ.ค.: กำหนดระยะไว้ในโค้ด ไม่โชว์ในเกม) ปรับที่นี่ที่เดียว: [ระยะ กม., ความสัมพันธ์ที่เปลี่ยน]
// court = จากเมืองหลวงของเขา · town = จากเมืองอื่นของเขาเมืองที่ใกล้สุด · wild = ไกลกว่านั้น แทบไม่สนใจ และไม่ส่งคนมาถามจนกว่าเราจะเป็นเมือง (co.remote, sim.js envoy)
export const IRK = { court: [150, -50], town: [60, -25], wild: -5, given: -10 }; // given = ค่ายเริ่มเกมที่เกมวางให้เอง ผู้เล่นไม่ได้เลือกที่ (T.given)
export function irkOf(st, geo, id, at) { const c = st.countries[id], km = s => Math.hypot((s.lon - at.lon) * Math.cos(at.lat * Math.PI / 180), s.lat - at.lat) * 111; if (!c) return 0;
  return km(geo.seats[c.capital]) <= IRK.court[0] ? IRK.court[1] : geo.seats.some((s, i) => !s.filler && st.provinces[i].owner === id && km(s) <= IRK.town[0]) ? IRK.town[1] : IRK.wild; }
export const abroad = (st, h) => { const o = h.town?.host; return typeof o === 'string' && o !== TOWN.lord && st.countries[o] ? o : null; };
// จ่ายของแล้วเริ่มสร้าง: อีก TOWN.days วันเมืองจึงตั้งเสร็จ (settle)
// คนของเมืองที่สร้างเอง: ไม่เกิดจากอากาศ (ผู้ใช้สั่ง) มาจากครัวเรือนที่ตามมา (h.folk) กับคนที่มาเพราะชื่อเสียง (ทุก self.fame แต้ม = 1 ครัวเรือน)
// ครัวเรือนละ self.house คน · ไม่มีใครตามมาก็ตั้งได้: เมืองมีตัวเอกคนเดียว (sim ไม่ทิ้งเมืองหลวงของผู้เล่น) คนค่อยมาตามชื่อเสียงและผู้ติดตาม · ทหาร = self.arm ของพลเมือง กำลังคนที่เรียกได้ = self.call
// self.bots = แรงงานเครื่องจักรของสหาย AI (โดรนและเครื่องมือที่ติดตัวมา) ใช้แทนคนในการก่อสร้าง เมืองที่สร้างเองมีอย่างน้อยเท่านี้เสมอ (townMonth)
export const selfHouses = h => (h.folk || 0) + Math.floor((h.fame || 0) / TOWN.self.fame);
export const selfPop = h => Math.max(1, selfHouses(h) * TOWN.self.house);
export function planTown(st, geo, h, mode, lon, lat, name) {
  const no = townBlock(st, geo, h, mode, lon, lat); if (no) return { ok: false, reason: no };
  const bribe = needBribe(h, mode), host = st.provinces[geo.provAt(lon, lat)].owner;
  const self = mode === 'self', folk = self ? h.folk || 0 : TOWN.folk, days = self ? TOWN.self.days : TOWN.days;
  if (!self) { h.money -= TOWN.money + bribe; h.rice -= TOWN.rice; } h.folk -= folk;
  // ตั้งใหม่หลังเสียเมือง: จุดบนแผนที่ต้องมี id ไม่ซ้ำกับเมืองเก่า (hero, hero2, hero3 ...) ส่วนประเทศของผู้เล่นยังเป็น TOWN.id เสมอ
  h.towns = (h.towns || 0) + 1;
  h.town = { name: String(name || 'เมือง' + h.name).slice(0, 20), lon: +lon.toFixed(3), lat: +lat.toFixed(3), mode: self ? 'free' : mode, ...(self ? { self, stage: 'camp', pop: selfPop({ folk, fame: h.fame }) } : {}), host, due: st.day + days, site: TOWN.id + (h.towns > 1 ? h.towns : '') };
  if (self) return { ok: true, text: note(h, st.day, `${h.ai.name}วางผังและคุมเครื่องมือก่อสร้างเอง ตั้ง${h.town.name} โดยไม่ใช้เงิน ${h.town.pop > 1 ? `มีคนเข้าอยู่ราว ${h.town.pop} คน (ผู้ติดตาม ${folk} ครัวเรือน กับคนที่มาเพราะชื่อเสียงของคุณ)` : `ตอนแรกมีแค่คุณกับ${h.ai.name} คนจะตามมาเมื่อคุณมีชื่อเสียงหรือผู้ติดตาม`} เสร็จในราว ${days / 30} เดือน`) };
  return { ok: true, text: note(h, st.day, `พาคน ${TOWN.folk} ครัวเรือนออกไปหักร้างถางพง ตั้ง${h.town.name} (${mode === 'vassal' ? 'เมืองขึ้นกรุงศรี' : 'เมืองอิสระ'}) เสร็จในราว ${TOWN.days / 30} เดือน`) };
}
export const townSite = h => ({ id: h.town.site || TOWN.id, name: h.town.name, lon: h.town.lon, lat: h.town.lat, owner: 'neutral', pop: h.town.pop || TOWN.folk * 5, walls: 0, reach: 1 });
// เมืองตั้งเสร็จ: geo = แผนที่ที่สร้างใหม่โดยเพิ่ม townSite(h) (เมืองได้จังหวัดของตัวเอง) og = แผนที่เดิม
// ponytail: ใช้ migrate ของ sim จึงมีผลข้างเคียงครั้งเดียวทั้งโลก คือทัพที่กำลังเดินหยุดเดิน การล้อมและโรคระบาดที่ค้างอยู่ถูกล้าง
export function settle(st, og, geo, factions, h) {
  const T = h.town, id = TOWN.id; migrate(st, og, geo, factions); const prov = geo.index[T.site || id];
  if (st.countries[id] && !st.provinces.some(p => p.owner === id)) delete st.countries[id];
  const r = addRealm(st, geo, { id, name: T.name, color: '#d9b24a', prov, men: T.self ? Math.floor(T.pop * TOWN.self.arm) : 100 }); if (!r.ok) return r;
  if (T.self) { const seat = st.settlements.find(t => t.prov === prov && t.seat); if (seat) seat.pop = T.pop; st.armies = st.armies.filter(a => a.owner !== id || a.units.levy > 0); }
  const co = st.countries[id]; Object.assign(co, { treasury: T.self ? TOWN.self.gold : 20, manpower: T.self ? Math.max(TOWN.self.bots, Math.round(T.pop * TOWN.self.call)) : 200, ruler: h.name, story: `${h.name} สามัญชนผู้มีความรู้จากอนาคต ${T.self ? `กับ${h.ai?.name || 'สหาย AI'}สร้าง${T.name}ขึ้นเองด้วยเทคโนโลยี` : `พาคน ${TOWN.folk} ครัวเรือนมาตั้ง${T.name}`}`, taxRate: 1, levy: 6 });
  if (h.me) co.me = realmMe(h); st.player = id; h.prov = prov; T.live = true; delete T.due;
  T.near = travelDays(st, geo, st.countries[TOWN.lord]?.capital ?? prov, prov) <= TOWN.nearDays;
  setStage(st, h, T.stage || 'town'); if (!T.self) T.posts = [];
  if (T.mode === 'vassal') { co.overlord = TOWN.lord; co.tribute = TOWN.tribute; like(st, id, TOWN.lord, 10); }
  else for (const l of new Set([TOWN.lord, abroad(st, h) || TOWN.lord])) if (st.countries[l]) { const n = irkOf(st, geo, l, T); like(st, id, l, T.given ? Math.max(IRK.given, n) : n); if (n === IRK.wild && l === (abroad(st, h) || TOWN.lord)) co.remote = l; } // กรุงศรีใช้ระยะเดียวกับทุกอาณาจักร
  unload(st, geo, h);
  if (T.stage === 'camp') return { ok: true, text: note(h, st.day, `ค่าย${T.name}ตั้งเสร็จแล้ว มีแค่คุณกับ${h.ai?.name || 'สหาย AI'} ยังไม่มีใครรับรองว่าที่นี่เป็นเมือง`) };
  return { ok: true, text: note(h, st.day, `${T.name}ตั้งเสร็จแล้ว คุณเป็นเจ้าเมือง${T.mode === 'vassal' ? ' ขึ้นกับกรุงศรีอยุธยา' : 'อิสระ'}`) };
}
// อาวุธหนักที่พกมา (persona.js unit, ship): มีที่ให้อยู่แล้วก็เข้ากองทัพหรือกองเรือจริง พร้อมกระสุนสองชุดและเชื้อเพลิงหนึ่งถัง หลังจากนั้นใช้กติกาเดียวกับทัพอื่น
export function unload(st, geo, h) { const co = st.countries[TOWN.id]; if (!co || !h.kit) return;
  for (const i of [...h.kit]) { const { unit, ship } = ITEMS[i] || {}; if (!unit && !ship || ship && homePort(st, geo, TOWN.id) < 0) continue; h.kit = h.kit.filter(k => k !== i); co.arms ??= Object.fromEntries(RK.map(k => [k, 0]));
    if (unit) { const [u, n] = unit, a = { id: st.nextId++, owner: TOWN.id, prov: co.capital, units: { [u]: n }, morale: 1, path: null, km: 0 }; st.armies.push(a); co.arms[roleOf(FUTURE[u])] += n * 2; (co.stock ??= {}).fuel = (co.stock.fuel || 0) + Math.ceil(fuelUse(st, a) * RULES.fuelKit); }
    else { const [c, n] = ship; co.ships += n; (co.kinds ??= {})[c] = (co.kinds[c] || 0) + n; co.arms.guns += n * 6 * RULES.shipKit; }
    note(h, st.day, `${ITEMS[i].name}ประจำการที่${h.town.name}แล้ว`); } }
// การยอมรับ 0-100 ต่อฝ่ายหนึ่ง · ponytail: ใช้ค่าความสัมพันธ์รายคู่ของ sim (ลดเดือนละ 1 เอง) แทนค่าใหม่
export const recog = (st, id) => clamp(opinion(st, TOWN.id, id), 0, 100);
ACTIONS.envoy = { name: '✉ ส่งทูต', hint: `${TOWN.envoy} บาท เพิ่มการยอมรับจากฝ่ายนั้น`, can: (h, who, st) => !h.town?.live ? 'ต้องมีเมืองก่อน' : !st?.countries[who] ? 'ไม่พบฝ่ายนั้น' : atWar(st, TOWN.id, who) ? 'กำลังรบกันอยู่' : h.money < TOWN.envoy && `ต้องมีเงิน ${TOWN.envoy}`,
  run: (h, who, st) => { like(st, TOWN.id, who, TOWN.envoyGain); return [`ส่งทูตพร้อมเครื่องบรรณาการไปยัง${st.countries[who].name}`, { money: -TOWN.envoy }]; } };
// คำสั่งเจ้าเมือง (ไม่กินการกระทำประจำเดือน): ภาษี เกณฑ์แรงงาน เกณฑ์ไพร่เป็นทัพ ป้อม โอนเงินเข้าคลัง ประกาศอิสระ
export function rule(st, geo, h, what, v) {
  const co = st.countries[TOWN.id], no = reason => ({ ok: false, reason }); if (!h.town?.live || !co) return no('ต้องมีเมืองก่อน');
  const town = st.settlements.find(t => t.prov === co.capital && t.seat);
  switch (what) {
    case 'tax': if (!TAX[v]) return no('ไม่มีอัตรานี้'); co.taxRate = TAX[v][0]; return { ok: true };
    case 'levy': if (!LEVY[v]) return no('ไม่มีอัตรานี้'); co.levy = LEVY[v][0]; return { ok: true };
    case 'chest': if (h.money < TOWN.chest) return no(`ต้องมีเงิน ${TOWN.chest}`); h.money -= TOWN.chest; co.treasury += TOWN.chestGold; return { ok: true };
    case 'recruit': return command(st, geo, { type: 'recruit', by: TOWN.id, prov: co.capital, unit: armsOf(st, v || 200), men: v || 200 });
    case 'fort': return town ? command(st, geo, { type: 'build', by: TOWN.id, settlement: town.id, building: 'fort' }) : no('ไม่พบเมือง');
    case 'peace': return atWar(st, TOWN.id, v) ? command(st, geo, { type: 'peace', by: TOWN.id, target: v }) : no('ไม่ได้รบกับฝ่ายนั้น');
    case 'suai': h.town.suai = !h.town.suai; return { ok: true, text: note(h, st.day, h.town.suai ? 'ประกาศให้ไพร่ส่งส่วยแทนการเกณฑ์แรง ได้ของเข้าคลังแต่คนเข้ากรมกองน้อยลง' : 'กลับมาเกณฑ์แรงงานตามเดิม') };
    case 'canal': case 'office': if ((h.town[what] || 0) >= CARE[what].max) return no('ทำครบแล้ว');
    // falls through
    case 'census': case 'patrol': case 'temple': case 'grain': { const C = CARE[what], T = h.town, did = T.did ??= {};
      if (C.wait && st.day - (did[what] ?? -1e9) < C.wait) return no(C.wait > 30 ? 'ทำได้ปีละครั้ง' : 'เดือนนี้ทำไปแล้ว'); if (C.cost && h.money < C.cost) return no(`ต้องมีเงิน ${C.cost} บาท`); if (C.work && co.manpower < C.work) return no(`ต้องมีแรงงาน ${C.work} คน (เมืองมี ${Math.floor(co.manpower)})`);
      if (what === 'patrol' && !st.armies.some(a => a.owner === TOWN.id && a.prov === co.capital && armyMen(a) >= C.men)) return no(`ต้องมีทหาร ${C.men} นายอยู่ในเมือง`);
      did[what] = st.day; h.money -= C.cost || 0; co.manpower -= C.work || 0; if (what === 'temple') h.merit = (h.merit || 0) + COURT.merit; T.calm = clamp((T.calm ?? CARE.calm0) + (C.calm || 0), 0, 100);
      if (what === 'census') co.manpower += Math.round((town?.pop || 0) * C.men); if (what === 'canal' || what === 'office') T[what] = (T[what] || 0) + 1; if (what === 'grain') T.rice = Math.min(CARE.riceMax, (T.rice ?? CARE.rice0) + C.rice);
      return { ok: true, text: note(h, st.day, `${C.name}${what === 'temple' ? ` (${apply(h, { fame: C.fame, rel: { monk: C.monk } })})` : ''}`) }; }
    case 'free': return co.overlord ? command(st, geo, { type: 'declare', by: TOWN.id, target: co.overlord, confirm: true }) : no('เป็นอิสระอยู่แล้ว');
  }
  return no('ไม่มีคำสั่งนี้');
}
const vassalize = (st, geo, h) => { const co = st.countries[TOWN.id]; co.overlord = TOWN.lord; co.tribute = TOWN.tribute; co.paid = co.helped = co.called = 0; h.town.mode = 'vassal'; like(st, TOWN.id, TOWN.lord, 20); };
// ผู้ใช้เลือก (26 ธ.ค.): ปฏิเสธส่วยครั้งแรกโดนเตือน ครั้งที่สองโดนปรับ TOWN.fine ครั้งที่สามกรุงศรีจึงยกทัพ และรู้ล่วงหน้าหนึ่งฤดู (TOWN.season วัน) ให้เตรียมทหารหรือยอมขึ้นก่อน · T.defy = ปฏิเสธมาแล้วกี่ครั้ง
const defyText = ['ข้าหลวงถือท้องตรามาถามว่าเมืองนี้ตั้งโดยอาญาสิทธิ์ของผู้ใด ให้ถวายดอกไม้เงินดอกไม้ทองและส่งส่วย', 'ข้าหลวงกลับมาเป็นครั้งที่สอง คราวก่อนเป็นเพียงคำเตือน คราวนี้ถ้ายังไม่รับท้องตราจะถูกปรับเงินเข้าท้องพระคลัง', 'ข้าหลวงมาเป็นครั้งสุดท้ายพร้อมนายกองทหาร ถ้าปฏิเสธอีก กรุงศรีจะถือว่าเป็นกบฏและยกทัพมาในฤดูหน้า'];
function defy(st, geo, h) { const T = h.town, n = T.defy = (T.defy || 0) + 1, when = `อีก ${TOWN.season} วัน`;
  if (n < 3) { T.asked = n === 2 && camp(h); T.demand = st.day + TOWN.season; } else T.punish = st.day + TOWN.season;
  if (n === 1) return [`ข้าหลวงเตือนว่าครั้งนี้ยังไม่เอาโทษ แต่จะกลับมาถามใหม่${when}`, { fame: 5 }];
  const fine = Math.min(TOWN.fine, Math.max(0, h.money)); if (n === 2) { if (st.countries[TOWN.lord]) st.countries[TOWN.lord].treasury += fine; return [`ข้าหลวงปรับเงินเข้าท้องพระคลัง และจะกลับมาเป็นครั้งสุดท้าย${camp(h) ? 'เมื่อที่นี่ตั้งตัวเป็นเมือง หมู่บ้านเล็กขนาดนี้ยังไม่คุ้มยกทัพ' : when}`, { money: -fine }]; }
  return [`ข้าหลวงกลับไปกราบทูล กรุงศรีจะยกทัพมาปราบ${when} ยังมีเวลาเกณฑ์ทหาร หรือส่งสาส์นขอขึ้นก่อนทัพออก`, { fame: 5 }]; }
EVENTS.tribute = { auto: true, title: 'ข้าหลวงจากกรุงศรีมาถึง', text: h => defyText[Math.min(2, h.town?.defy || 0)],
  choices: [
    { label: `ยอมเป็นเมืองขึ้น ส่งส่วย ${TOWN.tribute * 100}%`, e: ['คุณรับท้องตรา เมืองได้รับการคุ้มครองจากกรุงศรี', {}], run: vassalize },
    { label: 'ปฏิเสธ เมืองนี้ไม่ขึ้นกับใคร', e: defy }] };
// ขั้นการปกครอง (ผู้ใช้อนุมัติ 27 ธ.ค.): ค่าย > เมือง > อาณาจักร. เมืองที่ตั้งเอง (self) เริ่มเป็นค่าย T.stage = 'camp': มีแค่ตัวเอกกับ AI ไม่มีข้าราชการ ไม่มีว่าราชการ (audience) ไม่มีเรื่องของขุนนาง (a_*)
// ตัวเอกหิวและป่วยได้เหมือนตอนยังไม่มีเมือง (survive) สั่งสร้างเองจากหน้าค่าย กรุงศรียังไม่ทวงส่วย. จากหมู่บ้านผู้เล่นเลือกเองว่าจะสถาปนาเป็นเมืองเมื่อไร 3 ทาง (foundTown) เมื่อครบเงื่อนไข stepNeeds:
// self = ตั้งเอง อิสระ แต่กรุงศรีรู้ทันทีและจะมาทวงส่วยในหนึ่งฤดู · recog = ถวายของกำนัล TOWN.recogGift ให้กรุงศรีรับรอง ไม่ถูกทวงส่วย · vassal = ขอขึ้น ส่งส่วย ได้การคุ้มครอง
export const camp = h => !!h.town?.live && ['camp', 'village'].includes(h.town.stage);
// ขั้นใหม่ (ผู้ใช้สั่ง 27 ธ.ค. "ตั้งเมืองก็คือตั้งเมือง ขยายแล้วจึงเป็นอาณาจักร แต่ละขั้นต้องมีเงื่อนไข"): ค่าย > หมู่บ้าน (เกิดเอง) > เมือง > อาณาจักร. ตัวเลขเงื่อนไขทั้งหมดอยู่ใน STEP เป็นค่าตั้งต้น
// camp(h) = ค่ายหรือหมู่บ้าน (ยังไม่มีข้าราชการและว่าราชการ). st.countries.hero.rank เก็บขั้นเดียวกันไว้ให้ sim.js ใช้ (แคว้นอื่นมองเราตามขั้น) อาณาจักรไม่มี rank เหมือนแคว้นอื่นทุกแคว้น
export const STEP = { village: { pop: 30 }, town: { pop: 300, vassalPop: 150, rice: 10, calm: 50, men: 100, like: 10 }, realm: { holds: 2, people: { self: 4000, recog: 3500, raj: 3000 }, fame: 50, like: 20, paid: 1 } };
export const STAGES = { camp: 'ค่าย', village: 'หมู่บ้าน', town: 'เมือง', realm: 'อาณาจักร' };
function setStage(st, h, stage) { const co = st.countries[TOWN.id]; h.town.stage = stage; h.town.ladder = true; co.host = h.town.host || TOWN.lord; if (stage === 'realm') delete co.rank; else co.rank = stage; }
const capital = st => st.settlements.find(t => t.prov === st.countries[TOWN.id].capital && t.seat), soldiers = st => Math.round(st.armies.reduce((n, a) => n + (a.owner === TOWN.id ? armyMen(a) : 0), 0));
export const holdings = st => { const co = st.countries[TOWN.id]; return st.provinces.filter((p, i) => p.owner === TOWN.id && i !== co.capital).length + st.settlements.filter(t => !t.seat && st.provinces[t.prov].owner === TOWN.id).length; };
const need = (text, ok, all) => ({ text, ok: !!ok, all });
// ค่ายเป็นหมู่บ้านเอง: ยุ้งข้าวไม่มีเป็นอาคาร จึงนับจากไร่นาที่สร้างเสร็จและข้าวที่เหลืออยู่ (T.rice)
export const hamlet = st => { const s = capital(st); return [need(`คน ${Math.round(s?.pop || 0)}/${STEP.village.pop}`, s?.pop >= STEP.village.pop, true), need('มีไร่นา', s?.b.farm, true)]; };
// เงื่อนไขเลื่อนขั้นถัดไปตามทาง (self อิสระ · recog ขอรับรอง · vassal ขึ้นตรง) คืนรายการ { text, ok, all } ให้หน้าจอแสดงและให้ foundTown/crown ใช้ตัดสิน all = เงื่อนไขที่ทุกทางใช้ร่วมกัน
export function stepNeeds(st, h, way) { const T = h.town, co = st.countries[TOWN.id], lord = st.countries[TOWN.lord], s = capital(st), fmt = n => Math.round(n).toLocaleString('en'), calm = T.calm ?? CARE.calm0, rice = T.rice ?? CARE.rice0, like = lord ? Math.round(recog(st, TOWN.lord)) : 0, gift = n => need(`ของกำนัล ${n} บาท`, h.money >= n);
  if (camp(h)) { const S = STEP.town, pop = way === 'vassal' ? S.vassalPop : S.pop;
    return [need(`คน ${fmt(s?.pop || 0)}/${pop}`, s?.pop >= pop), need('ตลาด', s?.b.market, true), need(`ข้าวในยุ้ง ${rice}/${S.rice} เดือน`, rice >= S.rice, true), need(`ความสงบ ${Math.round(calm)}/${S.calm}`, calm >= S.calm, true),
      ...(way === 'self' ? [need('ป้อม', st.provinces[co.capital].fort), need(`ทหาร ${soldiers(st)}/${S.men}`, soldiers(st) >= S.men)] : way === 'recog' ? [need(`กรุงศรีพอใจเรา ${like}/${S.like}`, like >= S.like), gift(TOWN.recogGift)] : [])]; }
  const S = STEP.realm, all = people(st), n = holdings(st);
  return [need(`หัวเมืองหรือเมืองลูก ${n}/${S.holds}`, n >= S.holds, true), need(`คนทั้งหมด ${fmt(all)}/${fmt(S.people[way])}`, all >= S.people[way]), need(`ข้าราชการ ${T.posts ? T.posts.length : POSTS.town}/${POSTS.town}`, !T.posts || T.posts.length >= POSTS.town, true), need(`ชื่อเสียง ${h.fame}/${S.fame}`, h.fame >= S.fame, true),
    ...(way === 'self' ? [abroad(st, h) ? need(`ต้านทัพของ${st.countries[T.host].name}ได้หนึ่งครั้ง หรือให้เขารับรองว่าเป็นอิสระ`, T.won || co.tie?.to === T.host && co.tie.k === 'free') : need('ต้านทัพปราบของกรุงศรีได้หนึ่งครั้ง', T.won || weak(st))] : way === 'recog' ? [need(`กรุงศรีพอใจเรา ${like}/${S.like}`, like >= S.like), gift(TOWN.crownGift)]
      : [need(`ส่งส่วยครบรอบ ${RULES.tributeDays / 360} ปี`, (co.paid || 0) >= S.paid), need('ช่วยศึกเมื่อเจ้าเหนือหัวเรียก', co.helped || !co.called), gift(TOWN.rajGift)])]; } // ponytail: เจ้าเหนือหัวที่ไม่เคยมีศึกให้เรียกเลย ไม่นับว่าเราไม่ช่วย ไม่งั้นทางนี้ตันโดยไม่ใช่ความผิดผู้เล่น
const lacks = (st, h, way) => { const l = stepNeeds(st, h, way).filter(n => !n.ok); return l.length ? 'ยังขาด: ' + l.map(n => n.text).join(' · ') : null; };
// เซฟที่เล่นก่อนมีขั้นหมู่บ้าน: จัดขั้นใหม่ครั้งเดียวตามคนและอาคารจริง ไม่เลื่อนให้สูงกว่าเดิม อาคาร ของ และผู้คนอยู่ครบ ข้าราชการที่เกินขั้นกลับเป็นชาวบ้าน (ชื่อเดิมยังอยู่ใน h.aud.men แต่งตั้งใหม่ได้คนเดิม)
// app.js เก็บสำเนาเซฟเดิมไว้ก่อนเรียก. เมืองที่ตั้งด้วยคน 200 ครัวเรือนหรือแยกตัวมา (ไม่มี T.self) เป็นเมืองอยู่แล้ว. คืนข้อความเมื่อมีการจัดขั้น
export function restage(st, h) { const T = h?.town, co = st.countries[TOWN.id]; if (!T?.live || T.ladder || !co) return null;
  const s = capital(st), order = Object.keys(STAGES), was = T.stage || 'town', S = STEP.town, pop = s?.pop || 0, fit = holdings(st) >= STEP.realm.holds && people(st) >= STEP.realm.people.self ? 'realm' : !T.self || s?.b.market && pop >= (co.overlord ? S.vassalPop : S.pop) || holdings(st) ? 'town' : pop >= STEP.village.pop ? 'village' : 'camp';
  const cap = was === 'camp' ? 'village' : was, stage = order[Math.min(order.indexOf(fit), order.indexOf(cap))], A = h.aud, small = stage === 'camp' || stage === 'village'; setStage(st, h, stage); if (A) A.open = null;
  if (small) { delete T.posts; delete T.punish; delete T.war; st.wars = st.wars.filter(w => !w.includes(TOWN.id)); for (const p of st.provinces) { if (p.owner === TOWN.id) p.controller = TOWN.id; if (p.siege && (p.controller === TOWN.id || p.siege.by === TOWN.id)) delete p.siege; } const drop = e => /^a_/.test(e) || e === 'parley' || stage === 'camp' && e === 'tribute'; if (h.event && drop(h.event)) h.event = null; if (h.wait) h.wait = h.wait.filter(e => !drop(e));
    if (stage === 'camp') { delete T.known; T.asked = false; delete T.demand; } else { T.known = true; T.demand ??= st.day + TOWN.season; } }
  else { const cap = stage === 'realm' ? POSTS.realm : POSTS.town; T.posts = (T.posts || JOBS.filter(j => j !== 'wang' || stage === 'realm')).slice().sort((a, b) => loyalOf(h, b) - loyalOf(h, a)).slice(0, cap); }
  return note(h, st.day, `ทบทวนฐานะของ${T.name}ตามผู้คนจริง (${Math.round(pop)} คน): ตอนนี้เป็น${STAGES[stage]} ${small ? 'ยังไม่มีข้าราชการ คนที่เคยรับตำแหน่งกลับไปเป็นชาวบ้าน' : `มีข้าราชการได้ ${stage === 'realm' ? POSTS.realm : POSTS.town} ตำแหน่ง`} อาคารและของในคลังอยู่ครบ`); }
// โจรปล้นค่าย: โจรมาจากซ่องจริงบนแผนที่ (trek.js lairOf ของเมืองที่ตั้งค่ายหรือเมืองติดกัน ที่ยังไม่ถูกปราบ และห่างไม่เกิน RAID.km) จำนวนคนคือของซ่องนั้นเสมอ (denMen) ไม่มีซ่องก็ไม่มีโจร
// มาครั้งแรกหลังรู้ตัว RAID.first วัน แล้วทุก RAID.every วัน. คนเฝ้าค่าย = แรงงานที่ว่างอยู่ (หุ่นและคนที่ไม่ได้ถูกส่งไปก่อสร้าง) + ทหาร + ป้อมระดับละ RAID.fort: ไม่น้อยกว่าโจรก็ไล่ได้
// เฝ้าไม่พอ: เสียเงินและไม้หิน RAID.take และตัวเอกเจ็บ RAID.hurt (ถึง 0 ตายจริง ทายาทรับช่วงถ้ามี). ponytail: โจรไม่เผาอาคาร และซ่องไม่โตตามของที่ปล้นได้
export const DEN = {}; // trek.js fills this with lairOf, denMen, razed when it loads (it imports this file, so this file cannot import it)
export const RAID = { km: 80, first: 120, every: 180, take: .5, hurt: 30, fort: 15, night: 2 };
// กลางคืนโจรมาบ่อยกว่ากลางวัน RAID.night เท่า ชาวค่ายหลับอยู่ช่วยได้ครึ่งเดียว แต่ป้อมที่มียามจุดไฟนับสองเท่า (dark = กำลังเฝ้าตอนกลางคืน)
export function campDen(st, geo, h) { const co = st.countries[TOWN.id], T = h.town; if (!co || !camp(h) || !DEN.lairOf) return null; const { lairOf, denMen, razed } = DEN, cl = Math.cos(T.lat * Math.PI / 180);
  const l = [co.capital, ...geo.adj[co.capital].map(e => e[0])].map(i => { const p = lairOf(geo, i); return p && !razed(h, i, st.day) && { i, n: denMen(i), pos: p, km: Math.round(Math.hypot((p[0] - T.lon) * cl, p[1] - T.lat) * 111) }; }).filter(d => d && d.km <= RAID.km).sort((a, b) => a.km - b.km)[0];
  if (!l) return null; const folk = Math.max(0, (st.settlements.find(t => t.prov === co.capital && t.seat)?.pop || 1) - 1), fort = (st.provinces[co.capital].fort || 0) * RAID.fort, men = (h.guards || 0) + st.armies.reduce((n, a) => n + (a.owner === TOWN.id ? armyMen(a) : 0), 0) + plus(h, 'guard');
  return { ...l, guard: Math.floor(folk + men + fort), dark: Math.floor(folk / 2 + men + fort * 2), at: T.raidAt }; }
function campRaid(st, geo, h) { const T = h.town, d = campDen(st, geo, h), co = st.countries[TOWN.id]; if (!d) { delete T.raidAt; return null; }
  if (T.raidAt == null) { T.raidAt = st.day + RAID.first; return note(h, st.day, `พบรอยเท้าคนแปลกหน้ารอบค่าย ซ่องโจรใกล้${geo.seats[d.i].name}มีราว ${d.n} คน อยู่ห่าง ${d.km} กม. คงมาเยือนในราว ${RAID.first} วัน`); }
  if (st.day < T.raidAt) return null; T.raidAt = st.day + RAID.every;
  const night = rnd(h) < RAID.night / (1 + RAID.night), G = night ? d.dark : d.guard, when = night ? 'เมื่อคืน ' : '';
  const gear = plus(h, 'guard') && h.kit.filter(k => ITEMS[k]?.fx?.guard).sort((a, b) => ITEMS[b].fx.guard - ITEMS[a].fx.guard)[0]; // ของที่ทำให้เฝ้าอยู่ ต้องบอกให้รู้
  if (G >= d.n) return note(h, st.day, `${when}โจร ${d.n} คนจากซ่องใกล้${geo.seats[d.i].name}มาถึงค่าย ${gear && G - plus(h, 'guard') < d.n ? `เจอ${ITEMS[gear].name}เข้าก็แตกหนี ถ้าไม่มีของนี้คงถูกปล้น` : `เห็นกำลังเฝ้าค่าย ${G} ก็ถอยกลับเข้าป่า`} (${apply(h, { fame: 2 })})`);
  const S = co.stock ??= {}, lost = ['wood', 'stone'].map(g => { const n = Math.floor((S[g] || 0) * RAID.take); S[g] = (S[g] || 0) - n; return n; }), money = Math.floor(Math.max(0, h.money) * RAID.take);
  const text = note(h, st.day, `${when}โจร ${d.n} คนจากซ่องใกล้${geo.seats[d.i].name}บุกปล้นค่าย กำลังเฝ้ามีแค่ ${G} เสียไม้ ${lost[0]} หิน ${lost[1]} (${apply(h, { money: -money })}) และคุณถูกทำร้าย`);
  const hurt = Math.round(RAID.hurt * mul(h, 'hurt')); if ((h.hp ?? 100) <= hurt) { h.hp = 60; kin(h, st.day, true); } else h.hp = (h.hp ?? 100) - hurt; return text; }
export function foundTown(st, geo, h, way) {
  const T = h.town, lord = st.countries[TOWN.lord], no = reason => ({ ok: false, reason }); if (!camp(h)) return no('เป็นเมืองอยู่แล้ว'); if (T.stage === 'camp') return no(`ยังเป็นค่าย จะเป็นหมู่บ้านเองเมื่อมีคน ${STEP.village.pop} คนและมีไร่นา`);
  if (st.countries[TOWN.id].overlord && way !== 'vassal') return no('หมู่บ้านนี้ขึ้นกับกรุงศรีอยู่ ตั้งเป็นเมืองขึ้นได้ทางเดียว');
  if (way !== 'self' && (!lord || atWar(st, TOWN.id, TOWN.lord))) return no('ไม่มีกรุงศรีให้ไปขอ หรือกำลังรบกันอยู่');
  const lack = lacks(st, h, way); if (lack) return no(lack);
  if (way === 'recog') { apply(h, { money: -TOWN.recogGift }); lord.treasury += TOWN.recogGift; like(st, TOWN.id, TOWN.lord, 20); T.asked = T.known = true; }
  if (way === 'vassal') { if (st.countries[TOWN.id].overlord !== TOWN.lord) vassalize(st, geo, h); T.asked = T.known = true; }
  if (way === 'self') { T.known = true; T.asked = false; T.demand = st.day + TOWN.season; }
  setStage(st, h, 'town'); T.posts = [];
  return { ok: true, text: note(h, st.day, `${h.name}สถาปนา${T.name}เป็นเมือง ${{ self: 'ด้วยตัวเอง ไม่ขึ้นกับใคร ข่าวนี้จะถึงเจ้าของแผ่นดินแน่', recog: 'โดยกรุงศรีรับรองว่าเป็นบ้านเมืองที่ปกครองตัวเอง', vassal: 'ในฐานะเมืองขึ้นของกรุงศรี ได้การคุ้มครองแลกกับส่วย' }[way]} จากนี้แต่งตั้งข้าราชการได้ ${POSTS.town} ตำแหน่ง และมีว่าราชการทุกฤดู (${apply(h, { fame: TOWN.foundFame })})`) };
}
// เริ่มเกมแบบเจ้าเมืองเล็ก (หน้าสร้างตัวละคร): กรุงศรีตั้งให้ครองเมืองที่มีชาวบ้านตามมาแล้ว จึงขึ้นกับกรุงศรีและส่งส่วยตั้งแต่วันแรก
export function startLord(st, geo, h) { const T = h.town; if (st.countries[TOWN.id].overlord !== TOWN.lord) vassalize(st, geo, h); T.asked = T.known = true; setStage(st, h, 'town'); T.posts = []; note(h, st.day, `กรุงศรีอยุธยาตั้งให้${h.name}ครอง${T.name}พร้อมชาวบ้าน ${st.settlements.find(t => t.prov === h.prov && t.seat)?.pop || 0} คน แลกกับส่วยทุกเดือน`); }
// ข้าราชการ: เมืองแต่งตั้งได้ POSTS.town ตำแหน่ง อาณาจักร POSTS.realm จาก JOBS (T.posts). เรื่องของตำแหน่งที่ว่างไม่มีใครนำมาเสนอในว่าราชการ ปัญหานั้นจึงโตไปเงียบ ๆ
// สหาย AI คนในเรือน และผู้ใหญ่บ้านมาเองเสมอ. เมืองจากเซฟเก่าไม่มี T.posts = มีครบทุกตำแหน่งเหมือนเดิม. ปลดแล้วคนนั้นจากไป คนใหม่เริ่มใจที่ AUD.loyal0
// อาณาจักรมีจตุสดมภ์: กรมนา (granary) กรมคลัง (clerk) กรมเวียง (elder) เป็นตำแหน่งเดิมที่เปลี่ยนชื่อตามขั้น และกรมวัง (wang) ที่ตั้งได้เฉพาะอาณาจักร ดูแลเมืองขึ้น
export const POSTS = { town: 3, realm: 5 }, JOBS = ['general', 'granary', 'clerk', 'abbot', 'mason', 'elder', 'wang'], MINISTRY = { granary: 'เสนาบดีกรมนา ', clerk: 'เสนาบดีกรมคลัง ', elder: 'เสนาบดีกรมเวียง ', wang: 'เสนาบดีกรมวัง ', general: 'แม่ทัพ' };
export const postName = (h, who) => h.town?.stage === 'realm' && MINISTRY[who] || OFFICERS[who];
export const postCap = h => h.town?.stage === 'realm' ? POSTS.realm : POSTS.town;
export function appoint(st, h, who) { const T = h.town, P = T?.posts, A = h.aud ??= { loyal: {}, snubs: {} }; if (!P || !JOBS.includes(who)) return { ok: false, reason: 'เมืองนี้มีข้าราชการครบอยู่แล้ว' }; if (who === 'wang' && T.stage !== 'realm') return { ok: false, reason: 'กรมวังมีได้เมื่อเป็นอาณาจักร' };
  if (P.includes(who)) { const name = officer(st, h, who); P.splice(P.indexOf(who), 1); delete A.men?.[who]; delete A.mood?.[who]; delete A.loyal[who]; return { ok: true, text: note(h, st.day, `ปลด${name}ออกจากตำแหน่ง`) }; }
  if (P.length >= postCap(h)) return { ok: false, reason: `แต่งตั้งได้ ${postCap(h)} ตำแหน่ง ต้องปลดคนเดิมก่อน หรือสถาปนาเป็นอาณาจักร` };
  P.push(who); return { ok: true, text: note(h, st.day, `แต่งตั้ง${officer(st, h, who)}`) }; }
// ขั้นอาณาจักร: เมืองที่ไม่ขึ้นกับใครสถาปนาเป็นอาณาจักรได้ 2 ทาง ทั้งสองทางต้องครบ stepNeeds · self = ประกาศเอง ต้องเคยต้านทัพปราบได้แล้ว (T.won) กรุงศรีไม่พอใจ · recog = ถวายของกำนัล TOWN.crownGift ให้กรุงศรีรับรอง
// ได้ตำแหน่งข้าราชการเป็น POSTS.realm และชื่อเสียง TOWN.crownFame. ponytail: เสนาบดีสี่กรมและเมืองขึ้นของเราเองยังไม่มี
// a market sells what the stores hold beyond SELL.keep, every month: the only way timber and stone turn into money (starting values)
// ตลาดห้ามขายของที่ต้องใช้: keep พอสร้างป้อมระดับสูงสุด และเมื่อรู้วิชาครบแล้วเก็บเพิ่มให้พอก้าวสู่ยุคถัดไป (เดิมขายจนเหลือ 100 จึงขึ้นยุคไม่ได้ตลอดเกม)
export const SELL = { keep: 150, wood: .5, stone: 1 };
export const keepOf = (co, g) => Math.max(SELL.keep, TREE.era.after.every(a => co.know?.[a]) && co.tech.land < 10 ? studyMats(co, 'era')[g] : 0);
function sell(st, h) { const co = st.countries[TOWN.id], seat = st.settlements.find(t => t.prov === co.capital && t.seat), S = co.stock; if (!seat?.b.market || !S) return; let gain = 0; const sold = [];
  for (const g of ['wood', 'stone']) { const n = Math.floor((S[g] || 0) - keepOf(co, g)); if (n > 0) { S[g] -= n; gain += n * SELL[g] * seat.b.market; sold.push(`${g === 'wood' ? 'ไม้' : 'หิน'} ${n}`); } }
  if (gain >= 1) note(h, st.day, `ตลาดขาย${sold.join(' ')}ที่เหลือใช้ (${apply(h, { money: Math.floor(gain) })})`); }
export function crown(st, geo, h, way) { const T = h.town, co = st.countries[TOWN.id], lord = st.countries[TOWN.lord], no = reason => ({ ok: false, reason });
  if (!T?.live || !co || camp(h) || T.stage === 'realm') return no('ต้องเป็นเมืองก่อน'); if (co.overlord && way !== 'raj') return no('ยังเป็นเมืองขึ้นอยู่ ขอให้เจ้าเหนือหัวยกขึ้นเป็นประเทศราช หรือประกาศอิสระก่อน');
  if (way === 'raj' && !st.countries[co.overlord]) return no('ต้องเป็นเมืองขึ้นของใครก่อน'); if (way === 'recog' && (!lord || atWar(st, TOWN.id, TOWN.lord))) return no('ไม่มีกรุงศรีให้ไปขอ หรือกำลังรบกันอยู่');
  const lack = lacks(st, h, way); if (lack) return no(lack);
  if (way === 'raj') { const L = st.countries[co.overlord]; apply(h, { money: -TOWN.rajGift }); L.treasury += TOWN.rajGift; like(st, TOWN.id, co.overlord, 10); } else
  if (way === 'recog') { apply(h, { money: -TOWN.crownGift }); lord.treasury += TOWN.crownGift; like(st, TOWN.id, TOWN.lord, 10); T.asked = T.known = true; }
  else if (lord && !atWar(st, TOWN.id, TOWN.lord)) { like(st, TOWN.id, TOWN.lord, -30); T.asked = T.known = true; delete T.punish; } // เขายกมาปราบแล้วครั้งหนึ่งและไม่สำเร็จ จึงได้แต่ไม่พอใจ
  setStage(st, h, 'realm'); T.posts ??= [...JOBS].slice(0, POSTS.town);
  return { ok: true, text: note(h, st.day, `${h.name}สถาปนา${T.name}เป็นอาณาจักร ${way === 'raj' ? `${st.countries[co.overlord].name}ยกขึ้นเป็นประเทศราช ยังส่งส่วยเหมือนเดิม` : way === 'recog' ? 'กรุงศรีส่งราชสาส์นรับรอง' : 'กรุงศรีไม่พอใจแต่ปราบไม่สำเร็จมาแล้ว'} แต่งตั้งข้าราชการได้ ${POSTS.realm} ตำแหน่ง (${apply(h, { fame: TOWN.crownFame })})`) }; }
// ทุกต้นเดือนหลัง monthEnd: ผลของภาษีและการเกณฑ์ต่อพลเมือง สถานีการค้า และท่าทีของกรุงศรีต่อเมืองอิสระ คืนข้อความข่าว (ถ้ามี)
export function townMonth(st, geo, h) {
  GEO = geo;
  const T = h.town, co = st.countries[TOWN.id]; if (!T?.live) return; if (co) co.ruler = h.name;
  if (!co || !st.provinces.some(p => p.owner === TOWN.id)) { T.live = false; T.lost = true; if (st.player === TOWN.id) st.player = null; return note(h, st.day, `${T.name}ไม่ใช่ของคุณอีกแล้ว คุณกลับเป็นสามัญชน`); }
  if (h.me) co.me = realmMe(h); unload(st, geo, h);
  sell(st, h);
  fiefMonth(st, h);
  if (T.self) co.manpower = Math.max(co.manpower, TOWN.self.bots + Math.round((st.settlements.find(t => t.prov === co.capital && t.seat)?.pop || 0) * TOWN.self.call) - st.queue.reduce((n, q) => n + (q.by === TOWN.id && q.men || 0), 0));
  // ครัวเรือนที่ชักชวนมาได้หลังตั้งเมือง ย้ายเข้าเมืองตอนต้นเดือน (เมืองโตจากชื่อเสียงและผู้ติดตาม)
  if (h.folk > 0) { const seat = st.settlements.find(t => t.prov === co.capital && t.seat), n = h.folk * TOWN.self.house; if (seat) { seat.pop += n; h.folk = 0; note(h, st.day, `ผู้ติดตามย้ายเข้า${T.name} ${n} คน`); } }
  // เมืองหลวงถูกยึดครบ TOWN.fall เดือน: ผู้ยึดผนวกเมือง (สันติภาพแบบผนวกของ sim) แล้วรอบถัดไปจะเข้าเงื่อนไขเสียเมืองข้างบน
  const occ = st.provinces[co.capital].controller; T.held = occ && occ !== TOWN.id ? (T.held || 0) + 1 : 0;
  if (T.held >= TOWN.fall) { const r = command(st, geo, { type: 'peace', by: occ, target: TOWN.id, annex: true }); if (r.ok) return note(h, st.day, `${T.name}ถูก${st.countries[occ]?.name || 'ข้าศึก'}ยึดไว้นานเกินไป ผู้คนยอมสวามิภักดิ์ต่อผู้ยึด`); }
  if (T.mode === 'free' && co.overlord === TOWN.lord) { T.mode = 'vassal'; T.asked = true; } // submitted by letter or treaty
  if (T.mode === 'vassal' && !co.overlord) { T.mode = 'free'; T.known = T.asked = true; delete co.tribute; }
  const tax = Object.values(TAX).find(t => t[0] === co.taxRate) || TAX.mid, levy = LEVY[co.levy] || LEVY[6], f = 1 + tax[2] + levy[1];
  if (f !== 1) for (const t of st.settlements) if (st.provinces[t.prov].controller === TOWN.id) t.pop = Math.max(1, Math.round(t.pop * f));
  townCare(st, geo, h, co); townRites(st, h, co);
  co.treasury += TOWN.postGold * FOREIGN.filter(id => st.countries[id] && recog(st, id) >= TOWN.post).length;
  // ทัพปราบ = TOWN.force เท่าของกำลังเรา (เอกสารออกแบบ) ไม่ใช่ทั้งกองทัพกรุงศรี: ตั้งโควตาให้ march ของ sim ทุกเดือนตามกำลังเราตอนนั้น (ตั้งไว้ตั้งแต่ยามสงบ ทัพแรกจึงถูกจำกัดด้วย)
  // ระหว่างศึก คนที่ตายหักจากโควตา (sim.js battles) เติมได้เฉพาะเมื่อเรามีทหารมากกว่าตอนเริ่ม. เหลือไม่ถึง TOWN.broken ของทัพที่ยกมาและเมืองยังเป็นของเรา: เขาถอนทัพ
  const L = st.countries[TOWN.lord], fight = atWar(st, TOWN.id, TOWN.lord);
  if (L && T.war && !fight) T.beat = T.war >= TOWN.parley || (L.quota?.[TOWN.id] ?? 0) < (T.hosts?.[TOWN.lord] || 0) / 2; // สงบศึกแล้ว: นับว่าต้านได้เมื่อทัพเขาเสียเกินครึ่ง หรือเรายืนมาครบปี
  // ทุกแคว้นที่มาตีเมืองผู้เล่นใช้กติกาเดียวกัน (พม่าด้วย): เฉพาะทัพที่มาหาเรา ศึกของเขากับแคว้นอื่นไม่ถูกจำกัด. ขั้นต่ำโตตามผู้คน อาณาจักรใหญ่ที่ไม่มีทหารจึงไม่ได้เปรียบ
  const host = Math.max(TOWN.forceMin, Math.round(people(st) * TOWN.forcePop), Math.round(TOWN.force * soldiers(st))), hosts = T.hosts ??= typeof T.host === 'number' ? { [TOWN.lord]: T.host } : {}; if (typeof T.host === 'number') delete T.host; if (typeof co.host === 'number') co.host = TOWN.lord; // รุ่นวันที่ 27 ธ.ค. เคยเก็บตัวเลขทับชื่อเจ้าของแดนไว้ใน T.host
  for (const [id, c] of Object.entries(st.countries)) { if (id === TOWN.id) continue; const Q = c.quota ??= {}, on = atWar(st, TOWN.id, id), was = on ? hosts[id] ?? Q[TOWN.id] ?? host : 0, now = Math.max(was, host); Q[TOWN.id] = on ? (Q[TOWN.id] ?? was) + now - was : host; if (on) hosts[id] = now; else delete hosts[id];
    if (!on || Q[TOWN.id] >= now * TOWN.broken || st.provinces[co.capital].controller !== TOWN.id) continue; if (id === TOWN.lord) T.beat = true; if (id === T.host) T.won = true;
    const home = st.armies.filter(a => a.owner === id && a.host === TOWN.id); command(st, geo, { type: 'peace', by: id, target: TOWN.id }); for (const a of home) if (a.prov !== c.capital) command(st, geo, { type: 'move', army: a.id, to: c.capital, by: id });
    if (id !== TOWN.lord) note(h, st.day, `${c.name}เสียคนไปมากที่${T.name} จึงถอนทัพกลับและพักรบกับเรา`); }
  const war = atWar(st, TOWN.id, TOWN.lord);
  if (T.punish && st.day >= T.punish) { delete T.punish; if (!war && st.countries[TOWN.lord] && !weak(st) && co.overlord !== TOWN.lord) { command(st, geo, { type: 'declare', by: TOWN.lord, target: TOWN.id }); return note(h, st.day, `กรุงศรีประกาศว่า${h.name}เป็นกบฏ และยกทัพมาปราบ${T.name}`); } }
  if (war) { T.war = (T.war || 0) + 1; if (T.war === TOWN.parley) ask(h, 'parley'); }
  else if (T.war) { T.war = 0; if (!co.overlord && !T.rebel && !T.won && !T.beat) { T.punish = st.day + RULES.truceDays + TOWN.season; return note(h, st.day, `กรุงศรียอมพักรบกับ${T.name} แต่ทัพของเขายังอยู่เกือบครบ เมื่อพ้นสัญญาพักรบ ${RULES.truceDays / 365} ปีเขาคงกลับมาอีก`); } if (!co.overlord && (T.rebel || !T.won)) { T.won = true; delete T.rebel; return note(h, st.day, `${T.name}ยืนหยัดต้านทัพปราบของกรุงศรีได้ (${apply(h, { fame: 100 })})`); } }
  if (T.stage === 'camp' && hamlet(st).every(n => n.ok)) { setStage(st, h, 'village'); T.known = true; T.demand ??= st.day + TOWN.season; return note(h, st.day, `มีคนมาอยู่ที่${T.name}ครบ ${STEP.village.pop} คน และมีไร่นาเลี้ยงกันเองได้ ที่นี่กลายเป็นหมู่บ้านแล้ว มีผู้ใหญ่บ้านคอยดูแล ${abroad(st, h) ? `ข่าวไปถึง${st.countries[T.host].name} เจ้าของแผ่นดินนี้ ${st.countries[TOWN.id].remote ? 'แต่ที่นี่ไกลจากเมืองของเขาจนไม่มีใครใส่ใจ' : 'เขาคงส่งคนมาถามว่าเราเป็นใคร'}` : st.countries[TOWN.id].remote === TOWN.lord ? 'ที่นี่ไกลจากเมืองของกรุงศรีจนยังไม่มีใครใส่ใจ' : `ข่าวไปถึงข้าหลวงกรุงศรี เขาจะมาถามเรื่องส่วยในราว ${TOWN.season} วัน`}`); }
  if (camp(h)) { const r = campRaid(st, geo, h); if (r) return r; }
  const lord = st.countries[TOWN.lord]; if (T.stage === 'camp' || T.stage === 'village' && co.remote === TOWN.lord || T.mode !== 'free' || T.asked || abroad(st, h) || !lord || weak(st) || atWar(st, TOWN.id, TOWN.lord)) return; // a camp is beneath the crown's notice: tribute is asked of towns
  if (recog(st, TOWN.lord) >= TOWN.equal - Math.max(0, legit(h))) { T.asked = true; return note(h, st.day, `กรุงศรียอมรับ${T.name}เป็นบ้านเมืองที่ปกครองตัวเอง`); }
  if (h.rel.voc >= TOWN.protect) return; // ฮอลันดาคุ้มครอง: กรุงศรีลังเลเพราะกระทบการค้า (ponytail: ผู้คุ้มครองยังไม่ขอสิทธิ์เพิ่มรายปี)
  if (!T.known) { const see = (T.near ? 1 : TOWN.spot) * (landOf(geo, co.capital).hide ?? 1); if (see < 1 && rnd(h) >= see) return; T.known = true; T.demand = st.day + 30 * int(h, 1, 3); return note(h, st.day, `ข่าวเรื่อง${T.name}ไปถึงกรุงศรีแล้ว`); }
  if (st.day >= T.demand && (st.settlements.find(t => t.prov === co.capital && t.seat)?.pop || 0) >= TOWN.heads) { T.asked = true; ask(h, 'tribute'); } // ponytail: เมืองที่คนยังไม่ถึง TOWN.heads ไม่มีอะไรให้เก็บส่วย ข้าหลวงยังไม่มา
}
EVENTS.parley = { auto: true, title: 'กรุงศรีเปิดเจรจา', text: 'ศึกยืดเยื้อมาครบปี ราชทูตจากกรุงศรีมาถึงพร้อมข้อเสนอ: ยอมเป็นเมืองขึ้นที่ปกครองตัวเอง ส่งส่วยตามธรรมเนียม แล้วเลิกแล้วต่อกัน',
  choices: [
    { label: `รับข้อเสนอ เป็นเมืองขึ้น ส่งส่วย ${TOWN.tribute * 100}%`, e: ['สงครามยุติ เมืองของคุณได้รับการยอมรับ', {}], run: (st, geo, h) => { command(st, geo, { type: 'vassal', by: TOWN.lord, target: TOWN.id }); st.countries[TOWN.id].tribute = TOWN.tribute; h.town.mode = 'vassal'; delete h.town.rebel; } },
    { label: 'ปฏิเสธ รบต่อ', e: ['ราชทูตกลับไปมือเปล่า', { fame: 5 }] }] };

// ---------- ยศ ศักดินา และรับราชการ (เอกสารออกแบบหัวข้อ "ยศ ศักดินา และตำแหน่ง") ----------
// [ยศ, ศักดินา, ไพร่ในสังกัดสูงสุด, ชื่อเสียงที่ต้องมี] · ponytail: ยังไม่มีวังหน้า สภาขุนนาง และตำแหน่งรายชื่อ (ตำแหน่งว่าง = ทอยโอกาส)
export const RANKS = [['ไพร่', 20, 0, 0], ['พัน', 100, 50, 50], ['หมื่น', 300, 150, 150], ['ขุน', 600, 300, 300], ['หลวง', 1000, 1000, 600], ['พระ', 3000, 2000, 1000], ['พระยา', 5000, 4000, 2000], ['เจ้าพระยา', 10000, 8000, 3500]]
  .map(([name, sakdina, men, fame]) => ({ name, sakdina, men, fame }));
export const SERVE = { patron: 30, favor: 20, vacancy: .5, king: 5, govern: 3, loyal: 60, pay: 20, minMen: 50, win: 30, lose: 20 };
export const PATRONS = ['lek', 'phet'];
export const title = h => h.throne ? `สมเด็จพระเจ้า${h.name}` : (h.rank ? `${RANKS[h.rank].name} ` : '') + h.name;
Object.assign(ACTIONS, {
  // มูลนาย-ลูกน้อง: ทางเดียวที่สามัญชนจะได้ยศ
  patron: { name: '🙇 ฝากตัวเป็นลูกน้อง', hint: `ขุนนางที่สนิทถึง ${SERVE.patron} รับเป็นมูลนาย`, can: (h, who) => h.town?.live ? 'เจ้าเมืองอิสระไม่ขึ้นกับมูลนาย' : !PATRONS.includes(who) ? 'คนนี้รับลูกน้องไม่ได้' : h.patron === who ? 'เป็นมูลนายอยู่แล้ว' : h.rel[who] < SERVE.patron && `ต้องสนิทกับ${PEOPLE[who].name}ถึง ${SERVE.patron}`,
    run: (h, who) => { h.patron = who; return [`${PEOPLE[who].name}รับคุณเข้าสังกัด`, { fame: 5 }]; } },
  // เลื่อนยศ: ครบ 4 ข้อ คือ ชื่อเสียงถึง, ตำแหน่งว่าง, มูลนายเสนอชื่อ, ผู้แต่งตั้งเห็นชอบ (ตั้งแต่พระขึ้นไป = พระนารายณ์)
  promote: { name: '⬆ ขอเลื่อนยศ', hint: 'ต้องมีมูลนาย ชื่อเสียงถึงเกณฑ์ และตำแหน่งว่าง', can: h => { const n = RANKS[(h.rank || 0) + 1], by = (h.rank || 0) + 1 >= SERVE.king ? 'narai' : h.patron;
      return !n ? 'ยศสูงสุดแล้ว' : !h.patron ? 'ต้องมีมูลนายเสนอชื่อ' : h.fame < n.fame ? `ยศ${n.name}ต้องมีชื่อเสียง ${n.fame}` : h.rel[by] <= SERVE.favor && `${PEOPLE[by].name}ต้องเห็นชอบ (ความสัมพันธ์เกิน ${SERVE.favor})`; },
    run: h => rnd(h) < SERVE.vacancy ? (h.rank = (h.rank || 0) + 1, [`ได้เลื่อนเป็น${RANKS[h.rank].name} ศักดินา ${RANKS[h.rank].sakdina} คุมไพร่ได้ ${RANKS[h.rank].men}`, { fame: 5 }]) : ['ยังไม่มีตำแหน่งว่าง ต้องรอ', {}] },
  duty: { name: '📜 ทำราชการ', hint: 'งานที่มูลนายมอบ สำเร็จได้ชื่อเสียง 10-50 ตามยศ', can: h => !h.rank && 'ต้องมียศก่อน',
    run: h => rnd(h) < .7 ? ['งานที่ได้รับมอบสำเร็จเรียบร้อย', { fame: int(h, 10, Math.min(50, 10 + h.rank * 8)), rel: h.patron ? { [h.patron]: 2 } : {} }] : ['งานพลาด ถูกตำหนิต่อหน้าขุนนาง', { fame: -5, rel: h.patron ? { [h.patron]: -3 } : {} }] },
  muster: { name: '🪖 เกณฑ์ไพร่เข้าสังกัด', hint: 'เพิ่มไพร่ในสังกัดจนเต็มตามยศ', can: h => !h.rank ? 'ต้องมียศก่อน' : h.camp ? 'ไพร่ออกศึกอยู่' : h.men >= RANKS[h.rank].men && 'ไพร่เต็มตามยศแล้ว',
    run: h => ['สักเลกไพร่สมเข้าสังกัด', { men: Math.ceil(RANKS[h.rank].men / 4) }] },
  // เจ้าเมือง: ยศขุนขึ้นไป ได้ไปครองเมืองเล็กที่สุดของกรุงศรี (เมืองจัตวา)
  post: { name: '🏯 ขอไปเป็นเจ้าเมือง', hint: 'ยศขุนขึ้นไป', can: (h, a, st) => h.post ? 'เป็นเจ้าเมืองอยู่แล้ว' : (h.rank || 0) < SERVE.govern ? 'ต้องเป็นขุนขึ้นไป' : h.town ? 'มีเมืองของตัวเองแล้ว' : !postTown(st) && 'ไม่มีเมืองว่าง',
    run: (h, a, st) => { const t = postTown(st); h.post = { prov: t.prov, name: t.name, loyal: 20 }; h.prov = t.prov; return [`ได้รับท้องตราไปเป็นเจ้าเมือง${t.name}`, { fame: 10 }]; } },
  tend: { name: '🏛 ดูแลบ้านเมือง', hint: 'เพิ่มความภักดีของเมืองต่อคุณ', can: h => !h.post && 'ต้องเป็นเจ้าเมืองก่อน', run: h => { const d = int(h, 4, 8); h.post.loyal = clamp(h.post.loyal + d, 0, 100); return [`ชำระความ ซ่อมทำนบ ดูแลไพร่ฟ้าเมือง${h.post.name} (ความภักดีเมือง +${d})`, { fame: 3 }]; } },
});
// เมืองของกรุงศรีที่เล็กที่สุดและไม่ใช่เมืองหลวง
const postTown = st => st?.countries[TOWN.lord] && st.settlements.filter(t => t.seat && t.prov !== st.countries[TOWN.lord].capital && st.provinces[t.prov].owner === TOWN.lord && st.provinces[t.prov].controller === TOWN.lord).sort((a, b) => a.pop - b.pop || a.id - b.id)[0];
// ออกศึก: ไพร่ในสังกัดเป็นกองทัพของกรุงศรี (ทัพตามบทของ sim: a.goal) มุ่งไปเมืองข้าศึกที่ใกล้สุด รบและล้อมเมืองตามระบบเดิม
export function campaign(st, geo, h) {
  const no = reason => ({ ok: false, reason }), lord = st.countries[TOWN.lord]; if (!h.rank) return no('ต้องมียศก่อน'); if (h.camp) return no('ออกศึกอยู่แล้ว'); if (h.town?.live || !lord) return no('ไม่ได้รับราชการกับกรุงศรี');
  if ((h.men || 0) < SERVE.minMen) return no(`ต้องมีไพร่ในสังกัด ${SERVE.minMen} คน`);
  const foes = st.wars.filter(w => w.includes(TOWN.lord)).map(w => w[0] === TOWN.lord ? w[1] : w[0]); if (!foes.length) return no('กรุงศรีไม่ได้มีศึกกับใคร');
  let goal = -1, best = Infinity; st.provinces.forEach((p, i) => { if (!foes.includes(p.controller)) return; const d = travelDays(st, geo, lord.capital, i); if (d < best) { best = d; goal = i; } });
  if (goal < 0) return no('ไม่มีทางเดินทัพไปถึงข้าศึก');
  const id = st.nextId++; st.armies.push({ id, owner: TOWN.lord, prov: lord.capital, units: { levy: h.men }, morale: 1, path: null, km: 0, goal, general: { name: title(h), skill: Math.min(3, Math.floor(h.rank / 2)) } });
  h.camp = { army: id, goal, men: h.men, day: st.day }; h.men = 0;
  return { ok: true, text: note(h, st.day, `${title(h)}คุมไพร่ ${h.camp.men} คนยกไปตี${geo.seats[goal].name || 'เมืองข้าศึก'}`) };
}
// แยกตัวจากตำแหน่งเจ้าเมือง (ทาง 1): เมืองที่ครองกลายเป็นฝ่ายของผู้เล่น เสียยศ ขุนนางในกรุงเสื่อมศรัทธา กรุงศรียกมาปราบใน 2-6 เดือนตามระยะทาง
export function secede(st, geo, h) {
  const no = reason => ({ ok: false, reason }), P = h.post; if (!P) return no('ต้องเป็นเจ้าเมืองก่อน'); if (h.town || st.countries[TOWN.id]) return no('มีเมืองของตัวเองแล้ว');
  if (P.loyal < SERVE.loyal) return no(`ความภักดีของเมืองต่อคุณต้องถึง ${SERVE.loyal}`); if (h.camp) return no('ไพร่ของคุณออกศึกอยู่');
  if (st.provinces[P.prov].owner !== TOWN.lord) return no('เมืองนี้ไม่ได้อยู่ใต้กรุงศรีแล้ว');
  const seat = geo.seats[P.prov], r = addRealm(st, geo, { id: TOWN.id, name: P.name, color: '#d9b24a', prov: P.prov, men: Math.max(100, h.men || 0), force: true }); if (!r.ok) return r;
  const co = st.countries[TOWN.id], days = travelDays(st, geo, st.countries[TOWN.lord].capital, P.prov);
  Object.assign(co, { treasury: 30, manpower: 500, ruler: h.name, story: `${title(h)} อดีตเจ้าเมือง${P.name}ผู้มีความรู้จากอนาคต แยกตัวจากกรุงศรีอยุธยา`, taxRate: 1, levy: 6 });
  st.player = TOWN.id; like(st, TOWN.id, TOWN.lord, -30);
  h.town = { name: P.name, lon: seat.lon, lat: seat.lat, mode: 'free', live: true, rebel: true, known: true, asked: true, near: days <= TOWN.nearDays, punish: st.day + 30 * clamp(Math.ceil(days / 7), 2, 6) };
  setStage(st, h, 'town'); h.town.posts = [];
  h.rank = 0; h.patron = null; h.post = null; h.men = 0; h.rebel = true; apply(h, { rel: { lek: -30, phet: -30, narai: -30 } });
  return { ok: true, text: note(h, st.day, `${h.name}ประกาศแยก${P.name}ออกจากกรุงศรี ยศและมูลนายสิ้นไป ทัพปราบจะมาถึงในราว ${Math.round((h.town.punish - st.day) / 30)} เดือน`) };
}
// ทุกต้นเดือน: เบี้ยหวัดรายปี (ศักดินา ÷ 100) ส่วยเจ้าเมือง และผลของศึกที่ออกไป คืนข้อความข่าว (ถ้ามี)
export function serviceMonth(st, geo, h) {
  if (h.rank && st.day % 360 === 0) note(h, st.day, `รับเบี้ยหวัดประจำปี (${apply(h, { money: Math.round(RANKS[h.rank].sakdina / 100) })})`);
  if (h.post) { if (st.provinces[h.post.prov].controller !== TOWN.lord) { const n = h.post.name; h.post = null; return note(h, st.day, `เมือง${n}หลุดมือกรุงศรี คุณเสียตำแหน่งเจ้าเมือง`); } h.money += SERVE.pay; }
  const C = h.camp; if (!C) return; const a = st.armies.find(x => x.id === C.army);
  if (a && a.goal != null) return; // ยังเดินทัพหรือล้อมเมืองอยู่
  const lost = !a && st.log.some(e => e.t === 'destroyed' && e.army === C.army && e.day >= C.day), c = st.provinces[C.goal].controller, won = c === TOWN.lord || allies(st, TOWN.lord).includes(c);
  const back = lost ? 0 : Math.min(RANKS[h.rank || 0].men, a ? armyMen(a) : Math.round(C.men * .8)); if (a) st.armies.splice(st.armies.indexOf(a), 1); // ไม่เจอทัพและไม่มีข่าวแตกทัพ = ถูกรวมเข้าทัพหลวงหลังเสร็จศึก
  h.camp = null; h.men = back; const where = geo.seats[C.goal].name || 'เมืองข้าศึก';
  return note(h, st.day, lost ? `ทัพของคุณแตกยับที่${where} (${apply(h, { fame: -SERVE.lose })})` : won ? `ตี${where}ได้ ไพร่กลับมา ${back} คน (${apply(h, { fame: SERVE.win + Math.round(C.men / 20) })})` : `ศึกที่${where}ยุติ ไพร่กลับมา ${back} คน (${apply(h, { fame: 5 })})`);
}

// ---------- ค่าเมืองละเอียด (เอกสารออกแบบ: ค่าเมือง): ความสงบ 0-100 · อัตราไพร่หนี 0-60% · ข้าวในยุ้ง (นับเป็นเดือนที่เลี้ยงเมืองได้) ----------
// ภาษีหนักและเกณฑ์แรงงานมากได้เงินและคนเร็ว แต่ความสงบตก ไพร่หนี ข้าวได้น้อย · ตัวเลขเป็นค่าตั้งต้น
// ponytail: มีเฉพาะเมืองของผู้เล่น (เก็บใน h.town) เมืองอื่นในโลกไม่มีค่าเหล่านี้ · ไพร่หนี = กำลังพลสำรองรั่วเดือนละ (อัตรา ÷ 12) · ยังไม่มีขุดคลอง ตลาด กรมการ ส่วยแทนแรง
// work = แรงงานจากกำลังคนของเมืองที่งานก่อสร้างใช้ไป (ผู้ใช้สั่ง: สร้างด้วยมือตัวเอง ไม่ใช้เงิน) · cost = เงิน เหลือเฉพาะการซื้อ (ข้าว)
export const CARE = { calm0: 60, mend: 1, rice0: 6, riceMax: 24, crop: 13.5, rain: [.6, 1.2], cropLevy: { 4: 1.1, 6: 1, 8: .85 }, hungry: -5, leave: .98, fleeNear: 10, fleeFar: 25, fleeCap: 60, fleeBad: 30,
  levyFlee: { 4: -.5, 6: 0, 8: .5 }, levyCalm: { 4: 2, 6: 0, 8: -1 }, taxCalm: { low: 1, mid: 0, high: -2 }, unrest: 40, unrestFlee: 1, rainWar: 2, warCalm: -1, shift: -1, warRice: .5,
  bandit: 30, banditLoss: .1, revolt: 15, revoltOdds: .2, revoltPop: .9, revoltFame: -10, revoltCalm: 40,
  census: { name: 'สำรวจสักเลกไพร่ ได้ไพร่เข้าบัญชีเพิ่ม แต่ชาวบ้านไม่พอใจ', men: .02, calm: -5, wait: 360 }, patrol: { name: 'ส่งทหารออกปราบโจร บ้านเมืองสงบขึ้น', men: 100, calm: 10, wait: 30 },
  temple: { name: 'บูรณะวัดประจำเมือง', work: 40, calm: 5, monk: 10, fame: 5, wait: 360 }, grain: { name: 'ซื้อข้าวเข้ายุ้งฉาง', cost: 100, rice: 2 },
  // งานเมืองชุดสอง: คลองเพิ่มผลผลิตทีละสาย · กรมการเมืองลดโจรและทำงานจุกจิกแทน (ซื้อข้าวเองเมื่อยุ้งเหลือน้อย ปราบโจรเองถ้ามีทหาร) · ส่วยแทนแรง: ไพร่จ่ายของแทนการถูกเกณฑ์ ได้เงินแต่กำลังพลน้อยลง
  canal: { name: 'ขุดคลองส่งน้ำ ข้าวได้มากขึ้นทุกปี', work: 60, wait: 360, max: 3, crop: .15 }, office: { name: 'ตั้งกรมการเมืองช่วยดูแลงานเมือง', work: 30, wait: 360, max: 3, bandit: .3, calm: 1 },
  suai: { gold: 1, men: .97, flee: -.5, calm: 1 } };
// วัฒนธรรมของเมืองเรา (culture.js): บอกเมื่อคนกลุ่มหลักเปลี่ยน และเมืองที่ยึดมาซึ่งถือธรรมเนียมอื่นทำให้ความสงบลดครั้งเดียวต่อวัฒนธรรม แล้วรอให้เราเลือกว่าจะรักษาธรรมเนียมเขาไหม (s_rite)
function townRites(st, h, co) { const T = h.town, C = CULTURES[co.cul];
  if (C && T.cul !== co.cul) { T.cul = co.cul; note(h, st.day, co.nat ? `ครูช่างสอนจบแล้ว ${T.name}ใช้${natName(co.cul, co.tech.land)}ของคน${C.n}เต็มค่า` : co.cul === 'new' ? `คนส่วนใหญ่ใน${T.name}ไม่กลัวเครื่องจักรอีกแล้ว เขาเรียกตัวเองว่าชาวเมืองใหม่ เรียนวิชาเร็วขึ้น แต่แคว้นรอบข้างเริ่มมองว่าแปลก` : `คนเกินครึ่งใน${T.name}เป็นคน${C.n} ธรรมเนียมและ${natName(co.cul, co.tech.land)}ของเขาจึงมาอยู่กับเมืองนี้ด้วย`); }
  for (const t of st.settlements) { const k = mainOf(t.from); if (!k || k === co.cul || k === 'new' || t.prov === co.capital || st.provinces[t.prov].controller !== TOWN.id || T.rites?.[k]) continue; const fief = !!T.fiefs?.[t.prov]; (T.rites ??= {})[k] = fief ? 'keep' : t.name; if (!fief) { T.calm = clamp((T.calm ?? CARE.calm0) + CULT.rude, 0, 100); note(h, st.day, `${t.name}เป็นเมืองของคน${CULTURES[k].n} เขาถือธรรมเนียมต่างจากเรา บ้านเมืองจึงตึงเครียดขึ้น`); } } }
const riteOf = h => Object.entries(h.town?.rites || {}).find(([, v]) => v !== 'keep' && v !== 'ours');
function townCare(st, geo, h, co) {
  const T = h.town, C = CARE, cap = st.settlements.find(t => t.prov === co.capital && t.seat), war = st.wars.some(w => w.includes(TOWN.id)), tax = Object.keys(TAX).find(k => TAX[k][0] === co.taxRate) || 'mid', levy = LEVY[co.levy] ? co.levy : 6;
  T.calm ??= C.calm0; T.rice ??= C.rice0; T.flee ??= T.near ? C.fleeNear : C.fleeFar;
  // เก็บเกี่ยวต้นปี: ฝนสุ่มรายปี เกณฑ์แรงงานมากคนทำนาน้อย ที่ราบลุ่มได้มากกว่าหุบเขา
  if (st.day % 360 === 0) {
    const rain = C.rain[0] + rnd(h) * (C.rain[1] - C.rain[0]), crop = +(C.crop * (1 + C.canal.crop * (T.canal || 0)) * rain * C.cropLevy[T.suai ? 6 : levy] * mul(h, 'crop') * (1 + ((landOf(geo, co.capital).grow ?? 1) - 1) * .3)).toFixed(1);
    T.rice = Math.min(C.riceMax, +(T.rice + crop).toFixed(1)); note(h, st.day, `เก็บเกี่ยว${rain < .8 ? ' ปีนี้ฝนแล้ง' : rain > 1.05 ? ' ปีนี้ฝนดี' : ''} ได้ข้าวพอกิน ${crop} เดือน (ในยุ้ง ${T.rice})`); }
  T.rice = Math.max(0, +(T.rice - 1 - (war ? C.warRice : 0)).toFixed(1)); const hungry = T.rice <= 0;
  if (T.office && T.rice < 3 && co.treasury >= C.grain.cost / 2) { co.treasury -= C.grain.cost / 2; T.rice += C.grain.rice; } // the officials buy grain from the town chest before it runs dry
  if (T.suai) { co.treasury += C.suai.gold * Math.max(1, (cap?.pop || 0) / 1000); co.manpower = Math.round(co.manpower * C.suai.men); }
  if (hungry && !T.starve) note(h, st.day, `ข้าวในยุ้งของ${T.name}หมด ผู้คนอดอยากและเริ่มทิ้งเมือง`); T.starve = hungry;
  T.calm = clamp(T.calm + C.taxCalm[tax] + C.levyCalm[levy] + (T.office ? C.office.calm : 0) + (T.suai ? C.suai.calm : 0) + (war ? C.warCalm : 0) + (co.shift ? C.shift : 0) + (hungry ? C.hungry : 0) + (!war && !hungry && T.calm < C.calm0 ? C.mend : 0) + plus(h, 'calm') + bonus(co, 'calm') / 10, 0, 100); // a quiet month mends a little, up to the starting calm
  T.flee = clamp(T.flee + (T.suai ? C.suai.flee : C.levyFlee[levy]) + (T.calm < C.unrest ? C.unrestFlee : 0) + (war && monsoon(st, geo.seats[co.capital]) ? C.rainWar : 0), 0, C.fleeCap);
  co.manpower = Math.round(co.manpower * (1 - T.flee / 1200));
  if (cap && (hungry || T.flee >= C.fleeBad)) cap.pop = Math.max(1, Math.round(cap.pop * C.leave));
  if (T.calm < C.revolt && rnd(h) < C.revoltOdds) { if (cap) cap.pop = Math.max(1, Math.round(cap.pop * C.revoltPop)); T.calm = C.revoltCalm; note(h, st.day, `ชาวเมือง${T.name}ลุกฮือ เผายุ้งฉางและหนีเข้าป่า (${apply(h, { fame: C.revoltFame })})`); }
  else if (T.calm < C.bandit) { const loss = +(co.treasury * C.banditLoss * (1 - C.office.bandit * (T.office || 0))).toFixed(1); co.treasury -= loss; if (!T.bandits) note(h, st.day, `โจรชุมรอบ${T.name} ปล้นส่วยอากรไปเดือนละราวหนึ่งในสิบ จนกว่าบ้านเมืองจะสงบ`); T.bandits = true; }
  else T.bandits = false;
}

// ---------- ครอบครัว ความตาย ทายาท (เอกสารออกแบบ: เหตุการณ์ ความตาย ทายาท และการจบเกม) ตัวเลขเป็นค่าตั้งต้น ----------
// ต้นปี (monthEnd): แต่งงานแล้วมีลูก 20% ต่อปี ลูกไม่รอดวัยเด็ก 30% · โอกาสตายต่อปี = 2% + 0.2% ต่อปีที่อายุเกิน 40 − 1% สำหรับรุ่นแรกที่รู้เรื่องสุขอนามัย
// ตายแล้วทายาทรับช่วง: เงิน 80% ชื่อเสียง 50% ความเห็นของคนอื่นเหลือครึ่ง (ศัตรูอยู่ครบ) ยศไม่ส่งต่อ ลูกขุนนางได้ชื่อเสียง +100 เมืองและหนี้ส่งต่อ · ไม่มีทายาท = จบเกม (h.dead)
// ponytail: ลูกไม่รอดตัดสินตอนเกิด · ทายาทอายุไม่ถึง 15 นับเป็น 15 · พี่น้องของทายาทหายไป ไม่แบ่งมรดก · ตายจากโรคและวัยเท่านั้น ยังไม่มีตายในสนามรบ ถูกประหาร บันทึกความรู้อนาคต ชื่อเสียงตระกูล
export const KIN = { age0: 25, marry: 100, marryFame: 20, baby: .2, infant: .3, pupil: 50, pupilFame: 50, pupilAge: 15, adult: 15, sick: .02, old: 40, oldRate: .002, clean: .01, money: .8, fame: .5, rel: .5, noble: 3, nobleFame: 100 };
const KIDS = ['ทองดี', 'บุญมา', 'สิน', 'อิน', 'จัน', 'มั่น', 'คง', 'เพชร', 'แสง', 'ชุ่ม', 'นาค', 'เรือง', 'แก้ว', 'ทองอยู่', 'บุญเกิด', 'ศรี'];
export const ageOf = (h, day, who = h) => Math.floor((day - (who.born ?? -KIN.age0 * 360)) / 360);
const kid = (h, born, o) => { const k = { name: KIDS[int(h, 0, KIDS.length - 1)], born, ...o }; (h.kids ??= []).push(k); return k; };
export const heirOf = h => h.kids?.find(k => k.heir) || h.kids?.[0];
export function setHeir(h, i) { const k = h.kids?.[i]; if (!k) return { ok: false, reason: 'ไม่พบคนนี้' }; for (const x of h.kids) delete x.heir; k.heir = true; return { ok: true }; }
Object.assign(ACTIONS, {
  marry: { name: '💍 แต่งงาน', hint: `สินสอด ${KIN.marry} บาท ต้องมีชื่อเสียง ${KIN.marryFame} แต่งแล้วมีโอกาสมีลูกทุกปี`, can: h => h.wife ? 'แต่งงานแล้ว' : h.fame < KIN.marryFame ? `ต้องมีชื่อเสียง ${KIN.marryFame}` : h.money < KIN.marry && `ต้องมีเงิน ${KIN.marry}`,
    run: h => { const royal = (h.rank || 0) >= LEGIT.royalRank && h.rel.narai >= LEGIT.royalRel; h.wife = royal ? 'royal' : true; return [royal ? 'ได้รับพระราชทานสมรสกับเจ้านายฝ่ายใน เป็นเกียรติสูงสุดของตระกูล' : 'แต่งงานตามประเพณี ญาติสองฝ่ายมากันเต็มเรือน', { money: -KIN.marry, fame: royal ? 30 : 2 }]; } },
  pupil: { name: '🎓 รับศิษย์เอก', hint: `${KIN.pupil} บาท ต้องมีชื่อเสียง ${KIN.pupilFame} ศิษย์สืบทอดตระกูลได้เหมือนลูก`, can: h => h.kids?.some(k => k.pupil) ? 'มีศิษย์เอกอยู่แล้ว' : h.fame < KIN.pupilFame ? `ต้องมีชื่อเสียง ${KIN.pupilFame}` : h.money < KIN.pupil && `ต้องมีเงิน ${KIN.pupil}`,
    run: (h, _, st, day) => { const k = kid(h, day - KIN.pupilAge * 360, { pupil: true }); return [`รับ${k.name}เป็นศิษย์เอก สอนทุกอย่างที่รู้`, { money: -KIN.pupil }]; } },
});
// ผังตระกูล: ผู้นำที่ตายไปแต่ละรุ่นเก็บใน h.tree (ชื่อ ปีเกิด ปีตาย คู่ครอง ลูกและศิษย์ คนที่รับช่วง = heir) · ponytail: เก็บ 30 รุ่นล่าสุด ไม่เก็บหลานสายรอง
const elder = (h, day, heir) => { (h.tree ??= []).push({ name: h.name, born: h.born ?? -KIN.age0 * 360, died: day, wife: h.wife || false, kids: (h.kids || []).map(k => ({ name: k.name, born: k.born, ...(k.pupil ? { pupil: true } : {}), ...(k.royal ? { royal: true } : {}), ...(k.school ? { school: true } : {}), ...(k.wed ? { wed: true } : {}), ...(k === heir ? { heir: true } : {}) })) }); if (h.tree.length > 30) h.tree.shift(); };
// ต้นปี: คืน true ถ้าตัวละครตาย (ไม่ว่าจะมีทายาทหรือไม่)
function kin(h, day, force = false) {
  if (h.wife && rnd(h) < KIN.baby) { if (rnd(h) < KIN.infant) note(h, day, 'ลูกที่เพิ่งเกิดไม่รอดพ้นขวบปีแรก'); else note(h, day, `ได้ลูกคนใหม่ ตั้งชื่อว่า${kid(h, day, h.wife === 'royal' ? { royal: true } : {}).name}`); }
  const age = ageOf(h, day); if (!force && rnd(h) >= KIN.sick + Math.max(0, age - KIN.old) * KIN.oldRate - (h.gen ? 0 : KIN.clean)) return false;
  // ผู้บุกเบิกรุ่นแรกที่ยังหนุ่มและไม่มีทายาท: ถ้าสุขภาพเกิน 60 ไข้ประจำปีไม่ฆ่า แต่เหลือ 30 (ตายจริงผ่านสุขภาพหมด) เกมจึงไม่จบเพราะทอยเต๋าครั้งเดียว
  if (!force && !h.gen && age < KIN.old && !h.kids?.length && (h.hp ?? 100) > 60) { h.hp = 30; note(h, day, 'ไข้ป่าเล่นงานหนักจนเกือบไม่รอด ร่างกายทรุดลงมาก พักและกินให้อิ่ม'); return false; }
  const heir = heirOf(h), old = h.name; elder(h, day, heir); if (!heir) { h.dead = true; h.event = null; h.wait = []; h.acts = 0; note(h, day, `${old}ล้มป่วยและสิ้นใจเมื่ออายุ ${age} ปี โดยไม่มีทายาท ตระกูลสิ้นสุดลงเพียงเท่านี้`); return true; }
  const noble = (h.rank || 0) >= KIN.noble; for (const k of Object.keys(h.rel)) if (h.rel[k] > 0) h.rel[k] = Math.round(h.rel[k] * KIN.rel); for (const k of Object.keys(h.trust || {})) if (h.trust[k] > 0) h.trust[k] = Math.round(h.trust[k] * KIN.rel);
  Object.assign(h, { name: heir.name, born: Math.min(heir.born, day - KIN.adult * 360), money: Math.round(h.money * estate(h)), fame: Math.round(h.fame * (KIN.fame + (heir.school ? HOME.school : 0))) + (noble ? KIN.nobleFame : 0), hands: 0, will: null, kept: false, told: (h.told || 0) + (heir.told ? 1 : 0), rank: 0, patron: null, men: 0, post: null, wife: false, kids: [], gen: (h.gen || 0) + 1, event: null, acts: ACTS, blood: !!heir.royal, merit: 0 });
  note(h, day, `${old}ล้มป่วยและสิ้นใจเมื่ออายุ ${age} ปี ${h.name}${heir.pupil ? 'ศิษย์เอก' : 'ผู้เป็นลูก'}รับช่วงต่อ (เงินเหลือ ${h.money} ชื่อเสียง ${h.fame}${noble ? ' รวมบารมีลูกขุนนาง' : ''})`); return true;
}

// ---------- ข้ามยุค (เอกสารออกแบบ: ข้ามยุค) ----------
// ผู้เล่นเลือกนโยบายตระกูลแล้วปล่อยเวลาเดินหลายปี โลกยังจำลองทุกวันตามปกติ (app.js เป็นคนเดิน) แต่ไม่มีการกระทำรายเดือนและไม่มีเหตุการณ์สุ่ม
// skipMonth ใช้แทน monthEnd: รายได้ 70% ของรายได้สุทธิเฉลี่ยก่อนข้าม (h.avg) · ต้นปี: ความสัมพันธ์เข้าหา 0 ปีละ 5 นโยบายออกผล แก่ ตาย มีลูก ทายาทรับช่วงตามปกติ
// ponytail: ยังไม่มีความสงสัย ความลับรั่ว บันทึกความรู้ ค่าบิดเบี้ยว · ไม่มีการลดยศ · เมืองของตัวเองยังเดินด้วย townMonth ตามปกติ และข้ามจะหยุดเองเมื่อมีศึกหรือมีเรื่องให้ตัดสินใจ
export const SKIP = { years: [5, 10, 25], income: .7, fade: 5, old: 50, promote: .5, folk: 20, rice: 1,
  policies: { trade: { name: '⚖ ค้าขาย', note: 'รายได้มากขึ้น 30%', money: 1.3 }, serve: { name: '📜 รับราชการ', note: 'มีโอกาสเลื่อนยศทุกปี ความสัมพันธ์กับมูลนายไม่จาง', money: 1 },
    hide: { name: '🏡 เก็บตัว', note: 'รายได้ครึ่งเดียว แต่ความสัมพันธ์ไม่จาง', money: .5 }, build: { name: '🛡 สร้างกำลัง', note: 'รายได้ครึ่งเดียว รวบรวมผู้คนและข้าวไว้ตั้งเมืองทุกปี', money: .5 } } };
export const skipBlock = (st, h) => h.dead ? 'ตระกูลสิ้นสุดแล้ว' : h.event ? 'ต้องตัดสินใจเรื่องตรงหน้าก่อน' : h.town?.due ? 'กำลังตั้งเมืองอยู่' : h.camp ? 'กำลังออกศึกอยู่' : st.wars.some(w => w.includes(TOWN.id)) ? 'เมืองของคุณอยู่ในสงคราม' : undefined;
// คำเตือนก่อนข้าม (เกมถามยืนยันทุกครั้ง)
export function skipRisks(st, h) {
  const out = [], T = h.town; if (!heirOf(h)) out.push('ยังไม่มีทายาท ถ้าตายระหว่างข้าม ตระกูลจะสิ้นสุด'); if (ageOf(h, st.day) >= SKIP.old) out.push(`อายุ ${ageOf(h, st.day)} ปีแล้ว เสี่ยงตายระหว่างข้าม`);
  if (T?.live && T.mode === 'free' && !T.asked && !weak(st)) out.push('กรุงศรียังไม่ได้ตัดสินเรื่องเมืองของคุณ อาจเรียกส่วยหรือยกทัพมาระหว่างข้าม'); if (h.debts?.length) out.push('ยังมีหนี้ค้างอยู่ ถ้าถึงกำหนดแล้วไม่มีเงินจะเสียชื่อ');
  return out;
}
export function skipMonth(h, policy, day) {
  const P = SKIP.policies[policy] || SKIP.policies.hide; if (h.dead) return; debts(h, day); h.acts = 0; h.money += Math.round(SKIP.income * Math.max(0, h.avg || 0) * P.money); h.m0 = h.money;
  if (!day || day % 360) return;
  if (policy !== 'hide') for (const k of Object.keys(h.rel)) if (!(policy === 'serve' && k === h.patron)) h.rel[k] -= Math.sign(h.rel[k]) * Math.min(SKIP.fade, Math.abs(h.rel[k]));
  if (policy === 'serve' && !ACTIONS.promote.can(h) && rnd(h) < SKIP.promote) { const r = h.rank || 0, [t, e] = ACTIONS.promote.run(h); if (h.rank > r) note(h, day, `${t} (${apply(h, e)})`); }
  if (policy === 'build' && !h.town?.live) apply(h, { folk: SKIP.folk + Math.round(h.fame / 10), rice: SKIP.rice });
  if (kin(h, day)) h.m0 = h.money; else { const n = hands(h, day); if (n) h.money += n * HOME.help; }
}

// ---------- ประวัติศาสตร์บิดเบี้ยว (เอกสารออกแบบ: เหตุการณ์ตายตัวและจุดเปลี่ยน · ความรู้อนาคต ค่าบิดเบี้ยว) ----------
// ค่าบิดเบี้ยว h.warp 0-100 ลดเองปีละ 0.5 · จุดเปลี่ยน (TURNS): ก่อนเหตุการณ์จริงใน history.js ราว 3 เดือน เกมเปิดให้ตัวละครแทรกแซง ถ้าสำเร็จเหตุการณ์นั้นถูกปิด (id เข้า st.done) และค่าบิดเบี้ยวเพิ่มตามตารางของเอกสาร
// ความรู้อนาคต (LORE): ตัวละครรู้เหตุการณ์ล่วงหน้า ความแม่น = 100 − ค่าบิดเบี้ยว − 10 ต่อรุ่นที่ส่งต่อ เรื่องที่ความแม่นไม่ถึงจะหายไปจากรายการ และจุดเปลี่ยนเรื่องนั้นจะไม่ถูกเสนอ
// ponytail: มีเฉพาะโลกที่เริ่มปี 2200 (ค.ศ. 1657) และจุดเปลี่ยน 4 เรื่อง · ยังไม่มีผลของค่าบิดเบี้ยวเกิน 30/60/85 ต่อโลก แรงผลักใหญ่ บันทึกความรู้ และ 4 ทางเต็มรูปแบบของปี 2231 (ชิงราชย์เอง)
const dayAt = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1657, 0, 1)) / 864e5;
export const WARP = { fade: .5, lead: 90, gen: 10, ahead: 3 };
export const LORE = [
  ['narai-chiangmai', dayAt(1661, 10, 1), 'สมเด็จพระนารายณ์จะยกทัพขึ้นตีเชียงใหม่'], ['voc', dayAt(1664, 1, 15), 'ดัตช์จะส่งเรือรบปิดปากน้ำเจ้าพระยา ของนอกจะแพง'], ['lopburi', dayAt(1666, 1, 1), 'จะมีการสร้างลพบุรีเป็นราชธานีที่สอง'],
  ['songkhla', dayAt(1679, 11, 1), 'กรุงศรีจะยกทัพไปปราบสุลต่านสงขลา'], ['phaulkon', dayAt(1683, 6, 1), 'ฟอลคอนชาวกรีกจะได้เป็นใหญ่ในราชสำนัก'], ['chaumont', dayAt(1685, 9, 22), 'คณะทูตฝรั่งเศสจะมาถึงลพบุรี'], ['makassar', dayAt(1686, 8, 1), 'ชาวมักกะสันจะก่อกบฏในกรุง'],
  ['mergui', dayAt(1687, 8, 11), 'จะเกิดเหตุนองเลือดที่มะริด แล้วกรุงศรีจะรบกับอังกฤษ'], ['desfarges', dayAt(1687, 10, 1), 'ทหารฝรั่งเศสจะเข้ามาตั้งที่ป้อมบางกอก'], ['revolution', dayAt(1688, 5, 18), 'สมเด็จพระนารายณ์จะประชวรหนัก และพระเพทราชาจะยึดอำนาจ']];
export const sureness = h => clamp(100 - (h.warp || 0) - WARP.gen * Math.max(0, (h.gen || 0) - (h.told || 0)), 0, 100);
// เรื่องนี้ยังรู้อยู่ไหม: แต่ละเรื่องมีเกณฑ์ของตัวเองคงที่ (กระจาย 0-99 ตามลำดับในตาราง) ความแม่นต้องเกินเกณฑ์
const knows = (h, id) => { const i = LORE.findIndex(l => l[0] === id); return i >= 0 && (i * 37 + 11) % 100 < sureness(h); };
export const foresee = (st, h) => (st.year0 || st.era) !== 1657 ? [] : LORE.filter(([id, at]) => at > st.day && !(st.done || []).includes(id) && knows(h, id)).slice(0, WARP.ahead).map(([id, at, text]) => ({ id, at, text }));
function bend(st, h, id) { (st.done ??= []).push(id); h.warp = clamp((h.warp || 0) + TURNS[id].warp, 0, 100); (h.bent ??= []).push(id); note(h, st.day, `ประวัติศาสตร์เบี่ยงไปจากที่คุณรู้ (ค่าบิดเบี้ยว +${TURNS[id].warp} เป็น ${h.warp})`); }
const stay = { label: 'อยู่เฉย ปล่อยให้เป็นไปตามที่รู้', e: ['คุณเฝ้าดูเหตุการณ์เดินไปตามหนังสือประวัติศาสตร์', {}] };
export const TURNS = {
  phaulkon: { warp: 15, title: 'ตำแหน่งล่ามพระคลังว่าง', text: 'คุณรู้ว่าฝรั่งชาวกรีกชื่อฟอลคอนกำลังจะได้ตำแหน่งนี้ และจะพาฝรั่งเศสเข้ามาถึงใจกลางราชสำนัก',
    choices: [{ label: 'ขอรับตำแหน่งเสียเอง', need: h => (h.rank || 0) < 3 ? 'ต้องมียศขุนขึ้นไป' : h.rel.narai < 20 && 'สมเด็จพระนารายณ์ยังไม่โปรดพอ (ต้อง 20)', odds: [.6, ['ทรงเลือกคุณ ฟอลคอนยังเป็นแค่พ่อค้าคนหนึ่ง สายฝรั่งเศสในราชสำนักอ่อนลง', { fame: 40, rel: { narai: 10 }, bend: 'phaulkon' }], ['ทรงเลือกคนที่พูดภาษาฝรั่งได้มากกว่า', { fame: -5 }]] },
      { label: 'ผูกมิตรกับฟอลคอนไว้ก่อน', e: ['ฟอลคอนจำได้ว่าใครดีกับเขาตั้งแต่ยังไม่มีอำนาจ', { money: 30, rel: { narai: 3 } }] }, stay] },
  mergui: { warp: 8, title: 'ข่าวจากมะริด', text: 'แซมูเอล ไวท์ เจ้าท่าเมืองมะริดปล้นเรือในนามกรุงศรี คุณรู้ว่าอีกไม่นานจะมีการสังหารคนอังกฤษที่นั่น แล้วสงครามจะตามมา',
    choices: [{ label: 'กราบทูลเตือนให้ปลดไวท์', need: h => h.rel.narai < 20 && h.rel.lek < 40 && 'ต้องมีคนพาเข้าถึง (พระนารายณ์ 20 หรือขุนเหล็ก 40)', odds: [.6, ['ไวท์ถูกเรียกตัวกลับก่อนเกิดเรื่อง ไม่มีสงครามกับอังกฤษ', { fame: 20, bend: 'mergui' }], ['ไม่มีใครเชื่อว่าคนโปรดของฟอลคอนจะก่อเรื่อง', { fame: -3 }]] }, stay] },
  desfarges: { warp: 10, title: 'สัญญาให้ทหารฝรั่งเศสเข้าบางกอก', text: 'ที่ประชุมขุนนางกำลังพิจารณาให้ทหารฝรั่งเศสหกร้อยนายมาประจำป้อมบางกอก คุณรู้ว่านี่คือข้ออ้างที่พระเพทราชาจะใช้ยึดอำนาจ',
    choices: [{ label: 'ค้านในที่ประชุม เสนอจ้างทหารชาติอื่นแทน', need: h => (h.rank || 0) < 5 && 'ต้องมียศพระขึ้นไปจึงมีเสียงในที่ประชุม', odds: [.5, ['ที่ประชุมเห็นด้วย ทหารฝรั่งเศสไม่ได้ขึ้นบก', { fame: 20, rel: { phet: 15 }, bend: 'desfarges' }], ['ฟอลคอนกราบทูลว่าคุณขัดพระราชประสงค์', { rel: { narai: -10 } }]] }, stay] },
  revolution: { warp: 20, title: 'สมเด็จพระนารายณ์ประชวร', text: 'ข่าวจากลพบุรีว่าทรงประชวรหนัก คุณรู้ว่าอีกไม่กี่เดือนพระเพทราชาจะยึดอำนาจ ประหารฟอลคอน และขับฝรั่งเศสออกไป',
    choices: [{ label: 'ถวายการรักษาด้วยความรู้แพทย์จากอนาคต', need: h => h.rel.narai < 40 && 'ต้องเข้าถึงองค์ได้ก่อน (พระนารายณ์ 40)', odds: [.6, ['พระอาการทุเลา แผ่นดินยังเป็นของสมเด็จพระนารายณ์ ทุกอย่างหลังจากนี้ไม่มีในหนังสือเล่มไหนแล้ว', { fame: 100, rel: { narai: 20, phet: -40 }, bend: 'revolution' }], ['พระอาการไม่ดีขึ้น และพระเพทราชาจำได้ว่าคุณอยู่ข้างไหน', { fame: -10, rel: { phet: -20 } }]] },
      { label: 'เข้ากับพระเพทราชา', need: h => h.rel.phet < 30 && 'ออกพระเพทราชายังไม่ไว้ใจ (ต้อง 30)', e: ['คุณอยู่ข้างผู้ชนะตั้งแต่ก่อนใครรู้ว่าใครจะชนะ', { fame: 10, rel: { phet: 20 } }] }, stay] },
};
// จุดเปลี่ยนเพิ่ม (ชุดสอง): ทุกเรื่องมีทางใช้ของจากอนาคต (kitChoice) ซึ่งได้ผลดีกว่าแต่กินแบตและเสี่ยงของพัง
Object.assign(TURNS, {
  'narai-chiangmai': { warp: 8, title: 'ทัพหลวงจะขึ้นเหนือ', text: 'คุณรู้ว่าทัพจะยกไปตีเชียงใหม่ในหน้าแล้ง ไพร่จะล้มตายระหว่างทางมากกว่าในสนามรบ',
    choices: [kitChoice('drone', 'บินโดรนสำรวจทางทัพถวาย', .7, ['แผนที่จากฟ้าทำให้ทรงเห็นว่าทางนี้ไม่คุ้ม ทัพหลวงไม่ยกไป', { fame: 30, rel: { narai: 10 }, bend: 'narai-chiangmai' }], ['โดรนตกในป่า ทัพยกไปตามเดิม', {}]),
      { label: 'ทูลทัดทานว่าหน้าแล้งนี้ข้าวไม่พอ', need: h => (h.rank || 0) < 3 && 'ต้องมียศขุนขึ้นไป', odds: [.4, ['ทรงเลื่อนทัพไปก่อน', { fame: 15, bend: 'narai-chiangmai' }], ['ทรงกริ้วที่ขุนนางเล็ก ๆ บังอาจ', { rel: { narai: -10 } }]] }, stay] },
  voc: { warp: 8, title: 'เรือดัตช์ใกล้ปากน้ำ', text: 'คุณรู้ว่าบริษัทฮอลันดาจะเอาเรือรบมาปิดปากน้ำ บีบให้กรุงศรีเซ็นสัญญาผูกขาดหนังสัตว์',
    choices: [kitChoice('tablet', 'ให้สหาย AI ค้นข้อตกลงที่ดัตช์ยอมรับได้', .6, ['นายห้างอ่านร่างแล้วยอมเจรจาโดยไม่ต้องปิดปากน้ำ', { fame: 25, rel: { voc: 15 }, bend: 'voc' }], ['ร่างข้อตกลงไม่มีใครเชื่อ', {}]),
      { label: 'ส่งข่าวให้นายห้างว่ากรุงศรียอมคุยก่อน', need: h => h.rel.voc < 20 && 'นายห้างยังไม่ไว้ใจ (ต้อง 20)', odds: [.5, ['ดัตช์ถอนเรือไปรอที่ปัตตาเวีย', { rel: { voc: 10 }, bend: 'voc' }], ['ดัตช์คิดว่ากรุงศรีกลัว ยิ่งรุกหนัก', { fame: -5 }]] }, stay] },
  songkhla: { warp: 6, title: 'สุลต่านสงขลาแข็งเมือง', text: 'คุณรู้ว่าทัพกรุงศรีจะลงไปปราบ และเมืองจะถูกรื้อป้อมจนราบ',
    choices: [{ label: 'อาสาไปเจรจาให้สุลต่านกลับมาส่งส่วย', need: h => (h.rank || 0) < 4 && 'ต้องมียศหลวงขึ้นไป', odds: [.5, ['สุลต่านยอมส่งต้นไม้ทองเงิน ไม่ต้องรบ', { fame: 30, bend: 'songkhla' }], ['สุลต่านจับคณะของคุณขังไว้หลายเดือน', { money: -50, fame: -5 }]] },
      { label: 'ขอนำทัพเองและให้ทหารชาวเมืองยอมแพ้', harsh: true, need: h => (h.rank || 0) < 4 && 'ต้องมียศหลวงขึ้นไป', e: ['เมืองแตกตามประวัติศาสตร์ แต่คุณได้ส่วนแบ่งของที่ยึด', { money: 100, fame: 10 }] }, stay] },
  chaumont: { warp: 6, title: 'คณะทูตฝรั่งเศสจะมา', text: 'คุณรู้ว่าทูตโชมงต์มาเพื่อชวนพระนารายณ์เข้ารีต และราชสำนักจะแตกเป็นสองฝ่ายนับแต่นั้น',
    choices: [kitChoice('tablet', 'ให้สหาย AI ร่างพระราชสาส์นตอบที่ไม่ปิดประตูแต่ไม่รับคำ', .6, ['ทูตกลับไปพร้อมสัญญาการค้า ไม่มีเรื่องศาสนาค้างคา', { fame: 20, bend: 'chaumont' }], ['ฟอลคอนแปลสาส์นเป็นอย่างอื่น', {}]),
      { label: 'ค้านการรับทูตในที่ประชุม', need: h => (h.rank || 0) < 5 && 'ต้องมียศพระขึ้นไป', odds: [.4, ['ทูตได้แค่เข้าเฝ้าสั้น ๆ', { rel: { phet: 10 }, bend: 'chaumont' }], ['ทรงเห็นว่าคุณขัดพระราชไมตรี', { rel: { narai: -10 } }]] }, stay] },
  makassar: { warp: 10, title: 'ชาวมักกะสันซ่องสุมกำลัง', text: 'คุณรู้ว่าชาวมักกะสันในกรุงจะลุกขึ้นในไม่กี่สัปดาห์ และการปราบจะนองเลือดทั้งสองฝ่าย',
    choices: [kitChoice('drone', 'บินโดรนตามดูที่ประชุมลับ แล้วเตือนทางการ', .7, ['แกนนำถูกจับก่อนลงมือ ไม่มีการรบในกรุง', { fame: 25, rel: { narai: 5 }, bend: 'makassar' }], ['โดรนถูกเห็น ข่าวลือเรื่องผีบินได้ลือไปทั่วย่าน', { fame: -5 }]),
      { label: 'ไปพูดกับผู้นำชาวมักกะสันเอง', need: h => h.fame < 60 && 'ต้องมีชื่อเสียง 60', odds: [.4, ['เขายอมพาคนออกจากกรุงไปอยู่หัวเมือง', { fame: 20, bend: 'makassar' }], ['เขาไม่ฟัง และเริ่มสงสัยคุณ', { fame: -5 }]] }, stay] },
});
for (const [id, T] of Object.entries(TURNS)) EVENTS['turn_' + id] = { auto: true, title: T.title, text: T.text, choices: T.choices };
// ผลของค่าบิดเบี้ยวต่อโลก (ครั้งเดียวเมื่อข้ามแต่ละขั้น): 30 ข่าวลือเรื่องผู้รู้อนาคตถึงหูต่างชาติ · 60 วิชาจากอนาคตรั่ว กรุงศรีเทค +1 · 85 ไทม์ไลน์ขาด เหตุการณ์ในหนังสือที่เหลือไม่เกิดอีก
export const WARPS = [[30, (st, h) => { for (const f of FOREIGN) if (st.countries[f] && st.countries[TOWN.lord]) like(st, f, TOWN.lord, 10); return 'ข่าวลือเรื่องผู้รู้อนาคตในกรุงศรีไปถึงหูพ่อค้าต่างชาติ พวกเขาอยากมาค้าที่นี่มากขึ้น'; }],
  [60, (st, h) => { const co = st.countries[TOWN.lord]; if (co) co.tech.land++; return 'วิชาที่คุณสอนรั่วออกไปทั่วกรุง ช่างหลวงทำของที่ยุคนี้ยังไม่ควรมี (กรุงศรีเทค +1)'; }],
  [85, (st, h) => { for (const [id] of LORE) (st.done ??= []).includes(id) || st.done.push(id); return 'ไทม์ไลน์ขาดออกจากที่คุณรู้ หนังสือประวัติศาสตร์ในหัวคุณใช้ไม่ได้อีกแล้ว'; }]];
function warpWorld(st, h) { for (const [at, fx] of WARPS) if ((h.warp || 0) >= at && !(h.warped ??= []).includes(at)) { h.warped.push(at); note(h, st.day, `🌀 ${fx(st, h)}`); } }
// เรียกทุกต้นเดือนหลัง monthEnd หรือ skipMonth: ค่าบิดเบี้ยวจางรายปี และเสนอจุดเปลี่ยนที่ใกล้ถึง (เฉพาะเรื่องที่ตัวละครยังรู้)
export function fateMonth(st, h) {
  if (h.dead || (st.year0 || st.era) !== 1657) return; if (st.day % 360 === 0 && h.warp) h.warp = Math.max(0, h.warp - WARP.fade);
  warpWorld(st, h); courtMonth(st, h); if (h.event) return; const t = LORE.find(([id, at]) => TURNS[id] && st.day >= at - WARP.lead && st.day < at && !(st.done || []).includes(id) && !h.done.includes('turn_' + id) && knows(h, id));
  if (t) h.event = 'turn_' + t[0];
}

// ---------- สภาขุนนางและความชอบธรรม (เอกสารออกแบบ: สภาขุนนาง · ความชอบธรรม) ----------
// ยศพระขึ้นไปมีที่นั่งในสภา ปีละครั้งมีญัตติเข้าสภา (EVENTS council_<id>) น้ำหนักเสียง = ศักดินา ÷ 1,000 + ชื่อเสียง ÷ 500 (COURT.npc คือเสียงของขุนนางอื่น)
// กษัตริย์ไม่ต้องทำตามสภา: ถ้ามติสภาขัดพระราชประสงค์ มีโอกาสครึ่งหนึ่งที่จะทรงค้านมติ ทุกครั้งที่ค้าน ความไม่พอใจของขุนนาง (h.court) +5
// ผล: ถ้าเราช่วยพระนารายณ์ไว้ได้ในปี 2231 แต่ความไม่พอใจถึง 30 พระเพทราชายังยึดอำนาจได้ในปีถัด ๆ ไป (โอกาส 20% ต่อปี)
// ความชอบธรรม legit(h): เลือดกษัตริย์ +40 (ลูกที่เกิดจากเจ้านายฝ่ายใน) แต่งงานเข้าราชวงศ์ +20 พระสงฆ์หนุน +20 บุญบารมีเกิน 50 +10 พึ่งต่างชาติ −20 เคยกบฏ −10 · ตอนนี้ใช้ลดเกณฑ์ที่กรุงศรียอมรับเมืองอิสระของเรา
// มติที่ผ่าน (หรือที่กษัตริย์ทรงให้ทำ) มีผลกับโลกจริงผ่าน MOTIONS[..].run · ชิงราชย์: EVENTS.throne ต้นปีเมื่อเรามีที่นั่งและความชอบธรรมถึง THRONE.legit สำเร็จแล้ว h.throne = กรุงศรี แอปให้ผู้เล่นคุมอาณาจักร
// ponytail: ยังไม่มีวังหน้า
export const COURT = { seat: 5, sway: 5, king: 3, win: 2, override: .5, strain: 5, coup: 30, coupOdds: .2, merit: 5, npc: { phet: 6, lek: 8, rest: 6 } };
export const LEGIT = { blood: 40, royal: 20, monk: 20, monkRel: 50, merit: 10, meritMin: 50, foreign: -20, rebel: -10, royalRank: 6, royalRel: 60 };
export const legit = h => (h.blood ? LEGIT.blood : 0) + (h.wife === 'royal' ? LEGIT.royal : 0) + (h.rel.monk >= LEGIT.monkRel ? LEGIT.monk : 0) + ((h.merit || 0) > LEGIT.meritMin ? LEGIT.merit : 0) + (h.rel.voc >= TOWN.protect ? LEGIT.foreign : 0) + (h.rebel ? LEGIT.rebel : 0);
export const voice = h => +(RANKS[h.rank || 0].sakdina / 1000 + h.fame / 500).toFixed(1);
// ญัตติ: king = พระราชประสงค์ (true = อยากให้ผ่าน) · phet, lek = เสียงของออกพระเพทราชาและขุนเหล็ก
export const MOTIONS = {
  french: { text: 'ฟอลคอนเสนอให้ทำสัญญาการค้าและรับทหารช่างจากฝรั่งเศส', king: true, phet: false, lek: false,
    run: (st, geo, co) => { if (!st.countries.france) return; (co.pacts ??= []).includes('france') || co.pacts.push('france'); like(st, TOWN.lord, 'france', 20); return 'กรุงศรีทำสัญญาการค้ากับฝรั่งเศส'; } },
  lopburi: { text: 'เกณฑ์แรงงานหัวเมืองเพิ่มเพื่อสร้างวังและป้อมที่ลพบุรี', king: true, phet: false, lek: true,
    run: (st, geo, co) => { const i = geo.index.lopburi, p = st.provinces[i]; if (p?.controller !== TOWN.lord) return; p.fort = Math.max(p.fort || 0, 3); co.treasury -= 50; return 'ป้อมลพบุรีขึ้นเป็นชั้น 3 (คลัง −50)'; } },
  north: { text: 'ยกทัพขึ้นเหนือไปตีเชียงใหม่อีกครั้งในหน้าแล้งนี้', king: true, phet: true, lek: true,
    run: (st, geo, co) => { const f = st.provinces[geo.index.chiangmai]?.controller; if (!f || f === TOWN.lord || atWar(st, TOWN.lord, f) || allies(st, TOWN.lord).includes(f)) return; return command(st, geo, { type: 'declare', by: TOWN.lord, target: f }).ok ? `กรุงศรีประกาศสงครามกับ${st.countries[f].name}` : undefined; } },
  hides: { text: 'ยกเลิกสิทธิ์ผูกขาดหนังสัตว์ของฮอลันดา', king: false, phet: true, lek: true,
    run: (st, geo, co) => { if (!st.countries.dutch) return; like(st, TOWN.lord, 'dutch', -20); co.pacts = (co.pacts || []).filter(x => x !== 'dutch'); return 'ฮอลันดาไม่พอใจ สัญญาการค้ากับกรุงศรีสิ้นสุด'; } },
  temples: { text: 'ลดคนวัดและข้าพระเพื่อเอาคนเข้ากรมกอง', king: true, phet: false, lek: true,
    run: (st, geo, co, h) => { co.manpower += 2000; h.rel.monk = (h.rel.monk || 0) - 10; return 'กรุงศรีได้ไพร่เข้ากรมกอง 2,000 คน วัดไม่พอใจ'; } },
};
// ลงคะแนน: side = true เห็นด้วย, false ค้าน, null งดออกเสียง คืน [ข้อความ, ผล] แบบเดียวกับตัวเลือกเหตุการณ์
function vote(st, geo, h, id, side) {
  const M = MOTIONS[id], N = COURT.npc, rest = rnd(h) < .5, mine = voice(h); let yes = (M.phet ? N.phet : 0) + (M.lek ? N.lek : 0) + (rest ? N.rest : 0), no = N.phet + N.lek + N.rest - yes;
  if (side === true) yes += mine; if (side === false) no += mine; const pass = yes > no, over = pass !== M.king && rnd(h) < COURT.override, done = over ? M.king : pass, rel = {};
  if (side != null) { rel.phet = M.phet === side ? COURT.sway : -COURT.sway; rel.lek = M.lek === side ? COURT.sway : -COURT.sway; rel.narai = M.king === side ? COURT.king : -COURT.king; }
  if (over) h.court = (h.court || 0) + COURT.strain; const co = st?.countries[TOWN.lord], fx = done && co && M.run(st, geo, co, h);
  return [`สภาลงมติ${pass ? 'เห็นชอบ' : 'ไม่เห็นชอบ'} (${yes.toFixed(1)} ต่อ ${no.toFixed(1)} เสียงของคุณ ${mine})${over ? ` แต่สมเด็จพระนารายณ์ทรงค้านมติสภาและให้${done ? 'ทำ' : 'ระงับ'}ตามพระราชประสงค์ ขุนนางไม่พอใจมากขึ้น (เป็น ${h.court})` : ''}${fx ? ' · ' + fx : ''}`, { rel, fame: side != null && side === pass && !over ? COURT.win : 0 }];
}
for (const [id, M] of Object.entries(MOTIONS)) EVENTS['council_' + id] = { auto: true, title: 'ประชุมสภาขุนนาง', text: `ญัตติ: ${M.text} · พระราชประสงค์คือ${M.king ? 'ให้ผ่าน' : 'ไม่ให้ผ่าน'} · ออกพระเพทราชา${M.phet ? 'เห็นด้วย' : 'ค้าน'} ขุนเหล็ก${M.lek ? 'เห็นด้วย' : 'ค้าน'}`,
  choices: [{ label: 'เห็นด้วย', e: (st, geo, h) => vote(st, geo, h, id, true) }, { label: 'ค้าน', e: (st, geo, h) => vote(st, geo, h, id, false) }, { label: 'งดออกเสียง', e: (st, geo, h) => vote(st, geo, h, id, null) }] };
// ชิงราชย์: โอกาส = 10% + ความชอบธรรม ÷ 200 + ความไม่พอใจของขุนนาง ÷ 100 + เสียงในสภา ÷ 50 (สูงสุด 90%) · พลาดแล้วถูกถอดยศ ชื่อเสียงหาย และนับว่าเคยกบฏ
export const THRONE = { legit: 30, base: .1, max: .9, fame: 100 };
export const throneOdds = h => Math.min(THRONE.max, THRONE.base + legit(h) / 200 + (h.court || 0) / 100 + voice(h) / 50);
// ขึ้นครองราชย์ทั้งที่มีเมืองของตัวเอง: เมืองเดิมกับทัพรวมเข้ากรุงศรี
function mergeTown(st, h) {
  if (!h.town?.live || !st.countries[TOWN.id]) return; const a = st.countries[TOWN.id], b = st.countries[TOWN.lord];
  for (const p of st.provinces) for (const k of ['owner', 'controller']) if (p[k] === TOWN.id) p[k] = TOWN.lord;
  for (const x of st.armies) if (x.owner === TOWN.id) x.owner = TOWN.lord;
  b.treasury += Math.max(0, a.treasury); b.manpower += a.manpower; b.ships += a.ships; if (a.kinds) for (const k in a.kinds) { b.kinds ??= {}; b.kinds[k] = (b.kinds[k] || 0) + a.kinds[k]; } removeRealm(st, TOWN.id); h.town.live = false; h.town.lost = true;
}
EVENTS.throne = { auto: true, title: 'โอกาสชิงราชบัลลังก์', text: 'ขุนนางกลุ่มหนึ่งลอบมาหาในยามวิกาล ว่าถ้าท่านลุกขึ้นตอนนี้ กรมกองในพระนครจะเปิดประตูให้',
  choices: [{ label: 'ชิงราชย์', e: (st, geo, h) => { const co = st.countries[TOWN.lord], ok = co && rnd(h) < throneOdds(h);
    if (ok) { Object.assign(co, { ruler: h.name, name: `กรุงศรีอยุธยา (${h.name})` }); h.throne = TOWN.lord; co.scripted = true; h.rank = RANKS.length - 1; mergeTown(st, h); return ['ประตูพระนครเปิด ขุนนางเข้าเฝ้าถวายบังคม ท่านขึ้นครองกรุงศรีอยุธยา', { fame: THRONE.fame }]; }
    h.rank = 0; h.rebel = true; h.court = 0; return ['แผนรั่วไหล ทหารรักษาพระองค์ล้อมจับคนของท่าน ท่านรอดมาได้แต่ถูกถอดยศเป็นไพร่', { fame: -THRONE.fame }]; } },
    { label: 'ยังไม่ถึงเวลา', e: ['ท่านส่งพวกเขากลับไปเงียบ ๆ', {}] }] };

// เรียกจาก fateMonth: กลางปีมีญัตติเข้าสภาถ้าเรามีที่นั่ง · ต้นปีพระเพทราชาอาจยึดอำนาจถ้าขุนนางไม่พอใจมากและเราเคยช่วยพระนารายณ์ไว้
function courtMonth(st, h) {
  const co = st.countries[TOWN.lord];
  if (h.throne) { // ทายาทรับช่วงบัลลังก์ (ชื่อตามตัวละคร) · แผ่นดินหมดแล้วกลับเป็นสามัญชน
    if (co && st.provinces.some(p => p.owner === h.throne)) Object.assign(co, { ruler: h.name, name: `กรุงศรีอยุธยา (${h.name})` });
    else { if (st.player === h.throne) st.player = null; delete h.throne; h.rank = 0; note(h, st.day, 'แผ่นดินสิ้นไปแล้ว คุณหนีออกมาได้ในชุดชาวบ้าน'); } return; }
  if (!co) return;
  if (st.day % 360 === 90 && (h.rank || 0) >= COURT.seat && legit(h) >= THRONE.legit && !h.done.slice(-3).includes('throne')) { ask(h, 'throne'); return; }
  if (st.day % 360 === 0 && h.bent?.includes('revolution') && !h.coup && (h.court || 0) >= COURT.coup && /นารายณ์/.test(co.ruler || '') && rnd(h) < COURT.coupOdds) {
    Object.assign(co, { name: 'กรุงศรีอยุธยา (สมเด็จพระเพทราชา)', ruler: 'สมเด็จพระเพทราชา', born: 1632 }); h.coup = true; note(h, st.day, 'ขุนนางที่ไม่พอใจมานานหนุนพระเพทราชายึดอำนาจ ประวัติศาสตร์วกกลับมาทางเดิมช้าไปไม่กี่ปี'); }
  if (st.day % 360 === 180 && !h.event && (h.rank || 0) >= COURT.seat && /นารายณ์/.test(co.ruler || '')) { const ids = Object.keys(MOTIONS).filter(id => 'council_' + id !== h.last); h.event = h.last = 'council_' + ids[int(h, 0, ids.length - 1)]; }
}

// ---------- คุยกับตัวละคร (เอกสารออกแบบ: การทูตผ่านแชท) ----------
// AI แค่ฟังว่าผู้เล่นขออะไร (ask) เสนอเงินเท่าไร (offer) พูดเข้าหูแค่ไหน (tone) แล้วเขียนคำพูดไว้ทั้งแบบยอมและไม่ยอม เกมเป็นคนตัดสินด้วยสูตรของเอกสาร:
// คะแนนยอม = ฐานคำขอ + 0.5 ความเห็น + 0.3 ความไว้ใจ + ผลประโยชน์ + 10 log2(อำนาจผู้ขอ ÷ อำนาจผู้รับ) + นิสัย   ยอมเมื่อมากกว่า 0
// ponytail: อำนาจ = ชื่อเสียงของเราเทียบกับชื่อเสียงที่ต้องมีจึงเข้าหาเขาได้ · ผลประโยชน์ = เงินที่เสนอ · คำขอมีแค่ 4 อย่าง (เพิ่มใน ASKS ได้) · ตัวเลขเป็นค่าตั้งต้น
export const TALK = { perMonth: 3, tone: 5, chat: 2, offerPer: 5, offerMax: 20, interest: 1.2, loanDays: 360, repay: 10, cheat: 30, cheatFame: 10, keep: 6 };
export const ASKS = {
  none: { name: 'คุยทั่วไป' },
  tip: { name: 'ขอคำแนะนำหรือน้ำใจเล็กน้อย', base: 0, wait: 30 },
  loan: { name: 'ขอยืมเงิน', base: -20, wait: 360 },
  vouch: { name: 'ขอให้ออกหน้ารับรอง', base: -20, wait: 360 },
  aid: { name: 'ขอคนและข้าว', base: -40, wait: 360 },
};
// goal = เป้าหมายลับที่อิงประวัติศาสตร์ (แกนของบทสนทนา) · loan = เงินที่ให้ยืมได้ · like = นิสัยต่อคำขอแต่ละแบบ
const CARDS = {
  chan: { goal: 'อยากให้ลูกหลานพ้นจากการเป็นไพร่ และให้แผงของตนในตลาดน้ำขายดี', loan: 20, like: { tip: 10 } },
  monk: { goal: 'รักษาพระศาสนาให้พ้นอิทธิพลบาทหลวงฝรั่ง และอยากให้วัดเป็นที่เรียนของลูกคนจน', loan: 0, like: { loan: -100, vouch: 10, aid: 10 } },
  voc: { goal: 'ผูกขาดหนังกวางและดีบุก กันพ่อค้าอังกฤษ ฝรั่งเศส และแขกมัวร์ออกจากตลาดสยาม', loan: 200, like: { aid: -20 } },
  phet: { goal: 'ไม่ไว้ใจฝรั่งที่เข้ามามีอำนาจในราชสำนัก อยากให้ขุนนางไทยคุมบ้านเมือง และมองหาคนที่จะเป็นพวกในวันหน้า', loan: 80, like: { aid: 10 } },
  lek: { goal: 'อยากชนะศึกพม่าและมีปืนใหญ่ที่ยิงแม่น เชื่อฝีมือมากกว่าชาติกำเนิด', loan: 80, like: { vouch: 10 } },
  narai: { goal: 'อยากให้กรุงศรีเป็นที่นับถือของนานาประเทศ ใช้ฝรั่งเศสถ่วงดุลฮอลันดา และโปรดวิทยาการแปลกใหม่', loan: 300, like: { tip: -10, vouch: -10 } },
};
for (const k in CARDS) Object.assign(PEOPLE[k], CARDS[k]);
export const talkBlock = (h, who) => !PEOPLE[who] ? 'ไม่รู้จักคนนี้' : h.fame < PEOPLE[who].need ? `ต้องมีชื่อเสียง ${PEOPLE[who].need} จึงเข้าพบ${PEOPLE[who].name}ได้` : (h.talks || 0) >= TALK.perMonth ? `เดือนนี้คุยครบ ${TALK.perMonth} ครั้งแล้ว` : undefined;
export const talkScore = (h, who, ask, offer = 0, tone = 0) => ASKS[ask].base + .5 * (h.rel[who] || 0) + .3 * (h.trust?.[who] || 0) + Math.min(TALK.offerMax, offer / TALK.offerPer)
  + 10 * Math.log2((h.fame + 20) / (PEOPLE[who].need + 20)) + (PEOPLE[who].like?.[ask] || 0) + clamp(tone, -1, 1) * TALK.tone;
// สิ่งที่ส่งให้ AI: บัตรตัวละคร สถานะของเรา เหตุการณ์ล่าสุด และบทสนทนาล่าสุดไม่กี่ประโยค (ไม่ส่งประวัติทั้งหมด)
export function talkPrompt(h, who, said, when = '') {
  const P = PEOPLE[who], T = h.town;
  return `คุณสวมบทเป็น${P.name} (${P.role}) ในกรุงศรีอยุธยา${when ? ' ' + when : ''} เกมวางแผนประวัติศาสตร์ ตอบตามบทเท่านั้น
เป้าหมายลับของคุณ (ไม่พูดออกมาตรง ๆ แต่ใช้ตัดสินว่าชอบหรือไม่ชอบสิ่งที่ได้ยิน): ${P.goal}
คนที่มาคุย: ${title(h)} สามัญชนผู้มีความรู้แปลก ๆ ชื่อเสียง ${h.fame} เงิน ${h.money} บาท${h.patron ? ` มูลนายคือ${PEOPLE[h.patron].name}` : ''}${h.post ? ` เป็นเจ้าเมือง${h.post.name}` : ''}${T?.live ? ` ครอง${T.name} (${T.mode === 'free' ? 'เมืองอิสระ' : 'เมืองขึ้นกรุงศรี'})` : ''}${(h.debts || []).some(d => d.who === who) ? ' ยังเป็นหนี้คุณอยู่' : ''}
ความเห็นของคุณต่อเขา ${h.rel[who] || 0} (จาก -100 ถึง 100) ความไว้ใจ ${h.trust?.[who] || 0}${h.awe?.tales.length ? '\n' + aweBrief(h) : ''}
ธรรมเนียมของคุณ (เขาทำผิดธรรมเนียมนี้ให้ tone ติดลบ): ${cultureBrief([who === 'voc' ? 'company' : 'siam'])}
เรื่องล่าสุดของเขา: ${h.log.slice(-3).map(l => l.text).join(' / ') || '-'}
${(h.chat?.[who] || []).map(([a, b]) => `เขา: ${a}\nคุณ: ${b}`).join('\n')}
เขาพูดว่า: "${String(said).slice(0, 400)}"

เกมจะตัดสินเองว่าคุณยอมตามคำขอหรือไม่ คุณมีหน้าที่ฟังและเขียนคำพูด ตอบเป็น JSON object เท่านั้น:
{"ask":"none|tip|loan|vouch|aid","offer":0,"tone":0,"say":"...","yes":"...","no":"..."}
ask = สิ่งที่เขาขอในประโยคนี้: none คุยทั่วไป · tip ขอคำแนะนำหรือน้ำใจเล็กน้อย · loan ขอยืมเงิน · vouch ขอให้คุณออกหน้ารับรองเขา · aid ขอคนและข้าว (ขออย่างอื่นให้เลือกอันที่ใกล้สุด หรือ none)
offer = เงินบาทที่เขาเสนอให้คุณในประโยคนี้ (ไม่เสนอ = 0) · tone = -1 หยาบ ข่มขู่ หรือโกหกเห็น ๆ, 0 ธรรมดา, 1 สุภาพและมีเหตุผลที่เข้าทางเป้าหมายลับของคุณ
say = คำตอบตามบท 1-3 ประโยค ยังไม่บอกว่ายอมหรือไม่ · yes = ประโยคที่พูดต่อถ้ายอม · no = ประโยคที่พูดต่อถ้าไม่ยอม (ask เป็น none ให้สองช่องนี้ว่าง)
ใช้ภาษาไทยมีกลิ่นอายสมัยอยุธยาแต่อ่านง่าย ห้ามพูดถึงตัวเลขหรือกติกาของเกม`;
}
// r = คำตอบ JSON จาก AI (เชื่อไม่ได้ จึงตัดค่าทุกช่อง) คืน { ok, yes: true|false|null, line: คำพูดของตัวละคร, text: บันทึก }
export function talk(h, who, said, r, day = 0) {
  const no = talkBlock(h, who); if (no) return { ok: false, reason: no };
  const P = PEOPLE[who], ask = ASKS[r?.ask] && r.ask !== 'none' ? r.ask : null, A = ASKS[ask], tone = clamp(Math.round(+r?.tone || 0), -1, 1), offer = clamp(Math.round(+r?.offer || 0), 0, h.money), key = who + '.' + ask;
  h.talks = (h.talks || 0) + 1; const e = { rel: { [who]: tone * TALK.chat } }; let yes = null, why = '';
  if (ask) {
    if (day - (h.asked?.[key] ?? -1e9) < A.wait) why = 'เพิ่งขอเรื่องนี้ไปไม่นาน'; else if (ask === 'loan' && (h.debts || []).some(d => d.who === who)) why = 'หนี้เก่ายังไม่ได้ใช้';
    yes = !why && talkScore(h, who, ask, offer, tone) > 0;
    if (yes) { (h.asked ??= {})[key] = day; e.money = -offer;
      if (ask === 'tip') { e.money += int(h, 2, 6); e.fame = 1; }
      if (ask === 'loan') { e.money += P.loan; (h.debts ??= []).push({ who, owe: Math.round(P.loan * TALK.interest), due: day + TALK.loanDays }); }
      if (ask === 'vouch') e.fame = 5 + Math.floor(P.need / 10);
      if (ask === 'aid') { e.folk = 30; e.rice = 3; } }
  }
  const str = v => typeof v === 'string' ? v.trim().slice(0, 400) : '', line = [str(r?.say), yes == null ? '' : str(yes ? r?.yes : r?.no)].filter(Boolean).join(' ') || (yes ? 'ตกลง' : yes === false ? 'เรื่องนี้ยังรับปากไม่ได้' : '...');
  (h.chat ??= {})[who] = [...(h.chat[who] || []), [String(said).slice(0, 200), line.slice(0, 300)]].slice(-TALK.keep);
  const d = apply(h, e), text = ask ? note(h, day, `${A.name}กับ${P.name}: ${yes ? 'เขายอม' : 'เขาไม่ยอม' + (why ? ` (${why})` : '')}${d ? ` (${d})` : ''}${yes && ask === 'loan' ? ` ต้องใช้คืน ${h.debts.at(-1).owe} บาทใน 12 เดือน` : ''}`) : d ? `คุยกับ${P.name} (${d})` : '';
  return { ok: true, yes, line, text };
}
// ต้นเดือน: หนี้ที่ครบกำหนด มีเงินก็ใช้คืน (ความไว้ใจเพิ่ม) ไม่มีก็เสียทั้งความเห็น ความไว้ใจ และชื่อเสียง
function debts(h, day) {
  h.talks = 0;
  for (const d of (h.debts || []).filter(d => d.due <= day)) { h.debts.splice(h.debts.indexOf(d), 1); const P = PEOPLE[d.who]; h.trust ??= {};
    if (h.money >= d.owe) { h.money -= d.owe; h.trust[d.who] = clamp((h.trust[d.who] || 0) + TALK.repay, -100, 100); note(h, day, `ใช้หนี้${P.name} ${d.owe} บาทครบตามสัญญา เขาไว้ใจคุณมากขึ้น`); }
    else { h.trust[d.who] = clamp((h.trust[d.who] || 0) - TALK.cheat, -100, 100); note(h, day, `ไม่มีเงินใช้หนี้${P.name} ${d.owe} บาท ข่าวเบี้ยวหนี้แพร่ไปทั่ว (${apply(h, { fame: -TALK.cheatFame, rel: { [d.who]: -TALK.cheat } })})`); } }
}

// ---------- ฝ่ายกู้เอกราช (เอกสารออกแบบ: ยุคอาณานิคม · ฝ่ายกู้เอกราช) ตัวเลขเป็นค่าตั้งต้น ยังไม่ได้จูน ----------
// เมื่อกรุงศรีอยุธยา (เมืองหลวง) ตกอยู่ในมือชาติตะวันตก (FOREIGN) เกมไม่จบ: ยศ มูลนาย และตำแหน่งหายไป ตระกูลเล่นต่อเป็นฝ่ายกู้เอกราช (h.free)
// แรงสนับสนุนของราษฎร 0-100 (ช่วยชาวบ้าน ชนะการปะทะ เครือข่ายลับ) · ความสงสัย 0-100 (งานใต้ดินทุกอย่างเพิ่ม เย็นลงเดือนละ FREE.cool) ยิ่งสูงยิ่งเสี่ยงถูกกวาดล้าง
// ลุกฮือ uprise(): แรงสนับสนุนถึง FREE.rise และอาวุธถึง FREE.ratio เท่าของทหารที่เฝ้ากรุง (ขั้นต่ำ FREE.armsMin) ถ้าเจ้าอาณานิคมติดสงครามที่อื่น เกณฑ์ทั้งสองลดเหลือ FREE.busy เท่า
// ponytail: มีเฉพาะกรณีกรุงศรีถูกยึด (เมืองของผู้เล่นเองถูกยึดยังไม่เข้าโหมดนี้) · ขอชาติคู่แข่งเป็นการทอยโอกาส ยังไม่ผ่านแชท · กู้กรุงได้แล้วผู้เล่นยังไม่ได้ครองอาณาจักร (ได้ชื่อเสียง) · ยังไม่มีแรงกดดันตะวันตกจาก "ความเข้มแข็งของรัฐ" หลัง พ.ศ. 2369
export const FREE = { support0: 20, aid: 20, aidGain: [3, 6], cell: 50, cellHeat: 5, cellMax: 5, cellGain: 1, arms: 100, armsMen: 100, armsHeat: 8, raidMen: 100, raidOdds: .4, raidCell: .1, raidWin: 8, raidHeat: 10, raidLose: 50,
  rival: 50, rivalOdds: .5, rise: 60, ratio: .5, armsMin: 200, busy: .5, cool: 3, crushOdds: 300, crush: 10, fame: 200 };
// ชาติตะวันตกที่ยึดกรุงศรีอยู่ (หรือ null)
export const colonizer = (st, geo) => { const c = st.provinces[geo.index[TOWN.lord]]?.controller; return FOREIGN.includes(c) ? c : null; };
const heat = (h, n) => { h.free.heat = clamp(h.free.heat + n, 0, 100); }, back = (h, n) => { h.free.support = clamp(h.free.support + n, 0, 100); return n; };
const under = (need, why) => (h, _, st) => !h.free ? 'ทำได้เมื่อบ้านเมืองตกเป็นของต่างชาติ' : why?.(h, st) || (h.money < need && `ต้องมีเงิน ${need}`);
Object.assign(ACTIONS, {
  aid: { name: '🍚 ช่วยชาวบ้าน', hint: `แจกข้าว รักษาคนเจ็บ ทำบุญ: แรงสนับสนุนเพิ่ม (${FREE.aid} บาท)`, can: under(FREE.aid),
    run: h => [`แจกข้าวและรักษาคนเจ็บในหมู่บ้านรอบกรุง (แรงสนับสนุน +${back(h, int(h, ...FREE.aidGain))})`, { money: -FREE.aid }] },
  cell: { name: '🕯 ตั้งเครือข่ายลับ', hint: `แรงสนับสนุนเพิ่มเองทุกเดือน และปะทะชนะง่ายขึ้น (${FREE.cell} บาท)`, can: under(FREE.cell, h => h.free.cells >= FREE.cellMax && `มีเครือข่ายครบ ${FREE.cellMax} แห่งแล้ว`),
    run: h => { h.free.cells++; heat(h, FREE.cellHeat); return ['ตั้งกลุ่มลับในวัดและตลาด คอยส่งข่าวและหาคน', { money: -FREE.cell }]; } },
  arms: { name: '🗡 ซ่อนอาวุธ', hint: `สะสมอาวุธพอสำหรับ ${FREE.armsMen} คน (${FREE.arms} บาท)`, can: under(FREE.arms),
    run: h => { h.free.arms += FREE.armsMen; heat(h, FREE.armsHeat); return [`ซื้อปืนและดาบซ่อนไว้ตามยุ้งข้าว (อาวุธพอสำหรับ ${h.free.arms} คน)`, { money: -FREE.arms }]; } },
  raid: { name: '⚔ ปะทะ', hint: 'ดักตีขบวนเสบียงของผู้ยึดครอง ชนะแล้วราษฎรฮึกเหิม แพ้เสียอาวุธ', can: under(0, h => h.free.arms < FREE.raidMen && `ต้องมีอาวุธพอสำหรับ ${FREE.raidMen} คน`),
    run: h => { heat(h, FREE.raidHeat); if (rnd(h) < Math.min(.9, FREE.raidOdds + FREE.raidCell * h.free.cells)) return [`ดักตีขบวนเสบียงสำเร็จ (แรงสนับสนุน +${back(h, FREE.raidWin)})`, { fame: 5 }]; h.free.arms -= FREE.raidLose; return ['ถูกซ้อนกล เสียคนและอาวุธ', {}]; } },
  rival: { name: '✉ ขอชาติคู่แข่ง', hint: `ขออาวุธจากชาติตะวันตกที่เป็นคู่แข่งของผู้ยึดครอง (ต้องมีชื่อเสียง ${FREE.rival})`, can: under(0, (h, st) => h.fame < FREE.rival ? `ต้องมีชื่อเสียง ${FREE.rival}` : !FOREIGN.some(id => id !== h.free.by && st?.countries[id]) && 'ไม่มีชาติคู่แข่งเหลืออยู่'),
    run: h => rnd(h) < FREE.rivalOdds ? (h.free.arms += FREE.armsMen, [`เรือของชาติคู่แข่งแอบส่งปืนขึ้นฝั่งให้ (อาวุธพอสำหรับ ${h.free.arms} คน)`, {}]) : ['ทูตของเขารับฟังแต่ยังไม่รับปาก', {}] },
});
// ทุกต้นเดือน: เข้าหรือออกจากโหมด เครือข่ายเพิ่มแรงสนับสนุน ความสงสัยเย็นลง และอาจถูกกวาดล้าง คืนข้อความข่าว (ถ้ามี)
export function freeMonth(st, geo, h) {
  if (h.dead) return; const by = colonizer(st, geo), F = h.free;
  if (!F) { if (!by || h.town?.live) return; h.free = { by, support: FREE.support0, heat: 0, cells: 0, arms: 0 }; h.rank = 0; h.patron = h.post = null; h.men = 0;
    return note(h, st.day, `กรุงศรีอยุธยาตกเป็นของ${st.countries[by].name} ยศและตำแหน่งสิ้นไป ตระกูลของคุณกลายเป็นฝ่ายกู้เอกราช`); }
  if (!by) { delete h.free; return note(h, st.day, 'กรุงศรีอยุธยาพ้นมือต่างชาติแล้ว ขบวนการกู้เอกราชสลายตัว'); }
  F.by = by; back(h, FREE.cellGain * F.cells); const hot = F.heat; heat(h, -FREE.cool);
  if (rnd(h) < hot / FREE.crushOdds) { F.cells = Math.max(0, F.cells - 1); F.arms = Math.floor(F.arms / 2); back(h, -FREE.crush); heat(h, -20); return note(h, st.day, `${st.countries[by].name}กวาดล้างหนัก เครือข่ายถูกทลาย อาวุธถูกยึดครึ่งหนึ่ง (แรงสนับสนุน -${FREE.crush})`); }
}
// เกณฑ์ลุกฮือตอนนี้: { support, arms, busy } busy = เจ้าอาณานิคมติดสงครามกับฝ่ายอื่นอยู่
export function riseNeed(st, geo, h) {
  const by = h.free.by, busy = st.wars.some(w => w.includes(by) && !w.includes(TOWN.lord)), f = busy ? FREE.busy : 1, prov = geo.index[TOWN.lord];
  return { busy, support: Math.round(FREE.rise * f), arms: Math.ceil(f * Math.max(FREE.armsMin, FREE.ratio * st.armies.reduce((n, a) => n + (a.owner === by && a.prov === prov ? armyMen(a) : 0), 0))) };
}
export function uprise(st, geo, h) {
  const no = reason => ({ ok: false, reason }), F = h.free; if (!F) return no('ยังไม่มีใครยึดบ้านเมือง'); if (h.event) return no('ต้องตัดสินใจเรื่องตรงหน้าก่อน');
  const N = riseNeed(st, geo, h); if (F.support < N.support) return no(`แรงสนับสนุนต้องถึง ${N.support}`); if (F.arms < N.arms) return no(`ต้องมีอาวุธพอสำหรับ ${N.arms} คน`);
  const by = F.by, prov = geo.index[TOWN.lord], p = st.provinces[prov], name = st.countries[by].name;
  // กรุงถูกยึดระหว่างสงคราม = สงบศึกแบบคืนดินแดน (ระบบเดิม) · ถูกผนวกไปแล้ว = คืนเมืองให้กรุงศรี หรือตั้งกรุงศรีขึ้นใหม่ถ้าไม่เหลือแล้ว พร้อมพักรบ
  if (p.owner === TOWN.lord && atWar(st, by, TOWN.lord)) command(st, geo, { type: 'peace', by, target: TOWN.lord });
  else { if (st.countries[TOWN.lord]) { p.owner = p.controller = TOWN.lord; delete p.siege; } else { const r = addRealm(st, geo, { id: TOWN.lord, name: 'กรุงศรีอยุธยา', color: '#c9a227', prov, men: F.arms, force: true }); if (!r.ok) return r; st.countries[TOWN.lord].ruler = h.name; }
    st.truces = [...(st.truces || []), [by, TOWN.lord, st.day + RULES.truceDays]]; }
  if (st.provinces[prov].controller !== TOWN.lord) return no('การลุกฮือไม่สำเร็จ');
  delete h.free; h.freed = (h.freed || 0) + 1; return { ok: true, text: note(h, st.day, `ราษฎรลุกฮือทั่วกรุง ${name}ถอนตัวออกไป กรุงศรีอยุธยาเป็นไทอีกครั้ง (${apply(h, { fame: FREE.fame })})`) };
}

// ---------- สภาครอบครัวประจำปี ----------
// ต้นปี (หลัง kin) ถ้ามีครอบครัว จะมีเรื่องหนึ่งเรื่องให้ตัดสิน (EVENTS home_<id>) ทุกทางเลือกต้องเสียบางอย่าง และบ้านจำไว้:
// ความกลมเกลียว h.warm (−100..100) · ลูกที่ส่งเรียน (k.school: รับช่วงแล้วชื่อเสียงเหลือมากขึ้น) · ลูกที่ช่วยงาน (k.work) และญาติที่รับไว้ (h.hands) หาเงินให้บ้านปีละ HOME.help ต่อคน
// พินัยกรรม h.will ('heir' ยกให้ทายาทคนเดียว · 'split' แบ่งเท่ากัน) และความกลมเกลียวกำหนดว่ามรดกถึงมือทายาทเท่าไร (estate) · ลูกที่รู้ความลับ (k.told) ทำให้ความรู้อนาคตไม่จางในรุ่นถัดไป
// ผู้ใช้สั่ง: ไม่มีเหตุการณ์สุ่ม. ทุกเรื่องมีเงื่อนไขจากสภาพจริงของเรือน (when) เรียงตามความสำคัญใน HOUSE เรื่องแรกที่เป็นจริงและไม่ซ้ำปีก่อนคือเรื่องของปีนั้น ไม่มีเรื่องจริงก็ไม่มีสภา
// guestMax = รับญาติได้กี่คน · guestFame/guestMoney = มีชื่อและมีเงินเท่านี้ญาติจึงได้ข่าวว่าตั้งตัวได้ · riteGap = กี่ปีไม่ได้ทำบุญเรือนผู้ใหญ่จึงทวง · ลูกยังไม่มีนิสัยรายคน · ญาติที่รับไว้เป็นแค่จำนวน
export const HOME = { help: 12, workAge: 12, school: .2, schoolCost: 20, guest: 15, alms: 8, wed: 40, wedAge: 16, rite: 30, riteSmall: 8, guestMax: 3, guestFame: 20, guestMoney: 60, riteGap: 3, will: .1, split: -.2, warm: 500, rumor: .2 };
export const estate = h => clamp(KIN.money + (h.will === 'heir' ? HOME.will : h.will === 'split' ? HOME.split : 0) + (h.warm || 0) / HOME.warm, .3, 1);
const young = (h, day) => (h.kids || []).find(k => !k.school && !k.work && !k.wed && ageOf(h, day, k) >= 10), grown = (h, day) => (h.kids || []).find(k => !k.wed && k !== heirOf(h) && ageOf(h, day, k) >= HOME.wedAge);
const HOUSE = {
  path: { when: young, title: 'สภาครอบครัว: อนาคตของลูก', text: (h, day) => `${young(h, day).name}โตพอจะเริ่มเรียนรู้งานแล้ว แม่อยากให้อยู่ช่วยบ้าน ส่วนพระอาจารย์พรหมรับเด็กเรียนหนังสือที่วัด`,
    choices: [{ label: `ส่งไปเรียนที่วัด (${HOME.schoolCost} บาท)`, need: h => h.money < HOME.schoolCost && 'เงินไม่พอ', e: (st, geo, h) => { const k = young(h, h.now); k.school = true; return [`${k.name}ไปอยู่วัด เรียนหนังสือและเลข วันหน้าจะสืบชื่อเสียงของตระกูลได้ดีขึ้น`, { money: -HOME.schoolCost, rel: { monk: 3 } }]; } },
      { label: `ให้ช่วยงานที่บ้าน (ได้ปีละ ${HOME.help} บาท)`, e: (st, geo, h) => { const k = young(h, h.now); k.work = true; return [`${k.name}เริ่มช่วยงานเต็มตัว บ้านมีรายได้เพิ่ม แต่ไม่ได้เรียนหนังสือ`, { warm: -2 }]; } },
      { label: 'ยังเด็กอยู่ รออีกปี', e: ['เด็กได้วิ่งเล่นอีกปี คนในบ้านยิ้มได้', { warm: 3 }] }] },
  guest: { when: h => h.fame >= HOME.guestFame && h.money >= HOME.guestMoney && (h.hands || 0) < HOME.guestMax, title: 'สภาครอบครัว: ญาติตกยาก', text: h => `ลูกพี่ลูกน้องจากหัวเมืองได้ข่าวว่าคุณตั้งตัวได้ (ชื่อเสียง ${h.fame}) จึงหอบลูกมาขออาศัย เขาไม่มีที่ไปแล้ว`,
    choices: [{ label: `รับไว้ในบ้าน (${HOME.guest} บาท)`, need: h => h.money < HOME.guest && 'เงินไม่พอ', e: (st, geo, h) => { h.hands = (h.hands || 0) + 1; return ['บ้านแน่นขึ้น แต่มีมือช่วยงานเพิ่มอีกคน', { money: -HOME.guest, warm: 5, fame: 2 }]; } },
      { label: `ให้เงินติดตัวแล้วส่งกลับ (${HOME.alms} บาท)`, need: h => h.money < HOME.alms && 'เงินไม่พอ', e: ['เขาไหว้ลาทั้งน้ำตา', { money: -HOME.alms }] },
      { label: 'ปฏิเสธ บ้านเราก็ลำบาก', e: ['ข่าวว่าคุณไล่ญาติไปถึงหูคนทั้งย่าน', { warm: -6, fame: -2 }] }] },
  wed: { when: grown, title: 'สภาครอบครัว: ลูกถึงวัยออกเรือน', text: (h, day) => `มีพ่อค้าที่ท่าเรือมาทาบทาม${grown(h, day).name}ไปเป็นเขยสะใภ้ สินสอดและงานแต่งต้องสมฐานะ`,
    choices: [{ label: `จัดงานแต่ง ผูกดองกับตระกูลพ่อค้า (${HOME.wed} บาท)`, need: h => h.money < HOME.wed && 'เงินไม่พอ', e: (st, geo, h) => { const k = grown(h, h.now); k.wed = true; delete k.work; return [`${k.name}ออกเรือนไป ตระกูลได้ญาติเป็นพ่อค้า`, { money: -HOME.wed, fame: 5, warm: 3, rel: { chan: 8, voc: 4 } }]; } },
      { label: 'ยังไม่ให้ไป บ้านยังต้องใช้คน', e: (st, geo, h) => { grown(h, h.now).work = true; return ['ลูกอยู่ช่วยงานต่อ แต่หน้าบึ้งไปหลายเดือน', { warm: -5 }]; } }] },
  will: { when: h => (h.kids || []).length >= 2 && !h.will, title: 'สภาครอบครัว: เรื่องมรดก', text: 'ลูก ๆ เริ่มถามกันเองว่าวันหน้าเรือนและเงินจะเป็นของใคร เสียงเถียงดังถึงหน้าบ้าน',
    choices: [{ label: 'ประกาศยกทุกอย่างให้ทายาทคนเดียว', e: (st, geo, h) => { h.will = 'heir'; return ['ตระกูลจะไม่แตกเป็นเสี่ยง แต่ลูกคนอื่นน้อยใจ', { warm: -6 }]; } },
      { label: 'แบ่งเท่ากันทุกคน', e: (st, geo, h) => { h.will = 'split'; return ['ทุกคนพอใจ แต่ทายาทจะได้รับมรดกน้อยลง', { warm: 8 }]; } },
      { label: 'ยังไม่ถึงเวลาพูดเรื่องนี้', e: ['เรื่องเงียบไปชั่วคราว แต่ไม่มีใครลืม', { warm: -3 }] }] },
  rite: { when: (h, day) => day - (h.riteDay ?? 0) >= HOME.riteGap * 360, title: 'สภาครอบครัว: ทำบุญเรือน', text: (h, day) => `เรือนนี้ไม่ได้ทำบุญมา ${Math.floor((day - (h.riteDay ?? 0)) / 360)} ปีแล้ว ผู้ใหญ่ในบ้านอยากนิมนต์พระเก้ารูปและเลี้ยงคนทั้งซอย`,
    choices: [{ label: `จัดใหญ่ เลี้ยงทั้งย่าน (${HOME.rite} บาท)`, need: h => h.money < HOME.rite && 'เงินไม่พอ', e: ['คนทั้งย่านมากินข้าวที่บ้านคุณ', { money: -HOME.rite, fame: 4, warm: 6, merit: 5, rel: { monk: 3 } }] },
      { label: `จัดเล็ก ๆ ในบ้าน (${HOME.riteSmall} บาท)`, need: h => h.money < HOME.riteSmall && 'เงินไม่พอ', e: ['ใส่บาตรและกรวดน้ำกันในครอบครัว', { money: -HOME.riteSmall, warm: 2, merit: 1 }] },
      { label: 'ปีนี้ข้ามไปก่อน', e: ['ผู้ใหญ่ในบ้านบ่นว่าผิดธรรมเนียม', { warm: -4 }] }] },
  secret: { when: (h, day) => (h.kids || []).some(k => !k.told && ageOf(h, day, k) >= 12) && sureness(h) > 0 && !h.kept, title: 'สภาครอบครัว: ความลับของตระกูล', text: 'ลูกโตพอจะสังเกตว่าคุณรู้เรื่องที่ยังไม่เกิด คืนหนึ่งเขาถามตรง ๆ ว่ารู้ได้อย่างไร',
    choices: [{ label: 'เล่าความจริงและสอนสิ่งที่จะเกิดขึ้น', e: (st, geo, h) => { for (const k of h.kids) if (ageOf(h, h.now, k) >= 12) k.told = true; return rnd(h) < HOME.rumor ? ['ลูกรับปากจะเก็บเป็นความลับ แต่มีคนแอบได้ยิน ข่าวลือเรื่องหมอดูแม่นเริ่มแพร่', { warm: 4, fame: -5 }] : ['ลูกนั่งฟังทั้งคืน ความรู้จะไม่ตายไปกับคุณ', { warm: 4 }]; } },
      { label: 'บอกว่าเป็นแค่ลางสังหรณ์', e: (st, geo, h) => { h.kept = true; return ['ลูกพยักหน้าแต่ไม่เชื่อ ความรู้นี้จะจางไปเมื่อสิ้นคุณ', {}]; } }] },
};
for (const [id, T] of Object.entries(HOUSE)) EVENTS['home_' + id] = { auto: true, title: T.title, text: T.text, choices: T.choices };
const hands = (h, day) => (h.kids || []).filter(k => k.work && !k.wed && ageOf(h, day, k) >= HOME.workAge).length + (h.hands || 0);
const HOME_ORDER = ['path', 'wed', 'secret', 'will', 'guest', 'rite'];
// ต้นปี: รายได้จากคนในบ้าน แล้วตั้งเรื่องเข้าสภาครอบครัว (ไม่ซ้ำกับปีก่อน)
function homeYear(h, day) {
  h.now = day; if (h.dead || !(h.wife || h.kids?.length)) return;
  const n = hands(h, day); if (n) note(h, day, `คนในบ้านช่วยกันหาเงินได้ทั้งปี (${apply(h, { money: n * HOME.help })})`);
  const id = HOME_ORDER.find(id => id !== h.lastHome && HOUSE[id].when(h, day)); h.lastHome = id; if (id) { if (id === 'rite') h.riteDay = day; ask(h, 'home_' + id); }
}

// ---------- เล่าเรื่องทีละฉาก (Tell a Story) ----------
// ผู้ใช้ติว่าเกมเป็นลูปฟาร์ม (กดรับจ้าง ค้าขาย ซ้ำ ๆ): งานเลี้ยงตัวเดินเองเดือนละครั้ง (h.job) และเรื่องวิ่งมาหาเราเป็นฉากทุก STORY.gap วันตอนอยู่ในเมือง
// การอัปเกรด (เมือง ครอบครัว ผู้ติดตาม) โผล่มาเป็นข้อเสนอในฉาก ปุ่มเดิมยังอยู่ในแผงให้ดูรวม · ตัวเลขเป็นค่าตั้งต้น
// gap = วันระหว่างฉาก · again = วันก่อนฉากเดิมกลับมาได้ · lowRice/lowCalm = ขีดที่เรื่องข้าวและวัดจะมาหา
export const STORY = { gap: 10, again: 120, jobs: ['work', 'trade', 'teach'], lowRice: 3, lowCalm: 50, small: 1000 };
// งานประจำ: ทำแทนการกดปุ่มเดือนละ ACTS ครั้ง เฉพาะตอนอยู่ในเมือง (เดินทางอยู่ไม่มีรายได้) ทุนไม่พอค้าขายก็กลับไปรับจ้าง
export function livelihood(h, day = 0) {
  if (!h.job || (h.pos && h.inTown == null)) return null; const A = ACTIONS[A_OK(h, h.job) ? h.job : 'work'], m = h.money, f = h.fame; let text = '';
  for (let i = 0; i < ACTS; i++) { const [t, e] = A.run(h); text = t; if (e.money > 0) e.money = Math.round(e.money * mul(h, 'earn')); apply(h, e); }
  return note(h, day, `งานประจำ: ${text} (เงิน ${h.money - m >= 0 ? '+' : ''}${h.money - m}${h.fame - f ? ` ชื่อเสียง +${h.fame - f}` : ''})`);
}
const A_OK = (h, id, arg, st) => !ACTIONS[id].can?.(h, arg, st);
const later = ['คุณขอคิดดูก่อน เรื่องนี้ไว้วันหลัง', {}];
// ข้อเสนอจากการกระทำเดิม: รับ = ทำการกระทำนั้นโดยไม่เสียแรง
const viaAct = (id, title, text, yes) => ({ auto: true, title, text, when: (h, st) => A_OK(h, id, null, st), choices: [{ label: yes, e: (st, geo, h) => ACTIONS[id].run(h, null, st, st?.day || 0) }, { label: 'ยังก่อน', e: later }] });
// ข้อเสนอจากงานเมือง: รับ = สั่ง rule() ตามเดิม (ราคา เพดาน และระยะรอเดิมทั้งหมด)
const townOk = (h, st, what) => { const C = CARE[what], T = h.town; return !!(T?.live && st?.countries[TOWN.id]) && h.money >= (C.cost || 0) && st.countries[TOWN.id].manpower >= (C.work || 0) && (!C.max || (T[what] || 0) < C.max) && (!C.wait || st.day - (T.did?.[what] ?? -1e9) >= C.wait); };
const viaRule = (what, title, text, yes, done, when) => ({ auto: true, title, text, when: (h, st) => townOk(h, st, what) && (!when || when(h.town)),
  choices: [{ label: `${yes} (${CARE[what].work ? `แรงงาน ${CARE[what].work} คน` : CARE[what].cost ? `${CARE[what].cost} บาท` : 'ไม่มีค่าใช้จ่าย'})`, e: (st, geo, h) => { const r = rule(st, geo, h, what); return [r.ok ? done : r.reason, {}]; } }, { label: 'ยังก่อน', e: later }] });
const job = (id, text) => ({ label: ACTIONS[id].name, e: [text, {}], run: (st, geo, h) => { h.job = id; } });
Object.assign(EVENTS, {
  calling: { auto: true, title: 'จะเลี้ยงตัวอย่างไร', text: 'เงินติดตัวร่อยหรอลงทุกวัน คุณต้องมีงานประจำไว้เลี้ยงปากท้อง งานนี้จะเดินไปเองทุกเดือนตอนคุณอยู่ในเมือง เปลี่ยนทีหลังได้',
    choices: [job('work', 'นายท่าเรือรับคุณเข้าเป็นลูกมือ งานหนักแต่ได้เงินแน่นอนทุกเดือน'), job('trade', 'คุณเช่าแผงเล็ก ๆ ริมคลอง ซื้อมาขายไปตามที่รู้ว่าของอะไรจะขาดตลาด ทุนยิ่งมากยิ่งได้มาก แต่มีเดือนที่ขาดทุน'), job('teach', 'คุณเปิดสอนเลขและการรักษาที่ศาลาวัด เงินไม่มาก แต่ชื่อของคุณเริ่มเป็นที่พูดถึง')] },
  s_rally: viaAct('rally', 'คนมาขอตามไปด้วย', 'ชายคนหนึ่งพาลูกเมียมารอหน้าที่พักตั้งแต่เช้า เขาว่าฟังคุณพูดเรื่องบ้านเมืองที่ไม่มีใครถูกเกณฑ์จนตายแล้วนอนไม่หลับ ถ้าคุณจะไปตั้งถิ่นฐานที่ไหน เขากับญาติอีกหลายเรือนขอไปด้วย', 'รับพวกเขาไว้'),
  s_rice: { ...viaAct('rice', 'พ่อค้าข้าวล่องเรือมาถึง', 'เรือข้าวเปลือกจากหัวเมืองเหนือจอดเทียบท่า พ่อค้าบอกว่าปีนี้น้ำดี ราคายังไม่ขึ้น คนที่จะตามคุณไปต้องมีข้าวกินระหว่างตั้งตัว', `ซื้อเก็บไว้ (${RICE} บาท)`), when: (h, st) => (h.folk || 0) > 0 && !h.town?.live && A_OK(h, 'rice', null, st) },
  s_marry: viaAct('marry', 'แม่สื่อมาทาบทาม', 'ยายแม่สื่อประจำย่านแวะมานั่งเคี้ยวหมากที่ชานเรือน พูดอ้อมไปอ้อมมาก่อนจะเข้าเรื่อง: มีบ้านหนึ่งเห็นว่าคุณเป็นคนมีวิชา อยากได้ไปเป็นคนในครอบครัว', `ตกลงแต่งงาน (สินสอด ${KIN.marry} บาท)`),
  s_pupil: viaAct('pupil', 'เด็กหนุ่มมาขอเป็นศิษย์', 'เด็กหนุ่มคนหนึ่งตามคุณมาสามวันแล้ว วันนี้เขากล้าเข้ามากราบ บอกว่าอยากเรียนวิชาทั้งหมดที่คุณมี และจะสืบทอดต่อให้ถึงรุ่นหลัง', `รับเป็นศิษย์เอก (${KIN.pupil} บาท)`),
  s_grain: viaRule('grain', 'ยุ้งฉางใกล้เกลี้ยง', 'นายยุ้งมาคุกเข่ารายงานว่าข้าวในยุ้งเหลือไม่ถึงสามเดือน ถ้าฝนมาช้ากว่านี้ชาวเมืองจะเริ่มอด มีเรือข้าวจอดรออยู่ที่ท่า', 'ซื้อข้าวเข้ายุ้ง', 'ข้าวถูกขนขึ้นยุ้งทั้งคืน ชาวเมืองเห็นแล้วใจชื้น', T => (T.rice ?? CARE.rice0) < STORY.lowRice),
  s_temple: viaRule('temple', 'เจ้าอาวาสมาขอแรง', 'หลังคาโบสถ์รั่วมาสองฝน เจ้าอาวาสมาหาคุณด้วยตัวเอง ท่านว่าบ้านเมืองที่วัดทรุดโทรม ใจคนก็ทรุดตาม', 'บูรณะวัด', 'เสียงค้อนดังที่วัดทั้งเดือน คนเฒ่าคนแก่พากันมาช่วยงาน', T => (T.calm ?? CARE.calm0) < STORY.lowCalm),
  s_census: viaRule('census', 'สมุห์บัญชีเสนอสักเลก', 'สมุห์บัญชีกางบัญชีไพร่ให้ดู ชื่อครึ่งหนึ่งเป็นคนที่ตายไปแล้วหรือหนีเข้าป่า เขาเสนอให้สักเลกใหม่ทั้งเมือง ได้คนเข้าบัญชีเพิ่มแน่ แต่ชาวบ้านจะไม่ชอบ', 'สั่งสักเลก', 'ไพร่ถูกเรียกมาสักข้อมือทีละคน ได้ชื่อเข้าบัญชีเพิ่ม แต่มีเสียงบ่นทั้งตลาด'),
  s_canal: viaRule('canal', 'นายช่างเสนอขุดคลอง', 'นายช่างเอาไม้ขีดแนวบนพื้นดินให้คุณดู ถ้าขุดคลองจากลำน้ำมาถึงทุ่งด้านนี้ นาที่เคยรอฝนจะทำได้ทุกปี', 'ขุดคลอง', 'ไพร่ลงแรงขุดกันทั้งฤดูแล้ง น้ำไหลเข้าทุ่งเป็นครั้งแรก'),
  s_office: viaRule('office', 'งานเมืองล้นมือ', 'เรื่องร้องเรียนกองอยู่หน้าเรือนคุณทุกเช้า ตั้งแต่ควายหายถึงโจรปล้น ขุนนางเก่าคนหนึ่งเสนอตัวตั้งกรมการช่วยรับเรื่องแทน', 'ตั้งกรมการเมือง', 'กรมการเริ่มว่าความแทนคุณ เรื่องจุกจิกหายไปจากหน้าเรือน'),
});
// ---------- เหตุการณ์ตามสถานการณ์ (ผู้ใช้สั่ง: เอาเหตุการณ์วนออกให้หมด เรื่องต้องมาจากสภาพจริง และให้ AI วิเคราะห์) ----------
// ไม่มีการสุ่มจากกองเหตุการณ์อีกแล้ว: เรื่องจะเกิดก็ต่อเมื่อเงื่อนไขใน CUES เป็นจริงตอนนั้น (คืนประโยคบอกสภาพจริงพร้อมตัวเลข) เรียงตามความเร่งด่วน
// AI อ่านสภาพแล้วเลือกว่าเรื่องไหนควรมาก่อนและเล่าเปิดฉาก (cuePrompt) แต่ทางเลือกและผลยังเป็นของเกม · ไม่มี AI ก็หยิบเรื่องเร่งด่วนที่สุด
const myTown = (h, st) => h.town?.live && st?.countries?.[TOWN.id] ? h.town : null, foesOf = st => (st?.wars || []).filter(w => w.includes(TOWN.id)).map(w => w[0] === TOWN.id ? w[1] : w[0]);
const viaTown = (title, text, picks) => ({ auto: true, title, text, choices: [...picks.map(([label, what, v, done]) => ({ label, e: (st, geo, h) => { const r = rule(st, geo, h, what, typeof v === 'function' ? v(st) : v); return [r.ok ? done : r.reason, {}]; } })), { label: 'ยังไม่ทำอะไร', e: later }] });
Object.assign(EVENTS, {
  s_war: viaTown('ข่าวศึกมาถึงเมือง', 'ม้าเร็วควบเข้าประตูเมืองตั้งแต่ฟ้ายังไม่สาง ข้าศึกประกาศจะมาเหยียบเมืองนี้ กรมการเมืองมารอฟังคำสั่งของคุณ', [['เกณฑ์ไพร่ 200 คนขึ้นรักษาเมือง', 'recruit', 200, 'กลองเกณฑ์ดังทั้งเมือง ชายฉกรรจ์ถูกเรียกมารับอาวุธ'], ['ส่งคนไปเจรจาขอสงบศึก', 'peace', st => foesOf(st)[0], 'ทูตถือสาส์นออกจากเมืองไปแล้ว']]),
  s_flee: viaTown('ไพร่หนีเข้าป่า', 'เรือนร้างเพิ่มขึ้นทุกคุ้ม สมุห์บัญชีว่าคนหนีเพราะภาษีและการเกณฑ์แรง ถ้าปล่อยไว้กำลังคนของเมืองจะหดลงเรื่อย ๆ', [['ลดภาษีลงเป็นอัตราเบา', 'tax', 'low', 'ประกาศลดภาษีถูกอ่านที่ตลาด คนเริ่มกลับมา'], ['ลดการเกณฑ์แรงเหลือปีละ 4 เดือน', 'levy', '4', 'ไพร่ได้กลับไปทำนาของตัวเองมากขึ้น']]),
});
Object.assign(EVENTS, {
  s_rite: { auto: true, title: 'เมืองที่ถือธรรมเนียมอื่น', text: h => { const [k, town] = riteOf(h) || ['siam', 'เมืองนี้']; return `ผู้เฒ่าของ${town}มารอหน้าเรือนตั้งแต่เช้า เขาไม่คุกเข่าและไม่ขอเงิน เขาถามเรื่องเดียวว่าคนของเขายังทำตามธรรมเนียมเดิมได้ไหม: ${CULTURES[k].r}`; }, choices: [
    { label: `รักษาธรรมเนียมของเขา (${CULT.keep} บาท)`, need: h => h.money < CULT.keep && `ต้องมีเงิน ${CULT.keep}`, e: (st, geo, h) => { const r = riteOf(h); if (r) h.town.rites[r[0]] = 'keep'; h.town.calm = clamp((h.town.calm ?? CARE.calm0) - CULT.rude, 0, 100); return ['ผู้เฒ่าก้มศีรษะให้คุณเป็นครั้งแรก เย็นนั้นเสียงพิธีดังมาจากเมืองของเขา และไม่มีใครปิดประตูใส่ทหารของคุณอีก', { money: -CULT.keep }]; } },
    { label: 'ให้ใช้ธรรมเนียมของเรา', harsh: true, e: (st, geo, h) => { const r = riteOf(h), co = st.countries[TOWN.id]; if (r) { h.town.rites[r[0]] = 'ours'; if (co?.cul) for (const t of st.settlements) if (t.from?.[r[0]] && st.provinces[t.prov].controller === TOWN.id) { const n = t.from[r[0]] / 2; t.from[r[0]] -= n; t.from[co.cul] = (t.from[co.cul] || 0) + n; } } h.town.calm = clamp((h.town.calm ?? CARE.calm0) + CULT.rude, 0, 100); return ['ประกาศถูกติดที่ประตูเมือง ผู้เฒ่าอ่านจนจบแล้วเดินกลับโดยไม่พูดอะไร ลูกหลานของเขาครึ่งหนึ่งเริ่มแต่งตัวแบบเรา', { fame: 2 }]; } }] },
});
const CUES = {
  s_rite: (h, st) => { const r = myTown(h, st) && riteOf(h); return r && `${r[1]}เป็นเมืองของคน${CULTURES[r[0]].n} ถือธรรมเนียมต่างจากเรา`; },
  calling: h => !h.job && 'ตัวเอกยังไม่มีงานเลี้ยงตัว',
  s_war: (h, st) => myTown(h, st) && foesOf(st).length && `เมืองกำลังรบกับ${foesOf(st).map(f => st.countries[f]?.name || f).join(' และ ')} กำลังคนที่เรียกได้ ${Math.round(st.countries[TOWN.id].manpower)} คน`,
  s_grain: (h, st) => { const T = myTown(h, st); return T && townOk(h, st, 'grain') && (T.rice ?? CARE.rice0) < STORY.lowRice && `ข้าวในยุ้งเหลือ ${T.rice ?? CARE.rice0} เดือน${T.starve ? ' ชาวเมืองเริ่มอดอยาก' : ''}`; },
  s_flee: (h, st) => { const T = myTown(h, st), co = T && st.countries[TOWN.id]; return T && (T.flee ?? 0) >= CARE.fleeBad && ((co.taxRate ?? 1) > TAX.low[0] || (co.levy ?? 6) > 4) && `ไพร่หนี ${Math.round(T.flee)}% ภาษี${Object.values(TAX).find(v => v[0] === (co.taxRate ?? 1))?.[1] || 'ปกติ'} เกณฑ์แรงปีละ ${co.levy ?? 6} เดือน`; },
  s_temple: (h, st) => { const T = myTown(h, st); return T && townOk(h, st, 'temple') && (T.calm ?? CARE.calm0) < STORY.lowCalm && `ความสงบของเมืองเหลือ ${Math.round(T.calm ?? CARE.calm0)}`; },
  s_office: (h, st) => { const T = myTown(h, st); return T && townOk(h, st, 'office') && T.bandits && 'โจรชุมรอบเมืองและยังไม่มีกรมการพอดูแล'; },
  s_canal: (h, st) => { const T = myTown(h, st); return T && townOk(h, st, 'canal') && (T.rice ?? CARE.rice0) < CARE.rice0 && `ข้าวในยุ้งมีแค่ ${T.rice ?? CARE.rice0} เดือน นาไม่พอเลี้ยงเมือง และมีแรงงานพอขุดคลอง`; },
  s_census: (h, st) => { const T = myTown(h, st); return T && townOk(h, st, 'census') && foesOf(st).length && 'มีศึกแต่บัญชีไพร่ไม่ครบ เรียกคนได้น้อยกว่าที่ควร'; },
  s_rally: (h, st) => { const T = myTown(h, st), pop = T && st.settlements.find(t => t.prov === st.countries[TOWN.id].capital && t.seat)?.pop; return A_OK(h, 'rally', null, st) && (T ? pop < STORY.small && `เมืองมีพลเมืองแค่ ${Math.round(pop)} คน ชื่อเสียงของคุณ ${h.fame} พอจะชวนคนเข้ามาอยู่ได้` : !h.town && (h.folk || 0) < TOWN.folk && `ชื่อเสียง ${h.fame} มีคนพร้อมตาม ${h.folk || 0} จาก ${TOWN.folk} ครัวเรือนที่ต้องใช้ตั้งเมือง`); },
  s_rice: (h, st) => !h.town && (h.folk || 0) > 0 && (h.rice || 0) < TOWN.rice && A_OK(h, 'rice', null, st) && `มีคนตาม ${h.folk} ครัวเรือน แต่ข้าวมีแค่ ${h.rice || 0} จาก ${TOWN.rice} เดือนที่ต้องใช้ตั้งเมือง`,
  s_marry: (h, st) => A_OK(h, 'marry', null, st) && `ยังโสด ชื่อเสียง ${h.fame} และมีเงินพอสินสอด`,
  s_pupil: (h, st) => !h.kids?.length && A_OK(h, 'pupil', null, st) && 'ยังไม่มีผู้สืบทอดตระกูล',
};
// เรื่องที่สภาพตอนนี้เรียกร้อง (เรียงตามความเร่งด่วน) ว่างถ้ายังไม่ถึงรอบ ไม่ได้อยู่ในเมือง หรือไม่มีอะไรต้องตัดสินใจ
export function cues(st, h) {
  if (h.dead || h.event || h.inTown == null || st.day - (h.beat ?? -1e9) < STORY.gap) return []; const seen = h.seen ??= {};
  return Object.keys(CUES).filter(id => st.day - (seen[id] ?? -1e9) >= STORY.again && !(camp(h) && /^(a_|s_(office|canal|census|temple|flee)$)/.test(id))).map(id => ({ id, why: CUES[id](h, st) })).filter(c => c.why);
}
// ยกเรื่องหนึ่งขึ้นมาให้ตัดสินใจ (id ต้องมาจาก cues) เก็บสภาพจริงไว้ใน h.why ให้หน้าจอและ AI ใช้
export function raise(st, h, id) { const c = cues(st, h).find(c => c.id === id); if (!c || h.event) return null; h.seen[id] = h.beat = st.day; h.why = c.why; return h.event = h.last = id; }
// ไม่มี AI: เรื่องเร่งด่วนที่สุดก่อน
export const scene = (st, h) => { const c = cues(st, h)[0]; return c ? raise(st, h, c.id) : null; };
// AI วิเคราะห์สถานการณ์: เลือกเรื่องจากรายการที่เกมยืนยันว่าเป็นจริง แล้วเขียนบทเปิดฉาก ห้ามแต่งเรื่องนอกรายการ
export const cuePrompt = (h, st, list) => `คุณเป็นผู้คุมเกมบริหารอาณาจักรสมัยอยุธยา อ่านสถานการณ์แล้วเลือกเรื่องเดียวที่ควรมาถึงผู้เล่นตอนนี้ จากรายการเท่านั้น (ทุกข้อเป็นจริงในเกมตอนนี้) เลือกเรื่องที่สำคัญและเข้ากับเรื่องที่ผ่านมาที่สุด
ตัวเอก: ${selfOf(h)}
เรื่องที่ผ่านมา (เก่าไปใหม่):
${h.log.slice(-5).map(l => '- ' + l.text).join('\n') || '- เพิ่งมาถึงยุคนี้'}
รายการ:
${list.map(c => `${c.id}: ${EVENTS[c.id].title} · สภาพจริง: ${c.why} · ทางเลือกที่ผู้เล่นจะได้: ${EVENTS[c.id].choices.map(x => x.label).join(' / ')}`).join('\n')}

ตอบเป็น JSON object เท่านั้น: {"pick": "รหัสเรื่องจากรายการ", "text": "บทเปิดฉาก 3 ถึง 5 ประโยค ภาษาไทย บุรุษที่สอง มีภาพ เสียง และคำพูดของคน อ้างตัวเลขจากสภาพจริง ห้ามเปลี่ยนข้อเท็จจริง ห้ามบอกผลของทางเลือก จบตรงที่ต้องตัดสินใจ"}`;
// ---------- ปฏิกิริยาต่อของล้ำยุค (awe.js) ----------
// เรื่องมาเมื่อมีคนเห็นของจริงและใจคนที่นั่นถึงขีดเท่านั้น พวกละครั้งต่อเรื่องที่เห็นใหม่ (done) เห็นจนชินแล้วเรื่องก็หมดเอง. ไม่รอว่าราชการ
// AI อ่านเรื่องที่คนเห็นกับใจคนแต่ละเมือง เลือกว่าพวกไหนมาก่อน แต่งฉายา ข่าวลือ และฉาก และชี้ว่าคนเอนไปทางกลัวหรือศรัทธา (lean) เกมขยับใจคนตามนั้นไม่เกิน 2 x AWE.lean แล้วเมืองข้าง ๆ ผู้คน ทัพ และทูตรับผลต่อ
let AT = null; // แผนที่ล่าสุดที่ tales ใช้ (app.js เรียก tales ก่อนเปิดเรื่องเสมอ)
const spotOf = (st, h) => { const i = h.town?.live && st?.countries?.[TOWN.id] ? st.countries[TOWN.id].capital : h.inTown; return AT?.seats[i]; }, court = st => st?.countries?.[TOWN.lord] && AT?.seats[st.countries[TOWN.lord].capital];
const stir = (h, seat, fear, faith) => sway(h, seat, fear, faith), mine = (h, st) => h.town?.live && st?.countries?.[TOWN.id], low = n => h => (h.charge ?? 0) < n && `แบตไม่พอ (${h.charge ?? 0}%)`;
const here = (fear, faith, text, e = {}) => (st, geo, h) => { stir(h, spotOf(st, h), fear, faith); return [text, e]; }, folkOf = h => aweOf(h).tales.at(-1);
const tame = h => { const t = folkOf(h); if (t) h.awe.know[t.item] = (h.awe.know[t.item] || 0) + 1; }; // คนรู้จักของชิ้นนั้นมากขึ้น ครั้งหน้าตกใจน้อยลง
Object.assign(EVENTS, {
  w_panic: { auto: true, title: 'ชาวบ้านกลัวของที่คุณมี', text: 'ประตูเรือนปิดเงียบทั้งย่าน แม่คว้าลูกวิ่งหนีเมื่อเห็นคุณเดินมา มีคนโปรยข้าวสารกับเกลือไว้หน้าทางเข้า ชายแก่คนหนึ่งยืนตัวสั่นถือมีดหมอ ถามว่าคุณเป็นคนหรือเป็นผี', choices: [
    { label: 'เดินเข้าไปหามือเปล่า ให้เห็นว่าเป็นคนเหมือนกัน', odds: [.6, ['ชายแก่เอื้อมมือมาแตะแขนคุณ แล้วหัวเราะทั้งน้ำตาว่ามันอุ่น ประตูเรือนเริ่มเปิดทีละบาน', { fame: 2 }], ['ก้อนหินปลิวมาจากหลังรั้ว คุณเลือดออกแดงเหมือนทุกคน บางคนเริ่มลังเล', { hp: -5 }]], run: (st, geo, h) => stir(h, spotOf(st, h), -20, 5) },
    { label: 'เอาของนั้นมาช่วยงานชาวบ้านให้ดู (แบต 10%)', need: low(10), e: here(-15, 20, 'งานที่ต้องใช้คนยี่สิบคนเสร็จก่อนตะวันตรงหัว คนที่หนีไปค่อย ๆ กลับมายืนดู', { charge: -10, fame: 2 }) },
    { label: 'ปล่อยให้กลัว คนกลัวไม่กล้าขัด', harsh: true, e: here(15, -5, 'ไม่มีใครกล้าสบตาคุณอีก คำสั่งของคุณถูกทำตามทันที และตอนกลางคืนมีเรือนร้างเพิ่มขึ้น', { fame: 3 }) }] },
  w_kneel: { auto: true, title: 'คนมากราบไหว้คุณ', text: 'ตั้งแต่เช้ามืดมีคนนั่งพนมมืออยู่หน้าเรือน บางคนเดินมาสองวัน แม่คนหนึ่งยื่นลูกที่ป่วยให้คุณแตะ พวกเขาเชื่อว่าคุณเป็นเทวดาลงมาเกิด', choices: [
    { label: 'รับไว้ ให้เขาเชื่อว่าเป็นผู้มีบุญ', e: here(0, 20, 'เสียงสวดดังไปถึงท้ายบ้าน ดอกไม้กองสูงถึงเอว พระในวัดมองมาเงียบ ๆ', { fame: 6, rel: { monk: -5 } }) },
    { label: 'บอกความจริงว่าเป็นเครื่องมือที่คนทำขึ้น', e: here(-20, -10, 'คนครึ่งหนึ่งไม่เชื่อ อีกครึ่งขอดูใกล้ ๆ เด็กคนหนึ่งถามว่าสอนให้ทำบ้างได้ไหม', { fame: 3, rel: { monk: 4 } }), run: (st, geo, h) => tame(h) },
    { label: 'ชวนคนที่ศรัทธามาช่วยงานของเรา', e: (st, geo, h) => { stir(h, spotOf(st, h), 0, -10); const co = mine(h, st), s = co && capital(st), n = co ? Math.min(60, Math.ceil((s?.pop || 0) * .1)) : 0; if (co) { co.manpower += n; return [`คน ${n} คนวางดอกไม้แล้วหยิบจอบ ถามว่าจะให้เริ่มตรงไหน (แรงงาน +${n})`, {}]; } return ['หลายครอบครัวขอเก็บข้าวของตามคุณไป', { folk: 6 }]; } }] },
  w_monk: { auto: true, title: 'พระเถียงกันเรื่องคุณ', text: 'บนศาลาวัด พระสองรูปเถียงกันจนชาวบ้านมามุง รูปหนึ่งว่าของที่คุณมีเป็นบุญบารมีจากชาติก่อน อีกรูปว่าเป็นของมารที่มาล่อคนให้หลง ทุกคนหันมามองคุณ', choices: [
    { label: 'นิมนต์ท่านมาดูของใกล้ ๆ', odds: [.6, ['หลวงพ่อเอามือลูบเหล็กเย็น ๆ แล้วว่า ของไม่มีบาป บาปอยู่ที่มือคนใช้ เสียงเถียงเงียบลง', { rel: { monk: 6 } }], ['ของขยับเองตอนท่านก้มลงดู พระหนุ่มร้องลั่น เรื่องผีสิงเหล็กไปถึงตลาดก่อนคุณกลับถึงเรือน', { rel: { monk: -3 } }]], run: (st, geo, h) => stir(h, spotOf(st, h), -5, 5) },
    { label: 'ใช้ของนั้นซ่อมหลังคาโบสถ์ถวาย (แบต 10%)', need: low(10), e: here(-10, 12, 'กระเบื้องแผ่นสุดท้ายเข้าที่ก่อนฝนลง รูปที่เคยว่าเป็นของมารเดินมารับประเคนด้วยตัวเอง', { charge: -10, rel: { monk: 8 } }) },
    { label: 'ไม่ยุ่ง ให้พระเถียงกันไป', e: here(10, 0, 'เรื่องไม่จบบนศาลา มันเดินต่อไปตามท่าน้ำทุกท่า', { rel: { monk: -3 } }) }] },
  w_king: { auto: true, title: 'กรุงศรีเรียกไปถามเรื่องของวิเศษ', text: 'ข้าหลวงสวมลอมพอกขาวลงจากเรือพร้อมทหารสองแถว เขาอ่านหมายเสียงเรียบ มีคนกราบทูลว่าคุณมีของที่ไม่มีในตำราใด ขุนนางครึ่งท้องพระโรงว่าให้เลี้ยงไว้ อีกครึ่งว่าให้กำจัดเสียก่อนจะชิงบัลลังก์', choices: [
    { label: 'แสดงให้ทอดพระเนตร (แบต 20%)', need: low(20), odds: [.65, ['ทั้งลานเงียบกริบ แล้วสมเด็จพระนารายณ์ทรงพระสรวล รับสั่งถามว่ามันกินอะไรเป็นอาหาร', { charge: -20, fame: 6, rel: { narai: 10 } }], ['ช้างต้นตื่นเสียงจนพังโรงช้าง ขุนนางหมอบกันทั้งลาน ไม่มีใครหัวเราะ', { charge: -20, fame: 3, rel: { narai: -5, phet: -5 } }]], run: (st, geo, h) => stir(h, court(st), 5, 10) },
    { label: 'ถวายความรู้ให้ช่างหลวง', e: (st, geo, h) => { const co = st?.countries?.[TOWN.lord], up = co && co.tech.land < KIT.techCap; if (up) co.tech.land++; if (mine(h, st)) like(st, TOWN.id, TOWN.lord, 25); stir(h, court(st), -10, 5); return [`ช่างหลวงคัดลอกแบบจนหมดกระดาษ ข้าหลวงว่าคุณเป็นคนของแผ่นดิน${up ? ` (กรุงศรีเทคขึ้นเป็น ${co.tech.land})` : ''}`, { fame: 4, rel: { narai: 8 } }]; } },
    { label: 'ไม่ไป และไม่ให้ใครแตะของ', e: (st, geo, h) => { if (mine(h, st)) like(st, TOWN.id, TOWN.lord, -20); stir(h, court(st), 12, 0); return ['ข้าหลวงม้วนหมายกลับช้า ๆ เขาว่าคำตอบนี้จะถูกกราบทูลทุกคำ', { fame: 3, rel: { narai: -8 } }]; } }] },
  w_farang: { auto: true, title: 'ฝรั่งอยากได้ของของคุณ', text: 'นายห้างฮอลันดามาพร้อมล่ามและหีบเงิน เขาไม่กลัวเหมือนคนอื่น ตาเขาจ้องรอยต่อของเหล็กเหมือนคนนับกำไร เขาขอซื้อแบบร่าง และพูดเปรย ๆ ว่าของมีค่าหายได้ง่ายในเมืองนี้', choices: [
    { label: 'ขายแบบร่างให้ (80 บาท)', e: (st, geo, h) => { tame(h); return ['เขานับเงินให้ครบโดยไม่ต่อราคา คืนนั้นตะเกียงในห้างฮอลันดาสว่างจนเช้า', { money: 80, rel: { voc: 8 } }]; } },
    { label: 'ไม่ขาย และเฝ้าของให้แน่น', odds: [.55, ['กลางดึกหมาเห่า คุณจับลูกเรือสองคนได้พร้อมคีมงัด นายห้างรีบมาขอโทษแต่เช้า', { fame: 4, rel: { voc: -3 } }], ['เช้ามาฝาครอบถูกงัด ไฟที่เก็บไว้รั่วไปเกือบครึ่ง ไม่มีใครยอมรับว่าเห็นอะไร', { charge: -40, rel: { voc: -5 } }]] },
    { label: 'หัวเราะแล้วบอกว่าเป็นของเล่นเด็ก', e: (st, geo, h) => { stir(h, court(st), -5, -5); return ['นายห้างยิ้มตามมารยาท ล่ามแปลช้ากว่าที่ควร เขาไม่เชื่อ แต่ก็ไม่ถามต่อ', { rel: { voc: -2 } }]; } }] },
  w_deserter: { auto: true, title: 'ทหารที่หนีทัพมาหาคุณ', text: h => `ชาย ${Math.round(h.awe?.fled || 0)} คนเดินมาตามคันนา วางอาวุธเรียงบนพื้นก่อนจะคุกเข่า พวกเขาเคยยืนอยู่อีกฝั่งของสนามรบ คนหน้าสุดพูดว่า เห็นมันกับตาแล้ว จะให้สู้กับสิ่งนั้นอีก ยอมมาอยู่ข้างเดียวกับมันดีกว่า`, choices: [
    { label: 'รับไว้เป็นคนของเรา', e: (st, geo, h) => { const n = Math.round(aweOf(h).fled), co = mine(h, st); h.awe.fled = 0; if (co) co.manpower += n; return [`ชื่อ ${n} คนถูกจดลงบัญชี คืนนั้นพวกเขานอนหันหน้าเข้าหาของสิ่งนั้น ไม่มีใครกล้าหันหลังให้ (แรงงาน +${n})`, { fame: 2 }]; } },
    { label: 'ปล่อยกลับบ้าน ให้ไปเล่าสิ่งที่เห็น', e: (st, geo, h) => { const c = st?.countries?.[aweOf(h).from], seat = c && AT?.seats[c.capital]; h.awe.fled = 0; stir(h, seat, 20, 10); return [`พวกเขาเดินกลับไปทางเดิม เรื่องเล่าไปถึง${c?.name || 'บ้านเขา'}ก่อนทัพใด ๆ`, { fame: 5 }]; } }] },
});
const WITNESS = {
  w_deserter: (h, st) => mine(h, st) && h.awe.fled >= AWE.fled && `ทหารของ${st.countries[h.awe.from]?.name || 'ข้าศึก'} ${Math.round(h.awe.fled)} คนทิ้งทัพหลังเห็นของของคุณ`,
  w_panic: (h, st) => { const s = spotOf(st, h), f = feelAt(h, s); return f.fear >= AWE.stir && f.fear >= f.faith && `ชาว${s.name}กลัว ${Math.round(f.fear)} ศรัทธา ${Math.round(f.faith)}`; },
  w_kneel: (h, st) => { const s = spotOf(st, h), f = feelAt(h, s); return f.faith >= AWE.stir && f.faith + 5 >= f.fear && `ชาว${s.name}ศรัทธา ${Math.round(f.faith)} กลัว ${Math.round(f.fear)}`; },
  w_king: (h, st) => { const s = court(st), f = feelAt(h, s), o = Math.max(f.fear, f.faith); return s && h.throne !== TOWN.lord && !(mine(h, st) && atWar(st, TOWN.id, TOWN.lord)) && o >= AWE.court && `ข่าวไปถึงกรุงศรีแล้ว ที่นั่นกลัว ${Math.round(f.fear)} ศรัทธา ${Math.round(f.faith)}`; },
  w_monk: (h, st) => { const s = spotOf(st, h), f = feelAt(h, s); return Math.max(f.fear, f.faith) >= AWE.stir && `ชาว${s.name}เห็นไม่ตรงกัน กลัว ${Math.round(f.fear)} ศรัทธา ${Math.round(f.faith)}`; },
  w_farang: (h, st) => { const f = feelAt(h, court(st)); return Math.max(f.fear, f.faith) >= AWE.court && 'พ่อค้าฮอลันดาที่กรุงศรีได้ยินเรื่องของของคุณแล้ว'; },
};
// พวกที่มีเหตุจะมาหาตอนนี้ (ว่าง = ไม่มีใคร): ต้องมีเรื่องใหม่กว่าครั้งล่าสุดที่พวกนั้นมา
export function tales(st, geo, h) { AT = geo; const A = h.awe; if (!A?.tales.length || h.dead || h.event || h.aud?.open || h.inTown == null || st.day - (h.beat ?? -1e9) < STORY.gap) return []; const last = A.tales.at(-1).day;
  return Object.keys(WITNESS).filter(id => !(A.done[id] >= last)).map(id => ({ id, why: WITNESS[id](h, st) })).filter(c => c.why); }
export const talePrompt = (h, st, list) => `คุณเป็นผู้เล่าเรื่องของเกมบริหารอาณาจักรสมัยอยุธยา ผู้คนเพิ่งเห็นของที่ล้ำยุคเกินจะเข้าใจ คิดแบบคนสมัยนั้นที่เชื่อผี เทวดา บุญกรรม แล้วเล่าปฏิกิริยาที่รุนแรงและเป็นธรรมชาติของเขา
ตัวเอก: ${selfOf(h)}
เรื่องที่ผ่านมา (เก่าไปใหม่):
${h.log.slice(-5).map(l => '- ' + l.text).join('\n') || '- เพิ่งมาถึงยุคนี้'}
คนเห็นล่าสุด: ${taleText(folkOf(h))}
ธรรมเนียมและความเชื่อของคนในฉาก (ใช้เป็นน้ำเสียง ห้ามยกมาทั้งประโยค):
${cultureBrief([peopleOf(spotOf(st, h)?.owner), st.countries[TOWN.id]?.cul, ...list.map(c => c.id === 'w_king' ? 'siam' : c.id === 'w_farang' ? 'company' : c.id === 'w_deserter' ? peopleOf(h.awe.from) : '')]) || '-'}
พวกที่จะมาหาตัวเอกได้ตอนนี้ (เลือกหนึ่ง):
${list.map(c => `${c.id}: ${EVENTS[c.id].title} · ${c.why} · ทางเลือกที่ผู้เล่นจะได้: ${EVENTS[c.id].choices.map(x => x.label).join(' / ')}`).join('\n')}

ตอบเป็น JSON object เท่านั้น: {"pick": "รหัสจากรายการ", "name": "ฉายาที่ชาวบ้านเรียกตัวเอก ไม่เกิน 5 คำ ต่อยอดจากฉายาเดิมได้", "rumor": "ข่าวลือหนึ่งประโยคที่เพี้ยนไปจากความจริงแบบปากต่อปาก", "lean": -2 ถึง 2 จากสิ่งที่ตัวเอกเคยทำทั้งหมด คนเอนไปทางกลัว (-2) หรือศรัทธา (2), "text": "บทเปิดฉาก 3 ถึง 5 ประโยค ภาษาไทย บุรุษที่สอง มีภาพ เสียง ท่าทาง และคำพูดของคน ห้ามเปลี่ยนข้อเท็จจริง ห้ามบอกผลของทางเลือก จบตรงที่ต้องตัดสินใจ"}`;
// เปิดเรื่อง: r = คำตอบของ AI (เชื่อไม่ได้ ตัดทุกช่องให้อยู่ในกติกา) ไม่มีก็หยิบเรื่องแรก คืนบทของ AI ถ้ามี
export function tell(st, geo, h, r) { const list = tales(st, geo, h), c = list.find(c => c.id === r?.pick) || list[0]; if (!c) return null; const A = h.awe, line = (v, n) => typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, n) : '';
  A.name = line(r?.name, 40) || A.name; A.rumor = line(r?.rumor, 200) || A.rumor; const lean = clamp(Math.round(+r?.lean || 0), -2, 2) * AWE.lean; if (lean) sway(h, spotOf(st, h), -lean, lean);
  A.done[c.id] = h.beat = st.day; h.why = c.why; h.event = h.last = c.id; return { text: r?.pick === c.id ? line(r?.text, 1200) : '' }; }
// เงินกองเดียว (ผู้ใช้สั่ง): มีเมืองแล้ว เงินของตัวเอก (h.money) กับคลังเมือง (co.treasury) เป็นกองเดียวกัน 1 บาท = 1 หน่วยคลัง
// ทั้งสองระบบยังเขียนตัวแปรของตัวเอง จึงรวมส่วนที่เปลี่ยนของสองฝั่งแล้วตั้งให้เท่ากันทุกครั้งที่เรียก (เศษสตางค์ของคลังเก็บใน h.purse.f)
export function purse(st, h) {
  const co = h?.town?.live && st.countries[TOWN.id]; if (!co) { if (h) delete h.purse; return; }
  const P = h.purse ??= { t: 0, f: 0 }, total = h.money + P.f + (co.treasury - P.t); h.money = Math.floor(total); P.f = total - h.money; co.treasury = P.t = total;
}
// AI ผู้เล่าเรื่อง: เขียนบทเปิดฉากให้ต่อเนื่องกับเรื่องที่ผ่านมา ห้ามเปลี่ยนข้อเท็จจริงหรือทางเลือก (เกมยังตัดสินเอง)
export const tellPrompt = (h, st) => { const E = EVENTS[h.event]; return `คุณเป็นผู้เล่าเรื่องของเกมโรลเพลย์ประวัติศาสตร์ไทยสมัยอยุธยา เขียนบทเปิดฉากใหม่ 3 ถึง 5 ประโยค ภาษาไทย บุรุษที่สอง ("คุณ") มีภาพ เสียง กลิ่น และคำพูดของคนในฉาก ให้ต่อเนื่องกับเรื่องที่ผ่านมา
ตัวผู้เล่น: ${selfOf(h)}
เรื่องที่ผ่านมา (เก่าไปใหม่):
${h.log.slice(-5).map(l => '- ' + l.text).join('\n') || '- เพิ่งมาถึงยุคนี้'}
ฉากนี้: ${sceneOf(h, E, st)}
${st?.countries[TOWN.id]?.cul ? `ธรรมเนียมของคนในเมือง: ${cultureBrief([st.countries[TOWN.id].cul, h.event === 's_rite' ? riteOf(h)?.[0] : ''])}\n` : ''}${h.town?.live && st?.countries[TOWN.id] ? `บ้านเมืองของผู้เล่น: ${h.town.name} มีคนอยู่ ${st.settlements.find(t => t.prov === st.countries[TOWN.id].capital && t.seat)?.pop || 1} คน (ห้ามเขียนถึงชาวบ้าน คลอง ท่าน้ำ หรือสิ่งก่อสร้างที่ไม่มีในข้อมูลนี้)\n` : ''}ทางเลือกที่ผู้เล่นจะได้เห็น: ${E.choices.map(c => c.label).join(' / ')}

ห้ามเปลี่ยนข้อเท็จจริงของฉาก ห้ามตัดสินใจแทนผู้เล่น ห้ามบอกผลของทางเลือก จบตรงที่ผู้เล่นต้องตัดสินใจ ตอบเป็นข้อความล้วน ไม่มีหัวข้อ`; };

// ---------- ว่าราชการ (ผู้ใช้เลือก 25 ธ.ค.: เป็นจอหลักของเกม เสริมกับจอศึก) ----------
// มีเมืองแล้ว เรื่องไม่มาทีละเรื่องอีก: ห่างจากครั้งก่อนอย่างน้อย AUD.every วัน และมีเรื่องจริงใน CUES เมื่อไร คนที่รับผิดชอบเรื่องนั้นเข้าเฝ้าพร้อมกันไม่เกิน AUD.seats คน
// ผู้เล่นรับเรื่องได้ AUD.orders เรื่อง เรื่องที่เหลือถูกเมิน: ความสงบของเมือง −AUD.calm ต่อเรื่อง ใจของคนนั้น −AUD.snub และครั้งหน้าเขามาก่อนพร้อมทวง (สภาพจริงของเรื่องก็ยังแย่ลงเองในโลก)
// ponytail: ใจของขุนนาง (h.aud.loyal) ตอนนี้แค่จำและแสดง ยังไม่มีผลอื่น ต่อเมื่อทำระบบขุนนาง · ไม่มีการสุ่ม ไม่มีปุ่มจบตา · ตัวเลขเป็นค่าตั้งต้น
// quit = ใจต่ำกว่านี้ลาออก (แม่ทัพทิ้งทัพ) เมืองเสียความสงบ quitCalm · ammoDays = อาวุธสำรองพอรบน้อยกว่ากี่วันจึงมาทูล · gift/cheer = เงินรางวัลหลังชนะ/ปลอบขวัญหลังแพ้
export const AUD = { every: 90, orders: 2, seats: 4, snub: 10, thank: 5, calm: 3, loyal0: 60, army: 200, quit: 30, quitCalm: 10, ammoDays: 10, gift: 30, cheer: 20, glad: 15, devoted: 85, calmSmall: 1 };
const FIRST = ['a_lost', 'a_won', 'a_strike', 'a_vassal', 'a_ammo', 'a_fuel', 'a_arsenal', 'a_claim', 'a_fief', 'a_envoy', 'a_levy', 'a_join', 'a_found'], STAY = ['ai', 'kin', 'folk'], NAMES = ['ทองอิน', 'บุญเรือง', 'มั่น', 'สา', 'คำ', 'จันดี', 'เพิ่ม', 'อ่ำ', 'ศรี', 'แก้ว', 'ทิม', 'ปาน'];
export const OFFICERS = { general: 'นายกอง', granary: 'นายยุ้ง', clerk: 'สมุห์บัญชี', abbot: 'หลวงพ่อ', mason: 'นายช่าง', elder: 'ขุน', wang: 'ขุนวัง', folk: 'ผู้ใหญ่บ้าน', kin: 'คนในเรือน', ai: 'สหาย AI' };
const SEAT = { calling: 'ai', s_war: 'general', s_grain: 'granary', s_flee: 'clerk', s_temple: 'abbot', s_office: 'elder', s_canal: 'mason', s_census: 'clerk', s_rally: 'folk', s_rice: 'granary', s_marry: 'kin', s_pupil: 'kin', a_arsenal: 'general', a_ammo: 'general', a_strike: 'general', a_won: 'general', a_lost: 'general', a_saw: 'mason', a_quarry: 'mason', a_smithy: 'mason', a_study: 'ai', a_general: 'general', a_fuel: 'mason', a_need: 'mason', a_vassal: 'wang', a_envoy: 'wang', a_levy: 'general', a_join: 'wang', a_fief: 'wang', a_found: 'wang', a_claim: 'wang' };
// ชื่อผู้เข้าเฝ้า: แม่ทัพคือแม่ทัพจริงของทัพเรา (ถ้ามี) สหาย AI คือเครื่องที่ติดตัวมา ที่เหลือเป็นตำแหน่งในเมือง
// คนในตำแหน่งมีชื่อของตัวเอง (ชาวเมืองที่รับตำแหน่งตอนเรื่องแรกของเขามาถึง) เก็บใน h.aud.men ลาออกแล้วคนใหม่มาแทน
export const officer = (st, h, who) => who === 'general' && st.armies.find(a => a.owner === TOWN.id && a.general)?.general.name || (who === 'ai' ? h.ai?.name || OFFICERS.ai : `${postName(h, who)}${STAY.includes(who) ? '' : (((h.aud ??= { loyal: {}, snubs: {} }).men ??= {})[who] ??= NAMES[int(h, 0, NAMES.length - 1)])}`);
// นิสัยข้าราชการ (ผู้ใช้ขอ "มีระบบคล้าย ck3 หน่อย" 27 ธ.ค.: ต่อยอดความพอใจที่มีอยู่ ไม่มีจอใหม่). แต่ละคนมีนิสัยหนึ่งอย่างติดตัวตั้งแต่รับตำแหน่ง (h.aud.mood):
// snub = ถูกเมินแล้วเสียใจกี่เท่า · thank = ได้รับเรื่องแล้วพอใจกี่เท่า · stay = ไม่ลาออกแม้ใจต่ำ. คนที่ใจถึง AUD.devoted เตรียมงานมาให้เสร็จ เรื่องของเขาไม่กินคำสั่งของฤดู
export const MOOD = { true: { name: 'ซื่อตรง', snub: .5, thank: 1 }, proud: { name: 'ทะเยอทะยาน', snub: 1.5, thank: 2 }, meek: { name: 'เจียมตัว', snub: 1, thank: 1, stay: true } };
export const moodOf = (h, who) => STAY.includes(who) ? null : MOOD[((h.aud ??= { loyal: {}, snubs: {} }).mood ??= {})[who] ??= Object.keys(MOOD)[int(h, 0, 2)]];
export const loyalOf = (h, who) => h.aud?.loyal?.[who] ?? AUD.loyal0;
const warm = (h, who, n) => (h.aud ??= { loyal: {}, snubs: {} }).loyal[who] = clamp((h.aud.loyal[who] ?? AUD.loyal0) + n, 0, 100);
const seatOf = st => { const co = st.countries[TOWN.id]; return co && st.settlements.find(t => t.prov === co.capital && t.seat); };
const idle = (st, s) => s && !st.queue.some(q => q.kind === 'build' && q.settlement === s.id);
const stockOf = (st, g) => Math.floor(st.countries[TOWN.id].stock?.[g] || 0);
const nextStudy = st => Object.keys(TREE).find(id => !TREE[id].nat && !studyBlock(st, TOWN.id, id));
const bare = st => st.armies.find(a => a.owner === TOWN.id && !a.general && armyMen(a) >= AUD.army);
// เรื่องที่สั่งผ่านคำสั่งของ sim.js ตรง ๆ (ราคา วัตถุดิบ และเงื่อนไขเดิมทั้งหมด)
// the building the next study waits for (a market for town planning, a barracks for the war manual): without this the town stops growing once the first four crafts are known
const needOf = st => { const co = st.countries[TOWN.id], s = seatOf(st); for (const [id, T] of Object.entries(TREE)) { if (co.know?.[id] && !T.again || (T.after || []).some(x => !co.know?.[x])) continue; const b = Object.keys(T.need || {}).find(k => (s.b[k] || 0) < T.need[k]); if (b) return (BUILDINGS[b].tech || 0) <= co.tech.land ? { id, b } : null; } return null; };
const viaCmd = (title, text, yes, cmd, done, fx = {}) => ({ auto: true, title, text, choices: [{ label: yes, e: (st, geo, h) => { const c = cmd(st, h); if (!c) return ['เรื่องอื่นที่เพิ่งตัดสินใจไปใช้เงินหรือคนไปแล้ว ตอนนี้ยังทำเรื่องนี้ไม่ได้', {}]; const r = command(st, geo, { by: TOWN.id, ...c }); return [r.ok ? done : r.reason, r.ok ? fx : {}]; } }, { label: 'ยังก่อน', e: later }] });
const viaBuild = (id, title, text, done) => viaCmd(title, text, `สั่งสร้าง${BUILDINGS[id].name}`, st => ({ type: 'build', settlement: seatOf(st).id, building: id }), done);
Object.assign(EVENTS, {
  a_saw: viaBuild('sawmill', 'เมืองไม่มีไม้ใช้', 'นายช่างเอาขวานบิ่นมาวางตรงหน้า ไม้ทุกท่อนตอนนี้ต้องถากด้วยมือ จะสร้างอะไรต่อก็ต้องมีโรงเลื่อยก่อน', 'ไพร่เริ่มลากซุงมากองริมน้ำ โครงโรงเลื่อยขึ้นแล้ว'),
  a_quarry: viaBuild('quarry', 'ไม่มีหินก่อกำแพง', 'นายช่างชี้ไปที่เนินหินนอกเมือง ป้อม โรงงาน และตึกใหญ่ทุกหลังต้องใช้หิน ถ้าเปิดบ่อหินตอนนี้ ปีหน้าจะมีหินพอใช้', 'เสียงสกัดหินดังจากเนินนอกเมือง'),
  a_smithy: viaBuild('smithy', 'เครื่องมือไม่พอมือคน', 'นายช่างว่าคนสิบคนใช้ขวานเล่มเดียว งานจึงช้าและเปลืองแรง ถ้ามีโรงตีเหล็กของเมืองเอง งานก่อสร้างทุกอย่างจะใช้คนน้อยลง', 'เตาหลอมถูกก่อขึ้นข้างตลาด ควันดำลอยขึ้นเป็นวันแรก'),
  a_study: viaCmd('ไม่มีใครค้นคว้าอะไรอยู่', 'เครื่องของคุณส่งเสียงเตือน: ความรู้ในแท็บเล็ตยังนอนนิ่งอยู่ ช่างของเมืองพร้อมเรียนวิชาต่อไปแล้ว และวัตถุดิบในคลังก็พอ', 'ให้เริ่มค้นคว้า', st => ({ type: 'study', id: nextStudy(st) }), 'ช่างฝีมือถูกเรียกมานั่งล้อมแท็บเล็ต การค้นคว้าเริ่มแล้ว'),
  a_general: viaCmd('ทัพไร้แม่ทัพ', 'นายกองมาคุกเข่าหน้าเรือน ทหารในทัพไม่รู้จะฟังใครเวลาออกศึก เขาขอให้ตั้งแม่ทัพคุมทัพเสียที', `ตั้งแม่ทัพ (${RULES.generalCost} บาท)`, (st, h) => ({ type: 'general', army: bare(st)?.id, name: `ขุนพล${h.town.name || ''}` }), 'แม่ทัพคนใหม่รับดาบอาญาสิทธิ์ต่อหน้าทหารทั้งทัพ'),
});
const guns = st => st.armies.reduce((n, a) => n + (a.owner === TOWN.id ? gunMen(st, a) : 0), 0), ammoDays = st => guns(st) ? gearDays(st, TOWN.id) : Infinity;
const cars = st => st.armies.reduce((n, a) => n + (a.owner === TOWN.id ? fuelUse(st, a) : 0), 0), fuelDays = st => cars(st) ? Math.floor(fuelOf(st) / cars(st)) : Infinity;
const host = st => st.armies.find(a => a.owner === TOWN.id && !a.path && !a.retreat && armyMen(a) >= AUD.army && !st.armies.some(b => b.prov === a.prov && atWar(st, TOWN.id, b.owner)));
const news = (h, st, ours) => st.log?.findLast(e => (e.t === 'destroyed' || e.t === 'shattered') && e.day > (h.aud?.told ?? -1e9) && (ours ? e.by === TOWN.id : atWar(st, TOWN.id, e.by) && st.armies.some(a => a.owner === TOWN.id && a.prov === e.prov)));
// ยกทัพไปหาข้าศึกที่ใกล้ที่สุด: ทัพข้าศึกก่อน ไม่มีก็เมืองหลวงของเขา ใช้คำสั่ง move เดิม (เส้นทางและกติกาเดิม) ทัพปะทะเมื่อไรจอเตรียมทัพเปิดเอง
function strike(st, geo, h) {
  const a = host(st), foes = foesOf(st); if (!a || !foes.length) return ['ไม่มีทัพว่างหรือไม่มีข้าศึกแล้ว', {}]; const far = p => Math.hypot(geo.seats[p].lon - geo.seats[a.prov].lon, geo.seats[p].lat - geo.seats[a.prov].lat);
  const goals = [...new Set([...st.armies.filter(b => foes.includes(b.owner)).map(b => b.prov), ...foes.map(f => st.countries[f]?.capital).filter(p => p != null)])].filter(p => p !== a.prov).sort((p, q) => far(p) - far(q));
  for (const to of goals) { const r = command(st, geo, { type: 'move', by: TOWN.id, army: a.id, to }); if (r.ok) return [`ทัพ ${Math.round(armyMen(a))} นายเคลื่อนออกจากเมือง มุ่งไป${geo.seats[to].name}`, {}]; }
  return ['ไม่มีทางเดินทัพไปถึงข้าศึก', {}];
}
// เมืองขึ้นของเราเอง: ได้มาทางการทูตเดิม (sim.js คำสั่ง mission ask 'vassal': ต้องแข็งกว่า 3 เท่า หรือชนะศึก) ส่งส่วยให้เราทุกเดือนตามกติกาเดิม
// แข็งเมืองตามสภาพจริง: เมืองขึ้นที่ความสัมพันธ์ต่ำกว่า VASSAL.sour หรือกำลังเกิน VASSAL.strong ของเรา จะถูกกรมวังนำมาเสนอ ถูกเมินครบ VASSAL.snubs ครั้ง (หรือขู่ทั้งที่เราอ่อนกว่า) เขาเลิกขึ้นกับเรา
export const VASSAL = { sour: 0, strong: .7, snubs: 2, gift: 80, warm: 25, cow: 2, over: 1.2, levy: .1, km: 1200, woo: 120, warmTo: 100 };
let GEO = null; // ponytail: the matters below need the map but cues only get (h, st); townMonth leaves the map here every month, so nothing is offered in the first days after a reload
// a realm weaker than a quarter of our army, inside the map, that we could ask to come under us: first a greeting, then the ask once the mission would pass with a gift we can afford
const envoyPick = (h, st) => { const co = st.countries[TOWN.id], me = might(st, TOWN.id); if (!GEO || h.town.stage !== 'realm' || !me || st.queue.some(q => q.kind === 'mission' && q.by === TOWN.id)) return null; const gift = Math.min(VASSAL.gift, Math.floor(h.money / 2)), cap = GEO.seats[co.capital];
  return Object.keys(st.countries).filter(k => k !== TOWN.id && !st.countries[k].overlord && co.overlord !== k && !atWar(st, k, TOWN.id) && might(st, k) * VASSAL.over <= me && dist(cap, GEO.seats[st.countries[k].capital]) <= VASSAL.km && st.provinces.some((p, i) => p.owner === k && provIn(GEO, i)))
    .map(k => ({ k, km: dist(cap, GEO.seats[st.countries[k].capital]), r: me / Math.max(1, might(st, k)), o: opinion(st, k, TOWN.id), known: !!(co.known?.includes(k) || allies(st, TOWN.id).includes(k)), sc: missionScore(st, GEO, TOWN.id, k, 'vassal', { gift }) })).sort((a, b) => a.km - b.km)
    .map(c => !c.known ? h.money >= RULES.missionGift * 2 && { ...c, ask: 'greet', gift: RULES.missionGift } : c.sc.ok ? { ...c, ask: 'vassal', gift } : c.o < VASSAL.warmTo && h.money >= VASSAL.woo * 2 && { ...c, ask: 'gift', gift: VASSAL.woo }).find(Boolean) || null; };
// the kingdom grows two ways (the user's choice, 27 Dec): governors of small towns next to us come over (and their hearts must be kept), and we send settlers to found daughter villages. Starting values.
export const FIEF = { gift: 50, watch: -50, fame: 80, anger: 30, loyal0: 60, low: 40, sour: 3, heal: 1, snub: 20, townFame: 40, foundFame: 10, pop: 800, calm: 30, villages: 4, km: [18, 26, 34, 44], span: 4, again: 1.25, grudge: 4, year: 360 };
export const people = st => st.provinces.reduce((n, p) => n + (p.owner === TOWN.id ? p.pop : 0), 0) + st.settlements.reduce((n, t) => n + (st.provinces[t.prov].owner === TOWN.id ? t.pop : 0), 0);
// a town next to our land, smaller than all the people we rule, not its owner's capital, not our overlord's, its owner not at war with us: its governor would come over for a gift when our name is known and our own town is calm
const joinPick = (h, st) => { const co = st.countries[TOWN.id], T = h.town; if (!GEO || camp(h) || h.fame + dread(h) < (T.stage === 'realm' ? FIEF.fame : FIEF.townFame) || (T.calm ?? CARE.calm0) < FIEF.calm || T.starve || Object.keys(T.fiefs || {}).length >= FIEF.span) return null; const all = people(st); // ponytail: กรมวังดูแลใจเจ้าเมืองได้ FIEF.span คน เกินนั้นไม่เสนอรับเพิ่ม (เบรกไม่ให้โตเป็นลูกโซ่) โตต่อด้วยเมืองลูก เมืองขึ้น หรือศึก
  return [...new Set(st.provinces.flatMap((p, i) => p.owner === TOWN.id ? GEO.adj[i].map(e => e[0]) : []))].map(i => ({ i, p: st.provinces[i], t: st.settlements.find(t => t.prov === i && t.seat) }))
    .filter(c => c.t && c.p.owner && c.p.owner !== TOWN.id && c.p.controller === c.p.owner && c.p.owner !== co.overlord && st.countries[c.p.owner]?.capital !== c.i && !atWar(st, TOWN.id, c.p.owner) && !c.p.siege && c.t.pop < all && opinion(st, c.p.owner, TOWN.id) > FIEF.watch).map(c => ({ ...c, gift: Math.ceil(c.t.pop / 1000) * FIEF.gift })).filter(c => h.money >= c.gift).sort((a, b) => (a.p.owner === TOWN.lord) - (b.p.owner === TOWN.lord) || a.t.pop - b.t.pop)[0] || null; };
const join = (st, geo, h) => { const c = joinPick(h, st); if (!c) return ['เจ้าเมืองเปลี่ยนใจเสียแล้ว', {}]; const old = c.p.owner, name = 'พระยา' + NAMES[(c.i + st.day) % NAMES.length]; c.p.owner = c.p.controller = TOWN.id; like(st, TOWN.id, old, -FIEF.anger);
  (h.town.fiefs ??= {})[c.i] = { name, from: old, town: c.t.name, loyal: FIEF.loyal0, day: st.day }; return [`${name} เจ้าเมือง${c.t.name}พาผู้คน ${Math.round(c.t.pop)} คนมาขึ้นกับ${h.town.name} ${st.countries[old].name}ขุ่นเคืองมาก`, { money: -c.gift, fame: 10 }]; };
// a governor's heart: it mends while our town is calm, fed and at peace, and sours otherwise; at zero he takes his town back to where it came from
function fiefMonth(st, h) { const T = h.town, F = T.fiefs; if (!F) return; const bad = (T.calm ?? CARE.calm0) < FIEF.calm || T.starve || foesOf(st).length;
  for (const [i, f] of Object.entries(F)) { const p = st.provinces[i]; if (p.owner !== TOWN.id) { delete F[i]; continue; } f.loyal = clamp(f.loyal + (bad ? -FIEF.sour : FIEF.heal), 0, 100);
    if (st.countries[f.from] && !f.paid) { if (opinion(st, f.from, TOWN.id) > FIEF.watch) like(st, TOWN.id, f.from, -FIEF.grudge);
      if (f.war && st.day >= f.war) { delete f.war; f.paid = true; if (!atWar(st, TOWN.id, f.from) && might(st, f.from) >= might(st, TOWN.id) && command(st, GEO, { type: 'declare', by: f.from, target: TOWN.id }).ok) note(h, st.day, `${st.countries[f.from].name}ยกทัพมาทวงเมือง${f.town}คืน`); else note(h, st.day, `${st.countries[f.from].name}ไม่กล้ายกทัพมาทวงเมือง${f.town} ได้แต่ตัดไมตรี`); } }
    if (f.loyal <= 0) { const back = st.countries[f.from] ? f.from : null; p.owner = p.controller = back; delete F[i]; note(h, st.day, `${f.name} เจ้าเมือง${f.town}หมดใจกับ${T.name} พาเมืองกลับไป${back ? 'ขึ้นกับ' + st.countries[back].name : 'ตั้งตัวเป็นอิสระ'}`); } } }
// เจ้านายเดิมจำเรื่องเสียเมือง (coordinator 27 ธ.ค.): ตราบที่เรายังถือเมืองของเขา ความสัมพันธ์ถูกกดลง FIEF.grudge ต่อเดือนจนถึง FIEF.watch ครบ FIEF.year วันเขาส่งคนมาทวง: คืนเมือง จ่ายค่าทำขวัญ หรือปฏิเสธแล้วเขายกทัพในอีก TOWN.season วัน (ถ้าเขาแรงกว่าเรา)
const claimPick = (h, st) => Object.entries(h.town?.fiefs || {}).map(([i, f]) => ({ i, ...f, cost: 2 * Math.ceil((st.settlements.find(t => t.prov === +i && t.seat)?.pop || 0) / 1000) * FIEF.gift })).find(f => st.countries[f.from] && !f.paid && !f.war && st.day - (f.day || 0) >= FIEF.year && !atWar(st, TOWN.id, f.from) && opinion(st, f.from, TOWN.id) <= FIEF.watch / 2) || null;
const claimEnd = (st, h, how) => { const f = claimPick(h, st); if (!f) return ['ทูตกลับไปเสียแล้ว', {}]; const F = h.town.fiefs, lord = st.countries[f.from].name;
  if (how === 'back') { const p = st.provinces[f.i]; p.owner = p.controller = f.from; delete F[f.i]; like(st, TOWN.id, f.from, 2 * FIEF.anger); return [`${f.name}พาเมือง${f.town}กลับไปขึ้นกับ${lord} เรื่องบาดหมางจบลง`, { fame: -5 }]; }
  if (how === 'pay') { F[f.i].paid = true; st.countries[f.from].treasury += f.cost; like(st, TOWN.id, f.from, FIEF.anger); return [`${lord}รับค่าทำขวัญและยอมรับว่าเมือง${f.town}เป็นของเรา`, { money: -f.cost }]; }
  F[f.i].war = st.day + TOWN.season; return [`ทูตของ${lord}กลับไปมือเปล่า เขาว่าจะยกทัพมาเอาเมือง${f.town}คืนในอีก ${TOWN.season} วัน`, { fame: 5 }]; };
const sourFief = h => Object.entries(h.town?.fiefs || {}).map(([i, f]) => ({ i, ...f })).filter(f => f.loyal < FIEF.low).sort((a, b) => a.loyal - b.loyal)[0];
// a dry spot on our own land far enough from every village, for settlers from a crowded capital
const foundSpot = st => { if (!GEO) return null; const s = seatOf(st); if (!s) return null; for (const km of FIEF.km) for (let b = 0; b < 8; b++) { const lat = +(s.lat + km / 111 * Math.cos(b * Math.PI / 4)).toFixed(3), lon = +(s.lon + km / 111 / Math.cos(s.lat * Math.PI / 180) * Math.sin(b * Math.PI / 4)).toFixed(3), pv = GEO.provAt(lon, lat);
    if (pv >= 0 && st.provinces[pv].owner === TOWN.id && provIn(GEO, pv) && !st.settlements.some(t => dist(t, { lon, lat }) < RULES.spacingKm + 1)) return { lon, lat }; } return null; };
const canFound = (h, st) => { const co = st.countries[TOWN.id], s = seatOf(st); return !camp(h) && s?.pop >= Math.max(FIEF.pop, (h.town.crowd || 0) * FIEF.again) && co.manpower >= RULES.settlers && co.treasury >= RULES.foundCost && !st.queue.some(q => q.kind === 'found' && q.by === TOWN.id) && st.settlements.filter(t => !t.seat && st.provinces[t.prov].owner === TOWN.id).length < FIEF.villages * st.provinces.filter(p => p.owner === TOWN.id).length && foundSpot(st); };
// a realm with fewer soldiers than VASSAL.levy of its people: how many the general would call up now (hundreds), or 0
const levyMen = (h, st) => { if (h.town.stage !== 'realm') return 0; const co = st.countries[TOWN.id], pop = people(st), have = st.armies.reduce((n, a) => n + (a.owner === TOWN.id ? armyMen(a) : 0), 0); if (h.town.stage !== 'realm' || foesOf(st).length || st.queue.some(q => q.kind === 'recruit' && q.by === TOWN.id) || have >= pop * VASSAL.levy) return 0;
  const n = Math.floor(Math.min(co.manpower, Math.max(100, pop * VASSAL.levy - have)) / 100) * 100; return n >= 100 && co.treasury >= PRICE.recruit(co, UNIT_TYPES.levy, n) ? n : 0; };
export const vassals = st => Object.keys(st.countries).filter(k => st.countries[k].overlord === TOWN.id);
const restive = st => vassals(st).map(k => ({ k, o: opinion(st, k, TOWN.id), r: might(st, k) / Math.max(1, might(st, TOWN.id)) })).filter(v => v.o < VASSAL.sour || v.r > VASSAL.strong).sort((a, b) => a.o - b.o)[0];
const breakAway = (st, h, k) => { const co = st.countries[k]; if (co?.overlord !== TOWN.id) return ''; delete co.overlord; like(st, k, TOWN.id, -20); return note(h, st.day, `${co.name}เลิกส่งส่วย ประกาศไม่ขึ้นกับ${h.town.name}อีกต่อไป`); };
const pay = (n, who, text) => (st, geo, h) => h.money < n ? [`ต้องมีเงิน ${n} บาท`, {}] : (warm(h, who, AUD.glad), [text, { money: -n, fame: 2 }]);
Object.assign(EVENTS, {
  a_need: viaCmd('วิชาต่อไปยังเรียนไม่ได้', 'นายช่างกางแบบร่างบนพื้น ช่างของเมืองพร้อมเรียนวิชาต่อไปแล้ว แต่ยังขาดสิ่งก่อสร้างที่จะใช้ฝึกมือ เขาขอคนกับวัตถุดิบไปสร้างมัน', 'สั่งสร้างตามที่นายช่างขอ', st => ({ type: 'build', settlement: seatOf(st).id, building: needOf(st)?.b }), 'นายช่างปักหมุดวางแนว คนงานเริ่มขนไม้เข้าที่'),
  a_levy: viaCmd('อาณาจักรไม่มีทหารพอรักษาเมือง', 'นายกองนับคนถือหอกที่ประตูเมืองให้ดู นับได้ไม่ถึงที่อาณาจักรหนึ่งควรมี ถ้ามีศึกวันนี้จะไม่มีใครออกรับ เขาขอเกณฑ์ไพร่ขึ้นทะเบียนเป็นทหารประจำการ', 'ให้เกณฑ์ตามที่นายกองขอ', (st, h) => ({ type: 'recruit', prov: st.countries[TOWN.id].capital, unit: armsOf(st, levyMen(h, st)), men: levyMen(h, st) }), 'กลองเกณฑ์ดังขึ้นที่ลานเมือง ไพร่มาขึ้นทะเบียนรับหอก'),
  a_envoy: viaCmd('มีแคว้นที่น่าจะมาขึ้นกับเรา', 'เสนาบดีกรมวังกางแผนที่ ชี้แคว้นที่อ่อนกว่าเรามาก เขาขอส่งคณะทูตพร้อมของกำนัลไปผูกไมตรี และเมื่อคุ้นกันแล้วจะชวนให้มาขึ้นกับเรา', 'ส่งคณะทูตตามที่กรมวังเสนอ', (st, h) => { const c = envoyPick(h, st); return c && (c.ask === 'gift' ? { type: 'gift', target: c.k, gold: c.gift } : { type: 'mission', target: c.k, ask: c.ask, gift: c.gift }); }, 'คณะทูตออกเดินทางพร้อมของกำนัล'),
  a_join: { auto: true, title: 'เจ้าเมืองข้างเคียงอยากมาขึ้นกับเรา', text: 'เสนาบดีกรมวังนำคนถือสาส์นลับเข้ามา เจ้าเมืองเล็กที่ติดแดนเราเห็นว่าบ้านเมืองเราสงบและชื่อของท่านไปถึงเขา เขาจะพาเมืองมาขึ้นกับเราถ้าเรารับรองตำแหน่งและส่งของกำนัลไป แต่เจ้านายเดิมของเขาจะไม่พอใจ', choices: [{ label: `รับเข้ามา ส่งของกำนัล ${FIEF.gift} บาทต่อคนพันคน`, e: join }, { label: 'ยังก่อน', e: later }] },
  a_fief: { auto: true, title: 'เจ้าเมืองในอาณาจักรเริ่มเอาใจออกห่าง', text: 'เสนาบดีกรมวังรายงานว่าเจ้าเมืองที่มาขึ้นกับเราไม่มาเข้าเฝ้าตามนัด และเริ่มรับแขกจากเจ้านายเก่า ถ้าใจเขาหมด เขาจะพาเมืองกลับไป', choices: [
    { label: `ส่งของกำนัลและเชิญมาเลี้ยง (${VASSAL.gift} บาท)`, need: h => h.money >= VASSAL.gift, e: (st, geo, h) => { const f = sourFief(h); if (!f) return ['เรื่องคลี่คลายไปเองแล้ว', {}]; h.town.fiefs[f.i].loyal = clamp(f.loyal + VASSAL.warm, 0, 100); return [`${f.name}รับของและกลับมาเข้าเฝ้า ใจกลับมาเป็น ${h.town.fiefs[f.i].loyal}`, { money: -VASSAL.gift }]; } }, { label: 'ยังก่อน', e: later }] },
  a_claim: { auto: true, title: 'เจ้านายเดิมส่งคนมาทวงเมืองคืน', text: 'เสนาบดีกรมวังนำทูตเข้ามา เขาถือสาส์นจากเจ้านายเดิมของเจ้าเมืองที่มาขึ้นกับเรา ว่าเมืองนั้นเป็นของเขามาแต่เดิม ให้ส่งคืน หรือชดใช้ให้สมกับที่เสียไป มิฉะนั้นจะมาเอาคืนเอง', choices: [
    { label: 'จ่ายค่าทำขวัญ แล้วเมืองเป็นของเราโดยชอบ', need: (h, st) => { const f = st && claimPick(h, st); return f && h.money < f.cost ? `ต้องใช้ ${f.cost} บาท (มี ${h.money})` : null; }, e: (st, geo, h) => claimEnd(st, h, 'pay') }, { label: 'คืนเมืองให้เขา', e: (st, geo, h) => claimEnd(st, h, 'back') }, { label: 'ปฏิเสธ เมืองนี้มาขึ้นกับเราเอง', e: (st, geo, h) => claimEnd(st, h, 'no') }] },
  a_found: viaCmd('เมืองหลวงแน่นเกินไป', 'เสนาบดีกรมวังว่าเรือนในเมืองหลวงเบียดกันจนไม่มีที่ทำกิน เขาขอคนสองร้อยครัวออกไปตั้งบ้านใหม่ในแดนของเรา เมืองแม่จะเสียแรงงานไปช่วงหนึ่ง แต่อาณาจักรจะมีคนและทหารมากขึ้นในวันหน้า', `ส่งคนไปตั้งเมืองลูก (แรงงาน ${RULES.settlers} คน ${RULES.foundCost} บาท)`, st => ({ type: 'found', ...foundSpot(st) }), 'ขบวนเกวียนออกจากประตูเมือง ไปถางที่ตั้งบ้านใหม่', { fame: FIEF.foundFame }),
  a_arsenal: viaBuild('arsenal', 'เมืองยังผลิตอาวุธเองไม่ได้', 'นายกองวางปืนที่นกสับหักลงตรงหน้า อาวุธทุกชิ้นตอนนี้คือของที่ติดมากับทัพ พังแล้วไม่มีของใหม่มาแทน ต้องมีโรงงานอาวุธของเมืองเอง', 'ช่างเริ่มก่อเตาหล่อปืน ดินปืนถูกเก็บแยกไว้นอกกำแพง'),
  a_fuel: viaBuild('refinery', 'เชื้อเพลิงไม่พอให้ยานเกราะ', 'นายช่างเคาะถังน้ำมันให้ฟัง เสียงกลวง ถ้ายกทัพตอนนี้ยานเกราะจะจอดนิ่งกลางทาง เหลือแต่ทหารราบที่สู้ต่อได้ เขาขอตั้งหรือขยายโรงกลั่น', 'โรงกลั่นน้ำมันเริ่มก่อ ปล่องแรกขึ้นแล้ว'),
  a_vassal: { auto: true, title: 'เมืองขึ้นเริ่มแข็งเมือง', text: 'เสนาบดีกรมวังถือใบบอกจากหัวเมืองเข้ามา เจ้าเมืองขึ้นเริ่มส่งส่วยช้า พูดจาแข็งกับข้าหลวงของเรา ถ้าปล่อยไว้คงเลิกขึ้นกับเรา', choices: [
    { label: `ส่งของกำนัลผูกใจ (${VASSAL.gift} บาท)`, e: (st, geo, h) => { const v = restive(st); if (!v) return ['เรื่องคลี่คลายไปเองแล้ว', {}]; if (h.money < VASSAL.gift) return [`ต้องมีเงิน ${VASSAL.gift} บาท`, {}]; like(st, v.k, TOWN.id, VASSAL.warm); st.countries[v.k].treasury += VASSAL.gift; return [`${st.countries[v.k].name}รับของกำนัล ท่าทีอ่อนลง`, { money: -VASSAL.gift }]; } },
    { label: 'ส่งทัพไปขู่ให้เห็นกำลัง', e: (st, geo, h) => { const v = restive(st); if (!v) return ['เรื่องคลี่คลายไปเองแล้ว', {}]; if (v.r * VASSAL.cow > 1) return [breakAway(st, h, v.k) + ' เพราะกำลังเราไม่พอให้เขากลัว', { fame: -5 }]; like(st, v.k, TOWN.id, 5 - opinion(st, v.k, TOWN.id) + VASSAL.sour); return [`${st.countries[v.k].name}เห็นกำลังเราแล้วกลับมาส่งส่วยตามเดิม แต่ไม่ได้รักเรามากขึ้น`, {}]; } },
    { label: 'ปล่อยเป็นอิสระด้วยดี', e: (st, geo, h) => { const v = restive(st), co = v && st.countries[v.k]; if (!co) return ['เรื่องคลี่คลายไปเองแล้ว', {}]; delete co.overlord; like(st, v.k, TOWN.id, 15); return [`${co.name}พ้นจากการเป็นเมืองขึ้น และยังเป็นมิตรกับเรา`, {}]; } }] },
  a_ammo: viaBuild('arsenal', 'โรงงานผลิตอาวุธไม่ทัน', 'นายกองพาไปดูคลังอาวุธที่เกือบว่าง ถ้าออกศึกตอนนี้ปืนที่พังจะไม่มีของใหม่มาแทน เขาขอขยายโรงงานอาวุธอีกระดับ', 'โรงงานอาวุธถูกขยาย เตาหล่อเพิ่มอีกแถว'),
  a_strike: { auto: true, title: 'ทัพพร้อมออกศึก', text: 'แม่ทัพคุกเข่าขอคำสั่ง ข้าศึกยังอยู่ในสนาม ทหารในเมืองลับดาบรออยู่ทุกวัน จะให้ยกไปตีหรือรักษาเมืองไว้', choices: [{ label: 'ยกทัพไปตีข้าศึกที่ใกล้ที่สุด', e: strike }, { label: 'รักษาเมืองไว้ก่อน', e: later }] },
  a_won: { auto: true, title: 'ทหารกลับมาพร้อมชัยชนะ', text: 'ทัพข้าศึกแตกพ่ายไปแล้ว แม่ทัพพาทหารมายืนรอหน้าเรือน ไม่มีใครพูดเรื่องรางวัล แต่ทุกคนรอฟัง', choices: [{ label: `แจกรางวัลทหาร (${AUD.gift} บาท)`, e: pay(AUD.gift, 'general', 'เงินรางวัลถูกแจกถึงมือทหารทุกกอง ชื่อของคุณถูกโห่ร้องทั้งค่าย') }, { label: 'ยังก่อน', e: later }] },
  a_lost: { auto: true, title: 'ทัพแตกกลับมา', text: 'ทหารที่รอดเดินกลับเข้าเมืองเป็นกลุ่มเล็ก ๆ ไม่มีธง ไม่มีกลอง ชาวเมืองยืนดูเงียบ ๆ ทุกคนรอดูว่าคุณจะทำอย่างไรกับคนที่แพ้กลับมา', choices: [{ label: `เยี่ยมทหารและเลี้ยงดูคนเจ็บ (${AUD.cheer} บาท)`, e: pay(AUD.cheer, 'general', 'คุณเดินเยี่ยมคนเจ็บทีละคน ทหารที่เหลือยังพร้อมสู้ให้คุณอีกครั้ง') }, { label: 'ยังก่อน', e: later }] },
});
// ขั้นเมืองยังไม่มีกรมวัง เรื่องหัวเมืองและเมืองลูกจึงมากับผู้ใหญ่บ้าน
for (const id of ['a_join', 'a_fief', 'a_claim', 'a_found']) { const t = EVENTS[id].text; EVENTS[id].text = h => h.town?.stage === 'realm' ? t : t.replace('เสนาบดีกรมวัง', 'ผู้ใหญ่บ้าน'); }
Object.assign(CUES, {
  a_lost: (h, st) => { const e = myTown(h, st) && news(h, st, true); return e && `ทัพของเรา${e.t === 'destroyed' ? 'แตกทั้งทัพ' : 'แตกพ่ายถอยร่น'}${e.general ? ` แม่ทัพ ${e.general} ไม่ได้กลับมา` : ''}`; },
  a_won: (h, st) => { const e = myTown(h, st) && news(h, st, false); return e && `ทัพของ${st.countries[e.by]?.name || 'ข้าศึก'}${e.t === 'destroyed' ? 'แตกทั้งทัพ' : 'แตกพ่ายหนีไป'}ต่อหน้าทัพเรา`; },
  a_strike: (h, st) => myTown(h, st) && foesOf(st).length && host(st) && `กำลังรบกับ${foesOf(st).map(f => st.countries[f]?.name || f).join(' และ ')} ทัพ ${Math.round(armyMen(host(st)))} นายยังว่างอยู่`,
  a_fuel: (h, st) => { const s = myTown(h, st) && seatOf(st); return idle(st, s) && st.countries[TOWN.id].tech.land >= BUILDINGS.refinery.tech && fuelDays(st) < AUD.ammoDays && `เชื้อเพลิงในคลัง ${Math.floor(fuelOf(st))} พอให้ยานเกราะเดินทัพหรือรบ ${fuelDays(st)} วัน`; },
  a_vassal: (h, st) => { const v = myTown(h, st) && restive(st); return v && `${st.countries[v.k].name} ความสัมพันธ์กับเรา ${Math.round(v.o)} กำลังของเขา ${v.r.toFixed(1)} เท่าของเรา`; },
  a_ammo: (h, st) => { const s = myTown(h, st) && seatOf(st); return idle(st, s) && s.b.arsenal && ammoDays(st) < AUD.ammoDays && `คนถือปืน ${Math.round(guns(st))} นาย มีอาวุธใช้ได้ ${Math.round(armedAll(st, TOWN.id) * 100)}% อาวุธสำรองพอรบ ${ammoDays(st)} วัน`; },
  a_levy: (h, st) => { const n = myTown(h, st) && levyMen(h, st); return n && `ทหารประจำการน้อยกว่า 1 ใน ${Math.round(1 / VASSAL.levy)} ของพลเมือง เกณฑ์ได้ ${n} นาย จากกำลังคน ${Math.round(st.countries[TOWN.id].manpower)}`; },
  a_envoy: (h, st) => { const c = myTown(h, st) && envoyPick(h, st); return c && `${st.countries[c.k].name} กำลังทัพเรามากกว่าเขา ${c.r > 99 ? 'หลายสิบ' : c.r.toFixed(1)} เท่า ${c.ask === 'vassal' ? `ความสัมพันธ์ ${Math.round(opinion(st, c.k, TOWN.id))} น่าจะยอมขึ้นกับเรา (ของกำนัล ${c.gift} บาท)` : c.ask === 'gift' ? `ความสัมพันธ์ ${Math.round(c.o)} ยังไม่พอให้เขายอม ควรส่งบรรณาการผูกใจก่อน (${c.gift} บาท)` : `ยังไม่เคยติดต่อกัน (ของกำนัล ${c.gift} บาท)`}`; },
  a_join: (h, st) => { const c = myTown(h, st) && joinPick(h, st); return c && `เจ้าเมือง${c.t.name} (${Math.round(c.t.pop)} คน ของ${st.countries[c.p.owner].name}) ติดแดนเรา ของกำนัล ${c.gift} บาท เรามีคน ${Math.round(people(st))} ชื่อเสียงของท่าน ${h.fame}`; },
  a_claim: (h, st) => { const f = myTown(h, st) && claimPick(h, st); return f && `${st.countries[f.from].name}ทวงเมือง${f.town} ความสัมพันธ์ ${Math.round(opinion(st, f.from, TOWN.id))} ค่าทำขวัญ ${f.cost} บาท ทัพเขา ${Math.round(might(st, f.from))} ทัพเรา ${Math.round(might(st, TOWN.id))}`; },
  a_fief: (h, st) => { const f = myTown(h, st) && sourFief(h); return f && `${f.name} เจ้าเมือง${f.town} ใจเหลือ ${Math.round(f.loyal)}`; },
  a_found: (h, st) => myTown(h, st) && canFound(h, st) && `เมืองหลวงมี ${Math.round(seatOf(st).pop)} คน มีแรงงานว่าง ${Math.round(st.countries[TOWN.id].manpower)} และยังมีที่ว่างในแดนเรา`,
  a_need: (h, st) => { const s = myTown(h, st) && seatOf(st), n = idle(st, s) && s.b.smithy && needOf(st); return n && `ช่างพร้อมเรียน${TREE[n.id].name} แต่เมืองยังมี${BUILDINGS[n.b].name}ไม่พอ`; },
  a_arsenal: (h, st) => { const s = myTown(h, st) && seatOf(st); return idle(st, s) && st.countries[TOWN.id].tech.land >= BUILDINGS.arsenal.tech && s.b.sawmill && !s.b.arsenal && (guns(st) || s.b.smithy) && `เมืองยังไม่มีโรงงานอาวุธ อาวุธสำรองในคลัง ${Math.max(0, spareArms(st, TOWN.id))} ชุด${guns(st) ? ` คนถือปืน ${Math.round(guns(st))} นาย` : ''}`; },
  a_general: (h, st) => myTown(h, st) && bare(st) && st.countries[TOWN.id].treasury >= RULES.generalCost && `ทัพ ${Math.round(armyMen(bare(st)))} นายยังไม่มีแม่ทัพ`,
  a_saw: (h, st) => { const s = myTown(h, st) && seatOf(st); return idle(st, s) && !s.b.sawmill && `เมืองยังไม่มีโรงเลื่อย ไม้ในคลัง ${stockOf(st, 'wood')}`; },
  a_quarry: (h, st) => { const s = myTown(h, st) && seatOf(st); return idle(st, s) && s.b.sawmill && !s.b.quarry && `เมืองยังไม่มีบ่อหิน หินในคลัง ${stockOf(st, 'stone')}`; },
  a_smithy: (h, st) => { const s = myTown(h, st) && seatOf(st); return idle(st, s) && s.b.quarry && !s.b.smithy && `เมืองยังไม่มีโรงตีเหล็ก ไม้ ${stockOf(st, 'wood')} หิน ${stockOf(st, 'stone')}`; },
  a_study: (h, st) => myTown(h, st) && nextStudy(st) && `ไม่มีวิชาที่กำลังค้นคว้า และพร้อมเรียน${TREE[nextStudy(st)].name}`,
});
// เปิดว่าราชการถ้าถึงเวลาและมีเรื่องจริง: คืนรายการผู้เข้าเฝ้า (เรื่องที่เคยถูกเมินมาก่อน) หรือ null
export function audience(st, h) {
  const A = h.aud ??= { loyal: {}, snubs: {} }; if (!myTown(h, st) || camp(h) || h.dead || h.event || A.open || st.day - (A.at ?? -1e9) < AUD.every) return null;
  const P = h.town.posts, list = Object.keys(CUES).map(id => ({ id, who: SEAT[id] === 'wang' && h.town.stage !== 'realm' ? 'folk' : SEAT[id] || 'elder', why: CUES[id](h, st), snubs: A.snubs[id] || 0 })).filter(c => c.why && (!P || STAY.includes(c.who) || P.includes(c.who))).sort((a, b) => b.snubs - a.snubs || FIRST.includes(b.id) - FIRST.includes(a.id)).slice(0, AUD.seats);
  A.told = st.day; if (!list.length) return null; A.at = st.day; A.left = AUD.orders; return A.open = list;
}
// รับเรื่องหนึ่งเรื่อง: ใช้คำสั่งของฤดูไป 1 แล้วเปิดเป็นเหตุการณ์ให้เลือกทางตามเดิม
export function hear(st, h, id) {
  const A = h.aud, c = A?.open?.find(c => c.id === id); if (!c || h.event || !(A.left > 0)) return null;
  if (loyalOf(h, c.who) < AUD.devoted || STAY.includes(c.who)) A.left--; A.open = A.open.filter(x => x !== c); delete A.snubs[id]; if (id === 'a_found') h.town.crowd = seatOf(st)?.pop || 0; A.loyal[c.who] = clamp(loyalOf(h, c.who) + AUD.thank * (moodOf(h, c.who)?.thank ?? 1), 0, 100); h.why = c.why; (h.seen ??= {})[id] = st.day; return h.event = h.last = id;
}
// เลิกว่าราชการ: เรื่องที่เหลือทุกเรื่องถือว่าถูกเมิน
export function adjourn(st, h) {
  const A = h.aud, T = h.town; if (!A?.open) return null; const n = A.open.length;
  for (const c of A.open) if (c.id === 'a_fief') { const f = sourFief(h); if (f) T.fiefs[f.i].loyal = clamp(f.loyal - FIEF.snub, 0, 100); }
  for (const c of A.open) if (c.id === 'a_vassal' && (A.snubs.a_vassal || 0) + 1 >= VASSAL.snubs) { const v = restive(st); if (v) breakAway(st, h, v.k); delete A.snubs.a_vassal; }
  const lost = A.open.reduce((n, c) => n + (STAY.includes(c.who) ? AUD.calmSmall : AUD.calm), 0);
  for (const c of A.open) { A.snubs[c.id] = (A.snubs[c.id] || 0) + 1; A.loyal[c.who] = clamp(loyalOf(h, c.who) - AUD.snub * mul(h, 'snub') * (moodOf(h, c.who)?.snub ?? 1), 0, 100); T.calm = clamp((T.calm ?? CARE.calm0) - (STAY.includes(c.who) ? AUD.calmSmall : AUD.calm), 0, 100); } // household and townsfolk matters weigh less than an officer's
  // ใจต่ำกว่า AUD.quit: แม่ทัพทิ้งทัพ (ทัพว่างแม่ทัพ) คนอื่นลาออก เมืองวุ่นวาย แล้วคนใหม่มารับตำแหน่ง
  const gone = [...new Set(A.open.map(c => c.who))].filter(w => !STAY.includes(w) && !moodOf(h, w)?.stay && A.loyal[w] < AUD.quit).map(w => { const who = officer(st, h, w), a = w === 'general' && st.armies.find(a => a.owner === TOWN.id && a.general); if (a) delete a.general; delete A.men?.[w]; delete A.mood?.[w]; A.loyal[w] = AUD.loyal0; T.calm = clamp(T.calm - AUD.quitCalm, 0, 100); return who; });
  A.open = null; return n ? note(h, st.day, `เลิกว่าราชการ มี ${n} เรื่องที่ไม่ได้รับ ผู้ถูกเมินกลับไปด้วยความขุ่นใจ ความสงบของเมือง −${lost}${gone.length ? ` · ${gone.join(' และ ')}ทิ้งตำแหน่งไปแล้ว ความสงบ −${gone.length * AUD.quitCalm}` : ''}`) : null;
}

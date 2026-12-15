// แผ่นดินกรุงศรี 2200, ต้นแบบชิ้นแรก: ตัวละครผู้เล่นคนเดียว (สามัญชนจากอนาคต) อยู่บนโลกของ sim.js
// pure: ไม่มี DOM ไม่แตะ state ของ sim เลย ตัวละครเก็บใน sim.hero (JSON ล้วน) และมี RNG ของตัวเอง
// โลก (รบ ล้อมเมือง ทัพเรือ) จึงเดินเหมือนเดิมทุกประการไม่ว่าผู้เล่นจะทำอะไร
// ตัวละครแตะโลกทางเดียว: ตั้งเมืองของตัวเอง (ครึ่งล่างของไฟล์) ซึ่งทำให้เกิดฝ่ายใหม่ id 'hero' ที่ใช้ระบบรบ ล้อมเมือง และคำสั่งเดิมทั้งหมด
import { migrate, addRealm, command, route, edge, like, opinion, atWar, RULES } from './sim.js';

export const MONTH = 30, ACTS = 2, LIVING = 4, TRADE_CAP = 300, RICE = 40;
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
function rnd(h) { // mulberry32, state ใน h.rng
  let t = h.rng = h.rng + 0x6D2B79F5 | 0;
  t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const int = (h, a, b) => a + Math.floor(rnd(h) * (b - a + 1));

export function newHero(name, prov, seed = 2200) {
  return { name: String(name || 'กล้า').slice(0, 30), prov, rng: seed | 0, money: 10, fame: 0, rel: { chan: 10, monk: 0, voc: 0, phet: 0, lek: 0, narai: 0 }, folk: 0, rice: 0, town: null, acts: ACTS, event: null, done: [], log: [] };
}
// ทางเดียวที่ค่าของตัวละครเปลี่ยน: e = { money, fame, rel: {id: n} } คืนข้อความสรุปสิ่งที่เปลี่ยน
export function apply(h, e = {}) {
  const out = [], sign = n => (n > 0 ? '+' : '') + n;
  if (e.money) { h.money = Math.max(0, h.money + e.money); out.push(`เงิน ${sign(e.money)}`); }
  if (e.fame) { h.fame = clamp(h.fame + e.fame, 0, 100); out.push(`ชื่อเสียง ${sign(e.fame)}`); }
  if (e.folk) { h.folk = Math.max(0, (h.folk || 0) + e.folk); out.push(`ครัวเรือน ${sign(e.folk)}`); }
  if (e.rice) { h.rice = Math.max(0, (h.rice || 0) + e.rice); out.push(`ข้าว ${sign(e.rice)} เดือน`); }
  for (const [k, n] of Object.entries(e.rel || {})) if (PEOPLE[k] && n) { h.rel[k] = clamp((h.rel[k] || 0) + n, -100, 100); out.push(`${PEOPLE[k].name} ${sign(n)}`); }
  return out.join(' · ');
}
const note = (h, day, text) => { h.log.push({ day, text }); if (h.log.length > 40) h.log.shift(); return text; };

// การกระทำรายเดือน: run คืน [ข้อความ, ผล] · can คืนเหตุผลที่ทำไม่ได้ (หรือ undefined)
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
  scout: { name: '🧭 ออกสำรวจ', hint: 'เสีย 5 เปิดหมอกออกไปอีกชั้น (ทางบกและทางเรือ)', can: h => h.money < 5 && 'ต้องมีเงิน 5', run: () => ['ออกเดินทางไปดูบ้านเมืองรอบนอก', { money: -5 }] },
  rally: { name: '📣 ชักชวนผู้คน', hint: 'หาครัวเรือนที่ยอมตามไปตั้งเมือง ยิ่งมีชื่อเสียงยิ่งได้มาก', can: h => h.fame < 10 && 'ต้องมีชื่อเสียง 10 คนจึงจะยอมตาม',
    run: h => ['ชวนชาวบ้านที่ศรัทธาให้ตามไปตั้งถิ่นฐานใหม่', { folk: int(h, Math.ceil(h.fame / 4), Math.ceil(h.fame / 2)) }] },
  rice: { name: '🌾 ตุนข้าว', hint: `${RICE} บาทต่อข้าวพอกินหนึ่งเดือนสำหรับคนที่จะพาไป`, can: h => h.money < RICE && `ต้องมีเงิน ${RICE}`, run: () => ['ซื้อข้าวเปลือกเก็บเข้ายุ้ง', { money: -RICE, rice: 1 }] },
});
export function act(h, id, arg, day = 0, st = null) {
  const A = ACTIONS[id]; if (!A) return { ok: false, reason: 'ไม่มีการกระทำนี้' };
  if (h.event) return { ok: false, reason: 'ต้องตัดสินใจเรื่องตรงหน้าก่อน' };
  if (h.acts < 1) return { ok: false, reason: 'เดือนนี้ทำครบแล้ว รอเดือนหน้า' };
  const no = A.can?.(h, arg, st); if (no) return { ok: false, reason: no };
  const [text, e] = A.run(h, arg, st); h.acts--;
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
      { label: 'กักไว้ขายตอนแพงสุด', e: ['ได้กำไรงาม แต่คนทั้งตลาดจำหน้าคุณได้', { money: 12, fame: -4, rel: { chan: -5 } }] },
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
  if (h.event) return h.event;
  if (h.money >= LIVING) h.money -= LIVING; else { h.money = 0; apply(h, { fame: -2 }); note(h, day, 'เงินไม่พอกิน ต้องขอข้าววัด (ชื่อเสียง -2)'); }
  h.acts = ACTS;
  if (rnd(h) < .4) { const ids = Object.keys(EVENTS).filter(id => open(h, id) && id !== h.last); if (ids.length) h.event = h.last = ids[int(h, 0, ids.length - 1)]; }
  return h.event;
}
export function choose(h, k, day = 0, st = null, geo = null) {
  const E = EVENTS[h.event], c = E?.choices[k]; if (!c) return { ok: false, reason: 'ไม่มีตัวเลือกนี้' };
  const no = c.need?.(h); if (no) return { ok: false, reason: no };
  const [text, e] = c.odds ? c.odds[rnd(h) < c.odds[0] ? 1 : 2] : c.e, id = h.event;
  h.event = null; c.run?.(st, geo, h); h.done.push(id); if (h.done.length > 60) h.done.shift();
  const d = apply(h, e); return { ok: true, text: note(h, day, `${E.title}: ${text}${d ? ` (${d})` : ''}`) };
}

// ---------- เมืองของตัวเองและเมืองอิสระ (เอกสารออกแบบหัวข้อเดียวกัน) ตัวเลขเป็นค่าตั้งต้น ยังไม่ได้จูน ----------
// ทาง 2ก เมืองขึ้น · 2ข อิสระตั้งแต่แรก · ทาง 3 ฉวยจังหวะตอนกรุงศรีอ่อนแอ (ตั้งแบบ 2ข โดยไม่ถูกเรียกส่วย)
// ponytail: ทาง 1 (เจ้าเมืองแยกตัว) รอระบบยศ · เมืองขึ้นประกาศอิสระทีหลังได้ด้วยสงครามกู้เอกราชของ sim (declare ใส่เจ้าเหนือหัว)
export const TOWN = { money: 1000, folk: 200, rice: 6, days: 180, bribe: 300, favor: 20, nearDays: 15, spot: .05, protect: 40, tribute: .2, fall: 3, equal: 80, post: 50, postGold: 2, envoy: 50, envoyGain: 5, chest: 100, chestGold: 10, lord: 'ayutthaya', id: 'hero' };
export const FOREIGN = ['dutch', 'france', 'britain', 'portugal'];
export const TAX = { low: [.7, 'เบา', .005], mid: [1, 'ปกติ', 0], high: [1.3, 'หนัก', -.01] }, LEVY = { 4: [4, .0025], 6: [6, 0], 8: [8, -.005] };
// กรุงศรีอ่อนแอ = ไม่มีฝ่ายนี้แล้ว หรือเมืองหลวงตกอยู่ในมือคนอื่น
export const weak = st => { const c = st.countries[TOWN.lord]; return !c || st.provinces[c.capital]?.controller !== TOWN.lord; };
const travelDays = (st, geo, from, to) => { const r = route(geo, from, to); if (!r) return Infinity; let km = 0; for (let i = 1; i < r.length; i++) km += edge(geo, r[i - 1], r[i])[1]; return km / RULES.armySpeed; };
// เหตุผลที่ยังตั้งเมืองไม่ได้ (หรือ undefined) · mode: 'vassal' | 'free' · ไม่ใส่ lon/lat = เช็กแค่ความพร้อม
export function townBlock(st, geo, h, mode, lon, lat) {
  if (h.town) return 'มีเมืองอยู่แล้ว';
  const bribe = mode === 'vassal' && h.rel.narai < TOWN.favor ? TOWN.bribe : 0;
  if (mode === 'vassal' && weak(st)) return 'กรุงศรีไม่มีอำนาจจะรับเมืองขึ้นแล้ว';
  if (h.money < TOWN.money + bribe) return `ต้องมีเงิน ${TOWN.money + bribe} บาท${bribe ? ` (รวมสินบนขออนุญาต ${bribe} เพราะยังไม่เป็นที่โปรดปราน)` : ''}`;
  if ((h.folk || 0) < TOWN.folk) return `ต้องมีคนตาม ${TOWN.folk} ครัวเรือน`; if ((h.rice || 0) < TOWN.rice) return `ต้องมีข้าวพอ ${TOWN.rice} เดือน`;
  if (lon == null) return;
  const i = geo.provAt(lon, lat), o = st.provinces[i]?.owner; if (i < 0) return 'ตรงนั้นเป็นทะเล';
  if (o && o !== TOWN.lord && !weak(st)) return 'ที่ตรงนั้นเป็นของฝ่ายอื่น';
  if (mode === 'vassal' && o !== TOWN.lord) return 'เมืองขึ้นต้องตั้งในแผ่นดินของกรุงศรี';
  if (geo.seats.some(s => Math.hypot(s.lon - lon, s.lat - lat) < .25)) return 'ใกล้เมืองอื่นเกินไป';
}
// จ่ายของแล้วเริ่มสร้าง: อีก TOWN.days วันเมืองจึงตั้งเสร็จ (settle)
export function planTown(st, geo, h, mode, lon, lat, name) {
  const no = townBlock(st, geo, h, mode, lon, lat); if (no) return { ok: false, reason: no };
  const bribe = mode === 'vassal' && h.rel.narai < TOWN.favor ? TOWN.bribe : 0, host = st.provinces[geo.provAt(lon, lat)].owner;
  h.money -= TOWN.money + bribe; h.folk -= TOWN.folk; h.rice -= TOWN.rice;
  h.town = { name: String(name || 'เมือง' + h.name).slice(0, 20), lon: +lon.toFixed(3), lat: +lat.toFixed(3), mode, host, due: st.day + TOWN.days };
  return { ok: true, text: note(h, st.day, `พาคน ${TOWN.folk} ครัวเรือนออกไปหักร้างถางพง ตั้ง${h.town.name} (${mode === 'vassal' ? 'เมืองขึ้นกรุงศรี' : 'เมืองอิสระ'}) เสร็จในราว ${TOWN.days / 30} เดือน`) };
}
export const townSite = h => ({ id: TOWN.id, name: h.town.name, lon: h.town.lon, lat: h.town.lat, owner: 'neutral', pop: TOWN.folk * 5, walls: 0, reach: 1 });
// เมืองตั้งเสร็จ: geo = แผนที่ที่สร้างใหม่โดยเพิ่ม townSite(h) (เมืองได้จังหวัดของตัวเอง) og = แผนที่เดิม
// ponytail: ใช้ migrate ของ sim จึงมีผลข้างเคียงครั้งเดียวทั้งโลก คือทัพที่กำลังเดินหยุดเดิน การล้อมและโรคระบาดที่ค้างอยู่ถูกล้าง
export function settle(st, og, geo, factions, h) {
  const T = h.town, id = TOWN.id; migrate(st, og, geo, factions); const prov = geo.index[id];
  const r = addRealm(st, geo, { id, name: T.name, color: '#d9b24a', prov, men: 100 }); if (!r.ok) return r;
  const co = st.countries[id]; Object.assign(co, { treasury: 20, manpower: 200, ruler: h.name, story: `${h.name} สามัญชนผู้มีความรู้จากอนาคต พาคน ${TOWN.folk} ครัวเรือนมาตั้ง${T.name}`, taxRate: 1, levy: 6 });
  st.player = id; h.prov = prov; T.live = true; delete T.due;
  T.near = travelDays(st, geo, st.countries[TOWN.lord]?.capital ?? prov, prov) <= TOWN.nearDays;
  if (T.mode === 'vassal') { co.overlord = TOWN.lord; co.tribute = TOWN.tribute; like(st, id, TOWN.lord, 10); }
  else { if (st.countries[TOWN.lord]) like(st, id, TOWN.lord, -10); if (T.host && T.host !== TOWN.lord && st.countries[T.host]) like(st, id, T.host, -50); }
  return { ok: true, text: note(h, st.day, `${T.name}ตั้งเสร็จแล้ว คุณเป็นเจ้าเมือง${T.mode === 'vassal' ? ' ขึ้นกับกรุงศรีอยุธยา' : 'อิสระ'}`) };
}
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
    case 'recruit': return command(st, geo, { type: 'recruit', by: TOWN.id, prov: co.capital, unit: 'levy', men: v || 200 });
    case 'fort': return town ? command(st, geo, { type: 'build', by: TOWN.id, settlement: town.id, building: 'fort' }) : no('ไม่พบเมือง');
    case 'peace': return atWar(st, TOWN.id, v) ? command(st, geo, { type: 'peace', by: TOWN.id, target: v }) : no('ไม่ได้รบกับฝ่ายนั้น');
    case 'free': return co.overlord ? command(st, geo, { type: 'declare', by: TOWN.id, target: co.overlord, confirm: true }) : no('เป็นอิสระอยู่แล้ว');
  }
  return no('ไม่มีคำสั่งนี้');
}
const vassalize = (st, geo, h) => { const co = st.countries[TOWN.id]; co.overlord = TOWN.lord; co.tribute = TOWN.tribute; h.town.mode = 'vassal'; like(st, TOWN.id, TOWN.lord, 20); };
EVENTS.tribute = { auto: true, title: 'ข้าหลวงจากกรุงศรีมาถึง', text: 'ข้าหลวงถือท้องตรามาถามว่าเมืองนี้ตั้งโดยอาญาสิทธิ์ของผู้ใด ให้ถวายดอกไม้เงินดอกไม้ทองและส่งส่วย มิฉะนั้นจะถือเป็นกบฏ',
  choices: [
    { label: `ยอมเป็นเมืองขึ้น ส่งส่วย ${TOWN.tribute * 100}%`, e: ['คุณรับท้องตรา เมืองได้รับการคุ้มครองจากกรุงศรี', {}], run: vassalize },
    { label: 'ปฏิเสธ เมืองนี้ไม่ขึ้นกับใคร', e: ['ข้าหลวงกลับไปกราบทูล กรุงศรีประกาศว่าคุณเป็นกบฏ', { fame: 5 }], run: (st, geo) => command(st, geo, { type: 'declare', by: TOWN.lord, target: TOWN.id }) }] };
// ทุกต้นเดือนหลัง monthEnd: ผลของภาษีและการเกณฑ์ต่อพลเมือง สถานีการค้า และท่าทีของกรุงศรีต่อเมืองอิสระ คืนข้อความข่าว (ถ้ามี)
export function townMonth(st, geo, h) {
  const T = h.town, co = st.countries[TOWN.id]; if (!T?.live) return;
  if (!co || !st.provinces.some(p => p.owner === TOWN.id)) { T.live = false; T.lost = true; if (st.player === TOWN.id) st.player = null; return note(h, st.day, `${T.name}ไม่ใช่ของคุณอีกแล้ว คุณกลับเป็นสามัญชน`); }
  // เมืองหลวงถูกยึดครบ TOWN.fall เดือน: ผู้ยึดผนวกเมือง (สันติภาพแบบผนวกของ sim) แล้วรอบถัดไปจะเข้าเงื่อนไขเสียเมืองข้างบน
  const occ = st.provinces[co.capital].controller; T.held = occ && occ !== TOWN.id ? (T.held || 0) + 1 : 0;
  if (T.held >= TOWN.fall) { const r = command(st, geo, { type: 'peace', by: occ, target: TOWN.id, annex: true }); if (r.ok) return note(h, st.day, `${T.name}ถูก${st.countries[occ]?.name || 'ข้าศึก'}ยึดไว้นานเกินไป ผู้คนยอมสวามิภักดิ์ต่อผู้ยึด`); }
  if (T.mode === 'vassal' && !co.overlord) { T.mode = 'free'; T.known = T.asked = true; delete co.tribute; }
  const tax = Object.values(TAX).find(t => t[0] === co.taxRate) || TAX.mid, levy = LEVY[co.levy] || LEVY[6], f = 1 + tax[2] + levy[1];
  if (f !== 1) for (const t of st.settlements) if (st.provinces[t.prov].controller === TOWN.id) t.pop = Math.max(50, Math.round(t.pop * f));
  co.treasury += TOWN.postGold * FOREIGN.filter(id => st.countries[id] && recog(st, id) >= TOWN.post).length;
  const lord = st.countries[TOWN.lord]; if (T.mode !== 'free' || T.asked || !lord || weak(st) || atWar(st, TOWN.id, TOWN.lord)) return;
  if (recog(st, TOWN.lord) >= TOWN.equal) { T.asked = true; return note(h, st.day, `กรุงศรียอมรับ${T.name}เป็นบ้านเมืองที่ปกครองตัวเอง`); }
  if (h.rel.voc >= TOWN.protect) return; // ฮอลันดาคุ้มครอง: กรุงศรีลังเลเพราะกระทบการค้า (ponytail: ผู้คุ้มครองยังไม่ขอสิทธิ์เพิ่มรายปี)
  if (!T.known) { if (!T.near && rnd(h) >= TOWN.spot) return; T.known = true; T.demand = st.day + 30 * int(h, 1, 3); return note(h, st.day, `ข่าวเรื่อง${T.name}ไปถึงกรุงศรีแล้ว`); }
  if (st.day >= T.demand && !h.event) { T.asked = true; h.event = 'tribute'; }
}

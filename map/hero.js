// แผ่นดินกรุงศรี 2200, ต้นแบบชิ้นแรก: ตัวละครผู้เล่นคนเดียว (สามัญชนจากอนาคต) อยู่บนโลกของ sim.js
// pure: ไม่มี DOM ไม่แตะ state ของ sim เลย ตัวละครเก็บใน sim.hero (JSON ล้วน) และมี RNG ของตัวเอง
// โลก (รบ ล้อมเมือง ทัพเรือ) จึงเดินเหมือนเดิมทุกประการไม่ว่าผู้เล่นจะทำอะไร
// ponytail: ตัวละครยังไม่มีผลต่อโลก และโลกยังไม่มีผลต่อตัวละคร เชื่อมกันตอนทำขั้น "เข้ารับราชการ"

export const MONTH = 30, ACTS = 2, LIVING = 4;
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
  return { name: String(name || 'กล้า').slice(0, 30), prov, rng: seed | 0, money: 10, fame: 0, rel: { chan: 10, monk: 0, voc: 0, phet: 0, lek: 0, narai: 0 }, acts: ACTS, event: null, done: [], log: [] };
}
// ทางเดียวที่ค่าของตัวละครเปลี่ยน: e = { money, fame, rel: {id: n} } คืนข้อความสรุปสิ่งที่เปลี่ยน
export function apply(h, e = {}) {
  const out = [], sign = n => (n > 0 ? '+' : '') + n;
  if (e.money) { h.money = Math.max(0, h.money + e.money); out.push(`เงิน ${sign(e.money)}`); }
  if (e.fame) { h.fame = clamp(h.fame + e.fame, 0, 100); out.push(`ชื่อเสียง ${sign(e.fame)}`); }
  for (const [k, n] of Object.entries(e.rel || {})) if (PEOPLE[k] && n) { h.rel[k] = clamp((h.rel[k] || 0) + n, -100, 100); out.push(`${PEOPLE[k].name} ${sign(n)}`); }
  return out.join(' · ');
}
const note = (h, day, text) => { h.log.push({ day, text }); if (h.log.length > 40) h.log.shift(); return text; };

// การกระทำรายเดือน: run คืน [ข้อความ, ผล] · can คืนเหตุผลที่ทำไม่ได้ (หรือ undefined)
export const ACTIONS = {
  work: { name: '💪 รับจ้างที่ท่าเรือ', hint: 'ได้เงินแน่นอน 3-6', run: h => ['แบกสินค้าขึ้นลงสำเภาทั้งเดือน', { money: int(h, 3, 6) }] },
  trade: { name: '⚖ ค้าขาย', hint: 'ลงทุน 10 เสี่ยงขาดทุน กำไรดีขึ้นเมื่อฮอลันดาไว้ใจ', can: h => h.money < 10 && 'ต้องมีทุน 10',
    run: h => rnd(h) < .25 ? ['เรือสินค้าล่าช้า ของเน่าคามือ', { money: -6 }] : ['ซื้อถูกขายแพง อาศัยที่รู้ว่าของอะไรจะขาดตลาด', { money: int(h, 4, 12) + Math.floor(Math.max(0, h.rel.voc) / 20) }] },
  teach: { name: '📖 สอนความรู้', hint: 'เลข การรักษา สุขอนามัย: ได้ชื่อเสียง', run: h => ['เปิดสอนเลขและการรักษาแบบที่คนยุคนี้ไม่เคยเห็น', { fame: int(h, 2, 4), rel: { monk: 2 } }] },
  befriend: { name: '🤝 ผูกมิตร', hint: 'ของกำนัล 3 เงิน คนใหญ่คนโตต้องมีชื่อเสียงถึงก่อน',
    can: (h, who) => !PEOPLE[who] ? 'ไม่รู้จักคนนี้' : h.fame < PEOPLE[who].need ? `ต้องมีชื่อเสียง ${PEOPLE[who].need} จึงเข้าหา${PEOPLE[who].name}ได้` : h.money < 3 && 'ต้องมีเงิน 3 เป็นของกำนัล',
    run: (h, who) => [`นำของกำนัลไปเยี่ยม${PEOPLE[who].name}`, { money: -3, rel: { [who]: int(h, 4, 8) } }] },
};
export function act(h, id, arg, day = 0) {
  const A = ACTIONS[id]; if (!A) return { ok: false, reason: 'ไม่มีการกระทำนี้' };
  if (h.event) return { ok: false, reason: 'ต้องตัดสินใจเรื่องตรงหน้าก่อน' };
  if (h.acts < 1) return { ok: false, reason: 'เดือนนี้ทำครบแล้ว รอเดือนหน้า' };
  const no = A.can?.(h, arg); if (no) return { ok: false, reason: no };
  const [text, e] = A.run(h, arg); h.acts--;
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
const open = (h, id) => { const E = EVENTS[id]; return !(E.once && h.done.includes(id)) && (!E.when || E.when(h)); };
// เรียกเมื่อขึ้นเดือนใหม่: หักค่ากินอยู่ คืนจำนวนการกระทำ และอาจมีเหตุการณ์ (คืน id, เก็บใน h.event จนกว่าจะเลือก)
export function monthEnd(h, day = 0) {
  if (h.event) return h.event;
  if (h.money >= LIVING) h.money -= LIVING; else { h.money = 0; apply(h, { fame: -2 }); note(h, day, 'เงินไม่พอกิน ต้องขอข้าววัด (ชื่อเสียง -2)'); }
  h.acts = ACTS;
  if (rnd(h) < .4) { const ids = Object.keys(EVENTS).filter(id => open(h, id) && id !== h.last); if (ids.length) h.event = h.last = ids[int(h, 0, ids.length - 1)]; }
  return h.event;
}
export function choose(h, k, day = 0) {
  const E = EVENTS[h.event], c = E?.choices[k]; if (!c) return { ok: false, reason: 'ไม่มีตัวเลือกนี้' };
  const no = c.need?.(h); if (no) return { ok: false, reason: no };
  const [text, e] = c.odds ? c.odds[rnd(h) < c.odds[0] ? 1 : 2] : c.e, id = h.event;
  h.event = null; h.done.push(id); if (h.done.length > 60) h.done.shift();
  const d = apply(h, e); return { ok: true, text: note(h, day, `${E.title}: ${text}${d ? ` (${d})` : ''}`) };
}

// การเดินทางบนแผนที่จริงแบบ Mount & Blade: ตัวละครมีตำแหน่งของตัวเอง (h.pos) แตะตรงไหนก็เดินไปตามเวลาจริง มีกองโจรและคนเดินทางเดินอยู่บนแผนที่เดียวกัน
// h.pos/h.was = ตำแหน่งวันนี้/เมื่อวาน (หน้าจอวาดไล่ระหว่างสองจุด) · h.way = จุดที่เหลือของทาง · h.sail = อยู่บนเรือ · h.inTown = จังหวัดของเมืองที่ยืนอยู่ (หรือ null) · h.bands = กองที่เดินอยู่รอบตัว
// กติกาทั้งหมดเป็นสูตร ไม่มี AI ตัดสิน · ponytail: กองโจรมีเฉพาะรอบตัวผู้เล่น (TREK.max กอง) ไม่ได้จำลองทั้งโลก
import { EVENTS, ACTIONS, KIT, TOWN, kitNeed, kitChoice, gearUp, note, rnd, int, REST, ACTS } from './hero.js';
import { dist, landWay, seaWay, inRegion, RULES, TERRAIN, ORE, GOODS } from './sim.js';
import { terrainAt } from './terrain.js';
export const TREK = { speed: 38, slow: .3, slowMen: 200, steps: 6, sail: 110, fare: 5, farePer: 100, // กม. ต่อวัน · คนยิ่งมากยิ่งช้า · ค่าเรือ 5 + 1 ต่อ 100 กม.
  town: 14, sight: 60, drone: 120, chase: 45, touch: 6, max: 4, spawn: .22, near: 40, far: 110, wild: 22, life: 60, lost: 260, calm: 40, peace: 5, // town = ระยะที่นับว่าอยู่ในเมือง · calm = วันที่กองเดิมไม่กลับมายุ่ง · peace = วันพักหลังปะทะที่ยังไม่มีกองใหม่ไล่ · wild = โจรไม่ตั้งซุ่มใกล้เมืองกว่านี้
  hire: 5, hirePay: 10, wage: .2, guard0: 10, guardFame: 5, guardMax: 200, find: .3 };
export const BANDS = {
  forest: { name: 'โจรป่า', icon: '🗡', n: [3, 7], speed: 33, foe: true, w: 5 }, desert: { name: 'ทหารหนีทัพ', icon: '⚔', n: [7, 14], speed: 28, foe: true, w: 2 }, rider: { name: 'โจรม้า', icon: '🐎', n: [3, 5], speed: 44, foe: true, w: 1 },
  trader: { name: 'กองคาราวาน', icon: '🐂', n: [6, 14], speed: 26, w: 2 }, folk: { name: 'ชาวบ้านอพยพ', icon: '👣', n: [4, 12], speed: 20, w: 2 },
};
const P = a => ({ lon: a[0], lat: a[1] }), km = (a, b) => dist(P(a), P(b)), lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const guardCap = h => Math.min(TREK.guardMax, TREK.guard0 + Math.floor(h.fame / TREK.guardFame));
export const heroSpeed = h => TREK.speed * (1 - TREK.slow * Math.min(1, (h.guards || 0) / TREK.slowMen));
export const townAt = (st, geo, pos) => { let best = null, bd = TREK.town; for (const t of st.settlements) if (t.seat) { const d = km(pos, [geo.seats[t.prov].lon, geo.seats[t.prov].lat]); if (d < bd) { bd = d; best = t.prov; } } return best; };
// เซฟเก่าและเกมใหม่: เริ่มยืนที่เมืองที่อาศัย
export function place(st, geo, h) { if (!h.pos) { const s = geo.seats[h.prov]; h.pos = h.was = [s.lon, s.lat]; h.way = null; } h.bands ??= []; h.trod ??= [h.prov]; h.inTown = townAt(st, geo, h.pos); return h; }
const port = (geo, pos, max) => { let best = -1, bd = max; geo.seats.forEach((s, i) => { const d = s.coast ? km(pos, [s.lon, s.lat]) : 1e9; if (d < bd) { bd = d; best = i; } }); return best; };
const len = way => { let d = 0; for (let i = 1; i < way.length; i++) d += km(way[i - 1], way[i]); return d; };
// สั่งเดิน: ทางบกก่อน ถ้าไปไม่ถึงและยืนอยู่เมืองท่า ลงเรือไปท่าที่ใกล้จุดหมาย
// buy = ยืนยันจ่ายค่าเรือ (ยังไม่ยืนยันคืน quote ให้หน้าจอถามก่อน)
export function goTo(st, geo, h, lon, lat, buy) {
  const no = reason => ({ ok: false, reason }); place(st, geo, h); if (h.dead) return no('ตระกูลสิ้นสุดแล้ว'); if (h.event) return no('ต้องตัดสินใจเรื่องตรงหน้าก่อน'); if (h.sail) return no('อยู่กลางทะเล รอให้ถึงท่าก่อน');
  if (!inRegion(lon, lat)) return no('ไกลเกินแผนที่ของยุคนี้');
  const dry = geo.provAt(lon, lat) >= 0, way = dry && landWay(geo, P(h.pos), { lon, lat });
  if (way) { h.way = way.slice(1); h.sail = false; return { ok: true, km: Math.round(len(way)), days: Math.ceil(len(way) / heroSpeed(h)) }; }
  const from = h.inTown != null && geo.seats[h.inTown].coast ? h.inTown : -1, to = port(geo, [lon, lat], dry ? 400 : 150); if (to < 0) return no('ตรงนั้นเป็นทะเล แตะบนบกหรือเมืองท่า');
  if (from < 0) { const k = port(geo, h.pos, 1500); return no(`ทางบกไปไม่ถึง ต้องลงเรือที่เมืองท่า${k < 0 ? '' : ` ใกล้สุดคือ${geo.seats[k].name}`}`); }; if (from === to) return no('ตรงนั้นเป็นทะเล แตะบนบกหรือเมืองท่าปลายทาง');
  const sea = seaWay(geo, from, to); if (!sea) return no('ไม่มีเรือไปถึงที่นั่น');
  const d = len(sea), fare = TREK.fare + Math.round(d / TREK.farePer); if (h.money < fare) return no(`ค่าเรือ ${fare} บาท เงินไม่พอ`);
  if (!buy) return { ok: false, quote: true, to, fare, days: Math.ceil(d / TREK.sail) };
  h.money -= fare; h.way = sea.slice(1); h.sail = true; return { ok: true, sail: true, to, fare, km: Math.round(d), days: Math.ceil(d / TREK.sail) };
}
export const halt = h => { if (!h.sail) h.way = null; };
const walk = (h, left) => { while (left > 0 && h.way?.length) { const d = km(h.pos, h.way[0]); if (d <= left) { h.pos = h.way.shift(); left -= d; } else { h.pos = lerp(h.pos, h.way[0], left / d); left = 0; } } if (h.way && !h.way.length) { h.way = null; h.sail = false; } };
const pace = pos => 1 / (TERRAIN[terrainAt(...pos)]?.march || 1);
function spawn(st, geo, h) {
  const a = rnd(h) * Math.PI * 2, d = TREK.near + rnd(h) * (TREK.far - TREK.near), pos = [h.pos[0] + Math.cos(a) * d / 111 / Math.cos(h.pos[1] * Math.PI / 180), h.pos[1] + Math.sin(a) * d / 111];
  if (geo.provAt(...pos) < 0 || !inRegion(...pos) || st.settlements.some(t => t.seat && km(pos, [geo.seats[t.prov].lon, geo.seats[t.prov].lat]) < TREK.wild)) return;
  let r = rnd(h) * Object.values(BANDS).reduce((n, b) => n + b.w, 0); const k = Object.keys(BANDS).find(k => (r -= BANDS[k].w) < 0), B = BANDS[k];
  h.bands.push({ id: h.bandId = (h.bandId || 0) + 1, k, n: Math.round(int(h, ...B.n) * (B.foe ? 1 + (h.guards || 0) / 20 : 1)), pos, was: pos, born: st.day, dir: rnd(h) * 6.28 });
}
// หนึ่งวัน: ทุกกองและตัวเราขยับพร้อมกันเป็นช่วงย่อย เจอกันเมื่อไหร่เวลาหยุดให้ตัดสินใจ คืนข้อความข่าว (ถ้ามี)
export function trekDay(st, geo, h) {
  place(st, geo, h); if (h.dead || h.event) return; if (st.day % REST === 0 && st.day % RULES.monthDays) h.acts = Math.min(ACTS, h.acts + 1); const day = st.day, from = h.inTown, moving = !!h.way; h.was = h.pos; for (const b of h.bands) b.was = b.pos;
  h.bands = h.bands.filter(b => day - b.born < TREK.life && km(b.pos, h.pos) < TREK.lost && b.n > 0); if (h.sail) h.bands = [];
  if (moving && !h.sail && h.bands.length < TREK.max && rnd(h) < TREK.spawn) spawn(st, geo, h);
  const mine = (h.sail ? TREK.sail : heroSpeed(h) * pace(h.pos)) / TREK.steps;
  for (const b of h.bands) b.dir += (rnd(h) - .5) * 1.2;
  for (let s = 0; s < TREK.steps && !h.event; s++) {
    if (h.way) walk(h, mine); if (h.sail) continue; const safe = townAt(st, geo, h.pos) != null;
    for (const b of h.bands) { const B = BANDS[b.k], d = km(b.pos, h.pos), hunt = B.foe && !safe && d < TREK.chase && day >= Math.max(b.calm || 0, h.peace || 0), v = B.speed / TREK.steps * (hunt ? 1 : .4) / 111;
      const a = hunt ? Math.atan2(h.pos[1] - b.pos[1], (h.pos[0] - b.pos[0]) * Math.cos(b.pos[1] * Math.PI / 180)) : b.dir, to = hunt && d < B.speed / TREK.steps ? [...h.pos] : [b.pos[0] + Math.cos(a) * v / Math.cos(b.pos[1] * Math.PI / 180), b.pos[1] + Math.sin(a) * v];
      if (geo.provAt(...to) >= 0) b.pos = to; else b.dir += 2;
      b.hunt = hunt; if (!safe && km(b.pos, h.pos) < TREK.touch && day >= Math.max(b.calm || 0, h.peace || 0)) { h.foe = b.id; h.peace = day + TREK.peace; h.event = B.foe ? 'ambush' : b.k === 'trader' ? 'meetTrader' : 'meetFolk'; h.was = h.pos; b.was = b.pos; break; } }
  }
  h.inTown = h.sail ? null : townAt(st, geo, h.pos); if (h.event) return;
  // เหยียบแผ่นดินใหม่ครั้งแรก: อาจเจอเรื่อง
  const i = geo.provAt(...h.pos); if (moving && !h.sail && i >= 0 && !h.trod.includes(i)) { h.trod.push(i); if (h.inTown == null && rnd(h) < TREK.find) { const ids = Object.keys(FINDS).filter(k => k !== h.lastFind && (!FINDS[k].when || FINDS[k].when(h))); h.event = h.lastFind = ids[int(h, 0, ids.length - 1)]; h.was = h.pos; return; } }
  if (moving && !h.way) { const n = h.inTown != null && geo.seats[h.inTown].name; return n ? `🚶 ถึง${n}แล้ว` : '🚶 ถึงที่หมายแล้ว'; }
  if (from == null && h.inTown != null && moving) return `🏘 ผ่าน${geo.seats[h.inTown].name || 'หมู่บ้าน'}`;
}
// ---------- การปะทะ ----------
const foe = h => h.bands?.find(b => b.id === h.foe), gone = h => { h.bands = (h.bands || []).filter(b => b.id !== h.foe); }, calm = (h, st) => { const b = foe(h); if (b) b.calm = (st?.day || 0) + TREK.calm; };
export const might = h => 1 + (h.guards || 0) + (h.hp ?? 100) / 100 + (kitNeed(gearUp(h), 'drone') ? 0 : 1.5) + h.kit.length / 4;
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const fightOdds = h => { const n = foe(h)?.n || 1, m = might(h); return cl(m ** 1.5 / (m ** 1.5 + n ** 1.5), .05, .95); };
export const fleeOdds = h => { const b = foe(h); return b ? cl(.5 + (heroSpeed(h) - BANDS[b.k].speed) / 30 - (h.guards || 0) / 200, .1, .9) : 1; };
const toll = h => Math.min(h.money, 5 + (foe(h)?.n || 0) * 2);
// แพ้: เสียเงินครึ่งหนึ่ง คนคุ้มกันล้มหาย บาดเจ็บ แล้วมีคนหามไปส่งเมืองที่ใกล้ที่สุด (ไม่ตายคาสนาม)
function beaten(st, geo, h) {
  const e = { money: -Math.ceil(h.money / 2), guard: -Math.ceil((h.guards || 0) * .6), hp: -Math.max(0, Math.min(35, (h.hp ?? 100) - 25)) }; h.way = null;
  if (geo) { let best = null, bd = 1e9; for (const t of st.settlements) if (t.seat) { const s = geo.seats[t.prov], d = km(h.pos, [s.lon, s.lat]); if (d < bd && landWay(geo, P(h.pos), s)) { bd = d; best = s; } } if (best) { h.pos = h.was = [best.lon, best.lat]; h.inTown = townAt(st, geo, h.pos); } }
  return e;
}
Object.assign(EVENTS, {
  ambush: { auto: true, title: 'ถูกล้อม!', text: h => { const b = foe(h); return b ? `${BANDS[b.k].name} ${b.n} คนตามมาทัน หัวหน้าชี้ดาบมาที่ห่อของบนหลังคุณ ฝ่ายเรามี${h.guards ? `คนคุ้มกัน ${h.guards} คนกับ` : ''}ตัวคุณ` : 'เงาคนวูบผ่านพุ่มไม้แล้วหายไป'; },
    choices: [
      { label: '⚔ สู้', tip: h => fightOdds(h), e: (st, geo, h) => { const b = foe(h), n = b?.n || 1, win = rnd(h) < fightOdds(h);
        if (!win) { calm(h, st); return ['สู้ไม่ไหว คุณล้มลงกลางวงดาบ ฟื้นขึ้นมาในเมืองที่ใกล้ที่สุด ของหายไปครึ่งหนึ่ง', beaten(st, geo, h)]; }
        gone(h); return [`โจรแตกหนีเข้าป่า ทิ้งของที่ปล้นมาไว้${n > 6 ? ' ชาวบ้านที่ถูกจับมาขอตามคุณไป' : ''}`, { money: n * int(h, 2, 4), fame: Math.ceil(n / 3), guard: -int(h, 0, Math.floor((h.guards || 0) * .25)), hp: -int(h, 0, 10), ...(n > 6 ? { folk: int(h, 1, 3) } : {}) }]; } },
      { label: '🏃 หนี', tip: h => fleeOdds(h), e: (st, geo, h) => { const ok = rnd(h) < fleeOdds(h); calm(h, st); return ok ? ['คุณมุดดงหนามออกมาได้ เสียงฝีเท้าค่อย ๆ ห่างไป', {}] : ['หนีไม่พ้น โดนฟันที่หลังและทิ้งถุงเงินไว้', { money: -Math.ceil(h.money * .3), hp: -20, guard: -Math.ceil((h.guards || 0) * .2) }]; } },
      { label: '💰 จ่ายค่าผ่านทาง', need: h => h.money < 5 && 'ไม่มีเงินจะให้', e: (st, geo, h) => { const m = toll(h); calm(h, st); return ['หัวหน้าโจรนับเงินแล้วหลีกทางให้', { money: -m }]; } },
      { ...kitChoice('drone', 'ปล่อยโดรนบินส่องไฟใส่', .85, ['พวกมันทิ้งดาบวิ่งหนี ร้องว่าผีกระสือ เรื่องเล่ากันไปทั่ว', { fame: 3 }], ['มีคนใจกล้าขว้างหินใส่โดรน แล้วฟันคุณเข้าที่แขนก่อนถอยไป', { hp: -20 }]), run: (st, geo, h) => { h.charge -= KIT.use; gone(h); } }] },
  meetTrader: { auto: true, title: 'กองคาราวาน', text: h => `พ่อค้าต่างกับเกวียน ${foe(h)?.n || 6} เล่มหยุดพักใต้ต้นไทร เขาชวนแบ่งน้ำและคุยเรื่องราคาของในเมืองข้างหน้า`,
    choices: [
      { label: 'แลกข่าวราคาและร่วมทุน 20 บาท', need: h => h.money < 20 && 'ต้องมีเงิน 20', e: (st, geo, h) => { calm(h, st); return rnd(h) < .75 ? ['ข่าวของเขาตรง คุณขายต่อได้กำไร', { money: int(h, 6, 14) }] : ['ข่าวเก่าไปสามวัน ของราคาตกเสียแล้ว', { money: -8 }]; } },
      { label: 'ซื้อข้าวตุน 30 บาท', need: h => h.money < 30 && 'ต้องมีเงิน 30', e: (st, geo, h) => { calm(h, st); return ['ได้ข้าวถูกกว่าในตลาด', { money: -30, rice: 1 }]; } },
      { label: 'ปล้นกองคาราวาน', harsh: true, tip: h => fightOdds(h), e: (st, geo, h) => { const n = foe(h)?.n || 6, win = rnd(h) < fightOdds(h); if (!win) { calm(h, st); return ['คนคุมเกวียนมีปืน คุณถูกตีจนสลบ', { ...beaten(st, geo, h), fame: -10 }]; } gone(h); return ['ได้ของเต็มมือ แต่ข่าวไปถึงเมืองก่อนคุณ', { money: n * 5, fame: -15 }]; } },
      { label: 'โบกมือแล้วเดินต่อ', e: (st, geo, h) => { calm(h, st); return ['ต่างคนต่างไป', {}]; } }] },
  meetFolk: { auto: true, title: 'ชาวบ้านอพยพ', text: h => `ชาวบ้าน ${foe(h)?.n || 5} ครัวหอบลูกจูงควายหนีเกณฑ์และโจรมา เด็กคนหนึ่งตัวร้อนจัด`,
    choices: [
      { label: 'แบ่งเสบียง 10 บาทและรับเข้าพวก', need: h => h.money < 10 && 'ต้องมีเงิน 10', e: (st, geo, h) => { const n = foe(h)?.n || 5; gone(h); return ['พวกเขาตกลงจะตามคุณไปตั้งถิ่นฐานใหม่', { money: -10, folk: n, fame: 2 }]; } },
      { ...kitChoice('med', 'รักษาเด็กด้วยชุดแพทย์', .9, ['ไข้ลดในคืนเดียว ทั้งกลุ่มขอตามคุณไปทุกที่', { folk: 8, fame: 5 }], ['เด็กไม่รอด แต่พวกเขาขอบคุณที่พยายาม', { fame: 1 }]), run: (st, geo, h) => { h.charge -= KIT.use; gone(h); } },
      { label: 'ชี้ทางไปเมืองใกล้สุดแล้วแยกกัน', e: (st, geo, h) => { calm(h, st); return ['พวกเขายกมือไหว้แล้วเดินต่อ', {}]; } }] },
});
// ---------- เรื่องที่เจอเมื่อเหยียบแผ่นดินใหม่ ----------
const lostKit = h => Object.keys(KIT.items).find(k => !gearUp(h).kit.includes(k));
export const FINDS = {
  wreck: { when: h => lostKit(h) || h.charge < 60, title: 'ซากจากฟ้า', text: 'กลางป่ามีเศษโลหะขาวฝังดิน ชาวบ้านไม่กล้าเข้าใกล้ แต่คุณรู้จักโลโก้บนนั้น มันมาจากยุคเดียวกับคุณ',
    choices: [{ label: 'รื้อเอาอะไหล่และแบต', e: (st, geo, h) => { const k = lostKit(h); if (k) { h.kit.push(k); return [`ชิ้นส่วนยังใช้ได้ ${KIT.items[k]}กลับมาทำงานอีกครั้ง`, { charge: 20 }]; } return ['ได้เซลล์พลังงานที่ยังมีไฟ', { charge: 50 }]; } }, { label: 'กลบทิ้งไม่ให้ใครพบ', e: ['คุณกลบมันอย่างเงียบ ๆ', { fame: 1 }] }] },
  tiger: { title: 'เสือลำบาก', text: 'รอยตีนใหญ่เท่าฝ่ามือวนรอบที่พัก เสียงครางต่ำดังมาจากกอไผ่',
    choices: [{ label: 'ก่อไฟเฝ้าทั้งคืน', odds: [.75, ['รุ่งเช้ามันจากไป ทิ้งแค่รอยเล็บบนต้นไม้', {}], ['มันกระโจนผ่านกองไฟ คุณได้แผลที่ไหล่', { hp: -25 }]] }, { label: 'ล่ามัน', odds: [.45, ['หนังเสือผืนงาม ขายได้ราคา ชาวบ้านเล่าลือชื่อคุณ', { money: 30, fame: 8 }], ['มันเร็วกว่าที่คิด คุณรอดมาได้อย่างหวุดหวิด', { hp: -40 }]] }] },
  swamp: { title: 'ป่าพรุไข้ชุม', text: 'น้ำนิ่งสีสนิมและยุงดำเป็นกลุ่ม ทางลัดตัดผ่านกลางพรุ ทางอ้อมต้องจ้างคนพาย',
    choices: [{ label: 'ลุยผ่าน', odds: [.5, ['ผ่านมาได้ เหนียวตัวแต่ไม่เป็นไร', {}], ['สองวันต่อมาไข้ขึ้นสูง', { hp: -30 }]] }, { label: 'จ้างเรือพาย 5 บาท', need: h => h.money < 5 && 'ต้องมีเงิน 5', e: ['คนพายเล่าเรื่องผีพรายให้ฟังตลอดทาง', { money: -5 }] }] },
  hamlet: { title: 'หมู่บ้านที่ไม่มีในแผนที่', text: 'เรือนไม้สิบกว่าหลังซ่อนอยู่หลังเขา คนที่นี่หนีการเกณฑ์มาหลายรุ่น และไม่เคยเห็นคนแต่งตัวแบบคุณ',
    choices: [{ label: 'สอนทำน้ำสะอาดและวิธีเก็บข้าว', e: (st, geo, h) => ['พวกเขาเลี้ยงข้าวคุณสามวัน บางครัวขอตามไปด้วย', { fame: 4, folk: int(h, 3, 9), hp: 10 }] }, { label: 'ชวนคนหนุ่มมาเป็นคนคุ้มกัน', odds: [.6, ['ชายหนุ่มสี่คนคว้าหอกตามคุณมา', { guard: 4 }], ['ผู้เฒ่าไม่ยอมให้ใครไป', {}]] }, { label: 'บอกที่ตั้งให้ทางการ', harsh: true, e: ['คุณได้รางวัล แต่หมู่บ้านนั้นไม่เหลืออะไร', { money: 30, fame: -8 }] }] },
  ruin: { title: 'ปรางค์ร้างในดง', text: 'ปราสาทหินมีรากไทรรัดแน่น ชาวบ้านว่ามีสมบัติและมีเจ้าที่',
    choices: [{ label: 'มุดเข้าไปค้น', odds: [.5, ['ใต้ฐานมีไหเงินพดด้วง', { money: 40 }], ['พื้นหินถล่ม คุณคลานออกมาพร้อมขาเจ็บ', { hp: -20 }]] }, { label: 'ไหว้แล้วเดินต่อ', e: ['คุณรู้สึกว่ามีใครมองตามหลัง แต่ไม่มีอะไรเกิดขึ้น', { fame: 1 }] }] },
  vein: { when: h => !h.ore, title: 'สายแร่บนผา', text: 'น้ำป่ากัดหน้าผาจนเห็นแถบสีเข้มพาดยาว คุณรู้ว่ามันคืออะไร คนยุคนี้ยังไม่รู้',
    choices: [{ label: '⛏ ปักหมุดไว้ (ตั้งเมืองในระยะ 60 กม. จะได้แร่นี้)', e: (st, geo, h) => { const g = ORE[int(h, 0, ORE.length - 1)]; h.ore = { pos: h.pos, g }; return [`แร่${GOODS[g][0]} คุณจดตำแหน่งไว้ในแท็บเล็ต`, {}]; } }, { label: 'ขายข่าวให้พ่อค้า', e: ['พ่อค้าจีนจ่ายเงินทันทีโดยไม่ถามมาก', { money: 25 }] }] },
};
for (const [k, F] of Object.entries(FINDS)) EVENTS[k] = { auto: true, ...F };
ACTIONS.guard = { name: '🛡 จ้างคนคุ้มกัน', hint: `${TREK.hirePay} บาทได้ ${TREK.hire} คน ค่าจ้างเดือนละ ${TREK.wage} บาทต่อคน`, can: h => (h.guards || 0) >= guardCap(h) ? `คุมได้ไม่เกิน ${guardCap(h)} คน (ชื่อเสียงมากขึ้นคุมได้มากขึ้น)` : h.money < TREK.hirePay && `ต้องมีเงิน ${TREK.hirePay}`,
  run: h => ['นักเลงท่าน้ำรับเงินมัดจำแล้วคว้าดาบตามมา', { money: -TREK.hirePay, guard: Math.min(TREK.hire, guardCap(h) - (h.guards || 0)) }] };
// กลับบ้าน: ข้ามเวลาหลายปี หรือทายาทรับช่วง
export const goHome = (st, geo, h) => { h.pos = null; h.sail = false; h.bands = []; place(st, geo, h); };
// สิ้นเดือน: จ่ายค่าจ้างคนคุ้มกัน จ่ายไม่ไหวก็แยกย้าย
export function wages(h, day) { const g = h.guards || 0; if (!g) return; const w = Math.ceil(g * TREK.wage); if (h.money >= w) h.money -= w; else { h.guards = Math.floor(g / 2); return note(h, day, 'ไม่มีเงินจ่ายค่าจ้าง คนคุ้มกันครึ่งหนึ่งแยกย้ายไป'); } }
// สายแร่ที่ปักหมุดไว้กลายเป็นแหล่งแร่ของเมืองเรา เมื่อเมืองที่เพิ่งตั้งอยู่ในระยะ
export function claimOre(st, geo, h) { const s = geo.seats[h.prov]; if (!h.ore || km(h.ore.pos, [s.lon, s.lat]) > 60) return; const g = h.ore.g; if (s.res !== g) st.provinces[h.prov].mine = g; h.ore = null; return `⛏ สายแร่${GOODS[g][0]}ที่ปักหมุดไว้เป็นของเมืองเราแล้ว`; }

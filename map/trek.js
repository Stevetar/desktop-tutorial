// การเดินทางบนแผนที่จริงแบบ Mount & Blade: ตัวละครมีตำแหน่งของตัวเอง (h.pos) แตะตรงไหนก็เดินไปตามเวลาจริง มีกองโจรและคนเดินทางเดินอยู่บนแผนที่เดียวกัน
// h.pos/h.was = ตำแหน่งวันนี้/เมื่อวาน (หน้าจอวาดไล่ระหว่างสองจุด) · h.way = จุดที่เหลือของทาง · h.sail = อยู่บนเรือ · h.inTown = จังหวัดของเมืองที่ยืนอยู่ (หรือ null) · h.bands = กองที่เดินอยู่รอบตัว
// ทุกกองมีที่ไป: คาราวาน ทหารลาดตระเวน ชาวบ้าน พระธุดงค์ ขุนนาง เดินระหว่างเมืองจริง (b.way, b.to) โจรซุ่มในป่า ไล่กองที่อ่อนกว่า หนีกองที่แข็งกว่า ทหารไล่โจร
// h.seek = กองที่เรากำลังตามไปหา · h.ride = กองที่เราเดินไปด้วย {id, pay} · id เป็นเลข = กองใน h.bands, 'a12' = กองทัพ 12 ของ sim
// กติกาทั้งหมดเป็นสูตร ไม่มี AI ตัดสิน · ponytail: มีเฉพาะกองรอบตัวผู้เล่น (TREK.max กอง) ไม่ได้จำลองทั้งโลก
import { DEN, EVENTS, ACTIONS, KIT, TOWN, kitNeed, kitChoice, gearUp, lostKit, note, rnd, int, REST, ACTS } from './hero.js';
import { mul, airborne, SORTIE, fighters, flyerName } from './persona.js'; import { aweDay, witness, panic, feelAt } from './awe.js';
import { dist, landWay, seaWay, inRegion, RULES, armyMen, atWar, blast, walkAt, load, TERRAIN, ORE, GOODS } from './sim.js';
import { terrainAt, wallAt } from './terrain.js';
export const TREK = { dark: 1.25, speed: 30, free: 10, hear: 1200, food: .3, steps: 6, sail: 110, fare: 5, farePer: 100, // กม. ต่อวัน · เกิน free คนเริ่มช้า (สูตร load ใน sim.js ใช้ร่วมกับกองทัพ) · hear = ได้ยินข่าวศึกในรัศมีนี้ · food = ค่าเสบียงคนคุ้มกันต่อคนต่อเดือนที่อยู่บนทาง · ค่าเรือ 5 + 1 ต่อ 100 กม.
  town: 14, sight: 80, drone: 160, chase: 45, touch: 6, max: 16, local: 32, foes: 4, spawn: .22, near: 40, far: 110, wild: 22, life: 60, lost: 300,
  range: 200, prey: 35, fight: 4, news: 90, calm: 40, peace: 5, // town = ระยะที่นับว่าอยู่ในเมือง · calm = วันที่กองเดิมไม่กลับมายุ่ง · peace = วันพักหลังปะทะที่ยังไม่มีกองใหม่ไล่ · local = คนท้องถิ่น (นอกโควตา max) อยู่ในรัศมีนี้รอบตัวเรา ให้เห็นคนเดินตอนซูมใกล้ · wild = โจรไม่ตั้งซุ่มใกล้เมืองกว่านี้
  npc: true, fly: 400, regrow: 720, den: [8, 20], load: 20, loadFar: 300, loadMax: 2.5, hire: 5, hirePay: 10, wage: .2, guard0: 10, guardFame: 5, guardMax: 200, find: .3 };
export const BANDS = { // w = ความถี่ที่เจอ · speed = กม. ต่อวันตอนรีบ (เดินทางปกติ 80%)
  forest: { name: 'โจรป่า', icon: 'bandit', n: [3, 7], speed: 24, foe: true, w: 5 }, desert: { name: 'ทหารหนีทัพ', icon: 'bandit', n: [7, 14], speed: 22, foe: true, w: 2 }, rider: { name: 'โจรม้า', icon: 'rider', n: [3, 5], speed: 35, foe: true, w: 1 },
  trader: { name: 'กองคาราวาน', icon: 'trader', n: [6, 14], speed: 20, w: 5, meet: 'meetTrader' }, patrol: { name: 'กองลาดตระเวน', icon: 'patrol', n: [15, 40], speed: 32, w: 4, meet: 'meetPatrol' }, folk: { name: 'ชาวบ้านอพยพ', icon: 'folk', n: [4, 12], speed: 15, w: 2, meet: 'meetFolk' },
  monk: { name: 'พระธุดงค์', icon: 'monk', n: [1, 3], speed: 18, w: 1, meet: 'meetMonk' }, noble: { name: 'ขบวนขุนนาง', icon: 'noble', n: [12, 25], speed: 18, w: 1, meet: 'meetNoble' },
  farmer: { name: 'ชาวนาต้อนควาย', icon: 'farmer', n: [1, 4], speed: 7, w: 4, local: true, meet: 'meetLocal' }, peddler: { name: 'หาบเร่', icon: 'peddler', n: [1, 2], speed: 10, w: 3, local: true, meet: 'meetLocal' },
};
const P = a => ({ lon: a[0], lat: a[1] }), km = (a, b) => dist(P(a), P(b)), lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const guardCap = h => Math.min(TREK.guardMax, TREK.guard0 + Math.floor(h.fame / TREK.guardFame));
export const heroSpeed = h => TREK.speed * load(1 + (h.guards || 0), TREK.free) * mul(h, 'walk');
// ระยะที่เขามองเห็น (กม.): โดรนเห็นไกลสองเท่า · กลางคืน (night 0-1) เหลือครึ่งเดียว เว้นแต่มีโดรนหรือกล้องมองกลางคืน
export const eyeOf = (h, night = 0) => (h.kit?.includes('drone') ? TREK.drone : TREK.sight) * mul(h, 'sight') * (h.kit?.some(k => k === 'drone' || k === 'nvg') ? 1 : 1 - .5 * night);
// กองใหญ่กว่าขนาดเล็กสุดของพวกตัวเองเดินช้าลงด้วยสูตรเดียวกัน
export const bandSpeed = b => BANDS[b.k].speed * load(b.n, BANDS[b.k].n[0]);
export const townAt = (st, geo, pos) => { let best = null, bd = TREK.town; for (const t of st.settlements) if (t.seat) { const d = km(pos, [geo.seats[t.prov].lon, geo.seats[t.prov].lat]); if (d < bd) { bd = d; best = t.prov; } } return best; };
// เซฟเก่าและเกมใหม่: เริ่มยืนที่เมืองที่อาศัย
export function place(st, geo, h) { if (!h.pos) { const s = geo.seats[h.prov]; h.pos = h.was = [s.lon, s.lat]; h.way = null; } h.trod ??= [h.prov]; if (h.bv !== 3) { h.bv = 3; h.bands = []; for (let i = 0; i < TREK.max * 3; i++) spawn(st, geo, h, true); locals(st, geo, h); } h.inTown = townAt(st, geo, h.pos); return h; }
const port = (geo, pos, max) => { let best = -1, bd = max; geo.seats.forEach((s, i) => { const d = s.coast ? km(pos, [s.lon, s.lat]) : 1e9; if (d < bd) { bd = d; best = i; } }); return best; };
const len = way => { let d = 0; for (let i = 1; i < way.length; i++) d += km(way[i - 1], way[i]); return d; };
// สั่งเดิน: ทางบกก่อน ถ้าไปไม่ถึงและยืนอยู่เมืองท่า ลงเรือไปท่าที่ใกล้จุดหมาย
// buy = ยืนยันจ่ายค่าเรือ (ยังไม่ยืนยันคืน quote ให้หน้าจอถามก่อน)
export function goTo(st, geo, h, lon, lat, buy) {
  const no = reason => ({ ok: false, reason }); place(st, geo, h); if (h.dead) return no('ตระกูลสิ้นสุดแล้ว'); if (h.event) return no('ต้องตัดสินใจเรื่องตรงหน้าก่อน'); if (h.sail) return no('อยู่กลางทะเล รอให้ถึงท่าก่อน');
  if (!inRegion(lon, lat)) return no('ไกลเกินแผนที่ของยุคนี้'); h.seek = h.ride = null;
  if (wallAt(lon, lat)) return no('⛰ ภูเขาสูงชัน เดินขึ้นไปไม่ได้ ต้องอ้อมหรือหาช่องเขา'); const dry = geo.provAt(lon, lat) >= 0, way = dry && landWay(geo, P(h.pos), { lon, lat });
  if (way) { h.way = way.slice(1); h.sail = false; return { ok: true, km: Math.round(len(way)), days: Math.ceil(len(way) / heroSpeed(h)) }; }
  const from = h.inTown != null && geo.seats[h.inTown].coast ? h.inTown : -1, to = port(geo, [lon, lat], dry ? 400 : 150); if (to < 0) return no('ตรงนั้นเป็นทะเล แตะบนบกหรือเมืองท่า');
  if (from < 0) { const k = port(geo, h.pos, 1500); return no(`ทางบกไปไม่ถึง ต้องลงเรือที่เมืองท่า${k < 0 ? '' : ` ใกล้สุดคือ${geo.seats[k].name}`}`); }; if (from === to) return no('ตรงนั้นเป็นทะเล แตะบนบกหรือเมืองท่าปลายทาง');
  const sea = seaWay(geo, from, to); if (!sea) return no('ไม่มีเรือไปถึงที่นั่น');
  const d = len(sea), fare = TREK.fare + Math.round(d / TREK.farePer); if (h.money < fare) return no(`ค่าเรือ ${fare} บาท เงินไม่พอ`);
  if (!buy) return { ok: false, quote: true, to, fare, days: Math.ceil(d / TREK.sail) };
  h.money -= fare; h.way = sea.slice(1); h.sail = true; return { ok: true, sail: true, to, fare, km: Math.round(d), days: Math.ceil(d / TREK.sail) };
}
export const halt = h => { if (!h.sail) h.way = null; h.seek = h.ride = null; };
const walk = (h, left) => { while (left > 0 && h.way?.length) { const d = km(h.pos, h.way[0]); if (d <= left) { h.pos = h.way.shift(); left -= d; } else { h.pos = lerp(h.pos, h.way[0], left / d); left = 0; } } if (h.way && !h.way.length) { h.way = null; h.sail = false; } };
const pace = pos => 1 / (TERRAIN[terrainAt(...pos)]?.march || 1);
const ways = new WeakMap(); // geo -> ทางบกระหว่างเมืองที่เคยคิดแล้ว
const wayOf = (geo, a, b) => { let m = ways.get(geo); if (!m) ways.set(geo, m = new Map()); const k = a + '>' + b; if (!m.has(k)) m.set(k, landWay(geo, a, b) || null); return m.get(k); };
const cut = (way, f) => { let r = len(way) * f; for (let i = 1; i < way.length; i++) { const d = km(way[i - 1], way[i]); if (r <= d) return [lerp(way[i - 1], way[i], d ? r / d : 1), way.slice(i)]; r -= d; } return [way.at(-1), []]; };
const seatOf = (geo, i) => [geo.seats[i].lon, geo.seats[i].lat];
// เมืองปลายทางถัดไปของกอง: เมืองใกล้ ๆ ที่เดินถึงโดยไม่อ้อมเกินไป
function route(st, geo, h, from) {
  if (!geo.seats[from]) return null;
  const near = [...new Set(st.settlements.filter(t => t.seat).map(t => t.prov))].filter(i => i !== from && km(seatOf(geo, i), seatOf(geo, from)) < TREK.range && km(seatOf(geo, i), h.pos) < TREK.lost);
  for (let k = 0; k < 3 && near.length; k++) { const to = near[int(h, 0, near.length - 1)], way = wayOf(geo, from, to); if (way && len(way) < 2.5 * km(way[0], way.at(-1))) return { to, way }; } return null;
}
// ---------- ทุกกองมีที่มา: ออกจากเมือง จากซ่อง หรือจากสนามรบ แล้วกลับเข้าที่ ไม่มีกองไหนเกิดจากอากาศ ----------
const name = (geo, i) => geo.seats[i]?.name || 'หมู่บ้าน', spot = (geo, h, pos, min, max) => { for (let k = 0; k < 8; k++) { const a = rnd(h) * 6.28, d = (min + rnd(h) * (max - min)) / 111, p = [pos[0] + Math.cos(a) * d / Math.cos(pos[1] * Math.PI / 180), pos[1] + Math.sin(a) * d]; if (walkAt(geo, ...p)) return p; } return null; };
// ซ่องโจรของแต่ละเมือง: จุดเดิมเสมอ ในป่าหรือหุบเขา ห่างเมืองทุกเมืองเกิน TREK.wild · ที่ราบโล่งไม่มีซ่อง จึงไม่มีโจรป่า
const lairs = new WeakMap();
export function lairOf(geo, i) { let m = lairs.get(geo); if (!m) lairs.set(geo, m = new Map()); if (m.has(i)) return m.get(i); const s = geo.seats[i]; let best = null;
  for (let k = 0; k < 24 && !best; k++) { const a = k * 2.4 + i, d = (TREK.wild + 8 + k * 2) / 111, p = [s.lon + Math.cos(a) * d / Math.cos(s.lat * Math.PI / 180), s.lat + Math.sin(a) * d], t = terrainAt(...p); if (walkAt(geo, ...p) && (t === 'forest' || t === 'valley' || k > 15 && t !== 'plain') && !geo.seats.some(x => !x.filler && km(p, [x.lon, x.lat]) < TREK.wild)) best = p; }
  m.set(i, best); return best; }
// ซ่องที่ถูกปราบแล้วร้างไป TREK.regrow วัน · คนในซ่อง: จำนวนเดิมเสมอของซ่องนั้น
export const razed = (h, i, day) => day - (h.razed?.[i] ?? -1e9) < TREK.regrow;
export const denMen = i => TREK.den[0] + (i * 7) % (TREK.den[1] - TREK.den[0] + 1);
Object.assign(DEN, { lairOf, denMen, razed }); // hero.js campDen: the bandits that raid a camp come out of these same dens
// ซ่องที่เรารู้จัก (เคยเข้ามาในระยะมองเห็น) พร้อมตำแหน่ง สำหรับวาดและแตะ
export const dens = (st, geo, h) => (h.dens || []).map(i => ({ i, pos: lairOf(geo, i), n: denMen(i), razed: razed(h, i, st.day), near: geo.seats[i]?.name })).filter(d => d.pos);
// เดินไปบุกซ่อง: ถึงแล้วเปิดเหตุการณ์ raid
export function raid(st, geo, h, i) { const p = lairOf(geo, i); if (!p || razed(h, i, st.day)) return { ok: false, reason: 'ซ่องนี้ร้างแล้ว' }; const q = goTo(st, geo, h, p[0], p[1]); if (q.ok) h.raid = i; return q; }
// สินค้าที่คาราวานขน = ของขึ้นชื่อของเมืองต้นทาง · ซื้อแล้วหาบไปขายเมืองอื่น ยิ่งไกลและเมืองนั้นไม่มีของชนิดนี้ยิ่งได้ราคา
const cargoOf = (geo, i) => GOODS[geo.seats[i]?.res] ? geo.seats[i].res : 'rice', gname = g => `${GOODS[g][1]}${GOODS[g][0]}`;
export const loadPrice = (geo, h, at) => { const L = h.load, d = km(seatOf(geo, L.from), seatOf(geo, at)); return Math.round(L.paid * Math.min(TREK.loadMax, .9 + d / TREK.loadFar) * (cargoOf(geo, at) === L.good ? .7 : 1)); };
const trouble = (st, i) => { const p = st.provinces[i]; return p.siege ? 'ถูกล้อม' : p.owner && p.controller !== p.owner ? 'ถูกยึด' : null; };
// ต้นทางของกองแต่ละชนิด: { pos | at (เมือง), to, why, den (ที่ที่จะกลับไป) } หรือ null ถ้าแถวนี้ไม่มีเหตุให้มีกองชนิดนั้น
function source(st, geo, h, k) {
  const seats = [...new Set(st.settlements.filter(t => t.seat).map(t => t.prov))].filter(i => km(seatOf(geo, i), h.pos) < TREK.range), pick = l => l[int(h, 0, l.length - 1)]; if (!seats.length) return null;
  if (BANDS[k].foe && k !== 'desert') { const l = seats.map(i => [i, razed(h, i, st.day) ? null : lairOf(geo, i)]).filter(([, p]) => p && km(p, h.pos) > TREK.near && km(p, h.pos) < TREK.far * 1.5); if (!l.length) return null; const [i, p] = pick(l); return { pos: p, den: p, from: i, why: `ซ่องอยู่ในป่าใกล้${name(geo, i)}` }; }
  if (k === 'desert') { const since = st.day - TREK.life, l = [...(st.log || []).filter(e => e.t === 'shattered' && e.day >= since && seats.includes(e.prov)).map(e => e.prov), ...seats.filter(i => st.provinces[i].siege)]; if (!l.length) return null; const i = pick(l), p = spot(geo, h, seatOf(geo, i), TREK.wild, TREK.wild + 20); return p && { pos: p, from: i, den: seatOf(geo, i), why: `ทหารแตกทัพจากศึกที่${name(geo, i)}` }; }
  if (k === 'folk') { const l = seats.filter(i => trouble(st, i)); if (!l.length) return null; const at = pick(l), safe = seats.filter(i => !trouble(st, i) && wayOf(geo, at, i)).sort((a, b) => km(seatOf(geo, a), seatOf(geo, at)) - km(seatOf(geo, b), seatOf(geo, at)))[0]; return safe != null && { at, to: safe, why: `หนีภัยจาก${name(geo, at)}ที่${trouble(st, at)}` }; }
  if (k === 'trader') { const pop = i => st.settlements.find(t => t.seat && t.prov === i)?.pop || 1; let r = rnd(h) * seats.reduce((n, i) => n + pop(i), 0); const at = seats.find(i => (r -= pop(i)) < 0) ?? seats[0]; return { at, cargo: cargoOf(geo, at) }; }
  if (k === 'patrol') { const l = seats.filter(i => st.provinces[i].owner); if (!l.length) return null; const at = pick(l); return { at, by: st.provinces[at].owner, round: true, why: `ทหารประจำ${name(geo, at)} ออกตรวจทางแล้วกลับ` }; }
  if (k === 'noble') { const l = seats.filter(i => st.provinces[i].owner && st.countries[st.provinces[i].owner]?.capital != null); if (!l.length) return null; const at = pick(l), cap = st.countries[st.provinces[at].owner].capital;
    return at !== cap && wayOf(geo, at, cap) && km(seatOf(geo, at), seatOf(geo, cap)) < TREK.range * 2 ? { at, to: cap, why: `เจ้าเมือง${name(geo, at)}เข้าเฝ้าที่${name(geo, cap)}` } : { at, why: `ข้าหลวงจาก${name(geo, at)}ไปราชการ` }; }
  const at = pick(seats); return { at, wander: true, why: `ออกธุดงค์จากวัดใน${name(geo, at)}` };
}
// all = เติมโลกครั้งแรก: กองที่เดินทางอยู่กลางทางแล้ว ไม่ได้เพิ่งออกจากเมือง
function spawn(st, geo, h, all, calm) { // calm = รอบนี้ไม่มีโจร
  const foes = h.bands.filter(b => BANDS[b.k].foe).length, moving = h.way || h.seek, pool = Object.entries(BANDS).filter(([k, B]) => B.local ? false : B.foe ? !calm && foes < TREK.foes && (all || moving) : h.bands.filter(b => b.k === k).length < B.w); if (h.bands.filter(b => !BANDS[b.k].local).length >= TREK.max || !pool.length) return;
  let r = rnd(h) * pool.reduce((n, [, b]) => n + b.w, 0); const [k, B] = pool.find(([, b]) => (r -= b.w) < 0) || pool[0], src = source(st, geo, h, k); if (!src) return;
  const b = { id: h.bandId = (h.bandId || 0) + 1, k, n: Math.round(int(h, ...B.n) * (B.foe ? 1 + (h.guards || 0) / 20 : 1)), born: st.day, dir: rnd(h) * 6.28, why: src.why, from: src.from ?? src.at };
  if (src.pos) { b.pos = src.pos; b.den = src.den; if (!inRegion(...b.pos)) return; }
  else { const way = src.to != null && wayOf(geo, src.at, src.to), go = way ? { to: src.to, way } : route(st, geo, h, src.at); if (!go) return; b.to = go.to; [b.pos, b.way] = cut(go.way, all ? rnd(h) * .9 : 0); if (src.by) b.by = src.by; if (src.round) b.round = true; if (src.wander) b.wander = true; if (src.cargo) { b.cargo = src.cargo; b.why = `ขน${gname(b.cargo)}จาก${name(geo, src.at)}ไปขายที่${name(geo, b.to)}`; } }
  b.was = b.pos; h.bands.push(b);
}
// ถึงปลายทางแล้วทำอะไรต่อ: ทหารลาดตระเวนเดินกลับเมืองตัวเอง พระธุดงค์ไปต่อ ที่เหลือเข้าเมืองไป
function arrive(st, geo, h, b, day) {
  if (b.from == null || b.wander) { const go = route(st, geo, h, b.to); if (go) { b.to = go.to; b.way = go.way.slice(1); } else b.rest = day + 5; return; }
  const back = b.round && wayOf(geo, b.to, b.from); if (back) { b.round = false; b.to = b.from; b.way = back.slice(1); } else b.n = 0;
}
// คนท้องถิ่น: ชาวนา หาบเร่ ของหมู่บ้านหรือเมืองที่ใกล้ตัวเราที่สุด เดินอยู่รอบบ้านตัวเอง ที่ไหนไม่มีบ้านคนก็ไม่มีคนเดิน
const homeNear = (st, h) => { let best = null, bd = TREK.local * 1.5; for (const t of st.settlements) { const d = km([t.lon, t.lat], h.pos); if (d < bd) { bd = d; best = t; } } return best; };
function locals(st, geo, h) {
  if (!TREK.max || h.sail) return; const t = homeNear(st, h); if (!t) return; for (const [k, B] of Object.entries(BANDS)) if (B.local) while (h.bands.filter(b => b.k === k).length < B.w) { const pos = spot(geo, h, [t.lon, t.lat], 1, 8); if (!pos) return; h.bands.push({ id: h.bandId = (h.bandId || 0) + 1, k, n: int(h, ...B.n), pos, was: pos, born: st.day, dir: 0, den: [t.lon, t.lat], why: `ชาว${t.name || 'บ้านแถวนี้'}` }); }
}
// กองทัพจริงของ sim อยู่ตรงไหนระหว่างสองเมือง (ตำแหน่งเดียวกับที่หน้าจอวาด)
export function armyAt(st, geo, a) { const way = a.path && wayOf(geo, a.prov, a.path[0]), e = way && geo.adj[a.prov].find(x => x[0] === a.path[0]); return e ? cut(way, Math.min(1, a.km / e[1]))[0] : seatOf(geo, a.prov); }
export function target(st, geo, h, id) { if (typeof id !== 'string') return h.bands?.find(b => b.id === id); const a = st.armies.find(a => 'a' + a.id === id); return a && { id, army: a, k: 'army', n: armyMen(a), by: a.owner, pos: armyAt(st, geo, a), way: a.path?.length ? a.path : null, to: a.path?.at(-1) }; }
// ตามไปหากองนั้น: ทางคิดใหม่ทุกวันเพราะเขาก็เดินอยู่
export function seek(st, geo, h, id) {
  const no = reason => ({ ok: false, reason }); place(st, geo, h); if (h.dead) return no('ตระกูลสิ้นสุดแล้ว'); if (h.event) return no('ต้องตัดสินใจเรื่องตรงหน้าก่อน'); if (h.sail) return no('อยู่กลางทะเล รอให้ถึงท่าก่อน');
  const t = target(st, geo, h, id); if (!t) return no('ไม่เห็นกองนั้นแล้ว'); const way = landWay(geo, P(h.pos), P(t.pos)); if (!way) return no('ทางบกไปไม่ถึงกองนั้น');
  h.seek = id; h.ride = null; h.way = way.slice(1); return { ok: true, km: Math.round(len(way)), days: Math.max(1, Math.ceil(len(way) / heroSpeed(h))) };
}
const toward = (geo, b, to, d) => { const L = km(b.pos, to), p = L <= d ? [...to] : lerp(b.pos, to, d / L); if (!walkAt(geo, ...p) && walkAt(geo, ...b.pos)) return false; b.pos = p; return true; };
const away = (geo, b, from, d) => toward(geo, b, lerp(from, b.pos, 1 + 300 / Math.max(1, km(from, b.pos))), d);
// ตัวเอกเป็น NPC (TREK.npc): ผู้เล่นไม่สั่งเดินแล้ว เขาอยู่ประจำเมืองของตัวเอง ถ้ายังไม่มีก็เมืองที่อยู่ตอนนี้ อยู่นอกเมืองเมื่อไหร่ก็เดินกลับเอง
// ponytail: ทางบกไปไม่ถึง (ต้องลงเรือ) ก็ย้ายไปเลย ไม่จำลองการนั่งเรือกลับ
export function home(st, geo, h) {
  if (h.way || h.seek || h.ride || h.sail || h.raid) return; let to = h.town?.live ? [h.town.lon, h.town.lat] : null; if (to ? km(h.pos, to) < 3 : h.inTown != null) return;
  if (!to) { let bd = 1e9; for (const s of geo.seats) { const d = km(h.pos, [s.lon, s.lat]); if (d < bd) { bd = d; to = [s.lon, s.lat]; } } }
  if (!goTo(st, geo, h, to[0], to[1]).ok) { h.pos = h.was = to; h.inTown = townAt(st, geo, h.pos); }
}
// หนึ่งวัน: ทุกกองและตัวเราขยับพร้อมกันเป็นช่วงย่อย เจอกันเมื่อไหร่เวลาหยุดให้ตัดสินใจ คืนรายการข่าว (ถ้ามี)
export function trekDay(st, geo, h) {
  place(st, geo, h); const word = h.dead ? null : aweDay(st, geo, h); if (word) note(h, st.day, word); if (TREK.npc && !h.event) home(st, geo, h); if (h.dead || h.event) return; if (st.day % REST === 0 && st.day % RULES.monthDays) h.acts = Math.min(ACTS, h.acts + 1); const day = st.day, from = h.inTown, moving = !!(h.way || h.seek), say = []; if (moving && !h.sail) h.road = (h.road || 0) + 1; h.was = h.pos; for (const b of h.bands) b.was = b.pos;
  for (const b of h.bands) if (BANDS[b.k].foe && day - b.born >= TREK.life) { if (b.den) b.back = true; else b.n = 0; }
  h.bands = h.bands.filter(b => km(b.pos, h.pos) < (BANDS[b.k].local ? TREK.local * 2 : TREK.lost) && b.n > 0); if (h.sail) h.bands = []; locals(st, geo, h);
  if (!h.sail) for (let k = 0; k < 2; k++) if (rnd(h) < TREK.spawn) spawn(st, geo, h, false, k); // สองรอบต่อวัน: กองที่ถึงเมืองแล้วเข้าเมืองไป ต้องมีกองใหม่ออกมาแทนให้ทัน
  const peace = day < (h.peace || 0), mine = (h.sail ? TREK.sail : heroSpeed(h) * pace(h.pos)) / TREK.steps, power = might(h), S = TREK.steps, dread0 = h.inTown != null && feelAt(h, geo.seats[h.inTown]).fear >= 25; // คนแถวนั้นกลัวจนวิ่ง
  // ศึกของคนอื่นที่ครบเวลา: ใครแพ้หายไป
  for (const b of h.bands) if (b.fight && day >= b.fight.until) { const o = h.bands.find(x => x.id === b.fight.with); b.fight = null; if (!o || !BANDS[b.k].foe) continue; o.fight = null; const win = rnd(h) < b.n / (b.n + o.n * (o.k === 'patrol' ? 2 : .5)), [w, l] = win ? [b, o] : [o, b]; l.n = 0; w.n = Math.max(1, w.n - int(h, 0, 2)); if (km(b.pos, h.pos) < TREK.news) say.push(`⚔ ${BANDS[w.k].name}เอาชนะ${BANDS[l.k].name}ได้`); }
  h.bands = h.bands.filter(b => b.n > 0);
  if (h.seek) { const t = target(st, geo, h, h.seek); if (!t || km(t.pos, h.pos) > TREK.lost) { h.seek = h.way = null; say.push('👀 คลาดกันแล้ว ไม่เห็นกองนั้น'); } else h.way = landWay(geo, P(h.pos), P(t.pos))?.slice(1) || null; }
  for (const b of h.bands) { b.dir += (rnd(h) - .5) * 1.2; if (BANDS[b.k].local) { if (!b.way && day >= (b.rest || 0)) { const p = spot(geo, h, b.den || h.pos, 2, 14); if (p) b.way = [p]; } } else if (!BANDS[b.k].foe && !b.way && day >= (b.rest || 0)) arrive(st, geo, h, b, day); }
  for (let s = 0; s < S && !h.event; s++) { const late = s >= S / 2; h.hour = (s + .5) / S; // ครึ่งหลังของวันกติกา (18:00-06:00) คือกลางคืน: โจรเดินไกลและไล่ไกลกว่าตอนกลางวัน. h.hour = เรื่องเกิดตอนไหนของวัน หน้าจอเดินนาฬิกาไปถึงชั่วโมงนั้น
    if (h.seek && !h.sail) { const t = target(st, geo, h, h.seek); if (!t) { h.seek = h.way = null; } else if (km(t.pos, h.pos) > 25 || !toward(geo, h, t.pos, mine)) walk(h, mine); if (t && km(t.pos, h.pos) < TREK.touch) { meet(h, t, true); break; } }
    else if (h.way) walk(h, mine);
    if (h.sail) continue; const safe = townAt(st, geo, h.pos) != null, guarded = h.ride && (typeof h.ride.id === 'string' || h.bands.find(b => b.id === h.ride.id)?.k === 'patrol');
    for (const b of h.bands) {
      if (b.fight) continue; const B = BANDS[b.k], v = bandSpeed(b) * pace(b.pos) / S * (B.local && dread0 ? 3 : 1) * (B.foe ? late ? 4 / 3 : 2 / 3 : 1), d = km(b.pos, h.pos); b.hunt = false;
      if (!B.foe) { const foe = b.k === 'patrol' && nearest(h, b, TREK.chase, x => BANDS[x.k].foe && !x.fight); if (foe && !(h.ride?.id === b.id)) toward(geo, b, foe.pos, v); else if (b.way) { walk(b, v * .8); if (!b.way) b.rest = day + int(h, 1, 4); } if (foe && km(b.pos, foe.pos) < TREK.touch) clash(foe, b, day); continue; }
      const cop = nearest(h, b, TREK.prey, x => x.k === 'patrol'), scared = d < TREK.prey && power > 2 * b.n && !safe && h.seek !== b.id ? h : d < TREK.prey && h.seek === b.id && power > 1.3 * b.n ? h : null, run = cop || scared;
      const prey = nearest(h, b, TREK.prey, x => (x.k === 'trader' || x.k === 'folk') && !x.fight && x.n < b.n * 3); b.hunt = !run && !safe && !guarded && d < TREK.chase * (late ? 1.3 : .7) && !peace && day >= (b.calm || 0);
      if (run) { if (!away(geo, b, run.pos, v)) b.dir += 2; } else if (b.hunt) toward(geo, b, h.pos, v); else if (prey) { toward(geo, b, prey.pos, v); if (km(b.pos, prey.pos) < TREK.touch) clash(b, prey, day); }
      else if (b.den && (b.back || km(b.pos, b.den) > TREK.far)) { if (!toward(geo, b, b.den, v * .6)) b.dir += 2; if (b.back && km(b.pos, b.den) < TREK.touch) b.n = 0; } // หมดรอบออกหากิน: กลับซ่อง (ทหารหนีทัพ: กลับเข้าเมืองไปเป็นชาวบ้าน)
      else { const to = [b.pos[0] + Math.cos(b.dir), b.pos[1] + Math.sin(b.dir)]; if (!toward(geo, b, to, v * .4)) b.dir += 2; }
      if (b.hunt && km(b.pos, h.pos) < TREK.touch) { meet(h, b, false); break; }
    }
  }
  h.night = !!h.event && h.hour > .5; if (h.event) { h.peace = day + TREK.peace; h.inTown = townAt(st, geo, h.pos); return say.length ? say : undefined; }
  // เดินไปด้วยกัน: ตามเขาไปจนถึงเมือง แล้วรับค่าจ้าง
  if (h.ride) { const t = target(st, geo, h, h.ride.id); if (!t) { h.ride = null; say.push('กองที่เดินไปด้วยหายไปแล้ว'); } else { h.pos = t.pos; if (!t.way) { const pay = h.ride.pay || 0; h.money += pay; h.ride = null; say.push(note(h, day, `🤝 ถึงปลายทางพร้อม${t.army ? 'กองทัพ' : BANDS[t.k].name}แล้ว${pay ? ` ได้ค่าคุ้มกัน ${pay} บาท` : ''}`)); } } }
  h.inTown = h.sail ? null : townAt(st, geo, h.pos);
  if (!h.sail) for (const t of st.settlements) if (t.seat && km(seatOf(geo, t.prov), h.pos) < TREK.sight + TREK.wild + 60) { const p = lairOf(geo, t.prov); if (p && km(p, h.pos) < TREK.sight && !(h.dens ??= []).includes(t.prov)) { h.dens.push(t.prov); say.push(`👀 เห็นควันไฟของซ่องโจรในป่าใกล้${name(geo, t.prov)}`); } }
  if (h.raid != null && !h.way) { const i = h.raid, p = lairOf(geo, i); h.raid = null; if (p && km(p, h.pos) < TREK.touch * 2 && !razed(h, i, day)) { const b = { id: h.bandId = (h.bandId || 0) + 1, k: 'forest', n: denMen(i), pos: p, was: p, born: day, dir: 0, den: p, from: i, camp: true }; h.bands.push(b); h.foe = b.id; h.was = h.pos; h.event = 'raid'; return say.length ? say : undefined; } }
  if (h.load && h.inTown != null && h.inTown !== h.load.from && from !== h.inTown) { const m = loadPrice(geo, h, h.inTown), L = h.load; h.load = null; h.money += m; say.push(note(h, day, `💰 ขาย${gname(L.good)}จาก${name(geo, L.from)}ที่${name(geo, h.inTown)} ได้ ${m} บาท (${m >= L.paid ? 'กำไร' : 'ขาดทุน'} ${Math.abs(m - L.paid)})`)); }
  // เหยียบแผ่นดินใหม่ครั้งแรก: อาจเจอเรื่อง
  // ตัวเอกเป็น NPC (TREK.npc): ไม่มีเรื่องสุ่มข้างทางแล้ว เหลือแต่กองจริงบนแผนที่ที่มาเจอกัน
  const i = geo.provAt(...h.pos); if (moving && !h.sail && i >= 0 && !h.trod.includes(i)) { h.trod.push(i); if (h.inTown == null && rnd(h) < TREK.find && !TREK.npc) { const ids = Object.keys(FINDS).filter(k => k !== h.lastFind && (!FINDS[k].when || FINDS[k].when(h))); h.event = h.lastFind = ids[int(h, 0, ids.length - 1)]; h.was = h.pos; h.seek = h.ride = null; return say.length ? say : undefined; } }
  if (moving && !h.way) { const n = h.inTown != null && geo.seats[h.inTown].name; say.push(n ? `🚶 ถึง${n}แล้ว` : '🚶 ถึงที่หมายแล้ว'); }
  else
  if (from == null && h.inTown != null && moving) say.push(`🏘 ผ่าน${geo.seats[h.inTown].name || 'หมู่บ้าน'}`);
  return say.length ? say : undefined;
}
const nearest = (h, b, max, ok) => { let best = null, bd = max; for (const x of h.bands) if (x !== b && ok(x)) { const d = km(x.pos, b.pos); if (d < bd) { bd = d; best = x; } } return best; };
const clash = (foe, o, day) => { foe.fight = { with: o.id, until: day + TREK.fight }; o.fight = { with: foe.id, until: day + TREK.fight }; };
function meet(h, t, sought) { const B = BANDS[t.k]; h.foe = t.id; h.sought = sought; h.seek = null; h.way = sought ? null : h.way; h.was = h.pos; t.was = t.pos; h.event = t.army ? 'meetArmy' : t.fight ? 'rescue' : B.foe ? 'ambush' : B.meet; }
// ---------- การปะทะ ----------
const foe = h => h.bands?.find(b => b.id === h.foe), gone = h => { h.bands = (h.bands || []).filter(b => b.id !== h.foe); }, calm = (h, st) => { const b = foe(h); if (b) b.calm = (st?.day || 0) + TREK.calm; };
const ally = h => { const b = h.ride && h.bands?.find(b => b.id === h.ride.id); return b ? b.n * (b.k === 'trader' ? .3 : 1) : 0; };
export const might = h => 1 + ally(h) + (h.guards || 0) + (h.hp ?? 100) / 100 + (kitNeed(gearUp(h), 'drone') ? 0 : 1.5) + h.kit.length / 4 + (airborne(h)?.[0] || 0);
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
// กลางคืนโจรได้เปรียบ TREK.dark เท่า กลางวันเราได้เปรียบเท่ากัน มีโดรนหรือกล้องมองกลางคืนก็ไม่เสียเปรียบ
const darkK = h => !BANDS[foe(h)?.k]?.foe || foe(h).camp || h.event !== 'ambush' ? 1 : h.night ? h.kit?.some(k => k === 'drone' || k === 'nvg') ? 1 : TREK.dark : 1 / TREK.dark;
export const fightOdds = h => { const n = (foe(h)?.n || 1) * darkK(h), m = might(h); return cl(m ** 1.5 / (m ** 1.5 + n ** 1.5) + (h.edge || 0), .05, .95); };
export const fleeOdds = h => { const b = foe(h); return b ? cl(.5 + (heroSpeed(h) - bandSpeed(b)) / 30 - (h.guards || 0) / 200 + (h.edge || 0), .1, .9) : 1; };
const nearFoe = h => h.bands ? nearest(h, { pos: h.pos }, 150, b => BANDS[b.k].foe && !b.fight) : null;
const duel = h => { const a = foe(h), b = a?.fight && h.bands.find(x => x.id === a.fight.with); return a && b ? BANDS[a.k].foe ? [a, b] : [b, a] : []; };
const helpOdds = h => { const [f, v] = duel(h); if (!f || !v) return 1; const m = might(h) + v.n * (v.k === 'patrol' ? 1 : .4); return cl(m ** 1.5 / (m ** 1.5 + f.n ** 1.5), .05, .95); };
const compass = (a, b) => ['ตะวันออก', 'ตะวันออกเฉียงเหนือ', 'เหนือ', 'ตะวันตกเฉียงเหนือ', 'ตะวันตก', 'ตะวันตกเฉียงใต้', 'ใต้', 'ตะวันออกเฉียงใต้'][Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4) + 8) % 8];
// ข่าวเดินทางได้ไกลเท่าคนเดินทาง: ศึกที่ทั้งสองฝ่ายมีแผ่นดินในรัศมี hear เท่านั้น
export function newsOf(st, geo, h, id) {
  const near = new Set(st.provinces.filter((p, i) => p.owner && km(seatOf(geo, i), h.pos) < TREK.hear).map(p => p.owner)), name = x => st.countries[x]?.name || x, wars = (st.wars || []).filter(w => near.has(w[0]) && near.has(w[1]));
  const own = wars.filter(w => w.includes(id)).map(w => name(w[0] === id ? w[1] : w[0])), rest = wars.filter(w => !w.includes(id)).slice(-2).map(w => `${name(w[0])}รบกับ${name(w[1])}`), f = nearFoe(h);
  return [own.length ? `${name(id)}กำลังรบกับ${own.join(' และ')}` : !rest.length && 'แถวนี้ยังสงบ ไม่มีศึก', rest.length && `ได้ยินว่า${rest.join(' และ')}`, f && `ระวัง${BANDS[f.k].name} ${f.n} คนทาง${compass(h.pos, f.pos)} ราว ${Math.round(km(h.pos, f.pos))} กม.`].filter(Boolean).join(' ');
}
const ownArmy = (h, st) => { const a = st?.armies?.find(a => 'a' + a.id === h.foe); return !a || !st.player || a.owner !== st.player ? 'ไม่ใช่กองทัพของเรา' : armyMen(a) < 100 && 'ทหารเหลือน้อยเกินไป'; };
// ปราบซ่องได้: ซ่องร้าง TREK.regrow วัน โจรของซ่องนั้นที่ยังอยู่ข้างนอกหายไป
function raze(st, h, b, n) { (h.razed ??= {})[b.from] = st.day; h.bands = h.bands.filter(x => !(x.den && x.from === b.from && BANDS[x.k].foe)); return { money: n * int(h, 5, 8), fame: Math.ceil(n / 2), folk: int(h, 2, 5), guard: -int(h, 0, Math.min(n, Math.floor((h.guards || 0) * .3))), hp: -int(h, 0, 15) }; }
// ชุดเกราะหรือฝูงโดรนบินไปถล่ม: ซ่องโจร (den) หรือทัพที่กำลังรบกับเรา (army) ห่างจากตัวเอกไม่เกิน TREK.fly กม. ไปกลับวันเดียว ใช้แบตเท่ารบ SORTIE วัน
export const sortieNo = (st, h, pos) => !fighters(h).length ? 'ไม่มีของที่บินรบได้' : !h.pos ? 'ยังออกบินไม่ได้' : !airborne(h, SORTIE) ? `แบตไม่พอ (เหลือ ${h.charge}%)` : km(h.pos, pos) > TREK.fly ? `ไกลเกินไป (${Math.round(km(h.pos, pos))} กม. บินได้ ${TREK.fly} กม.)` : null;
export function sortie(st, geo, h, { den, army }) {
  const a = st.armies.find(x => x.id === army), pos = den != null ? lairOf(geo, den) : a && [geo.seats[a.prov].lon, geo.seats[a.prov].lat], who = flyerName(h); if (!pos || den != null && razed(h, den, st.day)) return { ok: false, reason: 'ไม่พบเป้าหมายแล้ว' };
  if (a && !atWar(st, st.player, a.owner)) return { ok: false, reason: 'ไม่ได้รบกับฝ่ายนั้น' }; const no = sortieNo(st, h, pos); if (no) return { ok: false, reason: no };
  const [n, cost] = airborne(h, SORTIE), near = geo.seats[den ?? a.prov].name; h.charge -= cost;
  if (a) { const left = armyMen(a), fled = panic(h, a), dead = blast(st, a, n); witness(h, geo, st.day, a.prov, fighters(h)[0], 'strike', { n: dead, foe: st.countries[a.owner]?.name || a.owner }); h.kills = (h.kills || 0) + dead; return { ok: true, pos, text: note(h, st.day, `${who}บินไปถล่มทัพ${st.countries[a.owner]?.name || a.owner}ใกล้${near} ข้าศึกล้ม ${dead} จาก ${left} นาย${fled ? ` ตกใจทิ้งทัพหนีอีก ${fled} นาย` : ''}${st.armies.includes(a) ? ` ขวัญเหลือ ${Math.round(a.morale * 100)}%` : ' แตกทั้งทัพ'} (แบต -${cost}%)`) }; }
  const m = denMen(den), e = raze(st, h, { from: den }, m); h.kills = (h.kills || 0) + m; witness(h, geo, st.day, den, fighters(h)[0], 'den', { n: m }); h.money += e.money; h.fame += e.fame; return { ok: true, pos, text: note(h, st.day, `${who}บินไปปราบซ่องโจรใกล้${near} โจร ${m} คนแตกหมด แถบนี้จะสงบราวสองปี (เงิน +${e.money} ชื่อเสียง +${e.fame} แบต -${cost}%)`) }; }
const toll = h => Math.min(h.money, 5 + (foe(h)?.n || 0) * 2);
// แพ้: เสียเงินครึ่งหนึ่ง คนคุ้มกันล้มหาย บาดเจ็บ แล้วมีคนหามไปส่งเมืองที่ใกล้ที่สุด (ไม่ตายคาสนาม)
function beaten(st, geo, h) {
  const e = { money: -Math.ceil(h.money / 2), guard: -Math.ceil((h.guards || 0) * .6), hp: -Math.max(0, Math.min(35, (h.hp ?? 100) - 25)) }; h.way = null;
  if (geo) { h.ride = null; let best = null, bd = 1e9; for (const t of st.settlements) if (t.seat) { const s = geo.seats[t.prov], d = km(h.pos, [s.lon, s.lat]); if (d < bd && landWay(geo, P(h.pos), s)) { bd = d; best = s; } } if (best) { h.pos = h.was = [best.lon, best.lat]; h.inTown = townAt(st, geo, h.pos); } }
  return e;
}
Object.assign(EVENTS, {
  ambush: { auto: true, title: 'ปะทะโจร', text: h => { const b = foe(h); return b ? `${h.night ? 'กลางดึก ' : ''}${h.sought ? `คุณตาม${BANDS[b.k].name} ${b.n} คนทันแล้ว พวกมันหันมาจับดาบ` : `${BANDS[b.k].name} ${b.n} คนตามมาทัน หัวหน้าชี้ดาบมาที่ห่อของบนหลังคุณ`} ฝ่ายเรามี${h.guards ? `คนคุ้มกัน ${h.guards} คนกับ` : ''}ตัวคุณ` : 'เงาคนวูบผ่านพุ่มไม้แล้วหายไป'; },
    choices: [
      { label: '⚔ สู้', tip: h => fightOdds(h), e: (st, geo, h) => { const b = foe(h), n = b?.n || 1, win = rnd(h) < fightOdds(h);
        if (!win) { calm(h, st); return ['สู้ไม่ไหว คุณล้มลงกลางวงดาบ ฟื้นขึ้นมาในเมืองที่ใกล้ที่สุด ของหายไปครึ่งหนึ่ง', beaten(st, geo, h)]; }
        gone(h); return [`โจรแตกหนีเข้าป่า ทิ้งของที่ปล้นมาไว้${n > 6 ? ' ชาวบ้านที่ถูกจับมาขอตามคุณไป' : ''}`, { money: n * int(h, 2, 4), fame: Math.ceil(n / 3), guard: -int(h, 0, Math.floor((h.guards || 0) * .25)), hp: -int(h, 0, 10), ...(n > 6 ? { folk: int(h, 1, 3) } : {}) }]; } },
      { label: '🏃 หนี', tip: h => fleeOdds(h), e: (st, geo, h) => { const ok = rnd(h) < fleeOdds(h); calm(h, st); return ok ? ['คุณมุดดงหนามออกมาได้ เสียงฝีเท้าค่อย ๆ ห่างไป', {}] : ['หนีไม่พ้น โดนฟันที่หลังและทิ้งถุงเงินไว้', { money: -Math.ceil(h.money * .3), hp: -20, guard: -Math.ceil((h.guards || 0) * .2) }]; } },
      { label: '💰 จ่ายค่าผ่านทาง', need: h => h.money < 5 && 'ไม่มีเงินจะให้', e: (st, geo, h) => { const m = toll(h); calm(h, st); return ['หัวหน้าโจรนับเงินแล้วหลีกทางให้', { money: -m }]; } },
      { ...kitChoice('drone', 'ปล่อยโดรนบินส่องไฟใส่', .85, ['พวกมันทิ้งดาบวิ่งหนี ร้องว่าผีกระสือ เรื่องเล่ากันไปทั่ว', { fame: 3 }], ['มีคนใจกล้าขว้างหินใส่โดรน แล้วฟันคุณเข้าที่แขนก่อนถอยไป', { hp: -20 }]), run: (st, geo, h) => { h.charge -= KIT.use; gone(h); } }] },
  meetTrader: { auto: true, title: 'กองคาราวาน', text: h => { const b = foe(h); return `พ่อค้าต่างกับเกวียน ${b?.n || 6} เล่มหยุดพักใต้ต้นไทร ${b?.cargo ? `${b.why} ` : ''}เขาชวนแบ่งน้ำและคุยเรื่องราคาของในเมืองข้างหน้า${h.load ? ` คุณยังหาบ${gname(h.load.good)}อยู่` : ''}`; },
    choices: [
      { label: `ซื้อสินค้าของเขาหนึ่งหาบ ${TREK.load} บาท ไปขายเมืองอื่น`, need: h => h.money < TREK.load ? `ต้องมีเงิน ${TREK.load}` : h.load ? 'หาบของเดิมยังไม่ได้ขาย' : !foe(h)?.cargo && 'กองนี้ไม่มีของขาย',
        e: (st, geo, h) => { const b = foe(h); calm(h, st); h.load = { good: b.cargo, from: b.from, paid: TREK.load }; return [`ได้${gname(b.cargo)}ของ${name(geo, b.from)}มาหนึ่งหาบ เดินเข้าเมืองอื่นเมื่อไหร่ก็ขายได้ทันที ยิ่งไกลยิ่งได้ราคา เมืองที่มีของชนิดนี้อยู่แล้วให้ราคาต่ำ`, { money: -TREK.load }]; } },
      { label: 'ซื้อข้าวตุน 30 บาท', need: h => h.money < 30 ? 'ต้องมีเงิน 30' : foe(h)?.cargo && GOODS[foe(h).cargo][2] !== 'food' && 'กองนี้ไม่ได้ขนของกิน', e: (st, geo, h) => { calm(h, st); return ['ได้ข้าวถูกกว่าในตลาด', { money: -30, rice: 1 }]; } },
      { label: 'รับจ้างคุ้มกันไปถึงปลายทาง', need: h => !foe(h)?.way && 'เขาเพิ่งถึงที่หมายแล้ว', e: (st, geo, h) => { const b = foe(h), pay = b.n + Math.min(20, h.guards || 0); h.ride = { id: b.id, pay }; h.way = null; return [`ตกลงกันที่ ${pay} บาทเมื่อถึง${geo.seats[b.to].name} คุณเดินไปกับขบวน`, {}]; } },
      { label: 'ปล้นกองคาราวาน', harsh: true, tip: h => fightOdds(h), e: (st, geo, h) => { const n = foe(h)?.n || 6, win = rnd(h) < fightOdds(h); if (!win) { calm(h, st); return ['คนคุมเกวียนมีปืน คุณถูกตีจนสลบ', { ...beaten(st, geo, h), fame: -10 }]; } const g = foe(h)?.cargo, rich = g && GOODS[g][2] !== 'food' ? 8 : 4; gone(h); return [`ได้${g ? gname(g) : 'ของ'}เต็มเกวียน ขายทอดตลาดได้เงินมา แต่ข่าวไปถึงเมืองก่อนคุณ`, { money: n * rich, fame: -15 }]; } },
      { label: 'โบกมือแล้วเดินต่อ', e: (st, geo, h) => { calm(h, st); return ['ต่างคนต่างไป', {}]; } }] },
  raid: { auto: true, title: 'บุกซ่องโจร', text: h => { const b = foe(h); return `ซ่องโจรซ่อนอยู่หลังดงไผ่ มีเพิงราวสิบหลังกับคอกม้า นับคนได้ราว ${b?.n || 10} คน ยามบนต้นไม้ยังไม่เห็นคุณ ฝ่ายเรามี${h.guards ? `คนคุ้มกัน ${h.guards} คนกับ` : ''}ตัวคุณ`; },
    choices: [
      { label: '⚔ บุกเข้าตีตอนเช้ามืด', tip: h => fightOdds(h), e: (st, geo, h) => { const b = foe(h), n = b?.n || 10, win = rnd(h) < fightOdds(h); if (!win) { gone(h); return ['ยามตีเกราะเคาะไม้ทัน โจรกรูออกมาทั้งซ่อง คุณล้มลงกลางวงดาบ ฟื้นขึ้นมาในเมืองที่ใกล้ที่สุด', beaten(st, geo, h)]; } return [`ซ่องแตก เพิงถูกเผาราบ โจรที่ออกหากินอยู่รู้ข่าวก็แตกกระเจิง ได้ของที่ปล้นสะสมไว้และปล่อยเชลย ชาว${name(geo, b.from)}เล่าเรื่องนี้ไปทั่ว`, raze(st, h, b, n)]; } },
      { label: '🔥 ลอบวางเพลิงแล้วดักทางหนี', tip: h => cl(fightOdds(h) + .15, .05, .9), e: (st, geo, h) => { const b = foe(h), n = b?.n || 10; if (rnd(h) < cl(fightOdds(h) + .15, .05, .9)) { const e = raze(st, h, b, n); return ['ไฟลามทั้งซ่องในคืนลมแรง โจรหนีกระเจิงทิ้งทุกอย่าง แต่ของที่สะสมไว้ไหม้ไปครึ่งหนึ่ง', { ...e, money: Math.round(e.money / 2) }]; } gone(h); return ['ลมเปลี่ยนทิศ ไฟไม่ติด ยามเห็นคุณเสียก่อน ต้องถอยออกมาพร้อมแผล', { hp: -15, guard: -Math.ceil((h.guards || 0) * .1) }]; } },
      { label: 'ถอยออกมาเงียบ ๆ', e: (st, geo, h) => { gone(h); return ['คุณจำทางเข้าออกไว้ แล้วถอยกลับออกมา', {}]; } }] },
  meetFolk: { auto: true, title: 'ชาวบ้านอพยพ', text: h => `ชาวบ้าน ${foe(h)?.n || 5} ครัวหอบลูกจูงควายหนีเกณฑ์และโจรมา เด็กคนหนึ่งตัวร้อนจัด`,
    choices: [
      { label: 'แบ่งเสบียง 10 บาทและรับเข้าพวก', need: h => h.money < 10 && 'ต้องมีเงิน 10', e: (st, geo, h) => { const n = foe(h)?.n || 5; gone(h); return ['พวกเขาตกลงจะตามคุณไปตั้งถิ่นฐานใหม่', { money: -10, folk: n, fame: 2 }]; } },
      { ...kitChoice('med', 'รักษาเด็กด้วยชุดแพทย์', .9, ['ไข้ลดในคืนเดียว ทั้งกลุ่มขอตามคุณไปทุกที่', { folk: 8, fame: 5 }], ['เด็กไม่รอด แต่พวกเขาขอบคุณที่พยายาม', { fame: 1 }]), run: (st, geo, h) => { h.charge -= KIT.use; gone(h); } },
      { label: 'ชี้ทางไปเมืองใกล้สุดแล้วแยกกัน', e: (st, geo, h) => { calm(h, st); return ['พวกเขายกมือไหว้แล้วเดินต่อ', {}]; } }] },
  meetPatrol: { auto: true, title: 'กองลาดตระเวน', text: h => `ทหาร ${foe(h)?.n || 20} นายถือหอกตั้งแถวข้างทาง นายกองมองชุดของคุณอย่างไม่ไว้ใจ`,
    choices: [
      { label: 'บอกที่ซุ่มของโจร', need: h => !nearFoe(h) && 'ยังไม่เห็นโจรแถวนี้', e: (st, geo, h) => { const x = nearFoe(h), b = foe(h); if (x && b) { x.pos = x.was = lerp(x.pos, b.pos, .9); clash(x, b, st.day); } return ['นายกองพาทหารบุกไปทันที แล้วแบ่งเงินรางวัลนำจับให้คุณ', { money: 8, fame: 2 }]; } },
      { label: 'ขอเดินทางไปด้วย (โจรไม่กล้าเข้าใกล้)', need: h => !foe(h)?.way && 'เขาหยุดพักอยู่', e: (st, geo, h) => { const b = foe(h); h.ride = { id: b.id }; h.way = null; return [`นายกองพยักหน้าให้เดินท้ายแถวไปจนถึง${geo.seats[b.to].name}`, {}]; } },
      { label: 'ถามทางและข่าวบ้านเมือง', e: (st, geo, h) => [newsOf(st, geo, h, foe(h)?.by), {}] },
      { label: 'โจมตีทหาร', harsh: true, tip: h => fightOdds(h), e: (st, geo, h) => { const b = foe(h), n = b?.n || 20, own = b?.by === 'ayutthaya' ? { rel: { narai: -20, phet: -10 } } : {}, win = rnd(h) < fightOdds(h); if (!win) return ['ทหารรุมจับคุณมัดมือ ริบเงิน แล้วโยนไว้หน้าประตูเมือง', { ...beaten(st, geo, h), fame: -5, ...own }]; gone(h); return ['ทหารแตกทัพ คุณได้อาวุธและเงินเดือนของทั้งกอง และได้ค่าหัวติดตัวด้วย', { money: n * 2, fame: -15, guard: -int(h, 0, Math.floor((h.guards || 0) * .4)), ...own }]; } }] },
  meetLocal: { auto: true, title: 'คนแถวนี้', text: h => foe(h)?.k === 'peddler' ? 'หาบเร่วางหาบลง เช็ดเหงื่อแล้วเปิดกระจาดให้ดู มีข้าวเหนียว ปลาแห้ง และข่าวจากทุกตลาด' : 'ชาวนาหยุดควายแล้วยกมือไหว้ เขามองรองเท้าของคุณไม่วางตา',
    choices: [
      { label: 'ซื้อของกิน 2 บาท', need: h => h.money < 2 && 'ต้องมีเงิน 2', e: ['อิ่มท้องและมีแรงขึ้น', { money: -2, hp: 8 }] },
      { label: 'ถามว่าแถวนี้มีอะไร', e: (st, geo, h) => { const f = nearFoe(h), t = h.bands.filter(b => b.k === 'trader' && !b.fight).sort((a, b) => km(a.pos, h.pos) - km(b.pos, h.pos))[0]; return [f ? `เขากระซิบว่าเห็น${BANDS[f.k].name} ${f.n} คนทาง${compass(h.pos, f.pos)} ราว ${Math.round(km(h.pos, f.pos))} กม.` : t ? `เขาว่ามีคาราวานอยู่ทาง${compass(h.pos, t.pos)}` : 'เขาว่าช่วงนี้เงียบดี', {}]; } },
      { label: 'ชวนไปอยู่ด้วยกัน', tip: h => cl(.15 + h.fame / 200, .15, .7), e: (st, geo, h) => { const ok = rnd(h) < cl(.15 + h.fame / 200, .15, .7), n = foe(h)?.n || 1; if (ok) gone(h); return ok ? ['เขาตกลงจะพาครอบครัวตามคุณไป', { folk: n }] : ['เขาหัวเราะแล้วส่ายหน้า ที่นาอยู่นี่ บ้านก็อยู่นี่', {}]; } },
      { label: 'ลาไปต่อ', e: ['เขาโบกมือให้', {}] }] },
  meetMonk: { auto: true, title: 'พระธุดงค์', text: 'พระรูปหนึ่งปักกลดใต้ต้นตะเคียน ท่านมองคุณนิ่งแล้วพูดว่า โยมมาไกลกว่าใครที่อาตมาเคยพบ',
    choices: [
      { label: 'ถวายอาหารและฟังธรรม 5 บาท', need: h => h.money < 5 && 'ต้องมีเงิน 5', e: ['ใจสงบลง แผลที่เคยเจ็บเบาลงด้วย', { money: -5, hp: 15, rel: { monk: 3 } }] },
      { label: 'ถามเรื่องข้างหน้า', e: (st, geo, h) => { const f = nearFoe(h); return [f ? `ท่านเตือนว่ามี${BANDS[f.k].name} ${f.n} คนอยู่ทาง${compass(h.pos, f.pos)} ราว ${Math.round(km(h.pos, f.pos))} กม.` : 'ท่านว่าทางข้างหน้าเงียบดี เดินไปเถิด', {}]; } },
      { label: 'ไหว้ลา', e: ['ท่านให้พรสั้น ๆ', {}] }] },
  meetNoble: { auto: true, title: 'ขบวนขุนนาง', text: h => `ช้างผูกเครื่องเดินนำบ่าว ${foe(h)?.n || 15} คน ขุนนางบนกูบโบกพัดให้คุณเข้าไปใกล้`,
    choices: [
      { label: 'มอบของกำนัล 10 บาท', need: h => h.money < 10 && 'ต้องมีเงิน 10', e: (st, geo, h) => { const k = rnd(h) < .5 ? 'phet' : 'lek'; return ['เขารับของแล้วถามชื่อคุณไว้ ข่าวไปถึงผู้ใหญ่ในกรุง', { money: -10, rel: { [k]: 5 } }]; } },
      { ...kitChoice('tablet', 'โชว์ภาพเคลื่อนไหวในแท็บเล็ต', .8, ['ขุนนางหัวเราะลั่น โยนถุงเงินให้และเล่าต่อไปทั้งกรุง', { money: 20, fame: 5 }], ['เขาหน้าซีด สั่งบ่าวไล่คุณออกไปเพราะคิดว่าเป็นคุณไสย', { fame: -2 }]) },
      { label: 'ปล้นขบวน', harsh: true, tip: h => fightOdds(h), e: (st, geo, h) => { const n = foe(h)?.n || 15, win = rnd(h) < fightOdds(h); if (!win) return ['ช้างหันมาเหยียบแนวของคุณแตก', { ...beaten(st, geo, h), fame: -10, rel: { phet: -10, lek: -10 } }]; gone(h); return ['ได้หีบเงินและผ้าไหม แต่ทั้งกรุงรู้ชื่อคุณแล้ว', { money: n * 6, fame: -20, rel: { phet: -15, lek: -15, narai: -10 } }]; } },
      { label: 'หลีกทางให้', e: ['ขบวนผ่านไปช้า ๆ', {}] }] },
  rescue: { auto: true, title: 'กำลังสู้กันอยู่', text: h => { const [f, v] = duel(h); return f && v ? `${BANDS[f.k].name} ${f.n} คนล้อม${BANDS[v.k].name} ${v.n} คนอยู่ ดาบยังไม่ทันแห้ง ทั้งสองฝ่ายหันมามองคุณ` : 'ฝุ่นยังไม่จาง แต่การสู้จบลงแล้ว'; },
    choices: [
      { label: '⚔ ช่วยฝ่ายที่ถูกปล้น', tip: h => helpOdds(h), e: (st, geo, h) => { const [f, v] = duel(h); if (!f || !v) return ['มาไม่ทัน เรื่องจบไปแล้ว', {}]; const win = rnd(h) < helpOdds(h); if (!win) { v.n = 0; f.fight = null; f.calm = st.day + TREK.calm; return ['สู้ไม่ไหว ทั้งคุณและเขาแตกกระเจิง', beaten(st, geo, h)]; }
        f.n = 0; v.fight = null; h.bands = h.bands.filter(b => b.n > 0); return ['โจรแตกหนี คนที่รอดเข้ามาจับมือคุณทั้งน้ำตา', { money: v.k === 'trader' ? v.n * 2 : 5, fame: 5, hp: -int(h, 0, 10), ...(v.k === 'folk' ? { folk: Math.ceil(v.n / 2) } : {}) }]; } },
      { label: 'ร่วมวงกับโจร', harsh: true, e: (st, geo, h) => { const [f, v] = duel(h); if (!f || !v) return ['มาไม่ทัน เรื่องจบไปแล้ว', {}]; v.n = 0; f.fight = null; f.calm = st.day + TREK.calm; h.bands = h.bands.filter(b => b.n > 0); return ['โจรแบ่งของให้คุณหนึ่งส่วน ไม่มีใครเหลือพอจะร้องเรียน', { money: v.n * 2, fame: -10 }]; } },
      { label: 'เดินอ้อมไป', e: ['เสียงดาบค่อย ๆ เบาลงข้างหลัง', {}] }] },
  meetArmy: { auto: true, title: 'ค่ายกองทัพ', text: h => 'ธงปลิวเหนือกระโจมนับร้อย ยามไขว้หอกกั้นแล้วถามว่ามาธุระอะไร',
    choices: [
      { label: 'ขายเสบียงให้กองทัพ (ข้าว 1 ได้ 45 บาท)', need: h => (h.rice || 0) < 1 && 'ไม่มีข้าวจะขาย', e: ['นายกองพลาธิการจ่ายเงินสดทันที', { rice: -1, money: 45, fame: 1 }] },
      { label: 'ถามข่าวศึก', e: (st, geo, h) => [newsOf(st, geo, h, st.armies.find(a => 'a' + a.id === h.foe)?.owner), {}] },
      { label: 'เดินทัพไปด้วย', e: (st, geo, h) => { const a = st.armies.find(a => 'a' + a.id === h.foe); if (!a?.path?.length) return ['กองทัพตั้งค่ายอยู่ ยังไม่มีคำสั่งให้เดิน', {}]; h.ride = { id: h.foe }; h.way = null; return [`คุณเดินท้ายขบวนไปทาง${geo.seats[a.path.at(-1)].name}`, {}]; } },
      { label: 'ขอทหารมาคุ้มกัน 20 นาย (เฉพาะทัพของเรา)', need: (h, st) => ownArmy(h, st), e: (st, geo, h) => { const a = st.armies.find(a => 'a' + a.id === h.foe), k = Object.keys(a.units).sort((x, y) => a.units[y] - a.units[x])[0], n = Math.min(20, a.units[k], Math.max(0, guardCap(h) - (h.guards || 0))); a.units[k] -= n; return n ? ['ทหารก้าวออกจากแถวมายืนข้างคุณ', { guard: n }] : ['คุณคุมคนเพิ่มไม่ไหวแล้ว', {}]; } },
      { label: 'ลากลับ', e: ['ยามเปิดทางให้', {}] }] },
});
// ---------- เรื่องที่เจอเมื่อเหยียบแผ่นดินใหม่ ----------
const lostOne = h => lostKit(h)[0];
export const FINDS = {
  wreck: { when: h => lostKit(h) || h.charge < 60, title: 'ซากจากฟ้า', text: 'กลางป่ามีเศษโลหะขาวฝังดิน ชาวบ้านไม่กล้าเข้าใกล้ แต่คุณรู้จักโลโก้บนนั้น มันมาจากยุคเดียวกับคุณ',
    choices: [{ label: 'รื้อเอาอะไหล่และแบต', e: (st, geo, h) => { const k = lostOne(h); if (k) { h.kit.push(k); return [`ชิ้นส่วนยังใช้ได้ ${KIT.items[k]}กลับมาทำงานอีกครั้ง`, { charge: 20 }]; } return ['ได้เซลล์พลังงานที่ยังมีไฟ', { charge: 50 }]; } }, { label: 'กลบทิ้งไม่ให้ใครพบ', e: ['คุณกลบมันอย่างเงียบ ๆ', { fame: 1 }] }] },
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
ACTIONS.guard = { name: '🛡 จ้างคนคุ้มกัน', hint: `${TREK.hirePay} บาทได้ ${TREK.hire} คน ค่าจ้างเดือนละ ${TREK.wage} บาทต่อคน ค่าเสบียงอีก ${TREK.food} ถ้าเดินทางทั้งเดือน`, can: h => (h.guards || 0) >= guardCap(h) ? `คุมได้ไม่เกิน ${guardCap(h)} คน (ชื่อเสียงมากขึ้นคุมได้มากขึ้น)` : h.money < TREK.hirePay && `ต้องมีเงิน ${TREK.hirePay}`,
  run: h => ['นักเลงท่าน้ำรับเงินมัดจำแล้วคว้าดาบตามมา', { money: -TREK.hirePay, guard: Math.min(TREK.hire, guardCap(h) - (h.guards || 0)) }] };
// กลับบ้าน: ข้ามเวลาหลายปี หรือทายาทรับช่วง
export const goHome = (st, geo, h) => { h.pos = null; h.sail = false; h.bv = 0; h.seek = h.ride = null; place(st, geo, h); };
// สิ้นเดือน: จ่ายค่าจ้างคนคุ้มกัน จ่ายไม่ไหวก็แยกย้าย
export function wages(h, day) { const g = h.guards || 0, road = Math.min(1, (h.road || 0) / 30); h.road = 0; if (!g) return; const w = Math.ceil(g * (TREK.wage + TREK.food * road)); if (h.money >= w) h.money -= w; else { h.guards = Math.floor(g / 2); return note(h, day, 'ไม่มีเงินจ่ายค่าจ้างและเสบียง คนคุ้มกันครึ่งหนึ่งแยกย้ายไป'); } }
// สายแร่ที่ปักหมุดไว้กลายเป็นแหล่งแร่ของเมืองเรา เมื่อเมืองที่เพิ่งตั้งอยู่ในระยะ
export function claimOre(st, geo, h) { const s = geo.seats[h.prov]; if (!h.ore || km(h.ore.pos, [s.lon, s.lat]) > 60) return; const g = h.ore.g; if (s.res !== g) st.provinces[h.prov].mine = g; h.ore = null; return `⛏ สายแร่${GOODS[g][0]}ที่ปักหมุดไว้เป็นของเมืองเราแล้ว`; }

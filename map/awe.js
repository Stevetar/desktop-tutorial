// เสียงลือ (ผู้ใช้สั่ง 28 ธ.ค.): คนยุค 2200 เห็นของล้ำยุคแล้วกลัวหรือกราบไหว้ เรื่องนี้เป็นวัตถุดิบหลักของ AI เล่าเรื่อง และส่งผลกลับเข้าเกม
// pure ไม่มี DOM. ทุกอย่างเริ่มจากมีคนเห็นจริง (witness) ไม่มีการสุ่ม: เมืองที่เห็นรู้สึกทันที แล้วข่าวเดินวันละ AWE.speed กม. ไปถึงเมืองอื่น ยิ่งไกลยิ่งจาง
// h.awe = { feel: {รหัสเมือง: {name, fear, faith}}, tales: [เรื่องที่มีคนเห็น], know: {ของ หรือ @แคว้น: เห็นมาแล้วกี่ครั้ง}, fled: ทหารข้าศึกที่ทิ้งทัพ, done: {เรื่อง: วันที่เล่าไปแล้ว}, name: ฉายาที่คนเรียก, rumor: ข่าวลือ }
import { ITEMS, fighters, airborne } from './persona.js'; import { CULTURES, peopleOf } from './culture.js';
// shock = ของชิ้นนี้ทำให้คนตกใจแค่ไหนครั้งแรก · weary = เห็นซ้ำแล้วชินเร็วแค่ไหน · least = ต่ำกว่านี้ไม่มีใครเล่าต่อ · keep = เหลือกี่ส่วนต่อเดือน · panic/run = ขวัญที่หายและคนที่ทิ้งทัพเมื่อข้าศึกเห็นครั้งแรก
export const AWE = { speed: 40, far: 500, tales: 8, weary: .5, least: 5, keep: .85, stir: 15, court: 8, calm: 15, move: .01, moveMax: 60, panic: .35, run: .1, lean: 6, fled: 20,
  shock: { suit: 40, tank: 45, robots: 45, battleship: 40, swarm: 30, heli: 30, laser: 25, android: 25, reactor: 20, robodog: 15 } };
// คนเห็นมันทำอะไร: [ส่วนที่กลายเป็นความกลัว, ส่วนที่กลายเป็นศรัทธา]
const HOW = { arrive: [.5, .5], strike: [1, 0], battle: [.8, .2], defend: [.3, .7], den: [.1, .9] };
const DID = { arrive: t => `ชาว${t.name}เห็น${ITEMS[t.item].name}ครั้งแรก`, strike: t => `คนแถว${t.name}เห็น${ITEMS[t.item].name}ถล่มทัพ${t.foe || ''}ล้มไป ${t.n} นาย`, battle: t => `คนแถว${t.name}เห็น${ITEMS[t.item].name}ในศึกกับ${t.foe || 'ข้าศึก'}`, defend: t => `ชาว${t.name}เห็น${ITEMS[t.item].name}ออกป้องกันเมืองจาก${t.foe || 'ข้าศึก'}`, den: t => `ชาว${t.name}เห็น${ITEMS[t.item].name}ปราบโจร ${t.n} คน` };
export const taleText = t => DID[t.how](t);
const clamp = v => Math.max(0, Math.min(100, v)), km = (a, b) => Math.hypot((a.lon - b.lon) * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180), a.lat - b.lat) * 111;
export const aweOf = h => h.awe ??= { feel: {}, tales: [], know: {}, fled: 0, done: {} };
const fresh = (h, key) => 1 / (1 + (aweOf(h).know[key] || 0) * AWE.weary);
export const feelAt = (h, seat) => h?.awe?.feel[seat?.id] || { fear: 0, faith: 0 };
export function sway(h, seat, fear, faith) { if (!seat) return; const f = aweOf(h).feel[seat.id] ??= { name: seat.name, fear: 0, faith: 0 }; const [a, b] = CULTURES[peopleOf(seat.owner)]?.see || [1, 1]; f.fear = clamp(f.fear + fear * (fear > 0 ? a : 1)); f.faith = clamp(f.faith + faith * (faith > 0 ? b : 1)); } // each people fears or worships in its own way (culture.js)
// มีคนเห็น: คืนเรื่องเล่า หรือ null ถ้าคนแถวนั้นชินแล้ว
export function witness(h, geo, day, prov, item, how, more = {}) {
  const A = aweOf(h), seat = geo.seats[prov], s = (AWE.shock[item] || 0) * fresh(h, item); if (!seat || !AWE.shock[item]) return null; A.know[item] = (A.know[item] || 0) + 1; if (s < AWE.least) return null;
  const t = { day, id: seat.id, name: seat.name, item, how, s: Math.round(s), ...more }; A.tales.push(t); if (A.tales.length > AWE.tales) A.tales.shift(); sway(h, seat, s * HOW[how][0], s * HOW[how][1]); return t; }
// ของล้ำยุคของเราที่คนมองเห็นได้ตอนนี้: ในมือตัวเอก ในกองทัพ และในกองเรือ
const UNIT = { xtank: 'tank', xrobot: 'robots' }, me = st => st.armies.filter(a => a.owner === st.player);
export const shown = (st, h) => [...new Set([...(h.kit || []), ...me(st).flatMap(a => Object.keys(a.units).map(u => UNIT[u])), (h.pack || []).includes('battleship') && !h.kit?.includes('battleship') && st.countries[st.player]?.ships > 0 && 'battleship'])].filter(k => AWE.shock[k] && !ITEMS[k].unit && !ITEMS[k].ship || k && !h.kit?.includes(k)).sort((a, b) => AWE.shock[b] - AWE.shock[a]);
export const homeSeat = (st, geo, h) => h.town?.live && st.countries.hero ? st.countries.hero.capital : h.inTown;
// วันละครั้ง (trek.js trekDay): คนในเมืองเห็นของชิ้นใหม่วันละชิ้น แล้วข่าวเก่าเดินทางต่อ · เดือนละครั้งใจคนจางลงและมีผลกับเมือง
export function aweDay(st, geo, h) {
  const A = aweOf(h), at = homeSeat(st, geo, h), item = at != null && at >= 0 && shown(st, h).find(k => !A.know[k]); if (item) witness(h, geo, st.day, at, item, 'arrive');
  for (const t of A.tales) { const age = st.day - t.day, from = geo.seats[geo.index[t.id]]; if (age < 1 || (age - 1) * AWE.speed > AWE.far || !from) continue;
    for (const s of geo.seats) { if (s.id === t.id || !s.name) continue; const d = km(s, from); if (d <= (age - 1) * AWE.speed || d > age * AWE.speed || d > AWE.far) continue; const k = t.s * (1 - d / AWE.far); sway(h, s, k * HOW[t.how][0], k * HOW[t.how][1]); } }
  return st.day % 30 ? null : aweMonth(st, geo, h); }
function aweMonth(st, geo, h) { const A = h.awe, T = h.town, co = T?.live && st.countries.hero; let text = null;
  if (co) { const seat = geo.seats[co.capital], f = feelAt(h, seat), chief = i => st.settlements.filter(t => t.prov === i && t.seat)[0], own = chief(co.capital), near = geo.adj[co.capital].map(e => e[0]).filter(chief);
    if (T.calm != null) T.calm = clamp(T.calm + Math.round((f.faith - f.fear) / AWE.calm));
    // คนย้ายจากเมืองจริงไปเมืองจริง: ศรัทธาพาคนเมืองข้าง ๆ มา ความกลัวพาคนของเราหนีไป
    let come = 0; for (const i of near) { const g = feelAt(h, geo.seats[i]), s = chief(i), n = g.faith - g.fear >= AWE.stir ? Math.min(AWE.moveMax - come, Math.floor(s.pop * AWE.move * g.faith / 50)) : 0; if (n > 0 && own) { s.pop -= n; own.pop += n; come += n; const k = peopleOf(geo.seats[i].owner); if (k && own.from) own.from[k] = (own.from[k] || 0) + n; } }
    const go = own && f.fear - f.faith >= AWE.stir && near.length ? Math.min(AWE.moveMax, Math.floor((own.pop - 1) * AWE.move * f.fear / 50)) : 0; if (go > 0) { own.pop -= go; chief(near[0]).pop += go; }
    if (come || go) text = [come && `ผู้ศรัทธา ${come} คนจากเมืองข้างเคียงย้ายมาอยู่กับเรา`, go && `ชาวเมือง ${go} คนกลัวของแปลกจนย้ายหนีไป${geo.seats[near[0]].name}`].filter(Boolean).join(' · '); }
  for (const k in A.feel) { const f = A.feel[k]; f.fear *= AWE.keep; f.faith *= AWE.keep; if (f.fear + f.faith < 1) delete A.feel[k]; } return text; }
// ทัพข้าศึกเห็นครั้งแรก (sim.js battles, trek.js sortie): ขวัญหาย บางส่วนทิ้งทัพ แคว้นที่เจอมาแล้วตกใจน้อยลง คืนจำนวนคนที่หนี
export function panic(h, a) { if (a.awed) return 0; a.awed = true; const A = aweOf(h), k = fresh(h, '@' + a.owner); A.know['@' + a.owner] = (A.know['@' + a.owner] || 0) + 1; a.morale = Math.max(.05, a.morale * (1 - AWE.panic * k)); let n = 0;
  for (const u in a.units) { const x = Math.floor(a.units[u] * AWE.run * k); a.units[u] -= x; n += x; } A.fled += n; A.from = a.owner; return n; }
export const terror = (st, side) => airborne(st.hero) ? fighters(st.hero)[0] : UNIT[side.filter(a => a.owner === st.player).flatMap(a => Object.keys(a.units)).find(u => UNIT[u])];
// ชื่อเสียงแบบที่คนกลัวหรือศรัทธา: เมืองเล็กยอมอ่อนน้อมง่ายขึ้น (hero.js joinPick)
export const dread = h => Math.round(Math.max(0, ...Object.values(h?.awe?.feel || {}).map(f => Math.max(f.fear, f.faith))) / 2);
export const NAMES = { suit: 'คนเหล็กเหาะได้', tank: 'เจ้าของช้างเหล็ก', robots: 'นายทัพหุ่นไร้วิญญาณ', battleship: 'เจ้าของเรือภูเขาเหล็ก', swarm: 'เจ้าฝูงแมลงเหล็ก', heli: 'คนขี่แมลงปอยักษ์', laser: 'ผู้ถือแสงเพลิง', android: 'ผู้เลี้ยงคนไม่มีลมหายใจ', reactor: 'ผู้ขังดวงอาทิตย์', robodog: 'เจ้าของหมาเหล็ก' };
// ใจคนที่มองเห็นบนแผนที่ (app.js): เมืองและคนเดินที่กลัวหรือศรัทธามากพอ
export const awed = f => Math.max(f.fear, f.faith) < AWE.court ? '' : f.fear > f.faith ? '😱' : '🙏';
export const aweName = h => h?.awe?.tales.length ? h.awe.name || NAMES[h.awe.tales.reduce((a, b) => b.s > a.s ? b : a).item] : '';
export const moods = (h, n = 3) => Object.values(h?.awe?.feel || {}).sort((a, b) => b.fear + b.faith - a.fear - a.faith).slice(0, n).map(f => `${f.name} กลัว ${Math.round(f.fear)} ศรัทธา ${Math.round(f.faith)}`);
// ให้ AI ทุกตัวที่เล่าเรื่องรู้ตรงกัน (hero.js selfOf, talkPrompt และ sim.js orderGuide)
export const aweBrief = h => h?.awe?.tales.length ? `ผู้คนกับของจากอนาคตของเขา: คนเรียกเขาว่า "${aweName(h)}"${h.awe.rumor ? ` ลือกันว่า ${h.awe.rumor}` : ''} · สิ่งที่มีคนเห็นจริง: ${h.awe.tales.slice(-3).map(taleText).join(' / ')} · ใจคน (0-100): ${moods(h).join(' / ') || 'เริ่มลืมไปแล้ว'} · คนยุคนี้ไม่มีคำอธิบายให้ของพวกนี้ คนที่กลัวต้องหนี ตัวสั่น หรือหาว่าเป็นผี คนที่ศรัทธาต้องกราบไหว้ ตามตัวเลขนี้ ห้ามทำเหมือนเป็นของธรรมดา` : '';

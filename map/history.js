// The 1764 world follows history on its own: dated events (Thai calendar in comments) that fire only while their conditions still hold.
// The player bends history by changing those conditions: ally with Ayutthaya and Burma's war becomes yours, hold the capital and it never falls.
// Runs after each sim step (app tickSim, tests). Every event fires once; st.done keeps the ids. ponytail: one script for one era, no editor.
import { command, addRealm, removeRealm, record, like, atWar, allies, dist } from './sim.js';

const RULE_FAMINE = .06, Y0 = Date.UTC(1764, 0, 1), D = (y, m, d) => (Date.UTC(y, m - 1, d) - Y0) / 864e5;
const P = (geo, id) => geo.index[id];
const has = (st, ...ids) => ids.every(id => st.countries[id]);
const army = (st, owner, prov, units, general, goal) => { const a = { id: st.nextId++, owner, prov, units, morale: 1, path: null, km: 0, ...(general ? { general } : {}), ...(goal != null ? { goal } : {}) }; st.armies.push(a); return a; };
// a scripted war: allies are called in as usual, and the AI won't sign peace before `lock`
const war = (st, geo, by, target, lock) => { if (atWar(st, by, target) || !command(st, geo, { type: 'declare', by, target }).ok) return false; for (const w of st.wars) if (w.includes(by) && w.includes(target)) w[3] = lock; return true; };
const free = (st, id) => !!st.countries[id] && st.player !== id; // the player's own realm is never moved by the script

const CHUMNUM = [ // the realms that rise when Ayutthaya falls (seat site id, realm id, name, colour, ruler, born)
  ['chan', 'thonburi', 'ชุมนุมพระยาตาก (จันทบุรี)', '#d4553a', 'พระยาตาก (สิน)', 1734],
  ['phitsanulok', 'phitsanulok', 'ชุมนุมเจ้าพระยาพิษณุโลก', '#8a6d3b', 'เจ้าพระยาพิษณุโลก (เรือง)', 1710],
  ['sawangkhaburi', 'fang', 'ชุมนุมเจ้าพระฝาง', '#9c4f96', 'เจ้าพระฝาง (เรือน)', 1720],
  ['phimai', 'phimai', 'ชุมนุมเจ้าพิมาย', '#4f8a6d', 'กรมหมื่นเทพพิพิธ', 1720],
  ['nakhon', 'nakhonsi', 'ชุมนุมเจ้านครศรีธรรมราช', '#3b6d8a', 'เจ้านคร (หนู)', 1720],
];

export const EVENTS = [
  { id: 'setup', at: 0, run(st, geo) { // who rules whom on 1 Jan 2307
    const R = { ayutthaya: ['พระเจ้าเอกทัศ', 1718], ava: ['พระเจ้ามังระ', 1736], vientiane: ['พระเจ้าสิริบุญสาร', 1730], luangprabang: ['พระเจ้าโชติกเกษฐ์', 1730],
      khmer: ['นักองค์ตน (พระรามราชา)', 1739], nguyen: ['เหงียนฟุกโคต', 1714], trinh: ['จิ่ญซวาน', 1720], qing: ['จักรพรรดิเฉียนหลง', 1711], hatien: ['ม่อซื่อหลิน', 1718] };
    for (const [id, [ruler, born]] of Object.entries(R)) if (free(st, id)) Object.assign(st.countries[id], { ruler, born, scripted: true, passive: true });
    for (const id of ['champasak', 'mon', 'arakan']) if (free(st, id)) st.countries[id].passive = true;
    for (const id of Object.keys(R)) if (st.countries[id]) st.countries[id].shield = D(1772, 1, 1); // outsiders (VOC, Europeans) don't pick fights with the region's realms; only the script and the player do
    // ponytail: Cambodia paid tribute to Ayutthaya but never marched for it, so it is left independent (a vassal here fights for its lord)
    if (has(st, 'hatien', 'nguyen')) st.countries.hatien.overlord = 'nguyen';
    if (has(st, 'ava', 'ayutthaya')) like(st, 'ava', 'ayutthaya', -60); if (has(st, 'ava', 'mon')) like(st, 'ava', 'mon', -80); if (has(st, 'ava', 'qing')) like(st, 'ava', 'qing', -40);
    if (free(st, 'ayutthaya')) { st.countries.ayutthaya.defensive = true; const cap = st.armies.find(a => a.owner === 'ayutthaya'); if (cap) cap.general = { name: 'พระยาพระคลัง', skill: 0 };
      if (P(geo, 'tak') != null && st.provinces[P(geo, 'tak')].controller === 'ayutthaya') army(st, 'ayutthaya', P(geo, 'tak'), { levy: 2000 }, { name: 'พระยาตาก (สิน)', skill: 3 }); }
    if (free(st, 'ava')) { const a = st.armies.find(a => a.owner === 'ava'); if (a) a.general = { name: 'อะแซหวุ่นกี้', skill: 3 }; }
    return null;
  } },
  { id: 'north', at: D(1764, 12, 1), until: D(1765, 6, 1), run(st, geo) { // พ.ศ. 2307 ปลายปี: เนเมียวสีหบดียกทัพขึ้นเหนือ ตีหลวงพระบาง
    const cm = P(geo, 'chiangmai'), lp = P(geo, 'luangprabang'); if (!free(st, 'ava') || !has(st, 'luangprabang') || st.provinces[cm]?.controller !== 'ava') return false;
    army(st, 'ava', cm, { musket: 20000 }, { name: 'เนเมียวสีหบดี', skill: 2 }, lp); war(st, geo, 'ava', 'luangprabang', D(1765, 6, 1));
    return 'พม่าส่งเนเมียวสีหบดีคุมทัพสองหมื่นจากเชียงใหม่ ขึ้นตีหลวงพระบาง';
  } },
  { id: 'laos', at: D(1765, 3, 15), until: D(1765, 12, 1), run(st, geo) { // พ.ศ. 2308: หลวงพระบางและเวียงจันทน์ยอมอ่อนน้อมต่อพม่า
    if (!free(st, 'ava')) return false; const out = [];
    if (free(st, 'luangprabang') && atWar(st, 'ava', 'luangprabang') && !st.countries.luangprabang.overlord && command(st, geo, { type: 'submit', by: 'luangprabang', target: 'ava' }).ok) out.push('หลวงพระบาง');
    if (free(st, 'vientiane') && !atWar(st, 'vientiane', 'ava') && !allies(st, 'vientiane').includes(st.player) && !st.countries.vientiane.overlord && command(st, geo, { type: 'submit', by: 'vientiane', target: 'ava' }).ok) out.push('เวียงจันทน์');
    return out.length ? `${out.join('และ')}ยอมเป็นเมืองขึ้นของพม่า` : false;
  } },
  { id: 'invasion', at: D(1765, 8, 1), until: D(1766, 8, 1), run(st, geo) { // พ.ศ. 2308: พม่ายกทัพสองทางเข้าตีกรุงศรีอยุธยา
    if (!free(st, 'ava') || !has(st, 'ayutthaya') || allies(st, 'ava').includes('ayutthaya')) return false;
    const cap = P(geo, 'ayutthaya'), tv = P(geo, 'tavoy'), cm = P(geo, 'chiangmai');
    if (st.provinces[tv]?.controller === 'ava') army(st, 'ava', tv, { musket: 20000 }, { name: 'มังมหานรธา', skill: 3 }, cap);
    for (const a of st.armies) if (a.owner === 'ava' && a.general?.name === 'เนเมียวสีหบดี') a.goal = cap;
    if (st.provinces[cm]?.controller === 'ava' && !st.armies.some(a => a.goal === cap && a.prov === cm)) army(st, 'ava', cm, { musket: 15000 }, { name: 'เนเมียวสีหบดี', skill: 2 }, cap);
    war(st, geo, 'ava', 'ayutthaya', D(1768, 1, 1)); if (free(st, 'ava')) st.countries.ava.defensive = true; // the home army stays to face China
    return 'พม่าประกาศสงคราม! มังมหานรธายกทัพจากทวาย เนเมียวสีหบดียกลงจากเหนือ บรรจบกันที่กรุงศรีอยุธยา';
  } },
  { id: 'qing', at: D(1765, 12, 1), until: D(1767, 1, 1), run(st, geo) { // พ.ศ. 2308-2312: สงครามจีน–พม่า ดึงกำลังพม่าไปทางเหนือ
    if (!has(st, 'qing', 'ava') || st.player === 'qing' || atWar(st, 'qing', 'ava')) return false;
    const target = st.countries.ava.capital, from = st.provinces.map((p, i) => i).filter(i => st.provinces[i].controller === 'qing').sort((i, j) => dist(geo.seats[i], geo.seats[target]) - dist(geo.seats[j], geo.seats[target]))[0];
    if (from == null) return false; if (free(st, 'qing')) st.countries.qing.defensive = true; army(st, 'qing', from, { levy: 20000 }, { name: 'หยางอิงจวี', skill: 0 }, target); war(st, geo, 'qing', 'ava', D(1769, 12, 22));
    return 'จีนราชวงศ์ชิงยกทัพบุกพม่าจากยูนนาน พม่าต้องรบสองด้าน';
  } },
  { id: 'famine', at: D(1765, 10, 1), until: D(1767, 12, 1), every: 30, run(st, geo) { // 2308-2310: กรุงถูกล้อม ข้าวยากหมากแพง ไพร่หนีทัพ
    const cap = P(geo, 'ayutthaya'), ring = [cap, ...geo.adj[cap].map(([j]) => j)];
    if (!free(st, 'ayutthaya') || !st.armies.some(a => a.owner !== 'ayutthaya' && atWar(st, a.owner, 'ayutthaya') && ring.includes(a.prov))) return false;
    for (const a of st.armies) if (a.owner === 'ayutthaya' && a.prov === cap) for (const u in a.units) a.units[u] = Math.max(1, Math.round(a.units[u] * (1 - RULE_FAMINE)));
    if (st.done.includes('famine-told')) return null; st.done.push('famine-told');
    return 'กรุงศรีอยุธยาถูกล้อม ข้าวยากหมากแพง ไพร่พลในกรุงล้มตายและหนีทัพทุกเดือน';
  } },
  { id: 'kaungton', at: D(1769, 12, 22), until: D(1770, 6, 1), run(st, geo) { // 22 ธ.ค. 2312: สนธิสัญญากองตน จีน–พม่าสงบศึก
    if (!has(st, 'qing', 'ava') || !atWar(st, 'qing', 'ava') || [st.player].includes('qing') || st.player === 'ava' || !command(st, geo, { type: 'peace', by: 'ava', target: 'qing' }).ok) return false;
    return 'จีนกับพม่าทำสนธิสัญญากองตน ยุติสงคราม';
  } },
  { id: 'reinforce', at: D(1766, 9, 1), until: D(1767, 3, 1), run(st, geo) { // พ.ศ. 2309: พม่าเสริมทัพล้อมกรุง
    const cap = P(geo, 'ayutthaya'); if (!free(st, 'ava') || !atWar(st, 'ava', 'ayutthaya') || st.provinces[cap].controller !== 'ayutthaya') return false;
    const at = st.armies.find(a => a.owner === 'ava' && a.goal === cap); if (!at) return false;
    at.units.musket = (at.units.musket || 0) + 15000; at.morale = 1; return 'พม่าเสริมทัพเข้าล้อมกรุงศรีอยุธยาอีกหนึ่งหมื่นห้าพัน';
  } },
  { id: 'fall', at: D(1765, 9, 1), until: D(1770, 1, 1), run(st, geo, ev) { // 7 เม.ย. 2310: กรุงแตก อาณาจักรแตกเป็นชุมนุม
    const cap = P(geo, 'ayutthaya'); if (!free(st, 'ayutthaya') || st.provinces[cap].controller !== 'ava') return false;
    const land = st.provinces.map((p, i) => i).filter(i => st.provinces[i].owner === 'ayutthaya'), seats = CHUMNUM.filter(([site]) => land.includes(P(geo, site)) && st.provinces[P(geo, site)].controller === 'ayutthaya');
    for (const i of land) if (st.provinces[i].controller !== 'ayutthaya') st.provinces[i].owner = st.provinces[i].controller; // whoever holds a town keeps it
    const left = land.filter(i => st.provinces[i].owner === 'ayutthaya'), ay = st.armies.filter(a => a.owner === 'ayutthaya');
    for (const a of ay) a.owner = '_'; // parked while the land is shared out
    for (const [site, id, name, color, ruler, born] of seats) {
      if (st.countries[id]) continue; addRealm(st, geo, { id, name, color, prov: P(geo, site), men: id === 'thonburi' ? 5000 : 3000, force: true });
      Object.assign(st.countries[id], { ruler, born, treasury: 150, shield: D(1772, 1, 1) });
    }
    const near = i => seats.map(s => s[1]).filter(id => st.countries[id]).sort((x, y) => dist(geo.seats[i], geo.seats[st.countries[x].capital]) - dist(geo.seats[i], geo.seats[st.countries[y].capital]))[0];
    for (const i of left) { const o = near(i) || null; st.provinces[i].owner = st.provinces[i].controller = o; delete st.provinces[i].siege; }
    for (const p of st.provinces) if (p.controller === 'ayutthaya') p.controller = p.owner; // its occupations elsewhere end
    for (const a of ay) { const o = st.provinces[a.prov].owner; a.owner = o && seats.some(s => s[1] === o) ? o : '_gone'; }
    st.armies = st.armies.filter(a => a.owner !== '_gone');
    for (const a of st.armies) if (a.general?.name === 'พระยาตาก (สิน)' && st.countries.thonburi) { a.owner = 'thonburi'; a.prov = st.countries.thonburi.capital; a.path = null; a.km = 0; }
    removeRealm(st, 'ayutthaya');
    for (const a of st.armies) if (a.owner === 'ava' && a.goal != null) { delete a.goal; for (const u in a.units) a.units[u] = Math.max(1, Math.round(a.units[u] * .3)); }
    if (st.countries.thonburi && has(st, 'ava')) war(st, geo, 'thonburi', 'ava', D(1768, 6, 1));
    ev.push({ t: 'history', text: 'กองทัพพม่าส่วนใหญ่ถอนกลับไปรับศึกจีน เหลือทัพรักษาค่ายโพธิ์สามต้น' });
    return 'กรุงศรีอยุธยาแตก! พระเจ้าเอกทัศสิ้นพระชนม์ บ้านเมืองแตกเป็นชุมนุม: ' + seats.map(s => s[2]).join(' · ');
  } },
  { id: 'phosamton', at: D(1767, 11, 1), until: D(1768, 12, 1), run(st, geo) { // 6 พ.ย. 2310: พระยาตากตีค่ายโพธิ์สามต้น กู้กรุง
    const cap = P(geo, 'ayutthaya'); if (!free(st, 'thonburi') || st.provinces[cap].controller === 'thonburi' || !atWar(st, 'thonburi', st.provinces[cap].controller)) return false;
    for (const a of st.armies) if (a.owner === 'thonburi') a.goal = cap;
    return 'พระยาตากยกทัพเรือขึ้นตีค่ายโพธิ์สามต้น เพื่อกู้กรุงศรีอยุธยา';
  } },
  { id: 'crown', at: D(1768, 12, 28), until: D(1770, 1, 1), run(st, geo) { // 28 ธ.ค. 2311: ปราบดาภิเษกที่กรุงธนบุรี
    if (!has(st, 'thonburi')) return false; const co = st.countries.thonburi, bk = P(geo, 'bangkok');
    if (st.provinces[bk]?.controller === 'thonburi') co.capital = bk;
    Object.assign(co, { name: 'กรุงธนบุรี (พระเจ้าตากสิน)', ruler: 'สมเด็จพระเจ้าตากสิน', born: 1734 });
    return 'พระยาตากปราบดาภิเษกเป็นสมเด็จพระเจ้าตากสิน ตั้งกรุงธนบุรีเป็นราชธานี';
  } },
  ...[[D(1768, 6, 1), 'phimai', 'ยกทัพตีชุมนุมเจ้าพิมาย'], [D(1769, 5, 1), 'nakhonsi', 'ยกทัพลงใต้ตีชุมนุมเจ้านครศรีธรรมราช'], [D(1770, 5, 1), 'fang', 'ยกทัพขึ้นเหนือตีชุมนุมเจ้าพระฝาง']].map(([at, target, what]) => ({
    id: 'unite-' + target, at, until: at + 365, run(st, geo) { // พระเจ้าตากรวบรวมแผ่นดิน
      if (!free(st, 'thonburi') || !has(st, target) || allies(st, 'thonburi').includes(target)) return false;
      return war(st, geo, 'thonburi', target, at + 300) && `${st.countries.thonburi.name} ${what}`;
    } })),
  ...[['nguyen', D(1765, 7, 7), 'เหงียนฟุกถ่วน', 1754], ['trinh', D(1767, 2, 15), 'จิ่ญเซิม', 1739]].map(([id, at, heir, born]) => ({
    id: 'death-' + id, at, until: at + 30, run(st) {
      if (!free(st, id)) return false; const co = st.countries[id], old = co.ruler; Object.assign(co, { ruler: heir, born });
      return `${old} แห่ง${co.name} สิ้นพระชนม์ ${heir} ขึ้นครองต่อ`;
    } })),
];

export function chronicle(st, geo) {
  const done = st.done ??= [], ev = [];
  for (const e of EVENTS) {
    if (done.includes(e.id) || st.day < e.at) continue;
    if (e.until != null && st.day > e.until) { done.push(e.id); continue; } // its moment passed: history went another way
    if (e.every && (st.day - e.at) % e.every) continue; // a recurring pressure: checked every `every` days until `until`
    const text = e.run(st, geo, ev); if (text === false) continue; if (!e.every) done.push(e.id); if (text) ev.unshift({ t: 'history', id: e.id, text });
  }
  record(st, ev); return ev;
}

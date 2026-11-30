// The 1764 world follows history on its own: dated events (Thai calendar in comments) that fire only while their conditions still hold.
// The player bends history by changing those conditions: ally with Ayutthaya and Burma's war becomes yours, hold the capital and it never falls.
// Runs after each sim step (app tickSim, tests). Every event fires once; st.done keeps the ids. ponytail: one script for one era, no editor.
import { command, addRealm, removeRealm, record, like, atWar, allies, dist } from './sim.js';

const RULE_FAMINE = .06, Y0 = Date.UTC(1764, 0, 1), D = (y, m, d) => (Date.UTC(y, m - 1, d) - Y0) / 864e5;
const P = (geo, id) => geo.index[id];
const has = (st, ...ids) => ids.every(id => st.countries[id]);
const army = (st, owner, prov, units, general, goal) => { const a = { id: st.nextId++, owner, prov, units, morale: 1, path: null, km: 0, ...(general ? { general } : {}), ...(goal != null ? { goal } : {}) }; st.armies.push(a); return a; };
// a scripted war: allies are called in as usual, and the AI won't sign peace before `lock`
// end: 'white' or 'annex' makes it a campaign that the script closes at `lock` (the attacker keeps what it holds when annex is allowed)
const war = (st, geo, by, target, lock, end) => { if (atWar(st, by, target) || !command(st, geo, { type: 'declare', by, target }).ok) return false; for (const w of st.wars) if (w.includes(by) && w.includes(target)) { w[3] = lock; if (end) w[4] = end; } return true; };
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
    if (st.countries.ava) st.countries.ava.defensive = false;
    for (const id of seats.map(x => x[1])) if (st.countries[id]) st.countries[id].passive = true; // the chumnum fight only the wars history gives them
    if (st.countries.thonburi && has(st, 'ava')) war(st, geo, 'thonburi', 'ava', D(1768, 6, 1));
    ev.push({ t: 'history', text: 'กองทัพพม่าส่วนใหญ่ถอนกลับไปรับศึกจีน เหลือทัพรักษาค่ายโพธิ์สามต้น' });
    return 'กรุงศรีอยุธยาแตก! พระเจ้าเอกทัศสิ้นพระชนม์ บ้านเมืองแตกเป็นชุมนุม: ' + seats.map(s => s[2]).join(' · ');
  } },
  { id: 'phosamton', at: D(1767, 11, 1), until: D(1768, 12, 1), run(st, geo) { // 6 พ.ย. 2310: พระยาตากตีค่ายโพธิ์สามต้น กู้กรุง
    const cap = P(geo, 'ayutthaya'); if (!free(st, 'thonburi') || st.provinces[cap].controller === 'thonburi' || !atWar(st, 'thonburi', st.provinces[cap].controller)) return false;
    for (const a of st.armies) if (a.owner === 'thonburi') a.goal = cap;
    army(st, 'thonburi', st.countries.thonburi.capital, { musket: 5000 }, { name: 'พระยาพิชัยราชา', skill: 2 }, cap); // the Chanthaburi fleet and its new levies
    return 'พระยาตากยกทัพเรือขึ้นตีค่ายโพธิ์สามต้น เพื่อกู้กรุงศรีอยุธยา';
  } },
  { id: 'expel', at: D(1768, 6, 1), until: D(1769, 6, 1), run(st, geo) { // 2311: ขับพม่าพ้นแผ่นดิน ศึกสงบลงชั่วคราว
    if (!has(st, 'thonburi', 'ava') || !atWar(st, 'thonburi', 'ava') || [st.player].some(x => x === 'thonburi' || x === 'ava') || !command(st, geo, { type: 'peace', by: 'ava', target: 'thonburi' }).ok) return false;
    return 'ทัพพม่าที่เหลือถอนออกจากแผ่นดินสยาม ศึกกับอังวะสงบลงชั่วคราว';
  } },
  { id: 'crown', at: D(1768, 12, 28), until: D(1770, 1, 1), run(st, geo) { // 28 ธ.ค. 2311: ปราบดาภิเษกที่กรุงธนบุรี
    if (!has(st, 'thonburi')) return false; const co = st.countries.thonburi, bk = P(geo, 'bangkok');
    if (st.provinces[bk]?.controller === 'thonburi') co.capital = bk;
    Object.assign(co, { name: 'กรุงธนบุรี (พระเจ้าตากสิน)', ruler: 'สมเด็จพระเจ้าตากสิน', born: 1734 });
    return 'พระยาตากปราบดาภิเษกเป็นสมเด็จพระเจ้าตากสิน ตั้งกรุงธนบุรีเป็นราชธานี';
  } },
  ...[[D(1768, 6, 1), 'phimai', 'ยกทัพตีชุมนุมเจ้าพิมาย'], [D(1769, 5, 1), 'nakhonsi', 'ยกทัพลงใต้ตีชุมนุมเจ้านครศรีธรรมราช'], [D(1770, 5, 1), 'fang', 'ยกทัพขึ้นเหนือตีชุมนุมเจ้าพระฝาง'], [D(1770, 6, 1), 'phitsanulok', 'ยกทัพเข้าพิษณุโลก รวมหัวเมืองเหนือ']].map(([at, target, what]) => ({
    id: 'unite-' + target, at, until: at + 365, run(st, geo) { // พระเจ้าตากรวบรวมแผ่นดิน
      if (!free(st, 'thonburi') || !has(st, target) || allies(st, 'thonburi').includes(target)) return false;
      const ok = war(st, geo, 'thonburi', target, at + 300); if (ok) army(st, 'thonburi', st.countries.thonburi.capital, { musket: 10000 }, { name: 'พระเจ้าตากสิน', skill: 3 }, st.countries[target].capital);
      return ok && `${st.countries.thonburi.name} ${what}`;
    } })),
  // ---- สมัยธนบุรี: ศึกพม่า ขยายอำนาจ และเปลี่ยนแผ่นดิน ----
  { id: 'hatien', at: D(1771, 10, 1), until: D(1772, 10, 1), run(st, geo) { // 2314: พระเจ้าตากยกทัพเรือตีฮาเตียน
    if (!free(st, 'thonburi') || !has(st, 'hatien') || allies(st, 'thonburi').includes('hatien')) return false;
    for (const a of st.armies) if (a.owner === 'thonburi' && !a.path) { a.goal = st.countries.hatien.capital; break; }
    return war(st, geo, 'thonburi', 'hatien', D(1772, 6, 1)) && 'พระเจ้าตากสินยกทัพเรือไปตีเมืองฮาเตียนและกัมพูชา';
  } },
  { id: 'phichai', at: D(1773, 1, 15), until: D(1774, 1, 1), run(st, geo) { // 2316: พม่าจากเชียงใหม่ยกมาตีเมืองพิชัย (พระยาพิชัยดาบหัก)
    const from = P(geo, 'chiangmai'), pl = P(geo, 'phitsanulok'), to = st.provinces[pl]?.controller === 'thonburi' ? pl : has(st, 'thonburi') && st.countries.thonburi.capital; if (!free(st, 'ava') || to == null || to === false || st.provinces[from]?.controller !== 'ava') return false;
    army(st, 'ava', from, { musket: 8000 }, { name: 'โปสุพลา', skill: 1 }, to); for (const a of st.armies) if (a.owner === 'thonburi' && a.prov === to) a.general = { name: 'พระยาพิชัย (ดาบหัก)', skill: 3 };
    return war(st, geo, 'ava', 'thonburi', D(1773, 8, 1), 'white') && 'โปสุพลายกทัพพม่าจากเชียงใหม่ลงมาตีหัวเมืองเหนือ พระยาพิชัยออกรับศึกจนดาบหัก';
  } },
  { id: 'chiangmai', at: D(1774, 12, 1), until: D(1775, 12, 1), run(st, geo) { // 2317: ธนบุรีตีเชียงใหม่ร่วมกับพระยาจ่าบ้าน–พระยากาวิละ
    const cm = P(geo, 'chiangmai'); if (!free(st, 'thonburi') || !has(st, 'ava') || st.provinces[cm]?.controller !== 'ava') return false;
    const base = st.countries.thonburi.capital; army(st, 'thonburi', base, { musket: 15000 }, { name: 'เจ้าพระยาจักรี (ทองด้วง)', skill: 3 }, cm);
    return (atWar(st, 'thonburi', 'ava') || war(st, geo, 'thonburi', 'ava', D(1775, 6, 1), 'annex')) && 'ธนบุรียกทัพขึ้นตีเชียงใหม่ พระยาจ่าบ้านและพระยากาวิละเปิดเมืองรับ';
  } },
  { id: 'azae', at: D(1775, 10, 1), until: D(1776, 6, 1), run(st, geo) { // 2318: ศึกอะแซหวุ่นกี้ ล้อมพิษณุโลก
    const from = P(geo, 'mottama'), pl = P(geo, 'phitsanulok'), to = st.provinces[pl]?.controller === 'thonburi' ? pl : has(st, 'thonburi') && st.countries.thonburi.capital; if (!free(st, 'ava') || to == null || to === false) return false;
    army(st, 'ava', st.provinces[from]?.controller === 'ava' ? from : st.countries.ava.capital, { musket: 30000 }, { name: 'อะแซหวุ่นกี้', skill: 3 }, to);
    return (atWar(st, 'ava', 'thonburi') || war(st, geo, 'ava', 'thonburi', D(1776, 6, 10), 'white')) && 'อะแซหวุ่นกี้ยกทัพพม่าสามหมื่นเข้าล้อมเมืองพิษณุโลก';
  } },
  { id: 'hsinbyushin', at: D(1776, 6, 10), until: D(1776, 8, 1), run(st, geo) { // 2319: พระเจ้ามังระสวรรคต พม่าถอนทัพ
    if (!free(st, 'ava')) return false; const co = st.countries.ava, old = co.ruler; Object.assign(co, { ruler: 'พระเจ้าจิงกูจา', born: 1756 });
    for (const a of st.armies) if (a.owner === 'ava' && a.goal != null) delete a.goal;
    const f = has(st, 'thonburi') && atWar(st, 'ava', 'thonburi') && st.player !== 'thonburi' && command(st, geo, { type: 'peace', by: 'ava', target: 'thonburi' }).ok;
    return `${old}สวรรคต พระเจ้าจิงกูจาขึ้นครองอังวะ${f ? ' ทัพพม่าถอนกลับ สงบศึกกับธนบุรี' : ''}`;
  } },
  ...[[D(1777, 3, 1), 'champasak', 'ยกทัพตีนครจำปาศักดิ์'], [D(1778, 11, 1), 'vientiane', 'ยกทัพตีเวียงจันทน์ อัญเชิญพระแก้วมรกตกลับมา']].map(([at, target, what]) => ({
    id: 'laos-' + target, at, until: at + 365, run(st, geo) { // 2320-2322: ธนบุรีขยายอำนาจเหนือลาว
      if (!free(st, 'thonburi') || !has(st, target) || allies(st, 'thonburi').includes(target)) return false;
      if (st.countries[target].overlord === 'ava') delete st.countries[target].overlord; // Burma no longer shields Laos by then
      const ok = war(st, geo, 'thonburi', target, at + 240, 'annex'); if (ok) army(st, 'thonburi', st.countries.thonburi.capital, { musket: 15000 }, { name: 'เจ้าพระยาสุรสีห์ (บุญมา)', skill: 2 }, st.countries[target].capital);
      return ok && `${st.countries.thonburi.name} ${what}`;
    } })),
  { id: 'luangprabang-turns', at: D(1779, 4, 1), until: D(1780, 4, 1), run(st, geo) { // 2322: หลวงพระบางขอสวามิภักดิ์
    if (!free(st, 'luangprabang') || !has(st, 'thonburi') || atWar(st, 'luangprabang', 'thonburi')) return false;
    const co = st.countries.luangprabang; if (co.overlord === 'thonburi') return false; delete co.overlord;
    return command(st, geo, { type: 'submit', by: 'luangprabang', target: 'thonburi' }).ok && 'หลวงพระบางขอสวามิภักดิ์เป็นประเทศราชของกรุงธนบุรี';
  } },
  { id: 'rattanakosin', at: D(1782, 4, 6), until: D(1783, 1, 1), run(st, geo) { // 6 เม.ย. 2325: สถาปนาราชวงศ์จักรี ย้ายราชธานีไปฝั่งตะวันออก
    if (!free(st, 'thonburi')) return false; const co = st.countries.thonburi, bk = P(geo, 'bangkok');
    Object.assign(co, { name: 'กรุงรัตนโกสินทร์ (รัชกาลที่ 1)', ruler: 'พระบาทสมเด็จพระพุทธยอดฟ้าจุฬาโลก', born: 1737, scripted: true }); if (st.provinces[bk]?.controller === 'thonburi') co.capital = bk;
    return 'สิ้นสมัยธนบุรี เจ้าพระยามหากษัตริย์ศึกปราบดาภิเษกเป็นรัชกาลที่ 1 สถาปนากรุงรัตนโกสินทร์';
  } },
  ...[['nguyen', D(1765, 7, 7), 'เหงียนฟุกถ่วน', 1754], ['trinh', D(1767, 2, 15), 'จิ่ญเซิม', 1739]].map(([id, at, heir, born]) => ({
    id: 'death-' + id, at, until: at + 30, run(st) {
      if (!free(st, id)) return false; const co = st.countries[id], old = co.ruler; Object.assign(co, { ruler: heir, born });
      return `${old} แห่ง${co.name} สิ้นพระชนม์ ${heir} ขึ้นครองต่อ`;
    } })),
];

export function chronicle(st, geo) {
  const done = st.done ??= [], ev = [];
  for (const w of [...st.wars]) if (w[4] && st.day >= w[3] && !w.includes(st.player)) { // scripted campaigns close on their date
    const annex = w[4] === 'annex' && command(st, geo, { type: 'peace', by: w[0], target: w[1], annex: true }).ok;
    if (annex || command(st, geo, { type: 'peace', by: w[0], target: w[1] }).ok) ev.push({ t: 'history', text: `${st.countries[w[0]].name} กับ ${st.countries[w[1]].name} เลิกรบ${annex ? ' ฝ่ายแรกได้ดินแดนที่ยึดไว้' : ''}` });
  }
  for (const e of EVENTS) {
    if (done.includes(e.id) || st.day < e.at) continue;
    if (e.until != null && st.day > e.until) { done.push(e.id); continue; } // its moment passed: history went another way
    if (e.every && (st.day - e.at) % e.every) continue; // a recurring pressure: checked every `every` days until `until`
    const text = e.run(st, geo, ev); if (text === false) continue; if (!e.every) done.push(e.id); if (text) ev.unshift({ t: 'history', id: e.id, text });
  }
  record(st, ev); return ev;
}

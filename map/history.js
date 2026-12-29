// The 1764 world follows history on its own: dated events (Thai calendar in comments) that fire only while their conditions still hold.
// The player bends history by changing those conditions: ally with Ayutthaya and Burma's war becomes yours, hold the capital and it never falls.
// Runs after each sim step (app tickSim, tests). Every event fires once; st.done keeps the ids. ponytail: one script per era (st.era), no editor.
import { RENAMES, RISES, ASIA_REALMS } from './asia.js';
import { RULES, command, addRealm, removeRealm, record, like, atWar, allies, dist, armyMen, outbreak } from './sim.js';

// dates: an event's at/until are days from 1 Jan 1764 (fixed when the lists load, REL = 0); inside run() D() gives the save's own day numbers,
// because chronicle sets REL to the save's offset (a 1657 world counts its days from 1 Jan 1657)
let REL = 0;
const RULE_FAMINE = .03, Y0 = Date.UTC(1764, 0, 1), D = (y, m, d) => (Date.UTC(y, m - 1, d) - Y0) / 864e5 - REL;
const P = (geo, id) => geo.index[id];
const has = (st, ...ids) => ids.every(id => st.countries[id]);
const army = (st, owner, prov, units, general, goal) => { const a = { id: st.nextId++, owner, prov, units, morale: 1, path: null, km: 0, ...(general ? { general } : {}), ...(goal != null ? { goal } : {}) }; st.armies.push(a); return a; };
// a scripted war: allies are called in as usual, and the AI won't sign peace before `lock`
// end: 'white' or 'annex' makes it a campaign that the script closes at `lock` (the attacker keeps what it holds when annex is allowed)
const war = (st, geo, by, target, lock, end) => { if (atWar(st, by, target) || !command(st, geo, { type: 'declare', by, target }).ok) return false; for (const w of st.wars) if (w.includes(by) && w.includes(target) || w[2] === st.day && w.length === 3 && (w.includes(by) || w.includes(target))) { w[3] = lock; if (end) w[4] = w[1] === by ? 'white' : end; } return true; }; // whoever comes to the target's help goes home with nothing (Laos once kept Bangkok this way); the allies the attacker calls in fight the same campaign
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
  { id: 'fall', at: D(1767, 1, 1), until: D(1770, 1, 1), run(st, geo, ev) { // 7 เม.ย. 2310: กรุงแตก อาณาจักรแตกเป็นชุมนุม
    const cap = P(geo, 'ayutthaya'); if (!free(st, 'ayutthaya') || st.provinces[cap].controller !== 'ava' && !(atWar(st, 'ava', 'ayutthaya') && !allies(st, 'ayutthaya').includes(st.player))) return false; // the script's war is enough by 2310, unless the player stands with Ayutthaya and must win it on the field
    if (st.provinces[cap].controller !== 'ava') { st.provinces[cap].controller = 'ava'; delete st.provinces[cap].siege; }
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
      const ok = war(st, geo, 'thonburi', target, at + 300 - REL); if (ok) army(st, 'thonburi', st.countries.thonburi.capital, { musket: 10000 }, { name: 'พระเจ้าตากสิน', skill: 3 }, st.countries[target].capital);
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
      const ok = war(st, geo, 'thonburi', target, at + 240 - REL, 'annex'); if (ok) army(st, 'thonburi', st.countries.thonburi.capital, { musket: 15000 }, { name: 'เจ้าพระยาสุรสีห์ (บุญมา)', skill: 2 }, st.countries[target].capital);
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

// ---------- 1657 (พ.ศ. 2200): the reign of King Narai, to the revolution of 1688 ----------
const crown = (id, at, ruler, born, name, why) => ({ id: 'ruler-' + id + '-' + at, at, until: at + 60, run(st) {
  if (!free(st, id)) return false; const co = st.countries[id], old = co.ruler; Object.assign(co, { ruler, born, ...(name ? { name } : {}) });
  return why ? why.replace('$old', old) : `${old} แห่ง${co.name} สิ้นพระชนม์ ${ruler} ขึ้นครองต่อ`;
} });
const said = (r, text) => r === 'hint' ? `ตามพงศาวดาร ช่วงนี้: ${text} (ท่านจะทำตามหรือไม่ก็ได้)` : r && text;
// a campaign: `by` marches `men` from site `from` (or its capital) on site `to`, and the script ends the war at `lock`
const campaign = (st, geo, by, target, from, to, men, general, lock, end = 'white') => {
  if (!has(st, by, target) || allies(st, by).includes(target)) return false; if (by === st.player) return 'hint'; // the player's realm only hears what history did here
  const f = P(geo, from), t = P(geo, to); if (t == null || !war(st, geo, by, target, lock, end)) return false;
  army(st, by, f != null && st.provinces[f].controller === by ? f : st.countries[by].capital, { musket: men }, general, t); return true;
};
export const EVENTS_1657 = [
  { id: 'setup-1657', at: D(1657, 1, 1), until: D(1657, 2, 1), run(st) { // who rules whom on 1 Jan 2200
    const R = { ayutthaya: ['สมเด็จพระนารายณ์', 1632], ava: ['พระเจ้าพินดะเล', 1608], lanxang: ['พระเจ้าสุริยวงศาธรรมิกราช', 1618], lanna: ['เจ้าเมืองเชียงใหม่ (ขุนนางพม่า)', 1610],
      khmer: ['พระรามาธิบดีที่ 1 (นักพระจันทร์)', 1614], nguyen: ['เหงียนฟุกเติ่น', 1620], trinh: ['จิ่ญจ๊าง', 1577], qing: ['จักรพรรดิซุ่นจื้อ', 1638], ming: ['จักรพรรดิหย่งลี่', 1623],
      songkhla: ['สุลต่านสุลัยมาน', 1600], pattani: ['รายากูนิง', 1600], mughal: ['จักรพรรดิชาห์จาฮัน', 1592], japan: ['โชกุนโทกูงาวะ อิเอตสึนะ', 1641],
      france: ['พระเจ้าหลุยส์ที่ 14', 1638], britain: ['โอลิเวอร์ ครอมเวลล์', 1599], dutch: ['ผู้สำเร็จราชการ โยอัน มาตไซเกอร์', 1606] };
    for (const [id, [ruler, born]] of Object.entries(R)) if (free(st, id)) Object.assign(st.countries[id], { ruler, born, scripted: true, passive: true });
    // the small courts of Asia (asia.js) keep their peace until the chronicle moves them; Koxinga is at war with the Qing from the first day
    const M = { zheng: ['เจิ้งเฉิงกง (โคซินกา)', 1624], joseon: ['พระเจ้าฮโยจง', 1619], bijapur: ['อาลี อาดิลชาห์ที่ 2', 1638], nizam: ['อับดุลลาห์ กุฏบ์ชาห์', 1614], maratha: ['ศิวาจี', 1630], madurai: ['ติรุมลัย นายก', 1584], banten: ['สุลต่านอาเกิง ติรตายาซา', 1631], mataram: ['ซูซูฮูนันอามังกูรัตที่ 1', 1619], bugis: ['สุลต่านฮาซานุดดิน', 1631],
      arakan: ['จันทสุธรรมราชา', 1625], ahom: ['สุตัมลา (ชัยธวัชสิงห์)', 1624], kandy: ['พระเจ้าราชสิงห์ที่ 2', 1608], nepal: ['ประตาปมัลละ', 1624], tibet: ['ทะไลลามะองค์ที่ 5', 1617], aceh: ['สุลตานะตาจุลอาลัม', 1612], maguindanao: ['สุลต่านกุดารัต', 1581], bhutan: ['ชับดรุง งาวัง นัมเกล', 1594] };
    for (const [id, [ruler, born]] of Object.entries(M)) if (free(st, id)) Object.assign(st.countries[id], { ruler, born });
    for (const id of ['arakan', 'mon', 'johor', 'aceh', 'ming', ...Object.keys(ASIA_REALMS), 'tibet', 'joseon', 'nepal', 'kandy', 'ahom']) if (free(st, id)) Object.assign(st.countries[id], { passive: true, shield: D(1690, 1, 1) });
    for (const [a, b] of [['champa', 'nguyen'], ['phuan', 'lanxang'], ['kedah', 'ayutthaya'], ['sipsong', 'ava'], ['ryukyu', 'japan']]) if (has(st, a, b) && !st.countries[a].overlord) st.countries[a].overlord = b;
    if (has(st, 'zheng', 'qing')) like(st, 'zheng', 'qing', -100); if (has(st, 'maratha', 'bijapur')) like(st, 'maratha', 'bijapur', -40);
    for (const id of Object.keys(R)) if (st.countries[id]) st.countries[id].shield = D(1690, 1, 1); // outsiders don't pick fights with the region; only the script and the player do
    if (has(st, 'lanna', 'ava')) st.countries.lanna.overlord = 'ava'; if (has(st, 'pattani', 'ayutthaya')) st.countries.pattani.overlord = 'ayutthaya';
    if (has(st, 'ava', 'ayutthaya')) like(st, 'ava', 'ayutthaya', -40); if (has(st, 'songkhla', 'ayutthaya')) like(st, 'songkhla', 'ayutthaya', -50);
    if (has(st, 'qing', 'ming')) like(st, 'qing', 'ming', -100); if (has(st, 'trinh', 'nguyen')) like(st, 'trinh', 'nguyen', -80);
    if (free(st, 'ayutthaya')) { const cap = st.armies.find(a => a.owner === 'ayutthaya'); if (cap) cap.general = { name: 'เจ้าพระยาโกษาธิบดี (เหล็ก)', skill: 2 }; }
    return null;
  } },
  crown('trinh', D(1657, 5, 28), 'จิ่ญตัก', 1606),
  crown('mughal', D(1658, 7, 31), 'จักรพรรดิออรังเซบ', 1618, null, 'สงครามชิงบัลลังก์โมกุล ออรังเซบขังพระบิดา $old แล้วขึ้นครองราชย์'),
  crown('britain', D(1660, 5, 29), 'พระเจ้าชาลส์ที่ 2', 1630, 'อังกฤษ (สจวต)', 'อังกฤษฟื้นฟูราชาธิปไตย พระเจ้าชาลส์ที่ 2 ขึ้นครองราชย์'),
  crown('qing', D(1661, 2, 5), 'จักรพรรดิคังซี', 1654),
  crown('ava', D(1661, 6, 3), 'พระเจ้าปเยมิน', 1619, null, 'พระเจ้าปเยมินยึดอำนาจจาก $old ขึ้นครองพม่า'),
  { id: 'yongli', at: D(1659, 2, 1), until: D(1660, 1, 1), run(st, geo) { // 2202: ทัพชิงตีคุนหมิง จักรพรรดิหย่งลี่หนีเข้าพม่า
    const k = P(geo, 'kunming'); if (!free(st, 'ming') || !has(st, 'qing') || st.player === 'qing' || st.provinces[k]?.owner !== 'ming') return false;
    for (const i of st.provinces.map((p, i) => i).filter(i => st.provinces[i].owner === 'ming')) { st.provinces[i].owner = st.provinces[i].controller = 'qing'; delete st.provinces[i].siege; }
    removeRealm(st, 'ming'); return 'ทัพชิงของอู๋ซานกุ้ยตียูนนาน จักรพรรดิหย่งลี่แห่งหมิงใต้หนีเข้าไปพึ่งพม่า';
  } },
  { id: 'wusangui', at: D(1661, 11, 1), until: D(1662, 6, 1), run(st, geo) { // 2204: อู๋ซานกุ้ยบุกพม่า ทวงตัวหย่งลี่
    return said(campaign(st, geo, 'qing', 'ava', 'kunming', 'ava', 20000, { name: 'อู๋ซานกุ้ย', skill: 2 }, D(1662, 3, 1)), 'อู๋ซานกุ้ยยกทัพชิงบุกพม่าเพื่อทวงตัวจักรพรรดิหย่งลี่ พม่าต้องยอมส่งตัว');
  } },
  { id: 'narai-chiangmai', at: D(1661, 10, 1), until: D(1662, 10, 1), run(st, geo) { // 2204-2205: สมเด็จพระนารายณ์ยกทัพตีเชียงใหม่
    return said(campaign(st, geo, 'ayutthaya', 'lanna', 'phitsanulok', 'chiangmai', 20000, { name: 'สมเด็จพระนารายณ์', skill: 2 }, D(1663, 3, 1)), 'ล้านนาขอกำลังจากอยุธยาสู้จีน แล้วกลับใจ สมเด็จพระนารายณ์จึงยกทัพขึ้นตีเชียงใหม่ พม่าในฐานะเจ้าเหนือหัวเข้าร่วมศึก');
  } },
  { id: 'martaban', at: D(1663, 11, 1), until: D(1664, 6, 1), run(st, geo) { // 2206: มอญหนีพม่าเข้าสยาม เจ้าพระยาโกษา (เหล็ก) ตีถึงเมาะตะมะ
    return said(campaign(st, geo, 'ayutthaya', 'ava', 'kanchanaburi', 'mottama', 20000, { name: 'เจ้าพระยาโกษาธิบดี (เหล็ก)', skill: 3 }, D(1665, 3, 1)), 'มอญอพยพหนีพม่าเข้าสยาม ทัพพม่าตามมา เจ้าพระยาโกษาธิบดี (เหล็ก) ยกทัพตอบโต้ไปถึงเมาะตะมะ');
  } },
  { id: 'voc', at: D(1664, 1, 15), until: D(1664, 12, 1), run(st, geo) { // 2207: ดัตช์ปิดปากน้ำเจ้าพระยา บีบให้ทำสัญญาการค้า
    if (!free(st, 'dutch') || !has(st, 'ayutthaya') || !war(st, geo, 'dutch', 'ayutthaya', D(1664, 8, 22), 'white')) return false;
    return 'บริษัทดัตช์ (VOC) ส่งเรือรบปิดปากน้ำเจ้าพระยา บีบอยุธยาให้ยอมทำสัญญาผูกขาดการค้าหนังสัตว์';
  } },
  { id: 'lopburi', at: D(1666, 1, 1), until: D(1667, 1, 1), run(st, geo) { // 2209: สร้างเมืองลพบุรีเป็นราชธานีที่สอง
    const l = st.settlements.find(t => t.prov === P(geo, 'lopburi')); if (!free(st, 'ayutthaya') || st.provinces[P(geo, 'lopburi')]?.owner !== 'ayutthaya') return false;
    if (l) l.pop = Math.round(l.pop * 1.5); st.provinces[P(geo, 'lopburi')].fort = Math.max(st.provinces[P(geo, 'lopburi')].fort || 0, 2);
    return 'สมเด็จพระนารายณ์โปรดให้สร้างพระนารายณ์ราชนิเวศน์และป้อมแบบฝรั่งที่ลพบุรี เป็นราชธานีแห่งที่สอง';
  } },
  { id: 'songkhla', at: D(1679, 11, 1), until: D(1681, 6, 1), run(st, geo) { // 2223: ปราบสุลต่านสงขลา
    return said(campaign(st, geo, 'ayutthaya', 'songkhla', 'nakhon', 'songkhla', 8000, { name: 'พระยาราชวังสัน', skill: 2 }, D(1680, 10, 1), 'annex'), 'อยุธยายกทัพบกทัพเรือลงไปปราบสุลต่านสงขลาที่แข็งเมืองมานาน');
  } },
  { id: 'phaulkon', at: D(1683, 6, 1), until: D(1684, 1, 1), run(st) { // 2226: ฟอลคอนได้เป็นใหญ่ในราชสำนัก
    return free(st, 'ayutthaya') && 'คอนสแตนติน ฟอลคอน ชาวกรีก ได้เป็นเจ้าพระยาวิชาเยนทร์ ขุนนางผู้ใหญ่ดูแลการค้าต่างประเทศ';
  } },
  { id: 'chaumont', at: D(1685, 9, 22), until: D(1686, 6, 1), run(st) { // 2228: คณะทูตเชอวาลิเยร์ เดอ โชมงต์
    if (!has(st, 'ayutthaya', 'france')) return false; like(st, 'ayutthaya', 'france', 40);
    return 'คณะทูตฝรั่งเศสของเชอวาลิเยร์ เดอ โชมงต์ เข้าเฝ้าที่ลพบุรี ปีต่อมาโกษาปานเดินทางไปเฝ้าพระเจ้าหลุยส์ที่ 14';
  } },
  { id: 'makassar', at: D(1686, 8, 1), until: D(1687, 1, 1), run(st) { // 2229: กบฏมักกะสัน
    return free(st, 'ayutthaya') && 'ชาวมักกะสันในกรุงศรีอยุธยาก่อกบฏ ถูกปราบลงด้วยกำลังทหารไทยและฝรั่ง';
  } },
  { id: 'mergui', at: D(1687, 8, 11), until: D(1688, 6, 1), run(st, geo) { // 2230: อยุธยาประกาศสงครามกับบริษัทอินเดียตะวันออกของอังกฤษ
    if (!free(st, 'ayutthaya') || !has(st, 'britain') || !war(st, geo, 'ayutthaya', 'britain', D(1688, 4, 1), 'white')) return false;
    return 'เกิดเหตุสังหารหมู่ที่มะริด อยุธยาประกาศสงครามกับบริษัทอินเดียตะวันออกของอังกฤษ';
  } },
  { id: 'desfarges', at: D(1687, 10, 1), until: D(1688, 6, 1), run(st, geo) { // 2230: ทหารฝรั่งเศสของนายพลเดฟาร์จตั้งที่ป้อมบางกอก
    const bk = P(geo, 'bangkok'); if (!free(st, 'ayutthaya') || !has(st, 'france') || st.provinces[bk]?.controller !== 'ayutthaya') return false;
    army(st, 'france', bk, { musket: 636 }, { name: 'นายพลเดฟาร์จ', skill: 2 }); return 'ทหารฝรั่งเศส 636 นายของนายพลเดฟาร์จขึ้นบกมาประจำป้อมบางกอกและมะริด ขุนนางไทยไม่พอใจ';
  } },
  { id: 'revolution', at: D(1688, 5, 18), until: D(1689, 1, 1), run(st, geo) { // 2231: สมเด็จพระนารายณ์ประชวร พระเพทราชายึดอำนาจ ล้อมป้อมบางกอก
    if (!free(st, 'ayutthaya')) return false; const co = st.countries.ayutthaya;
    Object.assign(co, { name: 'กรุงศรีอยุธยา (สมเด็จพระเพทราชา)', ruler: 'สมเด็จพระเพทราชา', born: 1632 });
    const f = has(st, 'france') && st.armies.some(a => a.owner === 'france' && a.prov === P(geo, 'bangkok')) && war(st, geo, 'ayutthaya', 'france', D(1688, 11, 13), 'white');
    if (f) for (const a of st.armies) if (a.owner === 'ayutthaya' && !a.path) { a.goal = P(geo, 'bangkok'); break; }
    return 'สมเด็จพระนารายณ์ประชวรหนักที่ลพบุรี พระเพทราชายึดอำนาจ ประหารฟอลคอน แล้วขึ้นครองราชย์' + (f ? ' ทัพไทยล้อมป้อมฝรั่งเศสที่บางกอก' : '');
  } },
  { id: 'french-leave', at: D(1688, 11, 13), until: D(1689, 6, 1), run(st, geo) { // 2231: ฝรั่งเศสถอนทหารออกจากบางกอก
    const n = st.armies.length; st.armies = st.armies.filter(a => !(a.owner === 'france' && a.general?.name === 'นายพลเดฟาร์จ'));
    return n !== st.armies.length && 'ทหารฝรั่งเศสยอมถอนออกจากป้อมบางกอก ล่องเรือกลับไป ไทยปิดประเทศต่อชาติตะวันตกไปนาน';
  } },
];

// ---------- the long road to today: colonies come and go by region boxes [lon0, lon1, lat0, lat1] ----------
const inBox = (geo, i, boxes) => { const s = geo.seats[i]; return boxes.some(([a, b, c, d]) => s.lon >= a && s.lon < b && s.lat >= c && s.lat < d); };
const siam = st => ['thonburi', 'ayutthaya'].find(id => st.countries[id]);
// realms left with no land are gone; a lost capital moves to another province
function tidy(st) {
  for (const [id, co] of Object.entries(st.countries)) {
    if (id === st.player) continue; const own = st.provinces.map((p, i) => i).filter(i => st.provinces[i].owner === id);
    if (own.length) { if (st.provinces[co.capital]?.owner !== id) co.capital = own[0]; continue; }
    for (const p of st.provinces) if (p.controller === id) { p.controller = p.owner; delete p.siege; } removeRealm(st, id);
  }
}
const cede = (st, geo, boxes, from, to) => { let n = 0; st.provinces.forEach((p, i) => { if (p.owner && p.owner !== st.player && p.owner !== to && from.includes(p.owner) && inBox(geo, i, boxes)) { p.owner = p.controller = to; delete p.siege; n++; } }); return n; };
// `by` takes the region from `from`; a player in the way gets the war instead, and a player who is `by` only hears of it
const colony = (id, at, by0, from, boxes, text, men = 30000) => ({ id, at, until: at + 730, run(st, geo) {
  const by = by0 === 'siam' ? siam(st) : by0; if (!by || !has(st, by)) return false; const hit = from.filter(f => st.countries[f]); if (!hit.length) return false;
  if (by === st.player) return said('hint', text);
  const mine = st.provinces.map((p, i) => i).filter(i => st.provinces[i].owner === st.player && hit.includes(st.player) && inBox(geo, i, boxes));
  if (mine.length && !atWar(st, by, st.player) && war(st, geo, by, st.player, st.day + 730, 'annex')) {
    const from0 = st.provinces.map((p, i) => i).filter(i => st.provinces[i].controller === by).sort((i, j) => dist(geo.seats[i], geo.seats[mine[0]]) - dist(geo.seats[j], geo.seats[mine[0]]))[0];
    if (from0 != null) army(st, by, from0, { [st.countries[by].tech.land >= 5 ? 'rifles' : 'musket']: men }, { name: 'แม่ทัพ' + st.countries[by].name.replace(/\s*\(.*\)/, ''), skill: 2 }, mine[0]);
  }
  const n = cede(st, geo, boxes, hit, by); tidy(st); return (n || mine.length) ? text + (mine.length ? ' และยกทัพมาหาดินแดนของท่าน!' : '') : false;
} });
// a new (or reborn) realm takes its seat and the region from `from`
const rise = (id, at, rid, name, color, seat, boxes, from, ruler, born, text, extra) => ({ id, at, until: at + 730, run(st, geo) {
  const s = P(geo, seat); if (s == null || st.countries[rid] || !st.provinces[s].owner || st.provinces[s].owner === st.player || !from.includes(st.provinces[s].owner)) return false;
  addRealm(st, geo, { id: rid, name, color, prov: s, men: 5000, force: true }); cede(st, geo, boxes, from, rid);
  Object.assign(st.countries[rid], { ruler, born, passive: true, tech: { land: Math.max(2, ...from.map(f => st.countries[f]?.tech.land || 2)) } }); extra?.(st, geo); tidy(st); return text;
} });
const rename = (id, at, rid, name, ruler, born, text) => ({ id, at, until: at + 365, run(st) {
  if (!free(st, rid)) return false; const co = st.countries[rid]; Object.assign(co, { ...(name ? { name } : {}), ...(ruler ? { ruler, born } : {}) }); return text || `${ruler} ขึ้นเป็นผู้นำ${co.name}`;
} });
const king = (at, ruler, born, name) => ({ id: 'siam-' + at, at, until: at + 365, run(st) {
  const s = siam(st); if (!free(st, s)) return false; Object.assign(st.countries[s], { ruler, born, ...(name ? { name } : {}) }); return `${ruler} ขึ้นครองราชย์${name ? ' · ' + name : ''}`;
} });
// a historical epidemic breaks out in these towns and spreads from there like any other
const epidemic = (id, at, seats, text, months = 6) => ({ id, at, until: at + 365, run(st, geo) { return seats.filter(x => P(geo, x) != null && outbreak(st, P(geo, x), null, months, true)).length > 0 && text; } });
const WEST = new Set(['usa', 'canada', 'britain', 'france', 'spain', 'portugal', 'dutch', 'prussia', 'habsburg', 'russia', 'sweden', 'denmark', 'poland']);
const techAt = y => y < 1700 ? 2 : y < 1800 ? 3 : y < 1860 ? 4 : y < 1900 ? 5 : y < 1940 ? 6 : y < 1960 ? 7 : y < 1990 ? 8 : y < 2010 ? 9 : 10;
const BRIDGE = [ // พ.ศ. 2231-2307: Ayutthaya's last century, until the world of 1764
  { id: 'unscript-1689', at: D(1689, 1, 1), until: D(1690, 1, 1), run(st) { for (const [id, co] of Object.entries(st.countries)) if (!['ayutthaya', 'ava'].includes(id)) delete co.scripted; return null; } }, // other courts now follow the dice
  king(D(1703, 2, 5), 'สมเด็จพระเจ้าเสือ', 1661, 'กรุงศรีอยุธยา (พระเจ้าเสือ)'), king(D(1709, 1, 1), 'สมเด็จพระเจ้าอยู่หัวท้ายสระ', 1678, 'กรุงศรีอยุธยา (พระเจ้าท้ายสระ)'),
  king(D(1733, 1, 13), 'สมเด็จพระเจ้าอยู่หัวบรมโกศ', 1680, 'กรุงศรีอยุธยา (พระเจ้าบรมโกศ)'), king(D(1758, 5, 1), 'สมเด็จพระเจ้าเอกทัศ', 1718, 'กรุงศรีอยุธยา (พระเจ้าเอกทัศ)'),
  rise('lanxang-split', D(1707, 6, 1), 'luangprabang', 'อาณาจักรหลวงพระบาง', '#5d8fa8', 'luangprabang', [[99, 104, 19.2, 23]], ['lanxang'], 'พระเจ้ากิงกิสราช', 1680, 'ล้านช้างแตกเป็นสอง หลวงพระบางแยกจากเวียงจันทน์',
    st => { if (st.countries.lanxang && st.player !== 'lanxang') Object.assign(st.countries.lanxang, { name: 'อาณาจักรเวียงจันทน์' }); }),
  rise('champasak-split', D(1713, 6, 1), 'champasak', 'อาณาจักรจำปาศักดิ์', '#a87b5d', 'champasak', [[104, 108.5, 12.5, 16]], ['lanxang', 'vientiane'], 'เจ้าสร้อยศรีสมุทรพุทธางกูร', 1693, 'จำปาศักดิ์แยกตัวเป็นอาณาจักรที่สามของลาว'),
  { id: 'vientiane-id', at: D(1713, 7, 1), until: D(1764, 1, 1), run(st, geo) { // the 1764 script knows Vientiane by its own id
    const l = st.countries.lanxang; if (!l || st.player === 'lanxang' || st.countries.vientiane) return false;
    const s = l.capital; for (const p of st.provinces) { if (p.owner === 'lanxang') p.owner = '_'; if (p.controller === 'lanxang') p.controller = '_'; }
    for (const a of st.armies) if (a.owner === 'lanxang') a.owner = '_'; const co = { ...l, allies: [], access: [] }; removeRealm(st, 'lanxang'); st.countries.vientiane = co; // ponytail: the renamed realm starts without ties (removeRealm already cut the other side)
    for (const p of st.provinces) { if (p.owner === '_') p.owner = 'vientiane'; if (p.controller === '_') p.controller = 'vientiane'; } for (const a of st.armies) if (a.owner === '_') a.owner = 'vientiane';
    co.capital = s; return null;
  } },
  rise('hatien-rise', D(1708, 1, 1), 'hatien', 'ฮาเตียน (ม่อกื๋ว)', '#3d7d6e', 'hatien', [[104, 105.3, 9.8, 10.8]], ['khmer'], 'ม่อกื๋ว', 1655, 'ม่อกื๋วตั้งเมืองฮาเตียน ขอขึ้นกับเจ้าเหงียน',
    st => { if (st.countries.nguyen) st.countries.hatien.overlord = 'nguyen'; }),
  rename('uk', D(1707, 5, 1), 'britain', 'สหราชอาณาจักร (บริเตนใหญ่)', null, null, 'อังกฤษรวมกับสกอตแลนด์เป็นสหราชอาณาจักร'),
  { id: 'eve-of-war', at: D(1764, 1, 2), until: D(1764, 6, 1), run(st) { // the 1764 script expects Burma's 40,000 and Ayutthaya's tired 50,000
    const top = (id, n, cap) => { if (!free(st, id)) return; const as = st.armies.filter(a => a.owner === id), m = as.reduce((k, a) => k + armyMen(a), 0); if (!as.length) return;
      const f = cap ? Math.min(1, n / Math.max(1, m)) : Math.max(1, n / Math.max(1, m)); for (const a of as) for (const u in a.units) a.units[u] = Math.max(1, Math.round(a.units[u] * f)); };
    top('ava', 40000, false); top('ayutthaya', 50000, true); return null;
  } },
  rename('konbaung', D(1752, 2, 29), 'ava', 'พม่า (ราชวงศ์คองบอง)', 'พระเจ้าอลองพญา', 1714, 'อลองพญาตั้งราชวงศ์คองบอง รวมพม่าและมอญเป็นหนึ่ง'),
  { id: 'alaungpaya', at: D(1759, 12, 1), until: D(1760, 6, 1), run(st, geo) { // 2303: อลองพญาล้อมกรุงศรีอยุธยา แล้วถอยเพราะประชวร
    return said(campaign(st, geo, 'ava', siam(st), 'tavoy', 'ayutthaya', 30000, { name: 'พระเจ้าอลองพญา', skill: 3 }, D(1760, 5, 15)), 'พระเจ้าอลองพญายกทัพมาล้อมกรุงศรีอยุธยา แต่ประชวรหนักต้องถอยทัพกลับ');
  } },
  rename('naungdawgyi', D(1760, 5, 11), 'ava', null, 'พระเจ้ามังลอก', 1734), rename('hsinbyushin-crown', D(1763, 11, 28), 'ava', null, 'พระเจ้ามังระ', 1736),
  // the Americas and Africa, 2200-2307
  colony('new-amsterdam', D(1664, 9, 8), 'britain', ['dutch'], [[-80, -70, 38, 45]], 'อังกฤษยึดนิวอัมสเตอร์ดัม เปลี่ยนชื่อเป็นนิวยอร์ก'),
  colony('tayasal', D(1697, 3, 13), 'spain', ['maya'], [[-180, 180, -90, 90]], 'สเปนตีเมืองตายาซัล อาณาจักรมายาแห่งสุดท้ายล่มสลาย'),
  colony('ryswick', D(1697, 9, 20), 'france', ['spain'], [[-74.5, -71.5, 17.5, 20.1]], 'สนธิสัญญาริสวิก สเปนยกแซงต์โดมังก์ให้ฝรั่งเศส'),
  colony('fort-jesus', D(1698, 12, 13), 'oman', ['portugal'], [[38, 41, -10, -3]], 'โอมานตีป้อมเยซูที่มอมบาซาแตก ชายฝั่งสวาฮีลีเป็นของโอมาน'),
  colony('louisiane', D(1718, 5, 7), 'france', ['neutral'], [[-95, -85, 28, 33]], 'ฝรั่งเศสตั้งเมืองนิวออร์ลีนส์ อาณานิคมหลุยเซียนา'),
  rise('timbuktu-free', D(1737, 1, 1), 'timbuktu', 'ปาชาลิกทิมบักตู', '#c9a26b', 'timbuktu', [[-6, 0, 14, 19]], ['morocco'], 'ปาชาแห่งทิมบักตู', 1690, 'ทิมบักตูเลิกขึ้นกับโมร็อกโก'),
  colony('paris-1763', D(1763, 2, 10), 'britain', ['france'], [[-90, -50, 40, 60]], 'สนธิสัญญาปารีส ฝรั่งเศสเสียแคนาดาให้อังกฤษ'),
  colony('louisiana-spain', D(1763, 2, 11), 'spain', ['france'], [[-95, -85, 28, 33]], 'ฝรั่งเศสยกหลุยเซียนาให้สเปน'),
  // Asia's courts, 2200-2307 (asia.js)
  colony('manado', D(1661, 6, 1), 'dutch', ['spain'], [[122, 126, 0, 3]], 'ดัตช์ตั้งป้อมที่มานาโด สเปนถอยออกจากสุลาเวสีเหนือ'), colony('jaffna', D(1658, 6, 23), 'dutch', ['portugal'], [[79, 82, 8.8, 10]], 'ดัตช์ตีจาฟนาแตก โปรตุเกสหมดอำนาจในลังกา'),
  colony('koxinga', D(1662, 2, 1), 'zheng', ['dutch'], [[119, 123, 21.5, 26]], 'เจิ้งเฉิงกง (โคซินกา) ยึดป้อมเซลันเดีย ขับดัตช์ออกจากไต้หวัน'), colony('xiamen', D(1663, 11, 1), 'qing', ['zheng'], [[117, 119, 23.5, 26]], 'ทัพชิงยึดเซี่ยเหมินได้ ตระกูลเจิ้งถอยไปไต้หวัน'),
  colony('cochin', D(1663, 1, 7), 'dutch', ['portugal'], [[75.5, 77, 9, 11]], 'ดัตช์ยึดโคชินจากโปรตุเกส'), colony('bombay', D(1665, 2, 18), 'britain', ['portugal'], [[72, 73.5, 18.5, 19.8]], 'โปรตุเกสยกบอมเบย์ให้อังกฤษเป็นสินสมรส'),
  colony('chittagong', D(1666, 1, 27), 'mughal', ['arakan'], [[91, 92.6, 21.8, 23]], 'โมกุลยึดจิตตะกองจากยะไข่'), colony('gowa', D(1669, 6, 24), 'dutch', ['bugis'], [[118.9, 119.8, -6, -4.6]], 'ดัตช์กับอารุง ปาลักกาตีป้อมซอมบาโอปูแตก มากัสซาร์เป็นของ VOC'),
  colony('gauhati', D(1682, 8, 1), 'ahom', ['mughal'], [[91, 92.6, 25.6, 27]], 'อาหมชิงคุวาหาฏีคืนจากโมกุล'), colony('mac-end', D(1677, 9, 1), 'trinh', ['mac'], [[-180, 180, -90, 90]], 'เจ้าตรินห์ตีกาวบั่ง สิ้นราชวงศ์หมัก'),
  colony('pondicherry', D(1674, 2, 4), 'france', ['bijapur'], [[79.6, 80.1, 11.5, 12.1]], 'ฝรั่งเศสตั้งสถานีที่ปอนดิเชอร์รี'), colony('gingee', D(1677, 7, 1), 'maratha', ['bijapur'], [[78.8, 80, 12, 12.6]], 'ศิวาจีตีป้อมจินจี'),
  colony('dzungar-yarkand', D(1680, 6, 1), 'dzungar', ['yarkand'], [[-180, 180, -90, 90]], 'กัลดันข่านแห่งจุงการ์ยึดข่านาตยาร์คันด์'), colony('taiwan-qing', D(1683, 10, 3), 'qing', ['zheng'], [[-180, 180, -90, 90]], 'ตระกูลเจิ้งยอมแพ้ ไต้หวันเป็นของราชวงศ์ชิง'),
  colony('bijapur-falls', D(1686, 9, 12), 'mughal', ['bijapur'], [[-180, 180, -90, 90]], 'เอารังเซบตีพีชปุระแตก'), colony('bangalore', D(1687, 7, 10), 'mysore', ['mughal'], [[77, 78.2, 12.6, 13.4]], 'ไมซอร์ได้บังคาลอร์จากโมกุล'), colony('hooghly', D(1690, 8, 24), 'britain', ['mughal'], [[87.9, 88.9, 21.5, 23]], 'อังกฤษตั้งสถานีการค้าที่กัลกัตตา'),
  colony('khalkha-qing', D(1691, 5, 30), 'qing', ['khalkha'], [[-180, 180, -90, 90]], 'ข่านมองโกลคัลคาอ่อนน้อมต่อจักรพรรดิคังซี'), colony('saigon', D(1698, 2, 1), 'nguyen', ['khmer'], [[106.2, 107.5, 10.2, 11.3]], 'เหงียนหืว์กั๋ญตั้งซาดิ่ญ ไพรนครเป็นของเจ้าเหงียน'),
  rise('nizam-1724', D(1724, 10, 11), 'nizam', 'ไฮเดอราบาด (นิซาม)', '#a07a9a', 'hyderabad', [[74.8, 85, 15.5, 20.5]], ['mughal'], 'นิซาม อุลมุลก์', 1671, 'นิซามแห่งไฮเดอราบาดตั้งตนเป็นอิสระจากโมกุล'),
  colony('kokonor', D(1724, 3, 1), 'qing', ['khoshut'], [[-180, 180, -90, 90]], 'ราชวงศ์ชิงปราบโฮชูต ชิงไห่เป็นของจีน'),
  colony('madurai-falls', D(1739, 6, 1), 'nizam', ['madurai'], [[-180, 180, -90, 90]], 'สิ้นราชวงศ์นายกแห่งมทุไร แคว้นตกเป็นของฝ่ายกรณาฏกะ'), colony('gond-falls', D(1743, 1, 1), 'maratha', ['gond'], [[-180, 180, -90, 90]], 'มราฐาตระกูลโภสเลยึดโกณฑวานะ'), colony('java-1743', D(1743, 11, 11), 'dutch', ['mataram'], [[108, 113.5, -7.4, -6]], 'มะตะรัมยกชายฝั่งเหนือของชวาให้ VOC'),
  colony('dzungar-falls', D(1757, 6, 1), 'qing', ['dzungar'], [[-180, 180, -90, 90]], 'จักรพรรดิเฉียนหลงพิชิตจุงการ์ ได้ซินเจียง'), colony('plassey', D(1757, 6, 23), 'britain', ['mughal'], [[84, 92.5, 21.8, 26]], 'ศึกปลาศี อังกฤษคุมเบงกอล'), colony('keladi-falls', D(1763, 3, 1), 'mysore', ['keladi'], [[-180, 180, -90, 90]], 'ไฮเดอร์ อาลีแห่งไมซอร์ยึดเพทนูร์'),
  colony('mekong-delta', D(1757, 1, 1), 'nguyen', ['khmer'], [[105.3, 107, 9, 10.7]], 'เจ้าเหงียนได้ดินแดนปากแม่น้ำโขงทั้งหมด'),
  colony('lanna-burma', D(1763, 1, 1), 'ava', ['lanna'], [[-180, 180, -90, 90]], 'พม่ายึดเชียงใหม่ ล้านนาตกเป็นของพม่าโดยตรง'),
];
const MODERN = [ // พ.ศ. 2325 → ปัจจุบัน
  ...[[1809, 'พระบาทสมเด็จพระพุทธเลิศหล้านภาลัย', 1767], [1824, 'พระบาทสมเด็จพระนั่งเกล้าเจ้าอยู่หัว', 1788], [1851, 'พระบาทสมเด็จพระจอมเกล้าเจ้าอยู่หัว', 1804], [1868, 'พระบาทสมเด็จพระจุลจอมเกล้าเจ้าอยู่หัว', 1853],
    [1910, 'พระบาทสมเด็จพระมงกุฎเกล้าเจ้าอยู่หัว', 1881], [1925, 'พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว', 1893], [1935, 'พระบาทสมเด็จพระเจ้าอยู่หัวอานันทมหิดล', 1925], [1946, 'พระบาทสมเด็จพระบรมชนกาธิเบศร มหาภูมิพลอดุลยเดชมหาราช', 1927],
    [2016, 'พระบาทสมเด็จพระวชิรเกล้าเจ้าอยู่หัว', 1952]].map(([y, r, b]) => king(D(y, y === 1809 ? 9 : 6, 1), r, b)),
  rename('bodawpaya', D(1782, 2, 11), 'ava', null, 'พระเจ้าปดุง', 1745),
  // Asia's courts, 2310 → today (asia.js)
  colony('calicut', D(1766, 4, 1), 'mysore', ['calicut'], [[-180, 180, -90, 90]], 'ไฮเดอร์ อาลียึดกาลิกัต'), rename('gorkha', D(1768, 9, 25), 'nepal', 'เนปาล (ราชวงศ์ชาห์ กอร์ข่า)', 'ปฤถวีนารายัณ ชาห์', 1723, 'กอร์ข่ายึดหุบเขากาฐมาณฑุ รวมเนปาลเป็นหนึ่ง'),
  colony('unite-rest', D(1771, 1, 1), 'siam', ['phitsanulok', 'fang', 'phimai', 'nakhonsi'], [[-180, 180, -90, 90]], 'ชุมนุมที่เหลืออ่อนน้อมต่อกรุงธนบุรี สยามรวมเป็นหนึ่ง'),
  colony('plain-back', D(1770, 7, 1), 'siam', ['ava'], [[99.3, 101.8, 12.9, 17.4]], 'กรุงธนบุรีได้กรุงเก่าและลุ่มเจ้าพระยาคืนจากพม่าครบ'),
  colony('lanna-siam', D(1776, 1, 1), 'siam', ['ava'], [[98.3, 101.2, 17.5, 20.1]], 'หัวเมืองล้านนาสวามิภักดิ์ต่อกรุงธนบุรี พม่าเหลือแค่เชียงแสน'), colony('chiangsaen', D(1804, 6, 1), 'siam', ['ava'], [[99.9, 100.5, 20, 20.6]], 'ทัพสยามและล้านนาตีเชียงแสนแตก พม่าหมดอำนาจในล้านนา'),
  colony('mergui-ava', D(1765, 1, 11), 'ava', ['ayutthaya'], [[98, 99.1, 11.8, 12.8]], 'พม่ายึดมะริดและตะนาวศรี'), colony('phuan-siam', D(1779, 6, 1), 'vientiane', ['phuan'], [[-180, 180, -90, 90]], 'เมืองพวนขึ้นกับเวียงจันทน์'), colony('siamreap', D(1795, 1, 1), 'siam', ['khmer'], [[102.9, 104.2, 12.8, 14]], 'สยามปกครองพระตะบองและเสียมราฐ'),
  colony('patani-falls', D(1786, 11, 1), 'siam', ['pattani', 'songkhla'], [[-180, 180, -90, 90]], 'สยามตีปัตตานีแตก'), colony('kedah-siam', D(1821, 11, 12), 'siam', ['kedah', 'kelantan', 'terengganu'], [[-180, 180, -90, 90]], 'สยามคุมไทรบุรี กลันตัน ตรังกานูเป็นประเทศราช'), colony('champa-end', D(1832, 6, 1), 'nguyen', ['champa'], [[-180, 180, -90, 90]], 'จักรพรรดิมิญหมั่งยุบปาณฑุรังคะ สิ้นอาณาจักรจามปา'),
  colony('champasak-siam', D(1829, 1, 1), 'siam', ['champasak', 'vientiane'], [[-180, 180, -90, 90]], 'จำปาศักดิ์และหัวเมืองลาวอีสานเป็นของสยาม'), colony('sipsong-qing', D(1895, 6, 20), 'qing', ['sipsong'], [[-180, 180, -90, 90]], 'สิบสองปันนาเป็นของจีน'), colony('manipur', D(1891, 9, 1), 'britain', ['manipur', 'tripura', 'koch', 'ahom', 'sikkim'], [[-180, 180, -90, 90]], 'อังกฤษคุมอัสสัม มณีปุระ และรัฐเชิงเขาหิมาลัย'),
  colony('ryukyu', D(1879, 4, 4), 'japan', ['ryukyu', 'ainu'], [[-180, 180, -90, 90]], 'ญี่ปุ่นผนวกริวกิวเป็นจังหวัดโอกินาวะ และรวมฮอกไกโดแล้ว'), colony('korea', D(1910, 8, 29), 'japan', ['joseon'], [[-180, 180, -90, 90]], 'ญี่ปุ่นผนวกเกาหลี'), rise('korea-free', D(1948, 8, 15), 'joseon', 'เกาหลีใต้ (สาธารณรัฐเกาหลี)', '#5a7ab0', 'hanseong', [[125, 130, 33, 38]], ['japan'], 'อี ซึงมัน', 1875, 'ตั้งสาธารณรัฐเกาหลีทางใต้'),
  rise('korea-north', D(1948, 9, 9), 'dprk', 'เกาหลีเหนือ', '#a83a3a', 'pyongyang', [[124, 131, 38, 43]], ['japan'], 'คิม อิลซ็อง', 1912, 'ตั้งสาธารณรัฐประชาธิปไตยประชาชนเกาหลีทางเหนือ'), rise('mongolia', D(1921, 7, 11), 'mongolia', 'มองโกเลีย', '#8fa86a', 'urga', [[88, 117, 44, 52]], ['qing'], 'ดัมดิน ซุคบาตาร์', 1893, 'มองโกเลียประกาศเอกราช'),
  colony('cochin-br', D(1795, 10, 20), 'britain', ['dutch'], [[75.5, 77, 9, 11]], 'อังกฤษยึดโคชินจากดัตช์'), colony('chan-back', D(1907, 6, 1), 'siam', ['france'], [[101.6, 102.4, 12, 13]], 'ฝรั่งเศสคืนจันทบุรีและตราดให้สยาม'),
  colony('rajasthan', D(1949, 3, 30), 'india', ['pakistan'], [[71.6, 76, 23, 28]], 'รัฐราชปุตรวมเป็นรัฐราชสถานของอินเดีย'), colony('pondy-india', D(1954, 11, 1), 'india', ['france'], [[79, 81, 11, 13]], 'ฝรั่งเศสคืนปอนดิเชอร์รีให้อินเดีย'),
  colony('goa', D(1961, 12, 19), 'india', ['portugal'], [[73, 75, 14.5, 16]], 'อินเดียยึดกัวคืนจากโปรตุเกส'), colony('macau', D(1999, 12, 20), 'qing', ['portugal'], [[113, 114, 21.5, 23]], 'โปรตุเกสคืนมาเก๊าให้จีน'),
  colony('tibet-prc', D(1951, 5, 23), 'qing', ['tibet'], [[-180, 180, -90, 90]], 'ทิเบตเข้าเป็นส่วนหนึ่งของจีน'),
  colony('rajputs', D(1818, 7, 1), 'britain', ['rajput', 'mewar', 'kutch', 'gond', 'tanjore', 'carnatic', 'calicut', 'venad', 'madurai'], [[-180, 180, -90, 90]], 'รัฐราชปุตและรัฐทางใต้ของอินเดียอยู่ใต้อารักขาอังกฤษ'), colony('ladakh', D(1846, 3, 16), 'britain', ['ladakh'], [[-180, 180, -90, 90]], 'ลาดักรวมกับแคชเมียร์ใต้อารักขาอังกฤษ'),
  colony('banten-falls', D(1808, 11, 22), 'dutch', ['banten'], [[-180, 180, -90, 90]], 'ดัตช์ยุบสุลต่านบันเตน'), colony('sumatra', D(1838, 1, 1), 'dutch', ['minang', 'palembang'], [[-180, 180, -90, 90]], 'สงครามปาดรีจบ ดัตช์คุมสุมาตราตอนกลางและใต้'), colony('borneo', D(1863, 1, 1), 'dutch', ['banjar', 'kutai', 'sambas', 'jambi', 'deli'], [[-180, 180, -90, 90]], 'ดัตช์ผนวกบันจาร์มาซินและรัฐชายฝั่ง'),
  colony('malay-states', D(1874, 1, 20), 'britain', ['perak', 'aceh'], [[100.3, 101.9, 3.4, 6]], 'สนธิสัญญาปังกอร์ อังกฤษคุมเประ'), colony('johor-br', D(1885, 12, 11), 'britain', ['johor'], [[102, 104.4, 1.2, 6]], 'ยะโฮร์และปาหังอยู่ใต้อารักขาอังกฤษ'), colony('bali-falls', D(1908, 4, 28), 'dutch', ['bali', 'ternate', 'tidore', 'bugis', 'aceh'], [[-180, 180, -90, 90]], 'ดัตช์ยึดบาหลีและหมู่เกาะเครื่องเทศ'),
  colony('arakan-burma', D(1785, 1, 1), 'ava', ['arakan'], [[-180, 180, -90, 90]], 'พระเจ้าปดุงตีได้ยะไข่'),
  { id: 'nine-armies', at: D(1785, 11, 1), until: D(1786, 6, 1), run(st, geo) { // 2328: สงครามเก้าทัพ
    return said(campaign(st, geo, 'ava', siam(st), 'mottama', 'kanchanaburi', 40000, { name: 'พระเจ้าปดุง', skill: 2 }, D(1786, 3, 1)), 'สงครามเก้าทัพ พระเจ้าปดุงยกทัพใหญ่เก้าทัพเข้าตีสยาม');
  } },
  colony('mysore-falls', D(1799, 5, 4), 'britain', ['mysore'], [[-180, 180, -90, 90]], 'อังกฤษตีศรีรังคปัฏฏนะ ไมซอร์ล่ม'),
  colony('gia-long', D(1802, 6, 1), 'nguyen', ['trinh', 'tayson'], [[-180, 180, -90, 90]], 'เหงียนฟุกอั๊ญรวมเวียดนามทั้งประเทศ ขึ้นเป็นจักรพรรดิยาลอง'),
  rename('gia-long-name', D(1802, 6, 2), 'nguyen', 'เวียดนาม (ราชวงศ์เหงียน)', 'จักรพรรดิยาลอง', 1762),
  colony('ceylon', D(1815, 3, 2), 'britain', ['kandy', 'dutch'], [[79, 82.5, 5.5, 10]], 'อังกฤษยึดลังกาทั้งเกาะ'),
  colony('maratha-falls', D(1818, 6, 1), 'britain', ['maratha'], [[-180, 180, -90, 90]], 'อังกฤษชนะสงครามมราฐา คุมอินเดียตอนกลาง'),
  rename('netherlands', D(1799, 12, 31), 'dutch', 'เนเธอร์แลนด์', null, null, 'บริษัท VOC ล้มละลาย รัฐบาลเนเธอร์แลนด์รับอาณานิคมไปปกครองเอง'),
  colony('anglo-dutch', D(1824, 3, 17), 'britain', ['dutch'], [[101, 104.5, 1, 3]], 'สนธิสัญญาอังกฤษ–ดัตช์ มะละกาเป็นของอังกฤษ'),
  colony('burma-war-1', D(1826, 2, 24), 'britain', ['ava'], [[91, 95, 17.5, 23], [97, 99.5, 10, 16.8]], 'สงครามอังกฤษ–พม่าครั้งที่ 1 อังกฤษได้ยะไข่และตะนาวศรี'),
  colony('anouvong', D(1828, 6, 1), 'siam', ['vientiane'], [[-180, 180, -90, 90]], 'กบฏเจ้าอนุวงศ์ สยามตีเวียงจันทน์แตก ผนวกเข้าเป็นของสยาม'),
  colony('java', D(1830, 3, 28), 'dutch', ['mataram'], [[-180, 180, -90, 90]], 'สงครามชวาจบ ดัตช์คุมชวาทั้งเกาะ'),
  colony('punjab', D(1849, 3, 29), 'britain', ['sikh'], [[-180, 180, -90, 90]], 'อังกฤษผนวกปัญจาบ จักรวรรดิสิกข์ล่ม'),
  colony('burma-war-2', D(1852, 12, 20), 'britain', ['ava'], [[94, 98, 15.5, 19.5]], 'สงครามอังกฤษ–พม่าครั้งที่ 2 อังกฤษได้พม่าตอนล่าง'),
  { id: 'bowring', at: D(1855, 4, 18), until: D(1856, 1, 1), run(st) { const s = siam(st); if (!has(st, s, 'britain')) return false; like(st, s, 'britain', 30); if (st.player !== s) st.countries[s].treaty = 'britain'; return 'สยามทำสนธิสัญญาเบาว์ริงกับอังกฤษ เปิดการค้าเสรี'; } },
  colony('raj', D(1858, 8, 2), 'britain', ['mughal', 'awadh', 'nizam', 'maratha', 'mysore', 'durrani'], [[-180, 180, -90, 90]], 'จักรวรรดิโมกุลสิ้นสุด อินเดียเป็นของราชบัลลังก์อังกฤษ'),
  colony('cochinchina', D(1862, 6, 5), 'france', ['nguyen', 'hatien'], [[103, 108, 8.5, 11.5]], 'ฝรั่งเศสยึดโคชินจีน (ไซ่ง่อน)'),
  { id: 'cambodia-fr', at: D(1863, 8, 11), until: D(1864, 8, 1), run(st) { if (!free(st, 'khmer') || !has(st, 'france')) return false; st.countries.khmer.overlord = st.countries.khmer.tutor = 'france'; return 'กัมพูชาเป็นรัฐในอารักขาของฝรั่งเศส'; } },
  rename('meiji', D(1868, 1, 3), 'japan', 'ญี่ปุ่น (จักรวรรดิเมจิ)', 'จักรพรรดิเมจิ', 1852, 'การฟื้นฟูเมจิ ญี่ปุ่นปฏิรูปเป็นชาติสมัยใหม่'),
  rename('germany', D(1871, 1, 18), 'prussia', 'จักรวรรดิเยอรมัน', 'จักรพรรดิวิลเฮล์มที่ 1', 1797, 'ปรัสเซียรวมเยอรมนีเป็นจักรวรรดิ'),
  colony('philippine-south', D(1878, 7, 1), 'spain', ['sulu', 'maguindanao'], [[-180, 180, -90, 90]], 'สเปนปราบสุลู–มากินดาเนา คุมฟิลิปปินส์ใต้'),
  colony('burma-war-3', D(1885, 11, 29), 'britain', ['ava'], [[-180, 180, -90, 90]], 'สงครามอังกฤษ–พม่าครั้งที่ 3 พระเจ้าธีบอถูกเนรเทศ พม่าเป็นอาณานิคมอังกฤษ'),
  { id: 'indochina', at: D(1887, 10, 17), until: D(1888, 6, 1), run(st) { if (!free(st, 'nguyen') || !has(st, 'france')) return false; Object.assign(st.countries.nguyen, { overlord: 'france', name: 'เวียดนาม (อินโดจีนฝรั่งเศส)' }); return 'ฝรั่งเศสตั้งอินโดจีนฝรั่งเศส เวียดนามอยู่ใต้อารักขา'; } },
  colony('paknam', D(1893, 10, 3), 'france', ['thonburi', 'ayutthaya', 'luangprabang', 'champasak', 'vientiane'], [[101, 105, 17.8, 23], [100.9, 101, 19.5, 23], [104.75, 108, 13.5, 17.8]], 'วิกฤตการณ์ ร.ศ. 112 สยามเสียดินแดนฝั่งซ้ายแม่น้ำโขง (ลาว) ให้ฝรั่งเศส'),
  colony('aceh-war', D(1904, 1, 1), 'dutch', ['aceh', 'bugis', 'johor', 'banjar'], [[94, 98.5, 2, 6.5], [118, 122, -6, -2], [103.5, 105.5, 0, 1.3]], 'ดัตช์ปราบอาเจะห์และหมู่เกาะ คุมอินเดียตะวันออกทั้งหมด'),
  colony('battambang', D(1907, 3, 23), 'france', ['thonburi', 'ayutthaya'], [[102, 104.5, 12.5, 14.2]], 'สยามยกพระตะบอง เสียมราฐ ศรีโสภณ ให้ฝรั่งเศส'),
  colony('kedah', D(1909, 3, 10), 'britain', ['thonburi', 'ayutthaya'], [[99, 103.5, 1, 6.6]], 'สนธิสัญญาอังกฤษ–สยาม สยามยกไทรบุรี กลันตัน ตรังกานู ปะลิส ให้อังกฤษ'),
  rename('roc', D(1912, 2, 12), 'qing', 'จีน (สาธารณรัฐ)', 'ประธานาธิบดีซุน ยัตเซ็น', 1866, 'ราชวงศ์ชิงล่ม จีนเป็นสาธารณรัฐ'),
  { id: 'ww1', at: D(1917, 7, 22), until: D(1918, 1, 1), run(st) { return 'สงครามโลกครั้งที่ 1 สยามประกาศสงครามกับฝ่ายมหาอำนาจกลาง ส่งทหารอาสาไปยุโรป'; } },
  rename('ussr', D(1922, 12, 30), 'russia', 'สหภาพโซเวียต', 'วลาดีมีร์ เลนิน', 1870, 'การปฏิวัติรัสเซีย ตั้งสหภาพโซเวียต'),
  rename('turkey', D(1923, 10, 29), 'ottoman', 'ตุรกี (สาธารณรัฐ)', 'มุสตาฟา เคมาล อตาเติร์ก', 1881, 'จักรวรรดิออตโตมันล่ม ตั้งสาธารณรัฐตุรกี'),
  { id: 'siam-1932', at: D(1932, 6, 24), until: D(1933, 1, 1), run(st) { const s = siam(st); if (!free(st, s)) return false; st.countries[s].name = 'สยาม (ระบอบรัฐธรรมนูญ)'; return 'คณะราษฎรเปลี่ยนแปลงการปกครอง สยามเป็นราชาธิปไตยภายใต้รัฐธรรมนูญ'; } },
  { id: 'thailand', at: D(1939, 6, 24), until: D(1940, 1, 1), run(st) { const s = siam(st); if (!free(st, s)) return false; st.countries[s].name = 'ประเทศไทย'; return 'เปลี่ยนชื่อประเทศจากสยามเป็นประเทศไทย'; } },
  { id: 'ww2-asia', at: D(1941, 12, 8), until: D(1942, 12, 1), run(st, geo) { // ญี่ปุ่นบุกเอเชียตะวันออกเฉียงใต้ จดเจ้าของเดิมไว้คืนตอนสงครามจบ
    if (!free(st, 'japan')) return false; st.prewar = {}; const B = [[92, 141, -11, 28]], from = ['britain', 'dutch', 'france', 'spain', 'portugal', 'qing'];
    st.provinces.forEach((p, i) => { if (from.includes(p.owner) && inBox(geo, i, B) && p.owner !== st.player) st.prewar[i] = p.owner; });
    const n = cede(st, geo, B, from, 'japan'); tidy(st); const s = siam(st); if (has(st, s) && s !== st.player) like(st, s, 'japan', 40);
    return n && 'สงครามมหาเอเชียบูรพา ญี่ปุ่นบุกยึดมลายู พม่า อินโดนีเซีย ฟิลิปปินส์ และอินโดจีน ไทยยอมให้ทัพญี่ปุ่นผ่าน';
  } },
  { id: 'ww2-end', at: D(1945, 8, 15), until: D(1946, 8, 1), run(st) { // ญี่ปุ่นยอมแพ้ ดินแดนกลับไปเจ้าของเดิม
    if (!st.prewar || !has(st, 'japan') || st.player === 'japan') return false;
    for (const [i, o] of Object.entries(st.prewar)) { const p = st.provinces[i]; if (p.owner === 'japan' && st.countries[o]) { p.owner = p.controller = o; delete p.siege; } }
    delete st.prewar; tidy(st); return 'ญี่ปุ่นยอมแพ้ สงครามโลกครั้งที่ 2 สิ้นสุด อาณานิคมกลับคืนเจ้าของเดิมชั่วคราว';
  } },
  rise('philippines', D(1946, 7, 4), 'philippines', 'ฟิลิปปินส์', '#2f5fa8', 'manila', [[116, 127.5, 4.5, 21]], ['spain', 'usa', 'japan', 'sulu', 'maguindanao'], 'มานูเอล โรฮัส', 1892, 'ฟิลิปปินส์ได้รับเอกราช'),
  rise('pakistan', D(1947, 8, 14), 'pakistan', 'ปากีสถาน', '#2f8a4f', 'lahore', [[60, 75.5, 24, 37]], ['britain', 'mughal', 'sikh', 'durrani'], 'มูฮัมหมัด อาลี จินนาห์', 1876, 'ปากีสถานแยกเป็นเอกราช'),
  rise('india', D(1947, 8, 15), 'india', 'อินเดีย', '#d9822b', 'delhi', [[66, 92.3, 10, 35.5], [66, 79.5, 6, 10]], ['britain', 'mughal', 'maratha', 'nizam', 'mysore', 'awadh', 'japan'], 'ชวาหะร์ลาล เนห์รู', 1889, 'อินเดียได้รับเอกราชจากอังกฤษ'),
  rise('burma-free', D(1948, 1, 4), 'ava', 'เมียนมา (พม่า)', '#a83f3f', 'ava', [[91, 101.5, 9.5, 28.5]], ['britain', 'japan'], 'อู นุ', 1907, 'พม่าได้รับเอกราชจากอังกฤษ'),
  rise('ceylon-free', D(1948, 2, 4), 'srilanka', 'ศรีลังกา', '#8a5a2f', 'colombo', [[79, 82.5, 5.5, 10]], ['britain', 'kandy', 'dutch'], 'ดี. เอส. เสนานายกะ', 1884, 'ลังกาได้รับเอกราช'),
  rename('prc', D(1949, 10, 1), 'qing', 'จีน (สาธารณรัฐประชาชน)', 'เหมา เจ๋อตง', 1893, 'พรรคคอมมิวนิสต์ชนะสงครามกลางเมือง ตั้งสาธารณรัฐประชาชนจีน'),
  rise('taiwan', D(1949, 12, 7), 'taiwan', 'ไต้หวัน (สาธารณรัฐจีน)', '#3a6db0', 'tainan', [[119, 123, 21.5, 26]], ['qing', 'japan', 'dutch'], 'เจียง ไคเช็ก', 1887, 'รัฐบาลจีนคณะชาติถอยไปตั้งที่ไต้หวัน'),
  rise('indonesia', D(1949, 12, 27), 'indonesia', 'อินโดนีเซีย', '#c23b3b', 'batavia', [[94, 141.5, -11, 6.5]], ['dutch', 'japan', 'aceh', 'mataram', 'bugis', 'johor'], 'ซูการ์โน', 1901, 'อินโดนีเซียได้รับเอกราชจากดัตช์'),
  { id: 'cambodia-free', at: D(1953, 11, 9), until: D(1954, 11, 1), run(st) { if (!free(st, 'khmer')) return false; delete st.countries.khmer.overlord; Object.assign(st.countries.khmer, { ruler: 'สมเด็จพระนโรดม สีหนุ', born: 1922 }); return 'กัมพูชาได้รับเอกราชจากฝรั่งเศส'; } },
  rise('laos-free', D(1953, 10, 22), 'laos', 'ลาว (ราชอาณาจักร)', '#7f6fb0', 'vientiane', [[100, 108, 13.5, 23]], ['france', 'japan', 'luangprabang', 'champasak', 'vientiane'], 'พระเจ้าศรีสว่างวงศ์', 1885, 'ลาวได้รับเอกราชจากฝรั่งเศส'),
  rise('north-vietnam', D(1954, 7, 21), 'trinh', 'เวียดนามเหนือ', '#b8322a', 'thanglong', [[102, 110, 17, 24]], ['france', 'japan', 'nguyen'], 'โฮจิมินห์', 1890, 'อนุสัญญาเจนีวา เวียดนามแบ่งเป็นเหนือ–ใต้'),
  { id: 'south-vietnam', at: D(1954, 7, 22), until: D(1955, 7, 1), run(st, geo) {
    if (free(st, 'nguyen')) { delete st.countries.nguyen.overlord; Object.assign(st.countries.nguyen, { name: 'เวียดนามใต้', ruler: 'โง ดิ่ญ เสี่ยม', born: 1901 }); cede(st, geo, [[103, 110, 8, 17]], ['france', 'japan'], 'nguyen'); tidy(st); return null; }
    return false;
  } },
  rise('malaya', D(1957, 8, 31), 'malaya', 'มาเลเซีย', '#2a5d8f', 'malacca', [[99.5, 104.6, 1, 6.7], [109, 119.5, 0.8, 7.5]], ['britain', 'japan', 'johor'], 'ตนกู อับดุล ระห์มาน', 1903, 'มลายาได้รับเอกราช (ต่อมาเป็นมาเลเซีย)'),
  { id: 'vietnam-war', at: D(1965, 3, 8), until: D(1966, 1, 1), run(st, geo) { // 2508-2518: สงครามเวียดนาม
    return said(campaign(st, geo, 'trinh', 'nguyen', 'thanglong', 'giadinh', 60000, { name: 'หวอ เงวียน ซ้าป', skill: 3 }, D(1975, 4, 30), 'annex'), 'สงครามเวียดนาม เวียดนามเหนือรุกลงใต้');
  } },
  { id: 'asean', at: D(1967, 8, 8), until: D(1968, 1, 1), run(st) { const m = [siam(st), 'malaya', 'indonesia', 'philippines'].filter(x => st.countries[x]); for (const a of m) for (const b of m) if (a < b) like(st, a, b, 40); return m.length > 1 && 'ตั้งสมาคมประชาชาติแห่งเอเชียตะวันออกเฉียงใต้ (อาเซียน) ที่กรุงเทพฯ'; } },
  { id: 'vietnam-one', at: D(1975, 5, 1), until: D(1976, 12, 1), run(st, geo) {
    if (!free(st, 'trinh')) return false; if (free(st, 'nguyen')) { cede(st, geo, [[100, 110, 8, 24]], ['nguyen'], 'trinh'); tidy(st); }
    st.countries.trinh.name = 'เวียดนาม (สาธารณรัฐสังคมนิยม)'; if (free(st, 'laos')) st.countries.laos.name = 'สปป.ลาว'; return 'ไซ่ง่อนแตก เวียดนามรวมประเทศ ลาวเป็นสาธารณรัฐประชาธิปไตยประชาชน';
  } },
  rename('russia-again', D(1991, 12, 26), 'russia', 'รัสเซีย', 'บอริส เยลต์ซิน', 1931, 'สหภาพโซเวียตล่มสลาย'),
  { id: 'tomyam', at: D(1997, 7, 2), until: D(1998, 1, 1), run(st) { for (const id of [siam(st), 'malaya', 'indonesia', 'philippines']) if (free(st, id)) st.countries[id].treasury = Math.round(st.countries[id].treasury / 2); return 'วิกฤตต้มยำกุ้ง ค่าเงินบาทลอยตัว เศรษฐกิจเอเชียทรุด'; } },
  rise('timor', D(2002, 5, 20), 'timor', 'ติมอร์-เลสเต', '#b0683a', 'dili', [[124, 127.5, -10, -8]], ['indonesia', 'portugal'], 'ซานานา กุสเมา', 1946, 'ติมอร์-เลสเตได้รับเอกราช'),
  // the Americas and Africa, 2319 → today
  rise('usa', D(1776, 7, 4), 'usa', 'สหรัฐอเมริกา', '#3c5a9a', 'philadelphia', [[-85, -66, 30, 45]], ['britain'], 'จอร์จ วอชิงตัน', 1732, 'สิบสามอาณานิคมประกาศเอกราช ตั้งสหรัฐอเมริกา'),
  colony('louisiana-buy', D(1803, 4, 30), 'usa', ['spain', 'france', 'neutral'], [[-105, -85, 28.5, 49]], 'สหรัฐซื้อหลุยเซียนาจากฝรั่งเศส ดินแดนขยายถึงเทือกเขาร็อกกี'),
  rise('haiti', D(1804, 1, 1), 'haiti', 'เฮติ', '#2b4f9e', 'saintdomingue', [[-74.5, -71.5, 17.5, 20.1]], ['france'], 'ฌ็อง-ฌัก แดซาลีน', 1758, 'การปฏิวัติเฮติ ทาสลุกฮือตั้งสาธารณรัฐคนดำแห่งแรกของโลก'),
  rise('egypt', D(1805, 5, 17), 'egypt', 'อียิปต์ (มูฮัมหมัด อะลี)', '#c9a227', 'cairo', [[24, 37, 21.5, 32]], ['ottoman'], 'มูฮัมหมัด อะลี', 1769, 'มูฮัมหมัด อะลีตั้งตนเป็นใหญ่ในอียิปต์ แยกจากออตโตมันโดยพฤตินัย'),
  colony('cape', D(1806, 1, 18), 'britain', ['dutch'], [[10, 35, -35, -22]], 'อังกฤษยึดอาณานิคมแหลมกู๊ดโฮป (เคปทาวน์) จากดัตช์'),
  rise('argentina', D(1816, 7, 9), 'argentina', 'อาร์เจนตินา', '#6fa8dc', 'buenosaires', [[-70, -53, -56, -21.5]], ['spain'], 'ฆวน มาร์ติน เด ปูเอย์เรดอน', 1777, 'อาร์เจนตินาประกาศเอกราชจากสเปน'),
  rise('chile', D(1818, 2, 12), 'chile', 'ชิลี', '#c0392b', 'santiago', [[-76, -70, -56, -17.5]], ['spain'], 'แบร์นาร์โด โอฮิกกินส์', 1778, 'ชิลีประกาศเอกราชจากสเปน'),
  rise('colombia', D(1819, 12, 17), 'colombia', 'กรันโคลอมเบีย', '#e0b62c', 'bogota', [[-83, -59, -5, 13]], ['spain'], 'ซิมอน โบลิบาร์', 1783, 'โบลิบาร์ตั้งกรันโคลอมเบีย'),
  colony('funj-falls', D(1821, 6, 13), 'egypt', ['funj'], [[-180, 180, -90, 90]], 'อียิปต์ตีเซนนาร์ สุลต่านฟุนจ์ล่ม ซูดานเป็นของอียิปต์'),
  rise('peru', D(1821, 7, 28), 'peru', 'เปรู', '#b03a2e', 'lima', [[-82, -68, -18.5, -0.5]], ['spain'], 'โฆเซ เด ซาน มาร์ติน', 1778, 'เปรูประกาศเอกราชจากสเปน'),
  rise('mexico', D(1821, 9, 27), 'mexico', 'เม็กซิโก', '#2e7d4f', 'mexico', [[-118, -86, 14, 42]], ['spain'], 'อากุสติน เด อิตูร์บิเด', 1783, 'เม็กซิโกได้รับเอกราชจากสเปน'),
  rise('brazil', D(1822, 9, 7), 'brazil', 'จักรวรรดิบราซิล', '#1e8449', 'rio', [[-74, -34, -34, 5.3]], ['portugal'], 'จักรพรรดิเปดรูที่ 1', 1798, 'บราซิลประกาศเอกราชจากโปรตุเกส'),
  rise('central-america', D(1823, 7, 1), 'centralam', 'สหพันธรัฐอเมริกากลาง', '#3b8fc4', 'guatemala', [[-92.3, -83, 8, 17.8]], ['mexico', 'spain'], 'มานูเอล โฆเซ อาร์เซ', 1787, 'อเมริกากลางแยกจากเม็กซิโก'),
  rise('bolivia', D(1825, 8, 6), 'bolivia', 'โบลิเวีย', '#27ae60', 'potosi', [[-69.6, -57.5, -22.9, -9.7]], ['spain', 'peru'], 'อันโตนิโอ โฆเซ เด ซูเกร', 1795, 'โบลิเวียได้รับเอกราช ตั้งชื่อตามโบลิบาร์'),
  rise('venezuela', D(1830, 1, 13), 'venezuela', 'เวเนซุเอลา', '#d35400', 'caracas', [[-73.5, -59, 0.6, 13]], ['colombia'], 'โฆเซ อันโตนิโอ ปาเอซ', 1790, 'เวเนซุเอลาแยกจากกรันโคลอมเบีย'),
  colony('algeria-fr', D(1830, 7, 5), 'france', ['ottoman', 'neutral'], [[-1.5, 9, 30, 37.5]], 'ฝรั่งเศสบุกยึดแอลเจียร์'),
  colony('trail-of-tears', D(1838, 6, 1), 'usa', ['cherokee', 'iroquois'], [[-180, 180, -90, 90]], 'เส้นทางแห่งน้ำตา ชนพื้นเมืองฝั่งตะวันออกถูกบังคับย้ายถิ่น เสียดินแดนให้สหรัฐ'),
  colony('mexican-cession', D(1848, 2, 2), 'usa', ['mexico', 'spain', 'neutral'], [[-125, -93.5, 29, 50]], 'สงครามเม็กซิโก–อเมริกา สหรัฐได้เท็กซัสถึงแคลิฟอร์เนีย'),
  rise('canada', D(1867, 7, 1), 'canada', 'แคนาดา', '#a93226', 'montreal', [[-141, -52, 45, 84]], ['britain', 'france'], 'จอห์น เอ. แมกโดนัลด์', 1815, 'ตั้งประเทศแคนาดา (เครือจักรภพ)'),
  colony('gold-coast', D(1872, 4, 6), 'britain', ['dutch'], [[-4, 2, 4, 7]], 'ดัตช์ขายโกลด์โคสต์ (เอลมีนา) ให้อังกฤษ'),
  colony('great-plains', D(1877, 5, 6), 'usa', ['sioux', 'comanche'], [[-180, 180, -90, 90]], 'สงครามที่ราบใหญ่ โคแมนชีและลาโกตาพ่ายต่อสหรัฐ'),
  colony('tunisia-fr', D(1881, 5, 12), 'france', ['ottoman', 'neutral'], [[7.5, 11.6, 30, 37.5]], 'ตูนิเซียเป็นรัฐในอารักขาของฝรั่งเศส'),
  colony('egypt-uk', D(1882, 9, 13), 'britain', ['egypt'], [[-180, 180, -90, 90]], 'อังกฤษยึดครองอียิปต์และซูดาน คุมคลองสุเอซ'),
  colony('araucania', D(1883, 1, 1), 'chile', ['mapuche'], [[-180, 180, -90, 90]], 'ชิลีปราบอาเราคาเนีย ดินแดนมาปูเชสิ้นสุด'),
  { id: 'berlin-1884', at: D(1884, 11, 15), until: D(1885, 6, 1), run() { return 'การประชุมเบอร์ลิน มหาอำนาจยุโรปแบ่งแอฟริกากัน (การแย่งชิงแอฟริกา)'; } },
  colony('kongo-pt', D(1888, 1, 1), 'portugal', ['kongo'], [[-180, 180, -90, 90]], 'โปรตุเกสผนวกอาณาจักรคองโกเข้ากับแองโกลา'),
  colony('zanzibar-uk', D(1890, 11, 4), 'britain', ['oman'], [[38, 41, -11, -3]], 'แซนซิบาร์และชายฝั่งสวาฮีลีเป็นรัฐในอารักขาของอังกฤษ'),
  colony('rhodesia', D(1890, 9, 12), 'britain', ['mutapa'], [[-180, 180, -90, 90]], 'บริษัทของเซซิล โรดส์ยึดดินแดนซิมบับเว ตั้งเป็นโรดีเซีย'),
  colony('timbuktu-fr', D(1894, 1, 10), 'france', ['timbuktu'], [[-180, 180, -90, 90]], 'ฝรั่งเศสยึดทิมบักตู'),
  colony('dahomey-fr', D(1894, 1, 15), 'france', ['dahomey'], [[-180, 180, -90, 90]], 'ฝรั่งเศสตีดาโฮมีย์ ผนวกเป็นอาณานิคม'),
  colony('uganda-uk', D(1894, 6, 18), 'britain', ['buganda'], [[-180, 180, -90, 90]], 'บูกันดาเป็นรัฐในอารักขาของอังกฤษ (ยูกันดา)'),
  colony('ashanti-uk', D(1896, 1, 20), 'britain', ['ashanti'], [[-180, 180, -90, 90]], 'อังกฤษผนวกอาชานตี'),
  colony('madagascar-fr', D(1896, 8, 6), 'france', ['merina'], [[-180, 180, -90, 90]], 'ฝรั่งเศสผนวกมาดากัสการ์ ราชวงศ์เมรินาสิ้นสุด'),
  { id: 'adwa', at: D(1896, 3, 1), until: D(1897, 1, 1), run(st) { return free(st, 'ethiopia') && 'ยุทธการอัดวา เอธิโอเปียชนะอิตาลี รักษาเอกราชไว้ได้'; } },
  colony('benin-uk', D(1897, 2, 18), 'britain', ['benin'], [[-180, 180, -90, 90]], 'อังกฤษเผาเมืองเบนิน ราชอาณาจักรเบนินล่ม'),
  colony('spanish-american', D(1898, 12, 10), 'usa', ['spain'], [[-85, -74, 19.5, 23.5], [116, 127.5, 4.5, 21]], 'สงครามสเปน–อเมริกา สหรัฐได้ฟิลิปปินส์และคิวบา'),
  rise('cuba', D(1902, 5, 20), 'cuba', 'คิวบา', '#1f4e9e', 'havana', [[-85, -74, 19.5, 23.5]], ['usa', 'spain'], 'โตมัส เอสตราดา ปัลมา', 1835, 'คิวบาได้รับเอกราช'),
  colony('sokoto', D(1903, 3, 15), 'britain', ['hausa', 'bornu', 'oyo'], [[-180, 180, -90, 90]], 'อังกฤษตีโซโกโตและคาโน รวมไนจีเรียตอนเหนือ'),
  rise('panama', D(1903, 11, 3), 'panama', 'ปานามา', '#2471a3', 'panama', [[-83, -77.2, 7, 10]], ['colombia'], 'มานูเอล อามาดอร์ เกร์เรโร', 1833, 'ปานามาแยกจากโคลอมเบีย สหรัฐเริ่มขุดคลองปานามา'),
  rise('south-africa', D(1910, 5, 31), 'southafrica', 'แอฟริกาใต้ (สหภาพ)', '#2e8b57', 'capetown', [[10, 35, -35, -22]], ['britain', 'dutch'], 'หลุยส์ โบทา', 1862, 'ตั้งสหภาพแอฟริกาใต้'),
  { id: 'morocco-fr', at: D(1912, 3, 30), until: D(1913, 3, 1), run(st) { if (!free(st, 'morocco') || !has(st, 'france')) return false; st.countries.morocco.overlord = 'france'; return 'โมร็อกโกเป็นรัฐในอารักขาของฝรั่งเศส'; } },
  rise('egypt-free', D(1922, 2, 28), 'egypt', 'อียิปต์ (ราชอาณาจักร)', '#c9a227', 'cairo', [[24, 37, 21.5, 32]], ['britain'], 'พระเจ้าฟูอัดที่ 1', 1868, 'อียิปต์ได้รับเอกราชจากอังกฤษ'),
  rise('libya', D(1951, 12, 24), 'libya', 'ลิเบีย', '#3a7d44', 'tripoli', [[9.5, 25, 19.5, 33.5]], ['ottoman'], 'พระเจ้าอิดริสที่ 1', 1889, 'ลิเบียได้รับเอกราช'),
  rise('sudan', D(1956, 1, 1), 'funj', 'ซูดาน', '#a89a5d', 'sennar', [[21.8, 38.6, 3.5, 22]], ['britain', 'egypt'], 'อิสมาอิล อัล-อัซฮารี', 1900, 'ซูดานได้รับเอกราช'),
  { id: 'morocco-free', at: D(1956, 3, 2), until: D(1957, 3, 1), run(st) { if (!free(st, 'morocco')) return false; delete st.countries.morocco.overlord; return 'โมร็อกโกได้รับเอกราชจากฝรั่งเศส'; } },
  rise('tunisia', D(1956, 3, 20), 'tunisia', 'ตูนิเซีย', '#c0392b', 'tunis', [[7.5, 11.6, 30, 37.5]], ['france'], 'ฮาบิบ บูร์กีบา', 1903, 'ตูนิเซียได้รับเอกราช'),
  rise('ghana', D(1957, 3, 6), 'ashanti', 'กานา', '#f1c40f', 'kumasi', [[-3.3, 1.2, 4.5, 11.2]], ['britain'], 'กวาเม เอ็นครูมาห์', 1909, 'กานาเป็นอาณานิคมแรกในแอฟริกาใต้สะฮาราที่ได้เอกราช'),
  { id: 'cuba-revolution', at: D(1959, 1, 1), until: D(1960, 1, 1), run(st) { if (!free(st, 'cuba')) return false; Object.assign(st.countries.cuba, { ruler: 'ฟิเดล กัสโตร', born: 1926 }); return 'การปฏิวัติคิวบา ฟิเดล กัสโตรขึ้นครองอำนาจ'; } },
  rise('madagascar', D(1960, 6, 26), 'merina', 'มาดากัสการ์', '#3a6d8a', 'antananarivo', [[43, 51, -26, -11.5]], ['france'], 'ฟีลีแบร์ ซีรานานา', 1912, 'มาดากัสการ์ได้รับเอกราช'),
  rise('benin-free', D(1960, 8, 1), 'dahomey', 'ดาโฮมีย์ (เบนิน)', '#6e2f4f', 'abomey', [[0.8, 2.75, 6, 12.4]], ['france'], 'อูแบร์ มากา', 1916, 'ดาโฮมีย์ได้รับเอกราช (ต่อมาคือเบนิน)'),
  rise('senegal', D(1960, 8, 20), 'senegal', 'เซเนกัล', '#1b7f3b', 'saintlouis', [[-17.6, -11.3, 12.3, 16.7]], ['france'], 'เลออปอล เซดาร์ เซงกอร์', 1906, 'เซเนกัลได้รับเอกราช'),
  rise('mali', D(1960, 9, 22), 'mali', 'มาลี', '#d4a017', 'timbuktu', [[-12.3, 4.3, 10.1, 25]], ['france'], 'โมดีโบ เกอีตา', 1915, 'มาลีได้รับเอกราช'),
  rise('nigeria', D(1960, 10, 1), 'nigeria', 'ไนจีเรีย', '#2e8b3e', 'oyo', [[2.7, 14.7, 4, 13.9]], ['britain'], 'นัมดี อาซิกิเว', 1904, 'ไนจีเรียได้รับเอกราช'),
  rise('tanzania', D(1961, 12, 9), 'tanzania', 'แทนซาเนีย', '#1e90ff', 'kilwa', [[29, 41, -11.8, -4.6]], ['britain', 'oman'], 'จูเลียส ไนเรเร', 1922, 'แทนกันยีกาได้รับเอกราช (ต่อมารวมกับแซนซิบาร์เป็นแทนซาเนีย)'),
  rise('algeria', D(1962, 7, 5), 'algeria', 'แอลจีเรีย', '#1e8449', 'algiers', [[-1.5, 9, 19, 37.5]], ['france'], 'อะห์มัด เบน เบลลา', 1916, 'แอลจีเรียชนะสงครามประกาศเอกราชจากฝรั่งเศส'),
  rise('jamaica', D(1962, 8, 6), 'jamaica', 'จาเมกา', '#f4d03f', 'kingston', [[-78.5, -76, 17.5, 18.6]], ['britain'], 'อเล็กซานเดอร์ บุสตามันเต', 1884, 'จาเมกาได้รับเอกราช'),
  rise('uganda', D(1962, 10, 9), 'buganda', 'ยูกันดา', '#5d8a3a', 'buganda', [[29.5, 35, -1.5, 4.3]], ['britain'], 'มิลตัน โอโบเต', 1925, 'ยูกันดาได้รับเอกราช'),
  rise('kenya', D(1963, 12, 12), 'kenya', 'เคนยา', '#145a32', 'mombasa', [[33.9, 42, -4.7, 5]], ['britain'], 'โจโม เคนยัตตา', 1897, 'เคนยาได้รับเอกราช'),
  rise('mozambique', D(1975, 6, 25), 'mozambique', 'โมซัมบิก', '#0d6e3a', 'mozambique', [[30.2, 41, -26.9, -10.4]], ['portugal'], 'ซาโมรา มาเชล', 1933, 'โมซัมบิกได้รับเอกราชจากโปรตุเกส'),
  rise('angola', D(1975, 11, 11), 'angola', 'แองโกลา', '#b71c1c', 'luanda', [[11.6, 24.1, -18, -4.4]], ['portugal'], 'อากอสตีนโย เนโต', 1922, 'แองโกลาได้รับเอกราชจากโปรตุเกส'),
  rise('zimbabwe', D(1980, 4, 18), 'zimbabwe', 'ซิมบับเว', '#2e7d32', 'mutapa', [[25, 33.1, -22.4, -15.6]], ['britain'], 'โรเบิร์ต มูกาเบ', 1924, 'ซิมบับเวได้รับเอกราช'),
  { id: 'mandela', at: D(1994, 5, 10), until: D(1995, 5, 1), run(st) { if (!free(st, 'southafrica')) return false; Object.assign(st.countries.southafrica, { name: 'แอฟริกาใต้', ruler: 'เนลสัน แมนเดลา', born: 1918 }); return 'สิ้นสุดนโยบายแบ่งแยกสีผิว เนลสัน แมนเดลาเป็นประธานาธิบดีผิวดำคนแรกของแอฟริกาใต้'; } },
  epidemic('cholera-1820', D(1820, 6, 1), ['bangkok', 'calcutta', 'batavia'], 'อหิวาตกโรคระบาดใหญ่ในบางกอก ปีมะโรง พ.ศ. 2363 คนตายราวสามหมื่น ลามมาจากเบงกอลทางเรือสินค้า'),
  epidemic('cholera-1849', D(1849, 6, 1), ['bangkok'], 'อหิวาตกโรคระบาดในบางกอกอีกครั้ง พ.ศ. 2392 คนตายหลายหมื่น'),
  epidemic('plague-1894', D(1894, 5, 1), ['guangzhou', 'bombay'], 'กาฬโรคระบาดใหญ่ในกวางตุ้งและฮ่องกง ลามทางเรือไปถึงบอมเบย์'),
  epidemic('flu-1918', D(1918, 10, 1), ['bangkok', 'london', 'paris', 'bombay', 'calcutta', 'newyork', 'guangzhou', 'batavia', 'cairo'], 'ไข้หวัดใหญ่สเปนระบาดทั่วโลก สยามป่วยกว่าสองล้านคน เสียชีวิตราวแปดหมื่น'),
  { id: 'today', at: D(2026, 1, 1), until: D(2027, 1, 1), run() { return 'มาถึงปัจจุบันแล้ว ต่อจากนี้ไม่มีพงศาวดารให้เดินตาม โลกเดินตามการกระทำของท่านล้วนๆ'; } },
  { id: 'tech-floor', at: D(1690, 1, 1), until: D(2040, 1, 1), every: 365, run(st) { // ทั่วโลกไต่เทคตามปี: ตะวันตกนำ เอเชียตามหลัง (ญี่ปุ่นทันหลังเมจิ)
    const y = 1764 + (st.day + REL) / 365; for (const [id, co] of Object.entries(st.countries)) co.tech.land = Math.max(co.tech.land, techAt(WEST.has(id) || id === 'japan' && y > 1890 ? y : y - (y < 1900 ? 60 : y < 1970 ? 30 : 15)));
    return null;
  } },
];
EVENTS.push(...MODERN); EVENTS_1657.push(...BRIDGE, { ...EVENTS[0], id: 'setup-1764' }, ...EVENTS.slice(1));

export function chronicle(st, geo) {
  const done = st.done ??= [], ev = [];
  // the player's Ayutthaya of 2200 is not scripted, so its kings die by the dice: the heirs are still the chronicle's (ponytail: one list, set once, also for older saves)
  if (st.year0 === 1657 && st.player === 'ayutthaya' && st.countries.ayutthaya && !st.countries.ayutthaya.heirs) st.countries.ayutthaya.heirs = [['สมเด็จพระเพทราชา', 1632], ['สมเด็จพระเจ้าเสือ', 1661], ['สมเด็จพระเจ้าอยู่หัวท้ายสระ', 1678], ['สมเด็จพระเจ้าอยู่หัวบรมโกศ', 1680], ['สมเด็จพระเจ้าอุทุมพร', 1722], ['สมเด็จพระเจ้าเอกทัศ', 1718]].map(([name, born]) => ({ name, born }));
  for (const w of [...st.wars]) if (w[4] && st.day >= w[3] && !w.includes(st.player)) { // scripted campaigns close on their date
    const nm = [w[0], w[1]].map(x => st.countries[x].name), annex = w[4] === 'annex' && command(st, geo, { type: 'peace', by: w[0], target: w[1], annex: true }).ok; // names first: a realm that loses its last town is removed
    const side = x => [x, ...allies(st, x)], a = side(w[0]), b = side(w[1]);
    for (const o of [...st.wars]) if (o !== w && !o[4] && !o.includes(st.player) && (a.includes(o[0]) && b.includes(o[1]) || b.includes(o[0]) && a.includes(o[1]))) command(st, geo, { type: 'peace', by: o[0], target: o[1] }); // the allies it called in go home too
    if (annex || command(st, geo, { type: 'peace', by: w[0], target: w[1] }).ok) ev.push({ t: 'history', text: `${nm[0]} กับ ${nm[1]} เลิกรบ${annex ? ' ฝ่ายแรกได้ดินแดนที่ยึดไว้' : ''}` });
  }
  REL = ((st.year0 || 1764) === 1764 ? 0 : (Date.UTC(st.year0, 0, 1) - Y0) / 864e5); const now = st.day + REL;
  for (const e of st.era === 1657 ? EVENTS_1657 : EVENTS) {
    if (done.includes(e.id) || now < e.at) continue;
    if (e.until != null && now > e.until) { done.push(e.id); continue; } // its moment passed: history went another way
    if (e.every && (now - e.at) % e.every) continue; // a recurring pressure: checked every `every` days until `until`
    const text = e.run(st, geo, ev); if (text === false) continue; if (!e.every) done.push(e.id); if (text) ev.unshift({ t: 'history', id: e.id, text });
  }
  if (st.day % 30 === 0) townsOf(st, geo, (st.year0 || 1764) + st.day / 365.25, ev);
  REL = 0; record(st, ev); return ev;
}
// towns take the names of their time, and the towns that history founded later rise in whatever realm holds the land (asia.js); the player's own towns keep theirs
export function townsOf(st, geo, year, ev = []) {
  const now = {}; for (const [y, id, name] of [...RENAMES].sort((a, b) => a[0] - b[0])) if (y <= year && y > (st.year0 || 1764)) now[id] = name;
  for (const [id, name] of Object.entries(now)) { const i = geo.index[id]; if (i == null || st.provinces[i].owner === st.player || geo.seats[i].name === name) continue; const t = st.settlements.find(t => t.prov === i && t.seat); if (t && t.name !== name) { ev.push({ t: 'history', text: `${t.name} เปลี่ยนชื่อเป็น${name}` }); t.name = name; } geo.seats[i].name = name; }
  for (const [y, name, lon, lat, pop] of RISES) { if (y > year || y <= (st.year0 || 1764) || (st.risen ??= []).includes(name)) continue; st.risen.push(name); if (year - y > 2) continue; const prov = geo.provAt(lon, lat); if (prov < 0 || !st.provinces[prov].controller || st.settlements.some(t => t.name === name)) continue;
    const near = st.settlements.filter(t => dist(t, { lon, lat }) < RULES.spacingKm); if (near.some(t => t.seat || st.provinces[t.prov].owner === st.player)) continue;
    if (near.length) { ev.push({ t: 'history', text: `${near[0].name}เติบโตเป็นเมือง${name}` }); Object.assign(near[0], { name, pop: Math.max(near[0].pop, pop) }); continue; }
    st.settlements.push({ id: st.nextId++, name, prov, lon, lat, pop, b: {} }); ev.push({ t: 'history', text: `${name}เกิดเป็นเมืองใหม่` }); }
}

// Starting worlds for new sim saves, one per era: Siam and its neighbours in 1764 (พ.ศ. 2307, before the war of 1765-67)
// or 1657 (พ.ศ. 2200, King Narai's prosperous reign). Built from the old story's SEED: its own realm and places are dropped,
// realms of other times folded back. ponytail: hand-picked Siamese towns only; the rest of the world keeps the SEED's 1771 sites.

import { ASIA, ASIA_REALMS, ASIA_FIX, ASIA_CAPITAL } from './asia.js';
const E1764 = { DROP: new Set(['fort', 'sin', 'nakhon', 'krabi', 'tayson', 'lanxang']),
FACTIONS: {
  ayutthaya: { name: 'กรุงศรีอยุธยา (พระเจ้าเอกทัศ)', color: '#c9a227', army: { land: 50000, naval: 100, tech: 2 } },
  vientiane: { name: 'อาณาจักรเวียงจันทน์', color: '#7f6fb0', army: { land: 8000, naval: 0, tech: 2 } },
  luangprabang: { name: 'อาณาจักรหลวงพระบาง', color: '#5d8fa8', army: { land: 6000, naval: 0, tech: 2 } },
  champasak: { name: 'อาณาจักรจำปาศักดิ์', color: '#a87b5d', army: { land: 4000, naval: 0, tech: 2 } },
},
RENAME: { ava: 'พม่า (ราชวงศ์คองบอง)' },
// [owner, name?, pop?, walls?] per SEED site id
SITES: {
  chan: ['ayutthaya', 'จันทบุรี', 12000, 2], chon: ['ayutthaya'], rayong: ['ayutthaya'], phet: ['ayutthaya', null, 8000],
  nakhon: ['ayutthaya', null, 20000], krabi: ['ayutthaya', 'กระบี่', 2000], quynhon: ['nguyen'],
  vientiane: ['vientiane'], luangprabang: ['luangprabang'], champasak: ['champasak'], sulu: ['sulu', 'โจโล (สุลู)', 20000, 1],
},
ADD: [ // id, name, lon, lat, owner, pop, walls
  ['ayutthaya', 'กรุงศรีอยุธยา', 100.57, 14.35, 'ayutthaya', 150000, 3], ['bangkok', 'บางกอก (ธนบุรี)', 100.49, 13.73, 'ayutthaya', 10000, 2],
  ['phitsanulok', 'พิษณุโลก', 100.26, 16.82, 'ayutthaya', 20000, 2], ['korat', 'นครราชสีมา', 102.1, 14.97, 'ayutthaya', 15000, 2],
  ['phimai', 'พิมาย', 102.49, 15.22, 'ayutthaya', 6000, 1], ['lopburi', 'ลพบุรี', 100.65, 14.8, 'ayutthaya', 10000, 2],
  ['nakhonsawan', 'นครสวรรค์', 100.12, 15.7, 'ayutthaya', 8000, 1], ['tak', 'ตาก', 99.13, 16.88, 'ayutthaya', 5000, 1],
  ['sawangkhaburi', 'สวางคบุรี (ฝาง)', 100.1, 17.62, 'ayutthaya', 5000, 1], ['suphanburi', 'สุพรรณบุรี', 100.12, 14.47, 'ayutthaya', 8000, 1],
  ['ratchaburi', 'ราชบุรี', 99.81, 13.54, 'ayutthaya', 8000, 1], ['kanchanaburi', 'กาญจนบุรี', 99.53, 14.02, 'ayutthaya', 5000, 1],
  ['chumphon', 'ชุมพร', 99.18, 10.49, 'ayutthaya', 4000, 1], ['thalang', 'ถลาง', 98.39, 7.95, 'ayutthaya', 6000, 1],
  ['songkhla', 'สงขลา', 100.6, 7.2, 'ayutthaya', 6000, 1], ['pattani', 'ปัตตานี', 101.25, 6.87, 'ayutthaya', 15000, 1],
  ['tavoy', 'ทวาย', 98.19, 14.08, 'ava', 8000, 1], ['mergui', 'มะริด', 98.6, 12.44, 'ayutthaya', 5000, 1],
] };
// starting ships for realms the old story left without a navy (ponytail: rough sizes of each sea power's war fleet, both eras)
const SHIPS = { qing: 300, ming: 0, japan: 100, joseon: 80, trinh: 100, nguyen: 120, khmer: 30, arakan: 80, aceh: 60, johor: 50, mataram: 40, bugis: 60, maguindanao: 30,
  spain: 200, portugal: 150, britain: 300, france: 200, mughal: 60, maratha: 50, nizam: 20, mysore: 10, kandy: 5, oman: 80, zand: 20, ottoman: 200, russia: 30,
  sweden: 150, denmark: 120, prussia: 20, habsburg: 20, poland: 10, morocco: 30, lanxang: 0 };
// hand-set resources for the region the game is about (sim.js GOODS); elsewhere a region pool decides
const RES_AT = { ayutthaya: 'rice', bangkok: 'fish', lopburi: 'iron', suphanburi: 'rice', nakhonsawan: 'rice', phitsanulok: 'rice', tak: 'teak', sawangkhaburi: 'teak', chiangmai: 'teak',
  korat: 'hides', phimai: 'hides', kanchanaburi: 'elephants', ratchaburi: 'sappan', chumphon: 'sappan', thalang: 'tin', mergui: 'tin', tavoy: 'tin', songkhla: 'spice', pattani: 'spice',
  chan: 'spice', nakhon: 'tin', vientiane: 'elephants', luangprabang: 'ivory', champasak: 'rice', oudong: 'fish', ava: 'rice', mottama: 'teak', malacca: 'tin', batavia: 'spice', ambon: 'spice',
  beijing: 'silk', nanjing: 'silk', guangzhou: 'porcelain', kyoto: 'silk', edo: 'silk', thanglong: 'iron' }; // iron: Lopburi's hills (Khao Thap Kwai) and Thai Nguyen behind Thang Long
const DROP_SITES = new Set(['krung']); // the ruin; the living capital is added

function build(SEED, { DROP, FACTIONS, RENAME, SITES, ADD, NAVY }) {
  const factions = Object.fromEntries(Object.entries(SEED.factions).filter(([id]) => !DROP.has(id)).map(([id, f]) => [id, { ...f, ...(RENAME[id] ? { name: RENAME[id] } : {}) }]));
  Object.assign(factions, FACTIONS); for (const k in factions) if (!factions[k]) delete factions[k];
  for (const [id, f] of Object.entries(factions)) if (f.army?.naval == null && SHIPS[id]) f.army = { ...f.army, naval: SHIPS[id] };
  for (const [id, n] of Object.entries(NAVY || {})) if (factions[id]) factions[id] = { ...factions[id], army: { ...factions[id].army, naval: n } };
  const sites = SEED.sites.filter(x => !DROP_SITES.has(x.id) && (SITES[x.id] || !DROP.has(x.owner))).map(x => {
    const [owner, name, pop, walls] = SITES[x.id] || [];
    return { ...x, res: RES_AT[x.id], name: name || x.name.split(' · ')[0], ...(owner ? { owner } : {}), ...(pop ? { pop, kind: 'city' } : {}), ...(walls ? { walls } : {}), note: '' };
  });
  for (const [id, name, lon, lat, owner, pop, walls] of ADD) sites.push({ id, name, lon, lat, owner, pop, walls, res: RES_AT[id], kind: pop >= 10000 ? 'city' : 'town', reach: 1.2 });
  return { sites, factions };
}

// 1657: Narai's Ayutthaya at its height; Lan Xang united, Lan Na under Toungoo Burma, the Southern Ming in Yunnan, Songkhla a sultanate
const E1657 = {
  DROP: new Set([...E1764.DROP, 'hatien', 'durrani', 'sikh', 'awadh']),
  NAVY: { ava: 40 }, // Toungoo Burma's war boats were river craft, no match for Siam's junks at sea
  FACTIONS: { ...E1764.FACTIONS, ayutthaya: { name: 'กรุงศรีอยุธยา (สมเด็จพระนารายณ์)', color: '#c9a227', army: { land: 60000, naval: 150, tech: 2 } },
    vientiane: undefined, luangprabang: undefined, champasak: undefined,
    lanxang: { name: 'ล้านช้าง (พระเจ้าสุริยวงศาธรรมิกราช)', color: '#7f6fb0', army: { land: 15000, naval: 0, tech: 2 } },
    lanna: { name: 'ล้านนา (เชียงใหม่)', color: '#5d8fa8', army: { land: 6000, naval: 0, tech: 2 } },
    ming: { name: 'หมิงใต้ (จักรพรรดิหย่งลี่)', color: '#b03a2e', army: { land: 20000, naval: 0, tech: 2 } },
    songkhla: { name: 'สุลต่านสงขลา (สุลัยมาน)', color: '#3b8a6d', army: { land: 3000, naval: 20, tech: 2 } },
    pattani: { name: 'ปัตตานี (รายากูนิง)', color: '#8a3b6d', army: { land: 3000, naval: 20, tech: 2 } } },
  RENAME: { ava: 'พม่า (ราชวงศ์ตองอู)', zand: 'เปอร์เซีย (ซาฟาวิด)', nizam: 'โกลกนดา (กุฏบ์ชาฮี)', maratha: 'มราฐา (ศิวาจี)', prussia: 'บรันเดินบวร์ค-ปรัสเซีย',
    britain: 'อังกฤษ (ครอมเวลล์)', bugis: 'มากัสซาร์ (โกวา)', ashanti: 'เดนกีรา' },
  SITES: { ...E1764.SITES, vientiane: ['lanxang'], luangprabang: ['lanxang'], champasak: ['lanxang'], chiangmai: ['lanna'], hatien: ['khmer', 'เปียม (ฮาเตียน)', 3000],
    kunming: ['ming'], tainan: ['dutch', 'ป้อมเซลันเดีย (ไต้หวัน)'], kashgar: ['neutral'], urga: ['neutral'], kandahar: ['zand'], kabul: ['mughal'],
    lahore: ['mughal'], lucknow: ['mughal'] },
  ADD: E1764.ADD.map(a => a[0] === 'bangkok' ? [a[0], 'บางกอก', ...a.slice(2)] : a[0] === 'songkhla' ? [...a.slice(0, 4), 'songkhla', 8000, 1] : a[0] === 'pattani' ? [...a.slice(0, 4), 'pattani', 20000, 1] : a),
};
const days = y => (Date.UTC(1771, 0, 1) - Date.UTC(y, 0, 1)) / 864e5; // dateTH counts from 1 Jan 1771
export const ERAS = {
  1657: { year: 1657, shift: days(1657), label: '1 ม.ค. พ.ศ. 2200 · สมัยสมเด็จพระนารายณ์มหาราช ยุครุ่งเรืองของกรุงศรีอยุธยา', short: 'พ.ศ. 2200 (ค.ศ. 1657) สมัยสมเด็จพระนารายณ์ ยุครุ่งเรืองของกรุงศรีอยุธยา', size: 'อยุธยามีทหารราว 60000',
    hist: 'ประวัติศาสตร์เดินตามจริงเอง (หย่งลี่หนีเข้าพม่า 2202, นารายณ์ตีเชียงใหม่ 2204-2205, ตีพม่าถึงเมาะตะมะ 2206, ดัตช์ปิดปากน้ำ 2207, สร้างลพบุรี 2209, ปราบสงขลา 2223, ราชทูตฝรั่งเศส 2228, กบฏมักกะสัน 2229, ศึกมะริดกับอังกฤษ 2230, ผลัดแผ่นดินพระเพทราชา ล้อมป้อมฝรั่งเศสบางกอก 2231, อลองพญา 2303, เสียกรุง 2310, ธนบุรี, รัตนโกสินทร์ 2325, ยุคอาณานิคม ร.ศ. 112, 2475, สงครามโลก, เอกราชของเพื่อนบ้าน, สงครามเวียดนาม, อาเซียน จนถึงปัจจุบัน)', example: 'หรือ: ข้าคือสมเด็จพระนารายณ์' },
  1764: { year: 1764, shift: days(1764), label: '1 ม.ค. พ.ศ. 2307 · ก่อนสงครามคราวเสียกรุงศรีอยุธยาครั้งที่ 2', short: 'พ.ศ. 2307 (ค.ศ. 1764) ก่อนสงครามคราวเสียกรุงครั้งที่ 2', size: 'อยุธยามีทหารราว 50000',
    hist: 'ประวัติศาสตร์เดินตามจริงเอง (พม่าตีหลวงพระบาง 2308, ยกมาล้อมกรุง 2308-2310, กรุงแตก 7 เม.ย. 2310 แตกเป็นชุมนุม, พระยาตากกู้กรุง, รัตนโกสินทร์ 2325, ยุคอาณานิคม ร.ศ. 112, 2475, สงครามโลก, เอกราชของเพื่อนบ้าน, สงครามเวียดนาม, อาเซียน จนถึงปัจจุบัน)', example: 'หรือ: ข้าคือพระเจ้าเอกทัศ' },
};
const cfg = { 1657: E1657, 1764: E1764 };
// ---------- layout 2: the Americas and Africa in depth; layout 3 (asia.js): Asia from the Indus to Japan.
// The Americas and Africa in depth. A save made on an older layout is carried over by sim.js migrate() ----------
export const LAYOUT = 3;
// id, name, lon, lat, [owner in 1657, owner in 1764] (null = not there yet), pop, walls, resource, name in 1657
const WORLD2 = [
  ['newyork', 'นิวยอร์ก', -74.0, 40.7, ['dutch', 'britain'], 15000, 1, 'furs', 'นิวอัมสเตอร์ดัม'], ['williamsburg', 'เวอร์จิเนีย (วิลเลียมสเบิร์ก)', -76.7, 37.3, ['britain', 'britain'], 8000, 1, 'tobacco'],
  ['montreal', 'มอนทรีออล', -73.6, 45.5, ['france', 'britain'], 5000, 1, 'furs'], ['detroit', 'ดีทรอยต์', -83.0, 42.3, [null, 'britain'], 2000, 1, 'furs'],
  ['santafe', 'ซานตาเฟ', -105.9, 35.7, ['spain', 'spain'], 3000, 1, 'horses'], ['guatemala', 'กัวเตมาลา', -90.5, 14.6, ['spain', 'spain'], 20000, 1, 'coffee'],
  ['panama', 'ปานามา', -79.5, 9.0, ['spain', 'spain'], 8000, 2, 'silver'], ['caracas', 'การากัส', -66.9, 10.5, ['spain', 'spain'], 15000, 1, 'coffee'],
  ['potosi', 'โปโตซี', -65.7, -19.6, ['spain', 'spain'], 100000, 1, 'silver'], ['recife', 'เรซีเฟ', -34.9, -8.05, ['portugal', 'portugal'], 15000, 1, 'sugar'],
  ['tayasal', 'ตายาซัล (มายาอิตซา)', -89.9, 16.9, ['maya', null], 25000, 1, 'cotton'], ['onondaga', 'โอนันดากา (อิโรควัวส์)', -76.1, 43.0, ['iroquois', 'iroquois'], 12000, 0, 'furs'],
  ['chota', 'โชตา (เชอโรกี)', -84.2, 35.5, ['cherokee', 'cherokee'], 10000, 0, 'hides'], ['comancheria', 'ดินแดนโคแมนชี', -101.0, 33.5, ['comanche', 'comanche'], 15000, 0, 'horses'],
  ['paha', 'ปาฮาซาปา (ลาโกตา)', -103.5, 44.0, ['sioux', 'sioux'], 10000, 0, 'horses'], ['araucania', 'อาเราโก (มาปูเช)', -72.6, -38.7, ['mapuche', 'mapuche'], 20000, 0, 'wheat'],
  ['timbuktu', 'ทิมบักตู', -3.0, 16.8, ['morocco', 'timbuktu'], 25000, 1, 'gold'], ['kano', 'คาโน', 8.5, 12.0, ['hausa', 'hausa'], 30000, 2, 'cotton'],
  ['ngazargamu', 'งาซาร์กามู (บอร์นู)', 13.2, 13.0, ['bornu', 'bornu'], 25000, 2, 'horses'], ['benin', 'เบนิน', 5.6, 6.3, ['benin', 'benin'], 40000, 2, 'ivory'],
  ['abomey', 'อาโบเม (ดาโฮมีย์)', 2.0, 7.2, ['dahomey', 'dahomey'], 15000, 1, 'cotton'], ['elmina', 'เอลมีนา', -1.35, 5.1, ['dutch', 'dutch'], 5000, 2, 'gold'],
  ['saintlouis', 'แซ็งหลุยส์ (เซเนกัล)', -16.5, 16.0, ['france', 'france'], 4000, 1, 'cotton'], ['sennar', 'เซนนาร์ (ฟุนจ์)', 33.6, 13.6, ['funj', 'funj'], 30000, 1, 'gold'],
  ['buganda', 'บูกันดา', 32.6, 0.3, ['buganda', 'buganda'], 20000, 0, 'coffee'], ['mombasa', 'มอมบาซา', 39.7, -4.05, ['portugal', 'oman'], 10000, 2, 'ivory'],
  ['kilwa', 'คิลวา', 39.5, -8.95, ['portugal', 'oman'], 6000, 1, 'gold'], ['mutapa', 'มูตาปา (ซิมบับเว)', 31.0, -17.3, ['mutapa', 'mutapa'], 20000, 1, 'gold'],
  ['antananarivo', 'อันตานานาริโว (เมรินา)', 47.5, -18.9, ['merina', 'merina'], 20000, 1, 'rice'], ['mogadishu', 'โมกาดิชู', 45.3, 2.05, ['neutral', 'neutral'], 10000, 1, 'spice'],
];
const FACTIONS2 = {
  iroquois: ['สมาพันธ์อิโรควัวส์', '#6b8e4e', 6000], cherokee: ['เชอโรกี', '#8e6b4e', 4000], comanche: ['โคแมนชี', '#b08a4e', 5000], sioux: ['ลาโกตา (ซู)', '#7a5a3a', 4000],
  mapuche: ['มาปูเช', '#4e7a8e', 6000], maya: ['มายาอิตซา', '#3a8e7a', 4000], timbuktu: ['ปาชาลิกทิมบักตู', '#c9a26b', 3000], hausa: ['นครรัฐเฮาซา', '#8e7a3a', 8000],
  bornu: ['จักรวรรดิบอร์นู', '#a8743a', 10000], benin: ['ราชอาณาจักรเบนิน', '#8e3a3a', 10000], dahomey: ['ดาโฮมีย์', '#6e2f4f', 6000], funj: ['สุลต่านฟุนจ์ (เซนนาร์)', '#a89a5d', 8000],
  buganda: ['บูกันดา', '#5d8a3a', 6000], mutapa: ['มูตาปา', '#8a6d3a', 6000], merina: ['เมรินา (มาดากัสการ์)', '#3a6d8a', 5000],
};
const SITES2 = { 1657: { quebec: ['france'], neworleans: ['neutral'], saintdomingue: ['spain', 'ซานโตโดมิงโก'], zanzibar: ['portugal'] } };
export const eraWorld = (SEED, year = 1764, layout = LAYOUT) => {
  const w = build(SEED, cfg[year]); if (layout < 2) return w; const deep = layout > 2, k = year === 1657 ? 0 : 1;
  for (const [id, sp] of Object.entries(SITES2[year] || {})) { const x = w.sites.find(t => t.id === id); if (x) Object.assign(x, { owner: sp[0], ...(sp[1] ? { name: sp[1] } : {}) }); }
  for (const [id, name, lon, lat, owners, pop, walls, res, old] of WORLD2) if (owners[k]) w.sites.push({ id, name: k ? name : old || name, lon, lat, owner: owners[k], pop, walls, res, kind: pop >= 10000 ? 'city' : 'town', reach: 1.5 });
  if (deep) {
    for (const [id, [owner, name, pop, walls]] of Object.entries(ASIA_FIX[year] || {})) { const x = w.sites.find(t => t.id === id); if (x) Object.assign(x, { walls }, owner && { owner }, name && { name }, pop && { pop, kind: pop >= 10000 ? 'city' : 'town' }); }
    for (const [id, name, lon, lat, owners, pop, walls, res, old] of ASIA) if (owners[k]) w.sites.push({ id, name: k ? name : old || name, lon, lat, owner: owners[k], pop, walls, res, kind: pop >= 10000 ? 'city' : 'town', reach: 1 });
    if (!k) for (const [id, cap] of Object.entries(ASIA_CAPITAL)) if (w.factions[id]) w.factions[id] = { ...w.factions[id], capital: cap };
    if (!k) Object.assign(w.factions.nepal, { name: 'เนปาล (ราชวงศ์มัลละ)' });
  }
  const used = new Set(w.sites.map(t => t.owner));
  for (const [id, [name, color, land]] of Object.entries(FACTIONS2)) if (used.has(id) && !w.factions[id]) w.factions[id] = { name, color, army: { land, naval: 0, tech: 2 } };
  if (deep) for (const [id, [name, color, land, naval = 0]] of Object.entries(ASIA_REALMS)) if (used.has(id) && !w.factions[id]) w.factions[id] = { name, color, army: { land, naval, tech: 2 } };
  return w;
};

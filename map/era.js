// Starting world for new sim saves: Siam and its neighbours in early 1764 (พ.ศ. 2307), before the Burmese–Siamese war of 1765-67.
// Built from the old story's SEED: its own realm and places are dropped, post-1767 realms (the "ชุมนุม", Tây Sơn) folded back,
// and Ayutthaya stands as a kingdom. ponytail: hand-picked Siamese towns only; the rest of the world keeps the SEED's 1771 sites.
export const ERA = { year: 1764, shift: 2557 }; // shift = days from 1 Jan 1764 to 1 Jan 1771 (dateTH counts from 1771)

const DROP = new Set(['fort', 'sin', 'nakhon', 'krabi', 'tayson', 'lanxang']);
const FACTIONS = {
  ayutthaya: { name: 'กรุงศรีอยุธยา (พระเจ้าเอกทัศ)', color: '#c9a227', army: { land: 50000, naval: 100, tech: 2 } },
  vientiane: { name: 'อาณาจักรเวียงจันทน์', color: '#7f6fb0', army: { land: 8000, naval: 0, tech: 2 } },
  luangprabang: { name: 'อาณาจักรหลวงพระบาง', color: '#5d8fa8', army: { land: 6000, naval: 0, tech: 2 } },
  champasak: { name: 'อาณาจักรจำปาศักดิ์', color: '#a87b5d', army: { land: 4000, naval: 0, tech: 2 } },
};
const RENAME = { ava: 'พม่า (ราชวงศ์คองบอง)' };
// [owner, name?, pop?, walls?] per SEED site id
const SITES = {
  chan: ['ayutthaya', 'จันทบุรี', 12000, 2], chon: ['ayutthaya'], rayong: ['ayutthaya'], phet: ['ayutthaya', null, 8000],
  nakhon: ['ayutthaya', null, 20000], krabi: ['ayutthaya', 'กระบี่', 2000], quynhon: ['nguyen'],
  vientiane: ['vientiane'], luangprabang: ['luangprabang'], champasak: ['champasak'], sulu: ['sulu', 'โจโล (สุลู)', 20000, 1],
};
const DROP_SITES = new Set(['krung']); // the ruin; the living capital is added below
const ADD = [ // id, name, lon, lat, owner, pop, walls
  ['ayutthaya', 'กรุงศรีอยุธยา', 100.57, 14.35, 'ayutthaya', 150000, 3], ['bangkok', 'บางกอก (ธนบุรี)', 100.49, 13.73, 'ayutthaya', 10000, 2],
  ['phitsanulok', 'พิษณุโลก', 100.26, 16.82, 'ayutthaya', 20000, 2], ['korat', 'นครราชสีมา', 102.1, 14.97, 'ayutthaya', 15000, 2],
  ['phimai', 'พิมาย', 102.49, 15.22, 'ayutthaya', 6000, 1], ['lopburi', 'ลพบุรี', 100.65, 14.8, 'ayutthaya', 10000, 2],
  ['nakhonsawan', 'นครสวรรค์', 100.12, 15.7, 'ayutthaya', 8000, 1], ['tak', 'ตาก', 99.13, 16.88, 'ayutthaya', 5000, 1],
  ['sawangkhaburi', 'สวางคบุรี (ฝาง)', 100.1, 17.62, 'ayutthaya', 5000, 1], ['suphanburi', 'สุพรรณบุรี', 100.12, 14.47, 'ayutthaya', 8000, 1],
  ['ratchaburi', 'ราชบุรี', 99.81, 13.54, 'ayutthaya', 8000, 1], ['kanchanaburi', 'กาญจนบุรี', 99.53, 14.02, 'ayutthaya', 5000, 1],
  ['chumphon', 'ชุมพร', 99.18, 10.49, 'ayutthaya', 4000, 1], ['thalang', 'ถลาง', 98.39, 7.95, 'ayutthaya', 6000, 1],
  ['songkhla', 'สงขลา', 100.6, 7.2, 'ayutthaya', 6000, 1], ['pattani', 'ปัตตานี', 101.25, 6.87, 'ayutthaya', 15000, 1],
  ['tavoy', 'ทวาย', 98.19, 14.08, 'ava', 8000, 1], ['mergui', 'มะริด', 98.6, 12.44, 'ayutthaya', 5000, 1],
];

export function eraWorld(SEED) {
  const factions = Object.fromEntries(Object.entries(SEED.factions).filter(([id]) => !DROP.has(id)).map(([id, f]) => [id, { ...f, ...(RENAME[id] ? { name: RENAME[id] } : {}) }]));
  Object.assign(factions, FACTIONS);
  const sites = SEED.sites.filter(x => !DROP_SITES.has(x.id) && (SITES[x.id] || !DROP.has(x.owner))).map(x => {
    const [owner, name, pop, walls] = SITES[x.id] || [];
    return { ...x, name: name || x.name.split(' · ')[0], ...(owner ? { owner } : {}), ...(pop ? { pop, kind: 'city' } : {}), ...(walls ? { walls } : {}), note: '' };
  });
  for (const [id, name, lon, lat, owner, pop, walls] of ADD) sites.push({ id, name, lon, lat, owner, pop, walls, kind: pop >= 10000 ? 'city' : 'town', reach: 1.2 });
  return { sites, factions };
}

// Pure world logic: seed state, coastline, patch engine. No DOM — node test imports this.

export const B = { lon0: 92, lon1: 122, lat0: -1.5, lat1: 23 };
export const RES = 0.05; // ponytail: 0.05°/px instead of spec's 0.1° so coastal cities sit on land; still pixel-art
export const COLS = Math.round((B.lon1 - B.lon0) / RES), ROWS = Math.round((B.lat1 - B.lat0) / RES);

import { LAND } from './land.js'; // Natural Earth 1:50m, see build-land.mjs
export { LAND };
export const WB = { lon0: -180, lon1: 180, lat0: -60, lat1: 80 }; // whole-world raster bounds (Antarctica dropped)
export const RES_W = 0.2;
export const WCOLS = Math.round((WB.lon1 - WB.lon0) / RES_W), WROWS = Math.round((WB.lat1 - WB.lat0) / RES_W);
export const PLAYER = 'fort';

export const RIVERS = [
  [[100.1,15.7],[100.2,15.2],[100.45,14.8],[100.57,14.35],[100.52,13.9],[100.5,13.7],[100.58,13.5]],                                   // เจ้าพระยา
  [[96.9,23],[96.1,22.3],[95.98,21.85],[95.2,21.2],[94.8,20.2],[95,19],[95.2,18],[95.4,17],[95.2,16.2],[95,15.85]],                     // อิรวดี
  [[98.8,23],[98.4,21.5],[97.8,19.5],[97.7,18.2],[97.6,17.1],[97.6,16.4]],                                                              // สาละวิน
  [[100.2,21.6],[101,20.3],[102.1,19.9],[101.9,18.3],[102.6,17.95],[104,17.4],[104.8,16.5],[105.8,15.1],[105.95,13.6],[105.95,12.5],
   [104.9,11.6],[105.6,10.6],[106.5,9.85]],                                                                                            // แม่โขง
  // world (rough)
  [[91,33],[97,32.5],[100,27],[104.6,28.8],[106.5,29.6],[111.3,30.7],[114.3,30.6],[117,30.5],[118.8,32.1],[121.5,31.6]],              // แยงซี
  [[96,35],[103.8,36.1],[106.5,39],[110,40.5],[111,38],[110.3,34.6],[113.7,34.9],[117,36.7],[118.9,37.7]],                            // หวงเหอ
  [[78.2,30.4],[80.3,26.4],[82.9,25.3],[85.1,25.6],[87.9,24.8],[89.3,23.6],[90.6,22.2]],                                              // คงคา
  [[82,30.5],[91,29.3],[95,29.5],[95.2,27.8],[91.7,26.2],[89.7,25.5],[89.8,23.9]],                                                    // พรหมบุตร
  [[80,32.5],[77.5,34.5],[74.5,35.8],[72.2,33.9],[71.5,31],[69,27],[68.3,24.5],[67.4,24]],                                            // สินธุ
  [[33,0.4],[32.4,3.6],[31.6,9.5],[32.5,15.6],[33.9,18],[31.6,21.5],[32.9,24.1],[31.2,30.1],[30.8,31.5]],                             // ไนล์
  [[25.5,-11],[26,-5],[25.2,0.5],[22,2],[18,1],[16,-3],[15.3,-4.3],[12.3,-6]],                                                        // คองโก
  [[-10.5,9.5],[-8,12.6],[-4.2,14.5],[-3,16.3],[0,16.3],[2.1,13.5],[4,11.5],[6.7,7.8],[6.4,5],[6,4.3]],                               // ไนเจอร์
  [[8.5,48],[11.4,48.8],[16.4,48.2],[19,47.5],[19,45.3],[20.5,44.8],[22.5,44.6],[25.7,43.7],[28,44.2],[29.6,45.2]],                   // ดานูบ
  [[33,57],[37.5,57.5],[41,57.6],[44,56.3],[48.8,55.8],[49.2,53.2],[46,51.5],[45.4,48.5],[48,46.4],[48.5,45.8]],                      // โวลกา
  [[-95.2,47.2],[-93.1,44.9],[-91.2,43],[-90.2,38.6],[-89.2,37],[-90.9,34],[-91.1,31.5],[-90.1,30],[-89.3,29.2]],                     // มิสซิสซิปปี
  [[-73.5,-4.5],[-70,-4],[-65,-3.5],[-60,-3.2],[-55,-2.2],[-52,-1.6],[-50,-0.5]],                                                     // แอมะซอน
  [[-79,43.5],[-75.8,44.8],[-73.5,45.5],[-71.2,46.8],[-69,48.5],[-66,49.4]],                                                          // เซนต์ลอว์เรนซ์
  [[38.5,36.8],[40.1,35],[43.5,33.2],[45.7,31.9],[47.5,31],[48.5,30]],                                                                // ยูเฟรทีส
  [[9.5,46.8],[7.6,47.6],[8.2,49],[7.6,50.4],[6.9,51.5],[4.6,51.9]],                                                                  // ไรน์
  [[121,53.3],[127,52.4],[128.4,49.7],[132.5,47.7],[135,48.5],[136.5,50.5],[140.7,53]],                                               // อามูร์
  [[106,54],[108.5,56.5],[114,59],[120,60.5],[129.7,62],[127,66.5],[126.5,72.5]],                                                     // ลีนา
];

const BBOX = LAND.map(r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); c = Math.min(c, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; });
export function isLand(x, y) { // even-odd over every ring (rings never overlap, holes are lakes/seas)
  let ins = false;
  for (let k = 0; k < LAND.length; k++) {
    const [a, b, c, d] = BBOX[k]; if (x < a || x > b || y < c || y > d) continue;
    const r = LAND[k];
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; }
  }
  return ins;
}

// Returns [{seg, at:[lon,lat]}] for every segment that touches land (closed=true also checks last→first).
export function checkPath(path, closed = false) {
  const bad = [], n = path.length, segs = closed && n > 2 ? n : n - 1;
  if (n === 1 && isLand(...path[0])) bad.push({ seg: 0, at: path[0] });
  for (let i = 0; i < segs; i++) {
    const [a, b] = [path[i], path[(i + 1) % n]];
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03));
    for (let k = 0; k <= steps; k++) {
      const p = [a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps];
      if (isLand(p[0], p[1])) { bad.push({ seg: i, at: p.map(v => +v.toFixed(2)) }); break; }
    }
  }
  return bad;
}

export const BUILDINGS = ['shipyard', 'factory', 'refinery', 'airfield', 'radar', 'hospital', 'school', 'battery', 'lighthouse', 'warehouse', 'farm'];
export const SITE_KINDS = ['fort', 'city', 'town', 'mine', 'oilfield', 'port', 'ruin', 'shipyard', 'factory', 'refinery', 'airfield', 'radar', 'battery', 'lighthouse'];
export const STATUSES = ['ok', 'burning', 'ruined', 'siege', 'closed', 'rebuilding'];
export const FLEET_KINDS = ['destroyer', 'paddle', 'junk', 'tanker', 'warfleet', 'fishing', 'dutch', 'frigate', 'galleon', 'eastindiaman', 'steamer',
  'ironclad', 'gunboat', 'submarine', 'boat', 'fireraft', 'helicopter', 'plane'];
export const AIR = ['helicopter', 'plane']; // fly over land: no sea check
export const MODES = ['patrol', 'transit', 'idle', 'battle', 'goto']; // goto = sail the path once, then stay at the end
export const EVENT_KINDS = ['war', 'trade', 'build', 'diplo', 'story', 'death'];
export const ARROW_STYLES = ['threat', 'trade', 'plan'];
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const SITE_KEYS = { name: 's', lon: 'n', lat: 'n', owner: 's', kind: SITE_KINDS, pop: 'n', walls: 'n', industry: 'n', status: STATUSES, note: 's', reach: 'n', buildings: 'blist' };
const FLEET_KEYS = { owner: 's', kind: FLEET_KINDS, count: 'n', path: 'path', mode: MODES, note: 's', days: 'n', dep: 'n' };

const circle = (lon, lat, r, n) => Array.from({ length: n }, (_, i) => [+(lon + r * Math.cos(i / n * 2 * Math.PI)).toFixed(3), +(lat + r * Math.sin(i / n * 2 * Math.PI)).toFixed(3)]);
const S = (id, name, lon, lat, owner, kind, pop, walls, industry, status, note = '') => ({ id, name, lon, lat, owner, kind, pop, walls, industry, status, note });

export const SEED = {
  meta: { year: 'ค.ศ. 1771 (พ.ศ. 2314)', episode: 98, pending: 'รอกัปตัน: สมุดบันทึกผู้ช่วยแพทย์', treaties: ['ร่วมรบ: ชุมนุมนคร', 'ดัตช์งดขายปืนให้อังวะ'] },
  res: { shells127: 158, oilPerMonth: 150, steelKgPerMonth: 140, ironKgPerMonth: 900, partsPerMonth: 3000, riflemen: 4000, sailors: 1700,
         sharpshooters: 110, crew: 125, inspectionTeam: 10, antibioticBatch: 7, rice: 'ตึง',
         oil: 300, steelKg: 500, ironKg: 2000, parts: 3000 }, // stockpiles: every <x>PerMonth rate accrues into <x> each game month
  clock: { day: 0 }, // game days since 1 Jan 1771; the app owns the running clock, patches carry it in a `clock` op
  armies: [], // explicit stacks from the story; factions without any get one automatic stack at their capital
  mods: [{ id: 'ava-veterans', f: 'ava', label: 'ทหารผ่านศึกตีกรุง', pct: 15, type: 'land' }, { id: 'ava-paknam-loss', f: 'ava', label: 'เสียกองเรือที่ปากน้ำ', pct: -40, type: 'naval', until: 180 }],
  tasks: [{ id: 'ava3', label: 'กองทัพอังวะรอบสามมาถึงปากน้ำ', days: 270, start: 0, major: true, kind: 'war', at: 'pak', then: [] }],
  factions: {
    fort: { name: 'ท่านเรือเหล็ก (พระยาสมุทรฯ)', color: '#8e2b2b', units: { riflemen: { tech: 3 }, sharpshooters: { tech: 8 }, sailors: { tech: 3, weight: .3 } } }, sin: { name: 'ผู้รักษาแผ่นดิน (นายสิน)', color: '#c9a227', army: { land: 12000, naval: 60, tech: 2 } },
    nakhon: { name: 'ชุมนุมนครศรีธรรมราช', color: '#4f7f6a', army: { land: 6000, naval: 20, tech: 2 } }, krabi: { name: 'ผู้ปกครองกระบี่', color: '#a8743a', army: { land: 800, naval: 0, tech: 2 } },
    ava: { name: 'อังวะ', color: '#6b4f8a', army: { land: 40000, naval: 150, tech: 2 } }, dutch: { name: 'บริษัทดัตช์ (VOC)', color: '#d07a2e', army: { land: 3000, naval: 300, tech: 3, navalTech: 3 } }, brunei: { name: 'บรูไน', color: '#5f8f4a', army: { land: 3000, naval: 40, tech: 2 } },
    sulu: { name: 'สุลู', color: '#7a5a3a', army: { land: 2000, naval: 60, tech: 2 } }, mon: { name: 'มอญ', color: '#5a8ab0', army: { land: 1500, naval: 0, tech: 2 } }, neutral: { name: 'อิสระ', color: '#9a8f7a', army: { land: 0, naval: 0 } },
  },
  sites: [
    { ...S('fort', 'ท่านเรือเหล็ก', 100.45, 13.55, 'fort', 'fort', 4000, 3, 2, 'ok', 'ป้อมหลัก โรงกลั่น เครื่องไอน้ำ ยา โรงเรียน'), buildings: ['refinery', 'factory', 'hospital', 'school'] },
    { ...S('samut', 'สมุทรปราการ', 100.62, 13.58, 'fort', 'port', 1500, 1, 1, 'ok', 'ท่าค้า นาเกลือ เอทานอล ครอบครัวตะโดะ'), buildings: ['warehouse', 'farm'] },
    { ...S('pak', 'ปากน้ำ (โซ่/ปืนฝั่ง)', 100.56, 13.45, 'fort', 'fort', 300, 2, 0, 'ok', 'โซ่ร่องรอง เตาเผาลูกเหล็กแดง แพเพลิง 12 ลำ'), buildings: ['battery'] },
    S('nbeach', 'ค่ายเชลยชายหาดเหนือ', 100.75, 13.5, 'fort', 'town', 250, 1, 0, 'ok', 'เชลยพม่าทำงานกำแพง'),
    S('krung', 'ซากกรุง (อยุธยา)', 100.57, 14.35, 'sin', 'ruin', 6000, 1, 0, 'rebuilding', 'นายสินปกครอง ศาลเชลย'),
    { ...S('chan', 'จันทบุรี · โรงช่างสองฝั่ง', 102.1, 12.6, 'sin', 'city', 8000, 2, 3, 'ok', 'เหล็กกล้า ชิ้นส่วนมาตรฐาน เจ้านาย 12 คน'), buildings: ['factory', 'warehouse'] },
    S('chon', 'ชลบุรี', 100.98, 13.36, 'sin', 'town', 2000, 1, 0, 'ok', 'ตราไม้'),
    S('rayong', 'ระยอง', 101.27, 12.68, 'sin', 'town', 1500, 1, 0, 'ok', 'ตราไม้'),
    S('phet', 'เพชรบุรี', 99.95, 13.1, 'neutral', 'town', 3000, 1, 0, 'closed', 'ปฏิเสธตราไม้'),
    S('nakhon', 'นครศรีธรรมราช', 99.96, 8.43, 'nakhon', 'city', 9000, 2, 0, 'ok', 'ชุมนุม พันธมิตรร่วมรบ สถานีดัตช์'),
    S('krabi', 'กระบี่ · เหมืองลิกไนต์', 98.9, 8.07, 'krabi', 'mine', 1500, 0, 2, 'ok', 'ลิกไนต์ 28 ตัน/เดือน เชลย 150'),
    S('malacca', 'มะละกา', 102.25, 2.2, 'dutch', 'city', 5000, 3, 0, 'ok'),
    S('miri', 'มิริ · บ่อน้ำมัน 5 บ่อ', 114.0, 4.4, 'fort', 'oilfield', 300, 1, 2, 'ok', 'สัมปทานบรูไน เชลยสุลูและพม่า'),
    S('brunei', 'บรูไน', 114.94, 4.89, 'brunei', 'city', 6000, 2, 0, 'ok'),
    S('sulu', 'ลากูนสุลู', 120.9, 6.0, 'sulu', 'ruin', 400, 0, 0, 'ruined', 'ถูกทำลาย ผู้เสียชีวิต 380-440'),
    S('perlak', 'เปอร์ลัก (สุมาตรา)', 97.8, 4.9, 'neutral', 'port', 2000, 1, 0, 'ok', 'ขายน้ำมัน'),
    S('mottama', 'เมาะตะมะ', 97.65, 16.48, 'ava', 'city', 6000, 2, 0, 'closed', 'ปิดท่ากับเรือตราไม้'),
    S('pegu', 'พะโค', 96.48, 17.33, 'ava', 'city', 5000, 2, 0, 'ok'),
    S('ava', 'อังวะ', 95.98, 21.85, 'ava', 'city', 20000, 3, 0, 'ok', 'ผู้ตรวจ ลูกชายตะโดะ ตัวประกัน 280'),
    S('batavia', 'บาตาเวีย', 106.83, -6.2, 'dutch', 'city', 100000, 3, 0, 'ok', 'ศูนย์กลาง VOC'),
  ],
  fleets: [
    { id: 'dd', owner: 'fort', kind: 'destroyer', count: 1, mode: 'patrol', path: [[100.5, 13.3], [100.8, 12.7], [100.2, 12.5]], note: 'เรือพิฆาต' },
    { id: 'pad2', owner: 'fort', kind: 'paddle', count: 1, mode: 'patrol', path: [[100.55, 13.45], [100.65, 13.35]], note: 'เรือกลไฟล้อข้าง' },
    { id: 'oilmiri', owner: 'fort', kind: 'tanker', count: 2, mode: 'transit', path: [[100.5, 13.3], [101.5, 11.5], [103.5, 8], [106, 6], [110, 5], [113.8, 4.6]], note: 'เรือน้ำมันมิริ' },
    // ponytail: extra waypoints keep the route in the real Singapore Strait / off Terengganu (spec forbids crossing the peninsula)
    { id: 'oilsum', owner: 'fort', kind: 'tanker', count: 1, mode: 'transit', path: [[100.5, 13.3], [101.5, 11], [102.5, 6.5], [103.9, 5.0], [104.5, 2], [104.6, 1.35], [104.1, 1.22], [103.75, 1.17], [103.45, 1.12], [103.2, 1.4], [102.5, 1.95], [101.5, 2.6], [99, 4.2], [97.9, 5.2]], note: 'เรือน้ำมันเปอร์ลัก' },
    // ponytail: circle moved to 100.55,12.85 r0.28 — spec's r0.6 around 100.7,12.9 runs onto the Chonburi coast
    { id: 'fish', owner: 'fort', kind: 'fishing', count: 47, mode: 'patrol', path: circle(100.55, 12.85, 0.28, 12), note: 'กองเรือประมง' },
    { id: 'rafts', owner: 'fort', kind: 'fireraft', count: 12, mode: 'idle', path: [[100.55, 13.43], [100.6, 13.4]], note: 'แพเพลิงปากน้ำ' },
    { id: 'ava13', owner: 'ava', kind: 'warfleet', count: 13, mode: 'idle', path: [[97.4, 16.0], [97.2, 15.6]], note: 'กองเรือรบอังวะ' },
    { id: 'voc', owner: 'dutch', kind: 'dutch', count: 1, mode: 'transit', path: [[102.2, 2.0], [102.5, 1.95], [103.2, 1.4], [103.45, 1.12], [103.75, 1.17], [104.1, 1.22], [104.6, 1.35], [104.5, 2.5], [103.9, 5.0], [102.5, 6.5], [100.5, 8.5]], note: 'เรือ VOC' },
  ],
  arrows: [
    { id: 'ava3', owner: 'ava', from: [96, 21.5], via: [[97.6, 16.6]], to: [100.56, 13.45], label: 'ภัยอังวะรอบสาม ~6-12 เดือน', style: 'threat' },
    { id: 'sulugun', owner: 'sulu', from: [122.5, 8.8], to: [121.0, 6.15], label: 'ปืนจากพ่อค้าธงแปลก', style: 'threat' },
  ],
  events: [
    { ep: 87, kind: 'war', at: 'sulu', text: 'เรือพิฆาตยิงลากูนสุลู 35 นัด' },
    { ep: 94, kind: 'war', at: 'pak', text: 'ศึกปากน้ำรอบสอง กองเรืออังวะ 38 ลำถูกทำลายเกือบหมด' },
    { ep: 96, kind: 'war', at: 'nbeach', text: 'เชลยพม่า 742 คนถูกส่งไปเป็นแรงงานภายใต้ศาลนายสิน' },
    { ep: 97, kind: 'build', at: 'chan', text: 'โรงช่างสองฝั่งผลิตชิ้นส่วนมาตรฐาน ~3,000 ชิ้น/เดือน' },
    { ep: 98, kind: 'story', at: 'fort', text: 'ผู้ช่วยแพทย์ถือสมุดบันทึกผู้เสียชีวิตเล่มที่สามมาให้กัปตัน' },
  ],
};

// ---------- the rest of the world, 1771 (ภาพตามเรื่อง: approximate, territory = capitals + reach) ----------
const WF = {
  qing: ['จีน (ราชวงศ์ชิง)', '#a8553f'], tibet: ['ทิเบต', '#b39b7a'], japan: ['ญี่ปุ่น (โทกูงาวะ)', '#c96f7a'], joseon: ['โชซอน', '#7f9fb8'],
  trinh: ['ไดเวียด (เจ้าตรินห์)', '#8a9a4a'], nguyen: ['ไดเวียด (เจ้าเหงียน)', '#6f8f3a'], tayson: ['กบฏเต็ยเซิน', '#b06a2a'], lanxang: ['ล้านช้าง', '#9b7fb0'],
  khmer: ['กัมพูชา', '#4f8f8f'], hatien: ['ฮาเตียน (ม่อซื่อหลิน)', '#8f8f5a'], arakan: ['ยะไข่', '#8a7aa0'], ahom: ['อาหม', '#6f9a6a'],
  aceh: ['อาเจะห์', '#3f7f5f'], johor: ['ยะโฮร์-เรียว', '#5f6f9f'], mataram: ['มะตะรัม (ชวา)', '#9f7f4f'], bugis: ['บูกิส (โบเน)', '#9a5a3a'],
  maguindanao: ['มากินดาเนา', '#7a8a5a'], spain: ['สเปน', '#a63d6b'], portugal: ['โปรตุเกส', '#3f8f6f'], britain: ['อังกฤษ', '#c45c5c'],
  france: ['ฝรั่งเศส', '#4a6fb0'], mughal: ['โมกุล', '#6a8f5a'], maratha: ['มราฐา', '#d08f3a'], mysore: ['ไมซอร์', '#8f5f8f'],
  nizam: ['ไฮเดอราบาด', '#a07a9a'], awadh: ['อวัธ', '#7a9a8a'], sikh: ['สิกข์', '#c08a3a'], nepal: ['กอร์ข่า', '#a0603a'],
  kandy: ['แคนดี', '#5a9a7a'], durrani: ['ดุรรานี (อัฟกัน)', '#7a8a6a'], zand: ['เปอร์เซีย (ซันด์)', '#5f9f9f'], oman: ['โอมาน', '#8a6a4a'],
  ottoman: ['ออตโตมัน', '#4f7f3f'], russia: ['รัสเซีย', '#6f6fa0'], habsburg: ['ฮับส์บูร์ก', '#bfae5a'], prussia: ['ปรัสเซีย', '#50607a'],
  poland: ['โปแลนด์-ลิทัวเนีย', '#b07070'], sweden: ['สวีเดน', '#6aa0c0'], denmark: ['เดนมาร์ก-นอร์เวย์', '#c07a5a'], morocco: ['โมร็อกโก', '#b0804a'],
  ethiopia: ['เอธิโอเปีย', '#7aa05a'], ashanti: ['อาชานติ', '#c0a050'], oyo: ['โอโย', '#a07a3a'], kongo: ['คองโก', '#6a7a4a'],
  kazakh: ['คาซัค', '#a0a070'], bukhara: ['บูคารา', '#9a6a5a'],
};
// [id, name, lon, lat, owner, pop, reach°, kind?]
const WS = [
  ['beijing','ปักกิ่ง',116.4,39.9,'qing',900000,8],['nanjing','หนานจิง',118.8,32.06,'qing',500000,6],['guangzhou','กวางโจว',113.26,23.13,'qing',400000,5,'port'],
  ['chengdu','เฉิงตู',104.07,30.67,'qing',200000,6],['xian','ซีอาน',108.94,34.34,'qing',200000,6],['kashgar','คัชการ์',75.99,39.47,'qing',50000,7],
  ['mukden','มุกเดน',123.43,41.8,'qing',100000,6],['urga','อูร์กา',106.9,47.9,'qing',20000,9],['kunming','คุนหมิง',102.7,25.04,'qing',100000,4],
  ['tainan','ไถหนาน',120.2,23.0,'qing',50000,1.5,'port'],['lhasa','ลาซา',91.1,29.65,'tibet',40000,7],
  ['edo','เอโดะ',139.69,35.69,'japan',1000000,4],['osaka','โอซากะ',135.5,34.69,'japan',400000,3,'port'],['nagasaki','นางาซากิ',129.87,32.75,'japan',50000,1.5,'port'],
  ['hanseong','ฮันซอง',126.98,37.57,'joseon',200000,3],
  ['thanglong','ทังล็อง',105.85,21.03,'trinh',150000,2.5],['phuxuan','ฟู้ซวน',107.58,16.46,'nguyen',80000,2.5],['giadinh','ซาดิ่ญ',106.7,10.78,'nguyen',50000,2],
  ['quynhon','กวีเญิน',109.22,13.77,'tayson',20000,1],['vientiane','เวียงจันทน์',102.6,17.97,'lanxang',30000,2.5],['luangprabang','หลวงพระบาง',102.13,19.89,'lanxang',25000,2],
  ['champasak','จำปาศักดิ์',105.87,14.89,'lanxang',15000,1.5],['oudong','อุดงค์',104.67,11.82,'khmer',30000,2],['hatien','ฮาเตียน',104.48,10.38,'hatien',10000,0.8,'port'],
  ['chiangmai','เชียงใหม่',98.99,18.79,'ava',30000,2],['mrauku','มรัคอู',93.19,20.6,'arakan',30000,1.5],['rangpur','รังปูร์ (อาหม)',94.6,27.0,'ahom',30000,2],
  ['kutaraja','กุตาราจา',95.32,5.55,'aceh',30000,2],['riau','เรียว',104.48,0.93,'johor',20000,1.5,'port'],['surakarta','สุราการ์ตา',110.82,-7.57,'mataram',100000,2.5],
  ['yogyakarta','ยอกยาการ์ตา',110.37,-7.8,'mataram',80000,1.5],['bone','โบเน',120.25,-4.54,'bugis',20000,1.5],['cotabato','โคตาบาโต',124.25,7.22,'maguindanao',10000,2],
  ['manila','มะนิลา',120.98,14.6,'spain',50000,3,'port'],['makassar','มากัสซาร์',119.43,-5.14,'dutch',20000,1.5,'port'],['ambon','อัมบน',128.18,-3.7,'dutch',10000,1,'port'],
  ['colombo','โคลัมโบ',79.85,6.93,'dutch',30000,1.5,'port'],['capetown','แหลมกู๊ดโฮป',18.42,-33.92,'dutch',15000,2,'port'],['amsterdam','อัมสเตอร์ดัม',4.9,52.37,'dutch',200000,1.5,'port'],
  ['kandy','แคนดี',80.64,7.29,'kandy',20000,1.5],['dili','ดิลี',125.57,-8.55,'portugal',3000,1,'port'],
  ['madrid','มาดริด',-3.7,40.42,'spain',170000,4.5],['mexico','เม็กซิโกซิตี',-99.13,19.43,'spain',120000,10],['lima','ลิมา',-77.04,-12.05,'spain',60000,9],
  ['buenosaires','บัวโนสไอเรส',-58.38,-34.6,'spain',25000,8,'port'],['havana','ฮาวานา',-82.38,23.13,'spain',50000,2,'port'],['bogota','โบโกตา',-74.07,4.71,'spain',20000,7],
  ['santiago','ซานติอาโก',-70.67,-33.45,'spain',30000,4],['neworleans','นิวออร์ลีนส์',-90.07,29.95,'spain',5000,6,'port'],
  ['lisbon','ลิสบอน',-9.14,38.75,'portugal',200000,2,'port'],['goa','กัว',73.86,15.5,'portugal',30000,1,'port'],['macau','มาเก๊า',113.55,22.23,'portugal',20000,0.4,'port'],
  ['rio','ริโอเดจาเนโร',-43.22,-22.88,'portugal',50000,10,'port'],['salvador','ซัลวาดอร์',-38.47,-12.96,'portugal',40000,8,'port'],['belem','เบเลง',-48.44,-1.43,'portugal',10000,8,'port'],
  ['luanda','ลูอันดา',13.23,-8.84,'portugal',10000,3,'port'],['mozambique','โมซัมบิก',40.69,-14.99,'portugal',5000,2,'port'],
  ['london','ลอนดอน',-0.13,51.5,'britain',750000,3.5],['edinburgh','เอดินบะระ',-3.19,55.95,'britain',60000,2],['dublin','ดับลิน',-6.26,53.35,'britain',150000,2.5],
  ['calcutta','กัลกัตตา',88.36,22.57,'britain',200000,4,'port'],['madras','มัทราส',80.27,13.08,'britain',100000,2,'port'],['bombay','บอมเบย์',72.88,19.08,'britain',100000,1,'port'],
  ['bencoolen','เบงกูลู',102.27,-3.8,'britain',3000,1,'port'],['boston','บอสตัน',-71.06,42.36,'britain',16000,4,'port'],['philadelphia','ฟิลาเดลเฟีย',-75.16,39.95,'britain',30000,4],
  ['charleston','ชาร์ลส์ตัน',-79.93,32.78,'britain',12000,4,'port'],['quebec','ควิเบก',-71.22,46.78,'britain',8000,7],['yorkfactory','ยอร์กแฟกทอรี',-92.4,57.0,'britain',500,8,'port'],
  ['kingston','คิงส์ตัน',-76.79,17.98,'britain',15000,1,'port'],
  ['paris','ปารีส',2.35,48.86,'france',600000,4.5],['pondicherry','ปอนดิเชอร์รี',79.83,11.93,'france',30000,0.8,'port'],['iledefrance','อีลเดอฟร็องส์',57.5,-20.16,'france',10000,1,'port'],
  ['saintdomingue','แซ็งดอแม็ง',-72.34,18.54,'france',20000,1.5,'port'],['cayenne','กาแยน',-52.33,4.92,'france',2000,3,'port'],
  ['delhi','เดลี',77.21,28.61,'mughal',300000,3],['pune','ปูเน',73.86,18.52,'maratha',150000,6],['nagpur','นาคปุระ',79.09,21.15,'maratha',80000,4],
  ['srirangapatna','ศรีรังคปัฏฏนะ',76.68,12.42,'mysore',100000,3],['hyderabad','ไฮเดอราบาด',78.47,17.38,'nizam',200000,4],['lucknow','ลัคเนา',80.95,26.85,'awadh',200000,3],
  ['lahore','ลาฮอร์',74.35,31.55,'sikh',100000,3],['kathmandu','กาฐมาณฑุ',85.32,27.7,'nepal',50000,2.5],
  ['kandahar','กันดาฮาร์',65.71,31.62,'durrani',50000,5],['kabul','คาบูล',69.17,34.53,'durrani',60000,4],['shiraz','ชีราซ',52.53,29.59,'zand',50000,6],['isfahan','อิสฟาฮาน',51.67,32.65,'zand',100000,4],
  ['muscat','มัสกัต',58.4,23.6,'oman',20000,3,'port'],['zanzibar','แซนซิบาร์',39.2,-6.16,'oman',10000,1,'port'],
  ['constantinople','คอนสแตนติโนเปิล',28.97,41.04,'ottoman',600000,5],['cairo','ไคโร',31.24,30.04,'ottoman',250000,5],['baghdad','แบกแดด',44.36,33.31,'ottoman',100000,5],
  ['damascus','ดามัสกัส',36.29,33.51,'ottoman',100000,4],['algiers','แอลเจียร์',3.06,36.75,'ottoman',50000,4,'port'],['tunis','ตูนิส',10.18,36.8,'ottoman',100000,3,'port'],
  ['tripoli','ตริโปลี',13.18,32.89,'ottoman',20000,5,'port'],['mecca','เมกกะ',39.83,21.42,'ottoman',60000,3],['belgrade','เบลเกรด',20.46,44.79,'ottoman',30000,3],['basra','บาสรา',47.78,30.5,'ottoman',40000,2],
  ['stpetersburg','เซนต์ปีเตอร์สเบิร์ก',30.31,59.94,'russia',200000,6,'port'],['moscow','มอสโก',37.62,55.75,'russia',200000,6],['kazan','คาซาน',49.11,55.79,'russia',30000,7],
  ['tobolsk','โทบอลสค์',68.25,58.2,'russia',15000,12],['irkutsk','อีร์คุตสค์',104.3,52.29,'russia',10000,10],['yakutsk','ยาคุตสค์',129.73,62.03,'russia',3000,12],
  ['okhotsk','โอค็อตสค์',143.3,59.36,'russia',1000,9,'port'],['astrakhan','อัสตราข่าน',48.03,46.35,'russia',20000,4],['kiev','เคียฟ',30.52,50.45,'russia',20000,3],
  ['petropavlovsk','เปโตรปัฟลอฟสค์',158.65,53.02,'russia',500,5,'port'],
  ['vienna','เวียนนา',16.37,48.21,'habsburg',200000,4],['prague','ปราก',14.42,50.09,'habsburg',80000,2.5],['buda','บูดา',19.04,47.5,'habsburg',30000,3],['milan','มิลาน',9.19,45.46,'habsburg',120000,1.5],
  ['berlin','เบอร์ลิน',13.4,52.52,'prussia',140000,3],['konigsberg','เคอนิกส์แบร์ก',20.5,54.7,'prussia',50000,2],['warsaw','วอร์ซอ',21.01,52.23,'poland',100000,4],['vilnius','วิลนีอุส',25.28,54.68,'poland',25000,4],
  ['stockholm','สตอกโฮล์ม',18.04,59.32,'sweden',70000,5,'port'],['helsinki','เฮลซิงกิ',24.94,60.17,'sweden',5000,5,'port'],['copenhagen','โคเปนเฮเกน',12.5,55.7,'denmark',80000,2,'port'],
  ['christiania','คริสเตียเนีย',10.75,59.91,'denmark',10000,6,'port'],['marrakesh','มาร์ราเกช',-7.99,31.63,'morocco',50000,5],['gondar','กอนดาร์',37.47,12.6,'ethiopia',60000,5],
  ['kumasi','คูมาซี',-1.62,6.69,'ashanti',40000,3],['oyo','โอโย',3.93,8.15,'oyo',50000,3],['mbanzakongo','อึมบันซาคองโก',14.24,-6.27,'kongo',20000,3],
  ['turkestan','เติร์กสถาน',68.25,43.3,'kazakh',20000,9],['bukhara','บูคารา',64.42,39.77,'bukhara',60000,5],
];
const EUROPE = ['britain', 'france', 'prussia', 'habsburg', 'sweden', 'denmark', 'russia', 'spain', 'portugal', 'poland'];
for (const [id, [name, color]] of Object.entries(WF)) SEED.factions[id] = { name, color, army: { tech: EUROPE.includes(id) ? 3 : 2, navalTech: EUROPE.includes(id) ? 3 : 2 } };
for (const [id, name, lon, lat, owner, pop, reach, kind = 'city'] of WS)
  SEED.sites.push({ ...S(id, name, lon, lat, owner, kind, pop, pop >= 150000 ? 3 : pop >= 20000 ? 2 : 1, 0, 'ok'), reach });

// ---------- fog of war: explored = discs [lon, lat, r°] kept in state, so it replays and syncs like everything else ----------
export function reveal(st, lon, lat, r) {
  st.explored ??= []; r = Math.max(.2, Math.min(30, +r || 3));
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || st.explored.some(([x, y, R]) => Math.hypot(x - lon, y - lat) + r <= R)) return;
  st.explored.push([+lon.toFixed(2), +lat.toFixed(2), r]);
}
function revealPath(st, path, r = 1.5) {
  path.forEach((a, i) => { const b = path[i + 1] || a, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let k = 0; k < n; k++) reveal(st, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, r); });
}
// ---------- real-time rules (pure): calendar, monthly accrual, timed tasks ----------
const TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export function dateTH(day) { const d = new Date(Date.UTC(1771, 0, 1 + Math.floor(day))); return `${d.getUTCDate()} ${TH_MONTH[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`; }
export const MONTH = 30;
// stockpiles at `day`, given the state's res as of state.clock.day (same rule the `clock` op applies for real)
export function stocksAt(st, day) {
  const months = Math.floor(day / MONTH) - Math.floor((st.clock?.day ?? 0) / MONTH), out = {};
  if (months > 0) for (const [k, v] of Object.entries(st.res)) if (k.endsWith('PerMonth') && typeof v === 'number') { const s = k.slice(0, -8); out[s] = (typeof st.res[s] === 'number' ? st.res[s] : 0) + v * months; }
  return out;
}
export const taskDue = t => t.start + t.days;

// ---------- military power (Power Army) + advantage/disadvantage modifiers ----------
// Military tech is per unit type: each unit's strength = count × weight × TECH_MULT^(tech − 2). Civil buildings don't count.
export const TECH_MULT = 1.3;
export const LAND_TECH = ['', 'ดาบ หอก ธนู', 'ปืนไฟ/ปืนคาบชุด', 'ปืนคาบศิลาแบบดีด + ดาบปลายปืน', 'ไรเฟิลบรรจุปาก (ลำกล้องเกลียว)', 'ไรเฟิลบรรจุท้าย',
  'ไรเฟิลลูกเลื่อนซ้ำได้', 'ปืนกลหนัก/ปืนใหญ่ยิงเร็ว', 'ไรเฟิลจู่โจม/อาวุธอัตโนมัติ', 'อาวุธสมัยใหม่ + สื่อสารวิทยุ', 'อาวุธนำวิถี'];
// ships: [base strength at tech 2, tech level]; strength = base × TECH_MULT^(tech − 2)
export const SHIPS = { fishing: [0, 1], boat: [1, 1], fireraft: [3, 1], junk: [4, 2], warfleet: [6, 2], tanker: [0, 9], eastindiaman: [10, 3], galleon: [16, 3], frigate: [14, 3], dutch: [14, 3],
  paddle: [6, 4], steamer: [6, 5], gunboat: [8, 6], ironclad: [20, 6], submarine: [30, 9], plane: [15, 9], helicopter: [10, 9], destroyer: [60, 10] }; // ponytail: bases tuned so one destroyer ≈ 4× Ava's whole navy, as in the story
export const shipStrength = k => { const [b, t] = SHIPS[k] || [4, 2]; return Math.round(b * TECH_MULT ** (t - 2)); };
const techK = t => TECH_MULT ** ((Number.isFinite(+t) ? +t : 2) - 2);
const UNIT_TH = { riflemen: 'ทหารปืน', sharpshooters: 'พลแม่นปืน', sailors: 'ทหารเรือ (รบบนบก)' };
export const MOD_TYPES = ['land', 'naval', 'all', 'def'];
export function modifiers(st, fid) { // stored story modifiers that haven't expired + automatic ones read from the state
  const day = st.clock?.day ?? 0, out = (st.mods || []).filter(m => m.f === fid && !(m.until <= day)).map(m => ({ ...m, auto: false }));
  const add = (id, label, pct, type) => out.push({ id, label, pct, type, auto: true });
  if (fid === PLAYER) {
    const r = st.res, sh = r.shells127;
    if (typeof sh === 'number') { if (sh <= 0) add('noshells', 'กระสุน 127 มม. หมด', -60, 'naval'); else if (sh < 100) add('lowshells', 'กระสุน 127 มม. ต่ำ', -25, 'naval'); }
    if (typeof r.crew === 'number' && r.crew < 120) add('crew', 'ลูกเรือต่ำกว่าขั้นต่ำ', -15, 'naval');
    if (r.rice === 'ตึง') add('rice', 'เสบียงข้าวตึง', -10, 'land'); else if (r.rice === 'ขาด' || r.rice === 'วิกฤต') add('rice', 'ขาดเสบียงข้าว', -30, 'land');
    if (typeof r.antibioticBatch === 'number' && r.antibioticBatch <= 2) add('meds', 'ยาปฏิชีวนะใกล้หมด', -5, 'land');
    if (st.sites.some(s => s.owner === fid && s.kind === 'fort' && s.walls >= 3)) add('forts', 'ป้อมศิลาแลงแข็งแรง', 20, 'def');
  }
  const own = st.sites.filter(s => s.owner === fid), bad = own.filter(s => ['siege', 'burning'].includes(s.status)).length;
  if (bad) add('troubled', `เมืองถูกล้อม/ไฟไหม้ ${bad} แห่ง`, -5 * Math.min(bad, 4), 'all');
  return out;
}
// army stacks drawn on the map: explicit ones, else one automatic stack per faction at its biggest city
// where a marching army is on `day` (lon, lat along its path by elapsed share of the march)
export function marchPos(a, day) {
  if (!a.path || !a.days) return [a.lon, a.lat];
  const k = Math.max(0, Math.min(1, (day - a.dep) / a.days)), seg = [], pts = a.path; let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  let r = k * L; for (let i = 0; i < seg.length; i++) { if (r <= seg[i] || i === seg.length - 1) { const t = seg[i] ? Math.min(1, r / seg[i]) : 1; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; } r -= seg[i]; }
  return pts.at(-1);
}
export function armyStacks(st) {
  const out = (st.armies || []).map(a => ({ ...a, auto: false })), detached = {};
  for (const a of out) detached[a.owner] = (detached[a.owner] || 0) + (a.men || 0);
  for (const fid of Object.keys(st.factions)) { // the main stack keeps whatever wasn't sent off in explicit armies
    if (fid === 'neutral') continue;
    const own = st.sites.filter(s => s.owner === fid && s.pop > 0), cap = own.find(s => s.id === fid) || own.sort((a, b) => b.pop - a.pop)[0]; if (!cap) continue; // capital = site named after the faction, else the biggest
    const p = power(st, fid), land = p.units.filter(u => !u.naval), total = land.reduce((n, u) => n + u.count, 0), men = total - (detached[fid] || 0); if (men <= 0) continue;
    out.push({ id: 'auto-' + fid, owner: fid, label: fid === PLAYER ? 'กองทัพท่านเรือเหล็ก' : 'กองทัพหลัก', lon: cap.lon, lat: cap.lat, men, tech: Math.round(land.reduce((n, u) => n + u.tech * u.count, 0) / total), auto: true, units: detached[fid] ? undefined : land });
  }
  for (const a of out) { // morale reflects the land advantages/disadvantages unless the story set it
    const pct = modifiers(st, a.owner).filter(m => m.type === 'land' || m.type === 'all').reduce((n, m) => n + m.pct, 0);
    a.morale ??= Math.max(10, Math.min(100, 85 + pct)); a.tech ??= +st.factions[a.owner]?.army?.tech || 2;
    a.stars ??= a.tech >= 8 ? 3 : a.tech >= 5 ? 2 : a.tech >= 3 ? 1 : 0;
    a.power = Math.round((a.men || 0) * 1.3 ** (a.tech - 2));
  }
  return out;
}
export function power(st, fid) {
  const f = st.factions[fid] || {}, mods = modifiers(st, fid), pct = t => mods.filter(m => m.type === t || m.type === 'all').reduce((a, m) => a + m.pct, 0);
  const num = v => typeof v === 'number' ? v : 0, units = [];
  if (fid === PLAYER) // each land unit is a res count with its own weapon tech: factions.fort.units = { riflemen: { tech, weight? } }
    for (const [k, u] of Object.entries(f.units || {})) { const n = num(st.res[k]); if (!n) continue; units.push({ id: k, label: u.label || UNIT_TH[k] || k, count: n, tech: +u.tech || 2, power: Math.round(n * (u.weight ?? 1) * techK(u.tech)), naval: false }); }
  else { const n = num(f.army?.land) || Math.round(st.sites.filter(s => s.owner === fid).reduce((a, s) => a + s.pop, 0) * .05); if (n) units.push({ id: 'army', label: 'กองทัพบก', count: n, tech: +f.army?.tech || 2, power: Math.round(n * techK(f.army?.tech)), naval: false }); }
  const ships = {}; for (const x of st.fleets.filter(x => x.owner === fid)) ships[x.kind] = (ships[x.kind] || 0) + Math.max(1, x.count || 1);
  for (const [k, n] of Object.entries(ships)) { const s = shipStrength(k); if (s) units.push({ id: k, label: k, count: n, tech: (SHIPS[k] || [0, 2])[1], power: s * n, naval: true }); }
  if (num(f.army?.naval)) units.push({ id: 'navy', label: 'กองเรืออื่น ๆ', count: 0, tech: +f.army?.navalTech || 2, power: Math.round(num(f.army.naval) * techK(f.army?.navalTech)), naval: true });
  const k = p => Math.max(.1, 1 + p / 100), sum = nv => units.filter(u => u.naval === nv).reduce((a, u) => a + u.power, 0);
  const land = Math.round(sum(false) * k(pct('land'))), naval = Math.round(sum(true) * k(pct('naval')));
  return { land, naval, defense: Math.round(land * k(pct('def'))), total: Math.round(land / 10 + naval), mods, units };
}

SEED.explored = [];
for (const s of SEED.sites.slice(0, 20)) reveal(SEED, s.lon, s.lat, s.id === 'batavia' ? 1.5 : 2.5); // the story's known world at ep 98
for (const f of SEED.fleets) revealPath(SEED, f.path);

// Pull every ```worldpatch block out of a chat log; falls back to the whole text as JSON (object or array).
export function extractPatches(text) {
  const blocks = [...String(text).matchAll(/```\s*worldpatch\s*\n([\s\S]*?)```/g)].map(m => m[1]);
  const raw = blocks.length ? blocks : [String(text).trim()];
  const patches = [], errors = [];
  for (const b of raw) {
    try { const j = JSON.parse(b); patches.push(...(Array.isArray(j) ? j : [j])); }
    catch (e) { errors.push('อ่าน JSON ไม่ได้: ' + e.message); }
  }
  return { patches: patches.sort((a, b) => (a?.ep ?? 0) - (b?.ep ?? 0)), errors };
}

function copyKeys(dst, src, spec, warn, label) {
  if (!src || typeof src !== 'object') return warn(`${label}: ไม่มี set`);
  for (const k of Object.keys(src)) {
    const t = spec[k], v = src[k];
    if (!t) { warn(`${label}: ไม่รู้จักฟิลด์ "${k}"`); continue; }
    if (t === 'n') {
      const n = Number(v);
      if (!Number.isFinite(n)) { warn(`${label}: ${k} ต้องเป็นตัวเลข`); continue; }
      dst[k] = k === 'walls' || k === 'industry' ? Math.max(0, Math.min(3, Math.round(n))) : k === 'pop' || k === 'count' ? Math.max(0, Math.round(n)) : n;
    } else if (t === 's') dst[k] = String(v);
    else if (t === 'path') {
      if (!Array.isArray(v) || !v.length || !v.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) { warn(`${label}: path ต้องเป็น [[lon,lat],…]`); continue; }
      dst[k] = v.map(p => [p[0], p[1]]);
    } else if (t === 'blist') {
      if (!Array.isArray(v)) { warn(`${label}: buildings ต้องเป็น array`); continue; }
      for (const b of v) if (!BUILDINGS.includes(b)) warn(`${label}: ไม่รู้จักสิ่งก่อสร้าง "${b}" (มี ${BUILDINGS.join('|')})`);
      dst[k] = [...new Set(v.filter(b => BUILDINGS.includes(b)))];
    } else if (!t.includes(v)) warn(`${label}: ${k}="${v}" ไม่อยู่ใน ${t.join('|')}`);
    else dst[k] = v;
  }
}

const pt = v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);

export function applyPatch(state0, patch) {
  const warnings = [], warn = m => { warnings.push(m); };
  if (!patch || typeof patch !== 'object' || !Number.isFinite(patch.ep) || !Array.isArray(patch.ops))
    return { state: state0, warnings: ['patch ต้องมี ep (ตัวเลข) และ ops (array)'], skipped: true };
  if (patch.ep <= state0.meta.episode)
    return { state: state0, warnings: [`ข้าม ep ${patch.ep}: ซ้ำหรือเก่ากว่าตอนปัจจุบัน (${state0.meta.episode})`], skipped: true };
  const st = structuredClone(state0), touched = new Set();
  const site = id => st.sites.find(s => s.id === id), fleet = id => st.fleets.find(f => f.id === id);
  patch.ops.forEach((o, i) => {
    const L = `op ${i + 1} (${o?.op})`;
    try {
      switch (o?.op) {
        case 'set': {
          const keys = String(o.path).split('.');
          if (!['res', 'meta', 'factions'].includes(keys[0]) || keys.length < 2 || keys.some(k => UNSAFE.has(k) || !k)) { warn(`${L}: path "${o.path}" ไม่อนุญาต`); break; }
          let t = st; for (const k of keys.slice(0, -1)) t = (t[k] && typeof t[k] === 'object') ? t[k] : (t[k] = {});
          t[keys.at(-1)] = o.value; break;
        }
        case 'site': { const s = site(o.id); if (!s) { warn(`${L}: ไม่รู้จัก site "${o.id}"`); break; } copyKeys(s, o.set, SITE_KEYS, warn, L); if (s.owner === PLAYER) reveal(st, s.lon, s.lat, 2.5); break; }
        case 'addSite': {
          const n = o.site || {};
          if (!n.id || !Number.isFinite(n.lon) || !Number.isFinite(n.lat)) { warn(`${L}: ต้องมี id, lon, lat`); break; }
          let s = site(n.id);
          if (!s) st.sites.push(s = { id: String(n.id), name: String(n.id), lon: 0, lat: 0, owner: 'neutral', kind: 'town', pop: 100, walls: 0, industry: 0, status: 'ok', note: '' });
          const { id, ...rest } = n; copyKeys(s, rest, SITE_KEYS, warn, L); if (s.owner === PLAYER) reveal(st, s.lon, s.lat, 2.5); break;
        }
        case 'fleet': { const f = fleet(o.id); if (!f) { warn(`${L}: ไม่รู้จักเรือ "${o.id}" (ใช้ addFleet)`); break; } copyKeys(f, o.set, FLEET_KEYS, warn, L); touched.add(f.id); break; }
        case 'addFleet': {
          const n = o.fleet || {};
          if (!n.id || !n.path) { warn(`${L}: ต้องมี id และ path`); break; }
          let f = fleet(n.id);
          if (!f) st.fleets.push(f = { id: String(n.id), owner: 'neutral', kind: 'junk', count: 1, mode: 'idle', path: [[0, 0]], note: '' });
          const { id, ...rest } = n; copyKeys(f, rest, FLEET_KEYS, warn, L); touched.add(f.id); break;
        }
        case 'removeFleet': { const k = st.fleets.findIndex(f => f.id === o.id); if (k < 0) warn(`${L}: ไม่รู้จักเรือ "${o.id}"`); else st.fleets.splice(k, 1); break; }
        case 'arrow': {
          const a = o.arrow || {};
          if (!a.id || !pt(a.from) || !pt(a.to)) { warn(`${L}: ต้องมี id, from, to`); break; }
          const v = { id: String(a.id), owner: String(a.owner ?? 'neutral'), from: a.from, to: a.to, label: String(a.label ?? ''),
                      style: ARROW_STYLES.includes(a.style) ? a.style : 'plan', via: Array.isArray(a.via) ? a.via.filter(pt) : [] };
          const k = st.arrows.findIndex(x => x.id === v.id); k < 0 ? st.arrows.push(v) : (st.arrows[k] = v); break;
        }
        case 'removeArrow': { const k = st.arrows.findIndex(a => a.id === o.id); if (k < 0) warn(`${L}: ไม่รู้จักลูกศร "${o.id}"`); else st.arrows.splice(k, 1); break; }
        case 'event': {
          if (!o.text) { warn(`${L}: ไม่มี text`); break; }
          if (o.at && !site(o.at)) warn(`${L}: ไม่รู้จัก site "${o.at}" (แสดงโดยไม่มีหมุด)`);
          if (o.kind && !EVENT_KINDS.includes(o.kind)) warn(`${L}: kind "${o.kind}" ไม่รู้จัก ใช้ story`);
          if (site(o.at)) reveal(st, site(o.at).lon, site(o.at).lat, 2); // first contact lifts the fog there
          st.events.push({ ep: patch.ep, text: String(o.text), at: o.at ? String(o.at) : '', kind: EVENT_KINDS.includes(o.kind) ? o.kind : 'story' }); break;
        }
        case 'build': { // { at, add: "radar" } / { at, remove: "farm" }
          const s = site(o.at); if (!s) { warn(`${L}: ไม่รู้จัก site "${o.at}"`); break; }
          const b = new Set(s.buildings || []);
          if (o.add) { if (BUILDINGS.includes(o.add)) b.add(o.add); else warn(`${L}: ไม่รู้จักสิ่งก่อสร้าง "${o.add}" (มี ${BUILDINGS.join('|')})`); }
          if (o.remove) b.delete(o.remove);
          s.buildings = [...b]; break;
        }
        case 'clock': { // time only moves forward; crossing month boundaries pays the monthly rates into the stockpiles
          const day = Math.floor(Number(o.day)); st.clock ??= { day: 0 };
          if (!Number.isFinite(day) || day <= st.clock.day) break;
          Object.assign(st.res, stocksAt(st, day)); st.clock.day = day; break;
        }
        case 'task': { // { task: { id, label, days, at?, kind?, major?, hidden?, cost?, then?: [ops], fleet?, path? } } — something that takes game time
          const t = o.task || {}, days = Math.round(Number(t.days)); st.tasks ??= []; st.clock ??= { day: 0 };
          if (!t.id || !t.label || !(days >= 1)) { warn(`${L}: task ต้องมี id, label, days (>=1)`); break; }
          if (t.then !== undefined && (!Array.isArray(t.then) || t.then.length > 20)) { warn(`${L}: then ต้องเป็น array ของ op ไม่เกิน 20`); break; }
          if (t.at && !site(t.at)) warn(`${L}: ไม่รู้จัก site "${t.at}"`);
          const cost = t.cost && typeof t.cost === 'object' ? Object.entries(t.cost).filter(([k, v]) => !UNSAFE.has(k) && Number.isFinite(v) && v > 0) : [];
          const short = cost.filter(([k, v]) => !(typeof st.res[k] === 'number' && st.res[k] >= v));
          if (short.length) { warn(`${L}: ทรัพยากรไม่พอสำหรับ "${t.label}" (${short.map(([k, v]) => `${k} ต้องใช้ ${v} มี ${typeof st.res[k] === 'number' ? st.res[k] : 0}`).join(', ')}) งานไม่ถูกเริ่ม`); break; }
          if (t.fleet) {
            const f = fleet(t.fleet);
            if (!f) { warn(`${L}: ไม่รู้จักเรือ "${t.fleet}"`); break; }
            if (!Array.isArray(t.path) || t.path.length < 2 || !t.path.every(pt)) { warn(`${L}: งานเดินเรือต้องมี path อย่างน้อย 2 จุด`); break; }
            Object.assign(f, { mode: 'goto', path: t.path.map(p => [p[0], p[1]]), dep: st.clock.day, days }); touched.add(f.id);
          }
          if (t.army) { // a march: the army walks its path over the task's days, then stops at the end
            const a = (st.armies || []).find(x => x.id === t.army);
            if (!a) { warn(`${L}: ไม่รู้จักกองทัพ "${t.army}" (ตั้งด้วย op army ก่อน)`); break; }
            if (!Array.isArray(t.path) || t.path.length < 1 || !t.path.every(pt)) { warn(`${L}: การเดินทัพต้องมี path (จุดที่จะผ่านจนถึงที่หมาย)`); break; }
            const from = marchPos(a, st.clock.day);
            Object.assign(a, { path: [from, ...t.path.map(p => [p[0], p[1]])], dep: st.clock.day, days });
          }
          for (const [k, v] of cost) st.res[k] -= v;
          if (t.major && days < 3) warn(`${L}: งานสั้นกว่า 3 วันไม่หยุดเวลา (ไม่เป็น major) ผลจะขึ้นเป็นแถบแจ้งเตือน`);
          const task = { id: String(t.id), label: String(t.label).slice(0, 200), days: Math.min(days, 3650), start: st.clock.day, major: !!t.major && days >= 3, hidden: !!t.hidden, // ponytail: majors need >= 3 days, short ones made time stop every 1-2 s
            kind: EVENT_KINDS.includes(t.kind) ? t.kind : 'build', at: t.at && site(t.at) ? String(t.at) : '', fleet: t.fleet ? String(t.fleet) : '', army: t.army ? String(t.army) : '', then: Array.isArray(t.then) ? t.then : [] };
          const k = st.tasks.findIndex(x => x.id === task.id); k < 0 ? st.tasks.push(task) : (st.tasks[k] = task); break;
        }
        case 'modifier': { // { mod: { id, faction, label, pct, type: land|naval|all|def, days? } } — a story advantage/disadvantage
          const m = o.mod || {}, pct = Math.round(Number(m.pct)); st.mods ??= [];
          if (!m.id || !m.label || !st.factions[m.faction] || !Number.isFinite(pct) || pct === 0) { warn(`${L}: modifier ต้องมี id, faction ที่รู้จัก, label, pct (≠0)`); break; }
          const v = { id: String(m.id), f: String(m.faction), label: String(m.label).slice(0, 80), pct: Math.max(-90, Math.min(200, pct)), type: MOD_TYPES.includes(m.type) ? m.type : 'all' };
          if (Number(m.days) > 0) v.until = (st.clock?.day ?? 0) + Math.round(Number(m.days));
          const k = st.mods.findIndex(x => x.id === v.id); k < 0 ? st.mods.push(v) : (st.mods[k] = v); break;
        }
        case 'army': { // { army: { id, owner, label, at?: siteId | lon+lat, men, tech?, morale? (0-100), stars? (0-3), battle? } }
          const a = o.army || {}; st.armies ??= [];
          const prev = st.armies.find(x => x.id === a.id), t = a.at ? site(a.at) : null;
          const lon = t ? t.lon : Number(a.lon ?? prev?.lon), lat = t ? t.lat : Number(a.lat ?? prev?.lat);
          if (!a.id || !st.factions[a.owner ?? prev?.owner] || !Number.isFinite(lon) || !Number.isFinite(lat)) { warn(`${L}: army ต้องมี id, owner ที่รู้จัก และ at (site) หรือ lon/lat`); break; }
          if (a.at && !t) warn(`${L}: ไม่รู้จัก site "${a.at}"`);
          const v = { ...(prev || {}), id: String(a.id), owner: String(a.owner ?? prev.owner), label: String(a.label ?? prev?.label ?? a.id).slice(0, 60), lon, lat };
          for (const k of ['men', 'tech', 'morale', 'stars']) if (a[k] !== undefined) { const n = Number(a[k]); if (Number.isFinite(n)) v[k] = k === 'morale' ? Math.max(0, Math.min(100, n)) : k === 'stars' ? Math.max(0, Math.min(3, Math.round(n))) : Math.max(0, n); else warn(`${L}: ${k} ต้องเป็นตัวเลข`); }
          if (a.battle !== undefined) v.battle = !!a.battle;
          if (a.stop || a.at || a.lon !== undefined) { delete v.path; delete v.dep; delete v.days; } // placed somewhere = no longer marching
          const k = st.armies.findIndex(x => x.id === v.id); k < 0 ? st.armies.push(v) : (st.armies[k] = v);
          if (v.owner === PLAYER) reveal(st, lon, lat, 1.5); break;
        }
        case 'removeArmy': { st.armies ??= []; const k = st.armies.findIndex(a => a.id === o.id); if (k < 0) warn(`${L}: ไม่รู้จักกองทัพ "${o.id}"`); else st.armies.splice(k, 1); break; }
        case 'removeModifier': { st.mods ??= []; const k = st.mods.findIndex(m => m.id === o.id); if (k < 0) warn(`${L}: ไม่รู้จัก modifier "${o.id}"`); else st.mods.splice(k, 1); break; }
        case 'cancelTask': { st.tasks ??= []; const k = st.tasks.findIndex(t => t.id === o.id); if (k < 0) warn(`${L}: ไม่รู้จักงาน "${o.id}"`); else st.tasks.splice(k, 1); break; }
        case 'reveal': { // { lon, lat, r } or { at: siteId, r }
          const t = o.at ? site(o.at) : o;
          if (!t || !Number.isFinite(t.lon) || !Number.isFinite(t.lat)) { warn(`${L}: ต้องมี lon/lat หรือ at ที่รู้จัก`); break; }
          reveal(st, t.lon, t.lat, o.r ?? 3); break;
        }
        case 'meta': {
          if (!o.set || typeof o.set !== 'object') { warn(`${L}: ไม่มี set`); break; }
          for (const k of Object.keys(o.set)) if (!UNSAFE.has(k) && k !== 'episode') st.meta[k] = o.set[k]; break;
        }
        default: warn(`${L}: ไม่รู้จัก op`);
      }
    } catch (e) { warn(`${L}: ${e.message}`); }
  });
  for (const id of touched) {
    const f = fleet(id); if (!f) continue;
    if (f.owner === PLAYER) revealPath(st, f.path);
    if (AIR.includes(f.kind)) continue;
    for (const b of checkPath(f.path, f.mode === 'patrol' || f.mode === 'battle'))
      warn(`เรือ ${id}: ช่วงที่ ${b.seg + 1} ของ path ตัดผ่านแผ่นดินที่ ~${b.at.join(', ')}`);
  }
  st.meta.episode = patch.ep;
  return { state: st, warnings, skipped: false };
}

export function replay(seed, patches) {
  let state = structuredClone(seed); const warnings = [];
  for (const p of patches) { const r = applyPatch(state, p); state = r.state; warnings.push(...r.warnings); }
  return { state, warnings };
}

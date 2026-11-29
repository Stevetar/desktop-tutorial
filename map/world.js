// Pure world logic: seed state, coastline, patch engine. No DOM — node test imports this.

export const B = { lon0: 92, lon1: 122, lat0: -1.5, lat1: 23 };
export const RES = 0.05; // ponytail: 0.05°/px instead of spec's 0.1° so coastal cities sit on land; still pixel-art
export const COLS = Math.round((B.lon1 - B.lon0) / RES), ROWS = Math.round((B.lat1 - B.lat0) / RES);

// ponytail: hand-drawn approximate coastlines ("ภาพตามเรื่อง"), swap for Natural Earth if accuracy ever matters
export const LAND = [
  // mainland Asia: Bengal → Arakan → Martaban → Tenasserim → Malay peninsula → Gulf of Thailand → Indochina → S. China
  [[91,24],[91,22.6],[91.8,22.2],[92,21.2],[92.3,20.75],[92.9,20.1],[93.6,19.3],[94.2,18.5],[94.5,17.6],[94.4,16.6],[94.25,16],
   [94.7,15.9],[95.2,15.75],[95.7,15.8],[96.25,16.45],[96.6,16.9],[96.95,17.25],[97.3,17],[97.45,16.6],[97.6,16.3],[97.65,15.9],
   [97.8,15.3],[98.05,14.6],[98.2,14],[98.5,13],[98.65,12.3],[98.75,11.5],[98.55,10.3],[98.55,9.9],[98.35,9],[98.3,8.2],
   [98.55,8.45],[98.85,8],[99.1,7.7],[99.5,7.2],[99.9,6.75],[100.15,6.4],[100.35,5.9],[100.38,5.3],[100.65,4.6],[101,3.95],
   [101.3,3],[101.6,2.75],[101.8,2.45],[102.25,2.15],[102.6,1.95],[103,1.75],[103.5,1.42],[103.9,1.4],[104.25,1.38],[104.15,1.8],
   [103.85,2.4],[103.4,3.2],[103.35,3.8],[103.25,4.6],[102.9,5.4],[102.25,6.15],[101.6,6.75],[101.3,6.9],[100.6,7.25],[100.35,8],
   [100.35,8.55],[100,9],[99.35,9.15],[99.25,9.6],[99.2,10.3],[99.25,10.5],[99.5,11.2],[99.8,11.8],[99.97,12.5],[100,12.8],
   [100.05,13.25],[100.1,13.42],[100.3,13.48],[100.6,13.5],[100.85,13.48],[100.95,13.42],[100.93,13.3],[100.88,12.95],[100.92,12.68],
   [101,12.6],[101.3,12.62],[101.7,12.6],[102,12.5],[102.3,12.2],[102.6,11.8],[102.9,11.6],[103.1,11.4],[103.5,10.65],[104.2,10.55],
   [104.5,10.4],[104.85,9.7],[104.8,8.6],[105.1,8.7],[105.7,9.3],[106.6,9.7],[107.1,10.35],[108,10.75],[108.9,11.3],[109.2,11.9],
   [109.3,12.8],[109.25,13.8],[108.9,15.3],[108.25,16.1],[107.5,16.7],[106.6,17.6],[105.75,18.7],[105.95,19.8],[106.65,20.7],
   [107.5,21.3],[108.5,21.6],[109.7,21.5],[109.95,20.4],[110.5,20.3],[110.45,21.2],[111,21.5],[112,21.8],[113.5,22.2],[114.3,22.3],
   [115.5,22.8],[116.7,23.2],[117,24]],
  // Sumatra
  [[95.25,5.6],[96.3,5.25],[97.5,5.25],[97.9,5],[98.3,4.2],[98.75,3.75],[99.6,3.1],[100.3,2.3],[100.9,2],[101.45,1.7],[102.1,1.4],
   [102.8,0.9],[103,0.5],[103.7,-0.4],[104.4,-1],[104.9,-2],[106,-3],[105.5,-6],[104,-5.5],[102,-4],[101,-2.5],[100.35,-0.95],
   [99.7,0.2],[99,1.3],[98.7,1.75],[97.8,2.3],[96.9,3.6],[96.1,4.15],[95.4,5]],
  // Borneo
  [[109.65,2.05],[110.4,1.7],[111.3,2.4],[112.5,3],[113,3.2],[114.05,4.5],[114.9,4.95],[115.4,5.3],[116.1,6],[116.8,7],[117.3,6.6],
   [118.1,5.85],[119.25,5.2],[118.6,4.4],[117.9,4.2],[117.7,3],[118,1],[117.5,0],[117,-1],[116.5,-2],[116.2,-4.2],[110.5,-3.2],
   [110,-1.5],[109,-0.2],[108.9,0.6],[109,1.4]],
  [[117.2,8.3],[117.8,8.6],[118.8,9.6],[119.6,10.6],[119.4,11.3],[119,10.9],[118,9.5],[117.3,8.8]],                       // Palawan
  [[120.85,5.95],[121.3,5.9],[121.3,6.1],[120.9,6.1]],                                                                    // Jolo
  [[121.9,6.5],[122.2,6.5],[122.2,6.7],[121.9,6.7]],                                                                      // Basilan
  [[119.9,5],[120.3,5.1],[120.3,5.2],[119.95,5.15]],                                                                      // Tawi-Tawi
  [[122.05,6.95],[122.3,7.4],[122.8,7.6],[123.4,8],[123.8,8.6],[126,9.5],[126.5,6],[124,5.5],[123,6.8],[122.5,7]],         // Mindanao
  [[120.6,14],[120.3,14.6],[120,15.4],[119.8,16.2],[120.3,16.6],[120.4,17.6],[120.6,18.5],[121,18.65],[122.3,18.5],[124.5,18],[124.5,13],[122,13.9],[121,13.75]], // Luzon
  [[120.3,13.5],[121,13.6],[121.5,13],[121.3,12.2],[120.8,12.3]],                                                         // Mindoro
  [[121.9,10.5],[122.5,10.6],[123.2,11.6],[122,11.9],[121.85,11.3]],                                                      // Panay
  [[108.6,19.2],[109.5,18.2],[110.1,18.4],[111,19.6],[110.6,20.1],[109.8,20],[108.7,19.8]],                               // Hainan
  [[120.2,23.5],[120.1,23],[120.6,22.3],[120.85,21.9],[121,22.6],[121.4,23.3],[121.6,23.5]],                              // Taiwan
  [[92.9,13.5],[92.5,12.5],[92.6,11.6],[92.8,11.5],[93,12.5]],                                                            // Andaman
];

export const RIVERS = [
  [[100.1,15.7],[100.2,15.2],[100.45,14.8],[100.57,14.35],[100.52,13.9],[100.5,13.7],[100.58,13.5]],                                   // เจ้าพระยา
  [[96.9,23],[96.1,22.3],[95.98,21.85],[95.2,21.2],[94.8,20.2],[95,19],[95.2,18],[95.4,17],[95.2,16.2],[95,15.85]],                     // อิรวดี
  [[98.8,23],[98.4,21.5],[97.8,19.5],[97.7,18.2],[97.6,17.1],[97.6,16.4]],                                                              // สาละวิน
  [[100.2,21.6],[101,20.3],[102.1,19.9],[101.9,18.3],[102.6,17.95],[104,17.4],[104.8,16.5],[105.8,15.1],[105.95,13.6],[105.95,12.5],
   [104.9,11.6],[105.6,10.6],[106.5,9.85]],                                                                                            // แม่โขง
];

function inPoly(x, y, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
export const isLand = (lon, lat) => LAND.some(p => inPoly(lon, lat, p));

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

export const SITE_KINDS = ['fort', 'city', 'town', 'mine', 'oilfield', 'port', 'ruin'];
export const STATUSES = ['ok', 'burning', 'ruined', 'siege', 'closed', 'rebuilding'];
export const FLEET_KINDS = ['destroyer', 'paddle', 'junk', 'tanker', 'warfleet', 'fishing', 'dutch'];
export const MODES = ['patrol', 'transit', 'idle', 'battle'];
export const EVENT_KINDS = ['war', 'trade', 'build', 'diplo', 'story', 'death'];
export const ARROW_STYLES = ['threat', 'trade', 'plan'];
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const SITE_KEYS = { name: 's', lon: 'n', lat: 'n', owner: 's', kind: SITE_KINDS, pop: 'n', walls: 'n', industry: 'n', status: STATUSES, note: 's' };
const FLEET_KEYS = { owner: 's', kind: FLEET_KINDS, count: 'n', path: 'path', mode: MODES, note: 's' };

const circle = (lon, lat, r, n) => Array.from({ length: n }, (_, i) => [+(lon + r * Math.cos(i / n * 2 * Math.PI)).toFixed(3), +(lat + r * Math.sin(i / n * 2 * Math.PI)).toFixed(3)]);
const S = (id, name, lon, lat, owner, kind, pop, walls, industry, status, note = '') => ({ id, name, lon, lat, owner, kind, pop, walls, industry, status, note });

export const SEED = {
  meta: { year: 'ค.ศ. 1771 (พ.ศ. 2314)', episode: 98, pending: 'รอกัปตัน: สมุดบันทึกผู้ช่วยแพทย์', treaties: ['ร่วมรบ: ชุมนุมนคร', 'ดัตช์งดขายปืนให้อังวะ'] },
  res: { shells127: 158, oilPerMonth: 150, steelKgPerMonth: 140, ironKgPerMonth: 900, partsPerMonth: 3000, riflemen: 4000, sailors: 1700,
         sharpshooters: 110, crew: 125, inspectionTeam: 10, antibioticBatch: 7, rice: 'ตึง' },
  factions: {
    fort: { name: 'ท่านเรือเหล็ก (พระยาสมุทรฯ)', color: '#8e2b2b' }, sin: { name: 'ผู้รักษาแผ่นดิน (นายสิน)', color: '#c9a227' },
    nakhon: { name: 'ชุมนุมนครศรีธรรมราช', color: '#4f7f6a' }, krabi: { name: 'ผู้ปกครองกระบี่', color: '#a8743a' },
    ava: { name: 'อังวะ', color: '#6b4f8a' }, dutch: { name: 'บริษัทดัตช์ (VOC)', color: '#d07a2e' }, brunei: { name: 'บรูไน', color: '#5f8f4a' },
    sulu: { name: 'สุลู', color: '#7a5a3a' }, mon: { name: 'มอญ', color: '#5a8ab0' }, neutral: { name: 'อิสระ', color: '#9a8f7a' },
  },
  sites: [
    S('fort', 'ท่านเรือเหล็ก', 100.45, 13.55, 'fort', 'fort', 4000, 3, 2, 'ok', 'ป้อมหลัก โรงกลั่น เครื่องไอน้ำ ยา โรงเรียน'),
    S('samut', 'สมุทรปราการ', 100.62, 13.58, 'fort', 'port', 1500, 1, 1, 'ok', 'ท่าค้า นาเกลือ เอทานอล ครอบครัวตะโดะ'),
    S('pak', 'ปากน้ำ (โซ่/ปืนฝั่ง)', 100.56, 13.45, 'fort', 'fort', 300, 2, 0, 'ok', 'โซ่ร่องรอง เตาเผาลูกเหล็กแดง แพเพลิง 12 ลำ'),
    S('nbeach', 'ค่ายเชลยชายหาดเหนือ', 100.75, 13.5, 'fort', 'town', 250, 1, 0, 'ok', 'เชลยพม่าทำงานกำแพง'),
    S('krung', 'ซากกรุง (อยุธยา)', 100.57, 14.35, 'sin', 'ruin', 6000, 1, 0, 'rebuilding', 'นายสินปกครอง ศาลเชลย'),
    S('chan', 'จันทบุรี · โรงช่างสองฝั่ง', 102.1, 12.6, 'sin', 'city', 8000, 2, 3, 'ok', 'เหล็กกล้า ชิ้นส่วนมาตรฐาน เจ้านาย 12 คน'),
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
    S('mottama', 'เมาะตะมะ', 97.55, 16.5, 'ava', 'city', 6000, 2, 0, 'closed', 'ปิดท่ากับเรือตราไม้'),
    S('pegu', 'พะโค', 96.48, 17.33, 'ava', 'city', 5000, 2, 0, 'ok'),
    S('ava', 'อังวะ', 95.98, 21.85, 'ava', 'city', 20000, 3, 0, 'ok', 'ผู้ตรวจ ลูกชายตะโดะ ตัวประกัน 280'),
    S('batavia', '→ บาตาเวีย (นอกแผนที่)', 106.8, -1.4, 'dutch', 'port', 0, 0, 0, 'ok'),
  ],
  fleets: [
    { id: 'dd', owner: 'fort', kind: 'destroyer', count: 1, mode: 'patrol', path: [[100.5, 13.3], [100.8, 12.7], [100.2, 12.5]], note: 'เรือพิฆาต' },
    { id: 'pad2', owner: 'fort', kind: 'paddle', count: 1, mode: 'patrol', path: [[100.55, 13.45], [100.65, 13.35]], note: 'เรือกลไฟล้อข้าง' },
    { id: 'oilmiri', owner: 'fort', kind: 'tanker', count: 2, mode: 'transit', path: [[100.5, 13.3], [101.5, 11.5], [103.5, 8], [106, 6], [110, 5], [113.8, 4.6]], note: 'เรือน้ำมันมิริ' },
    // ponytail: added [104.4,1.2] so the route rounds Johor instead of cutting it (spec forbids crossing the peninsula)
    { id: 'oilsum', owner: 'fort', kind: 'tanker', count: 1, mode: 'transit', path: [[100.5, 13.3], [101.5, 11], [102.5, 6.5], [104.5, 2], [104.4, 1.2], [103.8, 1.15], [101.5, 2.6], [99, 4.2], [97.9, 5.2]], note: 'เรือน้ำมันเปอร์ลัก' },
    // ponytail: circle moved to 100.55,12.85 r0.28 — spec's r0.6 around 100.7,12.9 runs onto the Chonburi coast
    { id: 'fish', owner: 'fort', kind: 'fishing', count: 47, mode: 'patrol', path: circle(100.55, 12.85, 0.28, 12), note: 'กองเรือประมง' },
    { id: 'ava13', owner: 'ava', kind: 'warfleet', count: 13, mode: 'idle', path: [[97.4, 16.0], [97.2, 15.6]], note: 'กองเรือรบอังวะ' },
    { id: 'voc', owner: 'dutch', kind: 'dutch', count: 1, mode: 'transit', path: [[102.2, 2.0], [103.8, 1.15], [104.4, 1.2], [104.5, 2.5], [102.5, 6.5], [100.5, 8.5]], note: 'เรือ VOC' },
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
        case 'site': { const s = site(o.id); if (!s) { warn(`${L}: ไม่รู้จัก site "${o.id}"`); break; } copyKeys(s, o.set, SITE_KEYS, warn, L); break; }
        case 'addSite': {
          const n = o.site || {};
          if (!n.id || !Number.isFinite(n.lon) || !Number.isFinite(n.lat)) { warn(`${L}: ต้องมี id, lon, lat`); break; }
          let s = site(n.id);
          if (!s) st.sites.push(s = { id: String(n.id), name: String(n.id), lon: 0, lat: 0, owner: 'neutral', kind: 'town', pop: 100, walls: 0, industry: 0, status: 'ok', note: '' });
          const { id, ...rest } = n; copyKeys(s, rest, SITE_KEYS, warn, L); break;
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
          st.events.push({ ep: patch.ep, text: String(o.text), at: o.at ? String(o.at) : '', kind: EVENT_KINDS.includes(o.kind) ? o.kind : 'story' }); break;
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

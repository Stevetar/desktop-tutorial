// ชุดตัวละครแนวคลิปที่ผู้ใช้เลือก 28 ธ.ค. (แบบ ก): หุ่นเดิม ท่าเดิม เปลี่ยนชุด หมวก และลำตัวยาวขึ้น 12 หน่วยให้เห็นชุด
// battle.js man() เรียก dressed() เมื่อ SIDE[ฝ่าย].cut มีค่า. ชาติอื่นและยุคไรเฟิลขึ้นไปอยู่ใน nations.js
import { part, limb, line, oval, SIDE, weaponOf, hand, INK, HAIR, TAU } from './battle.js'; import { looks, figure, GOLD, SKIN, dark } from './nations.js'; import { kitOf } from './guns.js'; import { person, vary, whisk, gear, holdOf, mild } from './people.js';
// สวิตช์ชุด: 2 = คงกลิ่นชาติทุกยุค (ผู้ใช้เลือก 28 ธ.ค.), 1 = ยุคไรเฟิลขึ้นไปทุกชาติทรงเดียวกันต่างที่สี, 0 = แบบก่อนหน้า (ชาติอื่นและยุคใหม่ใช้ชุดเดิมของเกม)
export const LOOK = 2;
const NAVY = '#2b3a78', RED = '#a8232a', WINE = '#6e1626', GREEN = '#1f6b4a', PLUM = '#7b2150', LIFT = -12;
// ใครใส่ชุดไหน: s กรุงศรี (รวมแคว้นผู้เล่น ลาว เขมร) b พม่า c จีน j ญี่ปุ่น k เกาหลี v เวียดนาม m มลายู ชวา e ฝรั่ง i อินเดีย o ออตโตมัน เปอร์เซีย t ทุ่งหญ้า ทิเบต f แอฟริกา n ชนพื้นเมืองอเมริกา
const CUT = {}; for (const [k, ids] of Object.entries({ s: 'ayutthaya me hero sin fort thonburi phitsanulok fang phimai nakhon nakhonsi krabi lanna lanxang vientiane luangprabang champasak khmer sipsong phuan ahom', b: 'ava mon arakan manipur', c: 'qing ming zheng ryukyu', j: 'japan ainu', k: 'joseon', v: 'trinh nguyen tayson mac hatien', m: 'brunei sulu aceh johor mataram bugis maguindanao kedah kelantan terengganu perak deli minang jambi palembang banten bali banjar kutai sambas ternate tidore pattani songkhla champa',
  e: 'dutch spain portugal britain france habsburg prussia poland sweden denmark russia', i: 'mughal maratha mysore nizam awadh sikh nepal kandy mewar rajput kutch gond bijapur keladi madurai tanjore carnatic calicut venad koch tripura', o: 'durrani zand oman ottoman morocco', t: 'tibet kazakh bukhara khalkha dzungar yarkand khoshut ladakh bhutan sikkim', f: 'ethiopia ashanti oyo kongo timbuktu hausa bornu benin dahomey funj buganda mutapa merina', n: 'iroquois cherokee comanche sioux mapuche maya' })) for (const id of ids.split(' ')) CUT[id] = k;
const FIX = { ava: GREEN, ayutthaya: '#34509a', ...(LOOK && { qing: '#35609c', japan: '#3f4664', joseon: '#30589c' }) }; // สีเสื้อที่ไม่ใช่สีแคว้น
export const clothOf = (owner, c) => { const cut = CUT[owner], cl = FIX[owner] || c; return cut && /^#[0-9a-f]{6}$/i.test(cl || '') && (LOOK || 'sb'.includes(cut)) ? { cut, cl, own: owner } : null; };
// s.rank: 0 ทหาร 1 นายกอง (ขี่ม้า) 2 แม่ทัพ (ขี่ช้าง ยืนข้างธง) 'folk' ชาวบ้าน
function outfit(s) { const R = suit(s), q = person(s); if (s.rank === 'folk') { if (s.v % 12 > 2) R.face = mild(q.f); return R; } if (s.rank || !s.v) return R;
  R.face = q.f; if (q.cl) R.c = dark(R.c, q.cl); if (q.sash) R.sash = q.sash; if (q.alt) R.hat = R.t ? ['turban', 'cloth', 'band'][q.alt] : ['', 'cloth', 'band'][q.alt]; if (q.alt && R.t) { R.hc = '#8a2438'; R.t = 0; } return R; }
function suit(s) {
  const D = SIDE[s.side] || {}, c = D.cl, r = s.rank || 0, v = s.v % 3;
  if (r === 'folk') { const n = s.v, k = ['#4b5fa8', '#a8433a', '#3f7d5a', '#7a4a86', '#b8702c', '#2f7f8a', '#8a5a3a'][n % 7]; return { c: ['#efe3cf', '#c9b48a', '#efe3cf', '#b9c4b0', '#d8b0a0'][n % 5], skirt: k, sash: k, check: n % 4 === 3 ? 0 : k, bare: 1, hat: ['hair', 'hair', 'straw', 'hair', 'cloth'][n % 5], hc: k, face: ['calm', 'proud', 'smile'][v] }; }
  if (D.cut === 'b') return r === 2 ? { c, dot: 1, skirt: RED, sash: RED, cuff: RED, hat: 'bCmd', collar: 3, placket: 1, face: 'angry', sk: 3 } : r ? { c, dot: 1, skirt: WINE, sash: RED, cuff: RED, hat: 'bOff', collar: 2, strap: 1, face: 'shout' }
    : { c, dot: 1, skirt: WINE, sash: RED, hat: 'turban', t: s.kind === 'gun' ? '#2c7a4c' : RED, collar: 1, strap: 1, face: ['angry', 'calm', 'shout'][v], bare: 1 };
  const own = c === '#34509a', hc = own ? r === 2 ? NAVY : '#2f4690' : dark(c);
  return r === 2 ? { c: hc, skirt: PLUM, sash: PLUM, cuff: hc, hat: 'sCmd', hc, armor: 1, face: 'proud', sk: 0 } : r ? { c: own ? RED : c, skirt: own ? '#8d1c25' : hc, sash: own ? GREEN : GOLD, cuff: own ? WINE : hc, hat: 'sOff', hc: own ? RED : hc, hc2: own ? '#7a151c' : hc, vest: 1, face: 'calm' }
    : { c, skirt: PLUM, sash: GOLD, hat: 'sMen', hc, strap: 1, face: ['calm', 'proud', 'smile'][v] };
}
const st = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
const flame = (g, x, y, s, c = GOLD, ink = 1.4) => { g.save(); g.translate(x, y); g.scale(s, s); part(g, 'M0 -7 Q5 0 3.6 4 Q0 7.5 -3.6 4 Q-5 0 0 -7 Z', c, { sx: 1, sy: 1, w: ink }); g.restore(); };
const lotus = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); for (const a of [-1.25, 1.25, -.65, .65, 0]) { g.save(); g.rotate(a); part(g, 'M0 2 Q-4 -5 0 -11 Q4 -5 0 2 Z', GOLD, { sx: 1, sy: 0, w: 1.1 }); g.restore(); } g.restore(); };
const hilt = (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); line(g, 0, 4, 0, -14, 4, '#c98a3a'); for (const k of [-3, -8]) st(g, '#7a2a1c', 1.6, `M-2.4 ${k} h4.8`); part(g, oval(0, -16, 3, 3), GOLD, { sh: 0, w: 1.8 }); g.restore(); };

function torso(g, R, B) { // B = เห็นด้านหลัง ไม่มีลายหน้าอก
  if (R.armor && !B) { hilt(g, -15, -40, -.6); hilt(g, 15, -40, .6); }
  part(g, 'M-13 -39 Q0 -44 13 -39 Q19 -20 17.5 3 Q0 10 -17.5 3 Q-19 -20 -13 -39 Z', R.c, { sx: 7, sy: 3, in(g) {
    if (R.dot) { g.fillStyle = 'rgba(240,205,110,.75)'; for (let y = -34; y < -8; y += 6) for (let x = -15 + (y / 6 & 1) * 3; x < 17; x += 6) g.fillRect(x, y, 1.5, 1.5); }
    g.fillStyle = R.skirt; g.beginPath(); g.moveTo(-22, -8); g.quadraticCurveTo(0, -3, 22, -8); g.lineTo(22, 14); g.lineTo(-22, 14); g.fill();
    if (R.check) for (const c of ['rgba(255,255,255,.55)']) for (let x = -15; x < 18; x += 6) st(g, c, 1.2, `M${x} -9 V10`), st(g, c, 1.2, `M-20 ${x / 4 + 1} H20`);
    else { for (let x = -14; x < 17; x += 5) st(g, 'rgba(30,5,30,.4)', 1.2, `M${x} -6 L${x * 1.1} 8`); st(g, GOLD, 1.8, 'M-20 1 Q0 8 20 1'); }
    if (R.placket && !B) { g.fillStyle = RED; g.fillRect(-5, -44, 10, 38); st(g, GOLD, 1.8, 'M-5 -42 V-7 M5 -42 V-7'); for (const y of [-27, -20, -13]) flame(g, 0, y, .42, GOLD, .8); }
    if (R.vest) { st(g, GOLD, 1.8, 'M0 -40 V-8'); st(g, '#7a151c', 1.4, 'M-9 -36 V-8 M9 -36 V-8'); st(g, GOLD, 2, 'M-13 -36 L10 -9 M13 -36 L-10 -9'); }
    if (R.strap) st(g, R.dot ? '#c23a34' : '#f0dcae', 3.4, 'M-13 -38 L12 -10');
  } });
  if (R.armor) { st(g, GOLD, 2, 'M-12 -36 Q0 -22 14 -12 M12 -36 Q0 -22 -14 -12'); if (!B) lotus(g, 0, -13, .95);
    for (const k of [-1, 1]) { part(g, `M${k * 11} 0 L${k * 21} -3 L${k * 23} 12 Q${k * 16} 16 ${k * 10} 13 Z`, R.c, { sx: 3, in(g) { st(g, GOLD, 2, `M${k * 9} 10 Q${k * 16} 13 ${k * 24} 9`); } }); flame(g, k * 16.5, 4, .5, GOLD, .9); } }
  part(g, 'M-18 -11 Q0 -5 18 -11 L18.4 -4 Q0 2 -18.4 -4 Z', R.sash, { sy: 2, sx: 3, w: 2.2, in(g) { if (R.check) for (let x = -15; x < 18; x += 5) st(g, 'rgba(255,255,255,.6)', 1.2, `M${x} -12 V3`); else st(g, 'rgba(255,220,140,.6)', 1.2, 'M-18 -7 Q0 -1 18 -7'); } });
  if (B) { if (R.armor) { hilt(g, -7, -24, -.7); hilt(g, 7, -24, .7); } return; }
  part(g, 'M5 -5 Q11 4 7 15 L13 16 Q17 4 11 -6 Z', R.sash, { sx: 2, sy: 1, w: 2.2 });
  if (R.placket) part(g, oval(0, -5, 5.2, 5), GOLD, { sx: 2, sy: 1, w: 2.2, in(g) { g.fillStyle = RED; g.beginPath(); g.arc(0, -5, 2.2, 0, TAU); g.fill(); } });
}
function yoke(g, R) { // บ่า ปก ต้องทับแขน
  if (R.armor) for (const k of [-1, 1]) { part(g, `M${k * 6} -42 Q${k * 20} -44 ${k * 25} -29 Q${k * 18} -24 ${k * 11} -27 Z`, R.c, { sx: 3, w: 2.4, in(g) { st(g, GOLD, 2.4, `M${k * 25} -30 Q${k * 18} -25 ${k * 10} -28`); } }); flame(g, k * 16.5, -34, .55, GOLD, .9); }
  if (R.vest) part(g, 'M-20 -33 Q-10 -44 0 -42 Q10 -44 20 -33 Q12 -28 5 -34 L0 -28 L-5 -34 Q-12 -28 -20 -33 Z', R.hc2, { sx: 3, w: 2.2, in(g) { st(g, GOLD, 1.8, 'M-20 -33 Q-12 -29 -5 -35 L0 -29 L5 -35 Q12 -29 20 -33'); } });
  if (R.collar === 3) for (const [w, y, n, c] of [[24, -23, 5, WINE], [20, -28, 5, GOLD], [15, -33, 3, RED]]) { let d = `M-10 -43 L${-w} ${y - 7}`; for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1, v = (i + 1) / n * 2 - 1; d += ` L${u * w} ${y + 3 - u * u * 4} L${v * w} ${y - 4 - v * v * 3}`; } part(g, d + ' L10 -43 Z', c, { sx: 2, sy: 1, w: 1.8 }); }
  else if (R.collar) { let d = 'M-11 -42 Q-20 -39 -21 -32'; for (let i = 0; i < 6; i++) { const x = -21 + i * 7; d += ` q3.5 ${R.collar === 2 ? 8 : 6} 7 ${i < 3 ? 1.2 : -1.2}`; } part(g, d + ' Q20 -39 11 -42 Z', R.collar === 2 ? RED : WINE, { sx: 3, sy: 2, w: 2.2, in(g) { if (R.collar === 2) st(g, GOLD, 1.6, 'M-19 -33 Q0 -27 19 -33'); } }); }
  if (R.check) part(g, 'M-15 -40 Q-10 -43 -6 -41 L-3 -16 L-11 -15 Z', R.check, { sx: 2, w: 2, in(g) { for (let y = -38; y < -14; y += 5) st(g, 'rgba(255,255,255,.6)', 1.2, `M-18 ${y} h18`); st(g, 'rgba(255,255,255,.6)', 1.2, 'M-9 -42 L-7 -14'); } });
}
// q ลักษณะเฉพาะคน (people.js): brow คิ้ว eye ตา hc สีผม hair หนวดเครา soft หน้าผู้หญิงและเด็ก
function face(g, f, X, q = {}) { const hc = q.hc || HAIR, ey = q.eye || 1, bw = q.brow || (q.soft ? .6 : 1);
  g.save(); g.translate(0, 2); g.strokeStyle = INK; g.lineCap = 'round'; whisk(g, q, 1); const mad = f === 'angry' || f === 'shout';
  for (const k of [-1, 1]) { if (X) { st(g, INK, 2.2, `M${k * 7 - 3} -3 l6 6 M${k * 7 + 3} -3 l-6 6`); continue; } g.fillStyle = '#fffaf2'; g.beginPath(); g.ellipse(k * 7.4, 0, 4 * (ey > 1 ? ey : 1), 4.4 * ey, 0, 0, TAU); g.fill(); g.lineWidth = 1.5; g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(k * 7, .4, 2.4, 0, TAU); g.fill();
    if (q.soft) { st(g, INK, 1.8, `M${k * 10.6} -2.6 L${k * 13.4} -4.6`); g.fillStyle = 'rgba(226,90,80,.3)'; g.beginPath(); g.ellipse(k * 11.5, 7, 3.4, 2.2, 0, 0, TAU); g.fill(); } st(g, q.hc || INK, 3 * bw, mad ? `M${k * 3} -3.6 L${k * 13} -8.6` : f === 'proud' ? `M${k * 3.4} -6 Q${k * 8} -10 ${k * 13} -6.6` : `M${k * 4} -7.4 Q${k * 8} -9 ${k * 12} -7`); }
  if ((f === 'proud' || f === 'angry') && !q.hair && !q.soft) st(g, hc, 2.8, 'M-8 10.4 Q-4 6.6 0 8.6 Q4 6.6 8 10.4');
  if (f === 'shout' || X) part(g, 'M-6 8 Q0 6 6 8 Q6 17 0 17 Q-6 17 -6 8 Z', '#6d1424', { sh: 0, w: 2 });
  else if (f === 'angry') { part(g, 'M-5 12 h10 v4.6 h-10 Z', '#fff', { sh: 0, w: 1.8 }); st(g, INK, 1, 'M-2 12 v4 M2 12 v4'); } else st(g, INK, 2, f === 'smile' ? 'M-5 10.6 Q0 15.4 5 10.6' : f === 'proud' ? 'M-4 13.4 Q1 16 5 12.6' : 'M-4 12.4 Q0 13.4 4 12.2'); if (!X) whisk(g, q);
  g.restore();
}
const finial = (g, y) => { part(g, oval(0, y, 6, 3), GOLD, { sx: 2, w: 2 }); part(g, oval(0, y - 4, 4, 2.6), GOLD, { sx: 1, w: 1.8 }); part(g, `M-2.8 ${y - 6} Q-1 ${y - 11} 0 ${y - 18} Q1 ${y - 11} 2.8 ${y - 6} Z`, GOLD, { sx: 1, w: 1.8 }); };
function hatBack(g, R) { const c = { sCmd: R.hc, sOff: '#7a151c', bCmd: WINE }[R.hat]; if (c) part(g, 'M-21 -8 L-27 17 Q-20 19 -14 13 L14 13 Q20 19 27 17 L21 -8 Z', c, { sx: 5, in(g) { st(g, GOLD, 1.8, 'M-27 14 Q-20 16 -14 10 M27 14 Q20 16 14 10'); } });
  if (R.hat === 'turban') { part(g, 'M16 -12 Q29 -6 25 18 L17 21 Q20 4 12 -6 Z', R.t, { sx: 3, w: 2.4 }); } if (R.hat === 'bOff' || R.hat === 'sMen') part(g, 'M-21 -9 Q-24 6 -18 13 L18 13 Q24 6 21 -9 Z', HAIR, { sh: 0 }); }
function hat(g, R) {
  const dome = (c, h = 31, f) => part(g, `M-20 -9 Q-20 ${-h} 0 ${-h - 2} Q20 ${-h} 20 -9 Z`, c, { sx: 7, sy: 2, w: 2.8, in: f });
  const brim = (c, w, y = -9, e = GOLD) => part(g, `M${-w} ${y + 1} Q${-w * .6} ${y - 7} 0 ${y - 7} Q${w * .6} ${y - 7} ${w} ${y + 1} Q${w * .55} ${y + 6} 0 ${y - 1} Q${-w * .55} ${y + 6} ${-w} ${y + 1} Z`, c, { sx: 5, sy: 1, w: 2.6, in(g) { if (e) st(g, e, 2.6, `M${-w} ${y + 1} Q${-w * .55} ${y + 5} 0 ${y - 2} Q${w * .55} ${y + 5} ${w} ${y + 1}`); } });
  if (R.hat === 'sCmd') { dome(R.hc, 32, g => st(g, GOLD, 2.4, 'M-22 -17 Q0 -24 22 -17')); for (const [x, y, s] of [[-12, -22, .6], [0, -26, .85], [12, -22, .6]]) flame(g, x, y, s); brim(R.hc, 33); finial(g, -35); }
  if (R.hat === 'sOff') { dome(RED, 31, g => { for (const x of [-11, 0, 11]) st(g, GOLD, 1.8, `M${x * .3} -33 Q${x * 1.4 + 3} -24 ${x} -18 Q${x * .8 - 3} -13 ${x * 1.2} -8`); }); part(g, 'M-23 -12 Q0 -19 23 -12 L23 -6 Q0 -13 -23 -6 Z', WINE, { w: 2.4, in(g) { st(g, GOLD, 1.8, 'M-23 -7 Q0 -14 23 -7'); } }); finial(g, -34); }
  if (R.hat === 'sMen') { dome(R.hc, 29, g => st(g, 'rgba(190,205,255,.45)', 1.6, 'M-10 -30 Q-13 -20 -12 -9 M0 -32 V-9 M10 -30 Q13 -20 12 -9')); brim(R.hc, 26, -9, GOLD); part(g, oval(0, -31, 3, 3), GOLD, { w: 1.8 }); }
  if (R.hat === 'straw') part(g, 'M-28 -9 Q-8 -21 0 -31 Q8 -21 28 -9 Q0 -2 -28 -9 Z', '#dcb25c', { sx: 6, w: 2.6 });
  if (R.hat === 'cloth') part(g, 'M-21 -6 Q-25 -27 -2 -29 Q25 -28 21 -6 Q0 -16 -21 -6 Z', R.hc, { sx: 7, w: 2.6, in(g) { for (const k of [0, 7]) st(g, 'rgba(255,240,200,.4)', 1.7, `M-24 ${-10 - k} Q0 ${-21 - k * .8} 24 ${-11 - k}`); } });
  if (R.hat === 'hair' || R.hat === 'band') part(g, 'M-15 -12 Q-19 -27 0 -28 Q19 -27 15 -12 Q9 -18 4 -15 Q0 -19 -5 -15 Q-10 -18 -15 -12 Z', HAIR, { shade: 'rgba(120,80,110,.35)', sx: -5, sy: -3 });
  if (R.hat === 'band') part(g, 'M-20 -13 Q0 -21 20 -13 L20.5 -7 Q0 -15 -20.5 -7 Z', R.hc, { sx: 3, w: 2 });
  if (R.hat === 'bCmd') { for (const [x, y, s] of [[-19, -18, 1], [19, -18, 1]]) flame(g, x, y, s, GOLD); dome(RED, 27); part(g, 'M-9 -28 Q0 -38 9 -28 Z', WINE, { w: 2.2 }); for (const [x, y, s] of [[-12, -21, 1.15], [12, -21, 1.15], [0, -23, 1.4]]) { flame(g, x, y, s, GOLD, 1.8); flame(g, x, y + 1.4, s * .5, RED, .8); } brim(RED, 35); finial(g, -35); }
  if (R.hat === 'bOff') { dome(RED, 24); part(g, 'M-20.5 -13 Q0 -20 20.5 -13 L20.5 -9 Q0 -16 -20.5 -9 Z', WINE, { sh: 0, w: 1.6 }); brim(RED, 31, -8, '#d9574c'); flame(g, 0, -31, 1.1); }
  if (R.hat === 'turban') { part(g, 'M-21 -5 Q-26 -27 -2 -29 Q25 -28 21 -5 Q0 -15 -21 -5 Z', R.t, { sx: 7, w: 2.8, in(g) { for (const k of [0, 6, 12]) st(g, 'rgba(30,0,20,.42)', 1.7, `M-24 ${-9 - k} Q0 ${-20 - k * .8} 24 ${-10 - k}`); } }); }
}
export function dressed(g, s) {
  const D = SIDE[s.side] || {}, age = s.age ?? -1; if (LOOK && D.cut && s.rank !== 'folk') { Object.assign(s = { ...s }, kitOf(D.cut, D.own, age, s)); const N = looks(D.cut, D.cl, { age, rank: s.rank, own: D.own, kind: s.kind, same: LOOK === 1 }); if (N) return figure(g, s, vary(N, s, D.cut, D.cl), weaponOf(s)); }
  const q = person(s), R = outfit(s), B = s.back, P = s.pose, sk = dark(SKIN[R.sk ?? s.v % 3], q.sk || 1), run = P === 'runA' ? 1 : P === 'runB' ? -1 : 0, bob = run ? -3 : 0, sleeve = R.check || R.bare ? sk : R.c, W = s.rank === 'folk' ? { h1: [-19, -26 - run * 4], e1: [-24, -40], h2: [19, -26 + run * 4], e2: [24, -40], draw() {}, ...(holdOf(s.v)?.top ? 0 : holdOf(s.v)) } : weaponOf(s);
  const fl = run ? [-9.5, run > 0 ? -13 : 0] : P === 'thrust' ? [-14, 1] : [-9.5, 0], fr = run ? [9.5, run > 0 ? 0 : -13] : P === 'thrust' ? [13, -3] : [9.5, 0];
  for (const [[x, y], h] of [[fl, -7], [fr, 7]]) { limb(g, [[h, -24 + bob], [x * 1.05, (y - 26) / 2], [x, y - 5]], 7.5, sk); if (R.cuff) part(g, `M${x - 5} ${y - 15} h10 v10 h-10 Z`, R.cuff, { sx: 3, w: 2, in(g) { st(g, GOLD, 1.8, `M${x - 6} ${y - 14} h12 M${x - 6} ${y - 6} h12`); } }); part(g, `M${x - 6} ${y - 5} q6 -4 11 0 q3 6 -1 7 h-10 q-3 -2 0 -7 Z`, R.cuff ? '#4a2d25' : sk, { sx: 2, sy: 2, w: 2.2 }); }
  g.save(); g.translate(0, bob); if (run) g.rotate(run * .035); if (P === 'hit') g.rotate(-.22); if (P === 'thrust') g.translate(2, 3);
  const arm = (x, e, h) => limb(g, [[x, -46 + LIFT], [e[0], e[1] + LIFT], [h[0], h[1] + LIFT]], 6.6, sleeve), fist = ([x, y]) => { y += LIFT; if (R.cuff) part(g, oval(x, y, 7, 6.4), R.cuff, { sx: 2, w: 2 }); hand(g, x, y, sk); }, wield = () => { g.save(); g.translate(0, s.kind === 'spear' && !run && P !== 'thrust' ? 0 : LIFT); W.draw(g); g.restore(); };
  if (B) { arm(13, W.e2, W.h2); wield(); fist(W.h2); }
  g.save(); g.translate(0, -25); torso(g, R, B); g.restore();
  if (B) { arm(-13, W.e1, W.h1); fist(W.h1); } else { arm(-13, W.e1, W.h1); arm(13, W.e2, W.h2); }
  g.save(); g.translate(0, -25); yoke(g, R); gear(g, q.gear, B); g.restore();
  g.save(); g.translate(0, -84); g.rotate([0, .05, -.05][s.v % 3]); if (!B) hatBack(g, R);
  for (const k of [-1, 1]) part(g, oval(k * 19, 2, 3.4, 5), sk, { sx: 1, sy: 1, w: 2.2 });
  part(g, 'M-19 -3 Q-20 -22 0 -23 Q20 -22 19 -3 Q19 13 9 18 Q0 22 -9 18 Q-19 13 -19 -3 Z', sk, { sx: 7, sy: 4, shade: 'rgba(120,40,50,.24)', in(g) { if (B) { g.fillStyle = HAIR; g.beginPath(); g.moveTo(-22, -26); g.lineTo(22, -26); g.lineTo(20, -2); g.quadraticCurveTo(0, 12, -20, -2); g.fill(); } } });
  if (B) { if (R.cuff && R.hat !== 'bOff' || R.t) hatBack(g, R); } else face(g, R.face, P === 'dead' || P === 'hit', q); hat(g, R); g.restore();
  if (!B) { wield(); fist(W.h1); fist(W.h2); }
  g.restore();
}
export { st, flame, finial, lotus, face };

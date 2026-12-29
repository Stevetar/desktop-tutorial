// ฉากศึกแบบการ์ตูน: วาดด้วยโค้ดทั้งหมด (ไม่มีไฟล์รูป) รับแค่ตัวเลขของศึกแล้ววาด ไม่มีกติกาของตัวเอง
// createBattle(canvas, log, opts) -> { step(dt), draw(), state }   log = { days:[{us,foe,gun,...}], win }
import { person } from './people.js'; import { dressed, LOOK } from './dress.js'; import { GUNS, BLADES } from './guns.js'; // เรียกกันไปมาได้เพราะใช้ตอนวาดเท่านั้น
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const INK = '#2a1420', SH = 'rgba(70,20,60,.34)', M34 = (x, y) => new DOMMatrix([1, 0, 0, 1, x, y]);
const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), (s ^ s >>> 14) >>> 0) / 4294967296);

// ---------- ตัวช่วยวาดแบบเซลเชด: สีพื้น + เงาด้านขวาล่าง + เส้นหมึก ----------
function part(g, p, fill, o = {}) {
  if (typeof p === 'string') p = new Path2D(p);
  g.fillStyle = fill; g.fill(p);
  if (o.sh !== 0) { g.save(); g.clip(p); const q = new Path2D(); q.rect(-400, -400, 800, 800); q.addPath(p, M34(-(o.sx ?? 5), -(o.sy ?? 3))); g.fillStyle = o.shade || SH; g.fill(q, 'evenodd'); o.in?.(g); g.restore(); }
  if (o.w !== 0) { g.strokeStyle = INK; g.lineWidth = o.w || 2.6; g.lineJoin = g.lineCap = 'round'; g.stroke(p); }
}
function limb(g, pts, w, col) { // แขน ขา: เส้นหนาโค้งผ่านข้อต่อ
  const p = new Path2D(); p.moveTo(...pts[0]); if (pts.length === 3) p.quadraticCurveTo(...pts[1], ...pts[2]); else for (const q of pts.slice(1)) p.lineTo(...q);
  g.lineCap = g.lineJoin = 'round'; for (const [c, k] of [[INK, w + 5], [col, w]]) { g.strokeStyle = c; g.lineWidth = k; g.stroke(p); }
  g.save(); g.translate(w * .22, 0); g.strokeStyle = SH; g.lineWidth = w * .5; g.stroke(p); g.restore();
}
const line = (g, x1, y1, x2, y2, w, col, ink = 4) => { g.lineCap = 'round'; for (const [c, k] of [[INK, w + ink], [col, w]]) { g.strokeStyle = c; g.lineWidth = k; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); } };
const oval = (x, y, rx, ry, r = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, r, 0, TAU); return p; };
function along(g, x1, y1, x2, y2, f) { g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1)); f(g, Math.hypot(x2 - x1, y2 - y1)); g.restore(); }

// ---------- อาวุธ ----------
const musket = (g, a, b) => along(g, ...a, ...b, (g, L) => {
  part(g, `M-13 -2 L-3 -4 L${L * .62} -3 L${L * .62} 3 L-2 4 L-13 8 Z`, '#8a4b22', { sx: 0, sy: 2, w: 2.2 }); line(g, L * .1, -2.2, L, -2.2, 2.6, '#8fa0b8', 3);
  for (const k of [.3, .55, .78]) { g.fillStyle = '#f0c24a'; g.fillRect(L * k, -5, 3, 8); } part(g, `M6 -4 l5 -5 l3 1 l-2 5 Z`, '#e4e6ee', { sh: 0, w: 1.6 });
});
const spear = (g, a, b, col) => along(g, ...a, ...b, (g, L) => { line(g, 0, 0, L - 12, 0, 3, '#a9682f'); part(g, `M${L - 16} 0 Q${L - 7} -7 ${L + 9} 0 Q${L - 7} 7 ${L - 16} 0 Z`, '#eef2f6', { sx: 0, sy: 3, shade: 'rgba(80,90,140,.4)', w: 2.2 }); part(g, oval(L - 17, 0, 3.4, 4.4), col, { w: 2 }); });
const dah = (g, a, b) => along(g, ...a, ...b, (g, L) => { line(g, -9, 0, 3, 0, 3.4, '#5a3420'); part(g, `M4 -3 Q${L * .6} -6 ${L} -11 Q${L * .8} 3 4 3 Z`, '#eef2f6', { sx: 0, sy: 2.6, shade: 'rgba(80,90,140,.42)', w: 2.2 }); part(g, 'M2 -5 h4 v10 h-4 Z', '#f0c24a', { sh: 0, w: 1.8 }); });
// ปืนและดาบตามชาติและยุค (guns.js) วางตามแนวมือเดียวกับของเดิม
const firearm = (g, s, a, b) => s.gunK ? along(g, ...a, ...b, (g, L) => { g.scale(Math.min(1.05, L / 68), .95); GUNS[s.gunK].draw(g); }) : musket(g, a, b), saber = (g, s, a, b) => s.bladeK ? along(g, ...a, ...b, (g, L) => { g.scale(Math.min(1.05, L / 48), 1); line(g, -9, 0, 6, 0, 3.6, '#5e3018'); BLADES[s.bladeK](g); }) : dah(g, a, b);
const blaze = (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(.62, .62); part(g, 'M0 -4 Q18 -16 34 -10 Q30 -5 46 -2 Q32 2 36 9 Q18 14 0 4 Z', '#ff8a1e', { sh: 0, w: 2.4 }); part(g, 'M0 -2 Q14 -8 26 -3 Q14 6 0 2 Z', '#ffe27a', { sh: 0, w: 0 }); g.restore(); };
const plank = (g, y) => { part(g, `M-21 ${y - 44} h42 v46 h-42 Z`, '#9a6234', { sx: 6, w: 3 }); part(g, oval(0, y - 21, 9, 9), '#f3ead8', { w: 2.2 }); part(g, oval(0, y - 21, 4.6, 4.6), '#c23028', { sh: 0, w: 0 }); };
const hand = (g, x, y, sk) => part(g, oval(x, y, 5.2, 5), sk, { sx: 2, sy: 2, w: 2.2 });

// ---------- คนหนึ่งคน: เท้าอยู่ที่ (0,0) สูงราว 100 ----------
// s = {side:'us'|'foe', back, kind:'gun'|'spear'|'sword', pose, v}
export const SIDE = { us: { c: '#f2b31b', d: '#c47a10', trim: '#a3231f', hat: '#3b2a55', skin: ['#d99a63', '#c98850', '#e2a872'] }, foe: { c: '#7b3fb5', d: '#53267f', trim: '#f3d9a0', hat: '#f1e6e6', skin: ['#cd8c5a', '#bb7a4a', '#dc9e6a'] } };
const HAIR = '#24161d';
function man(g, s) {
  const q = s.v && s.pose !== 'dead' ? person(s) : {}; if (q.h) { g.save(); g.scale(q.w || 1, q.h); } try { paint(g, s); } finally { if (q.h) g.restore(); }
}
function paint(g, s) {
  if (s.rank === 'folk' || SIDE[s.side].cut && (!s.plain || LOOK)) return dressed(g, s);
  const C = SIDE[s.side], sk = C.skin[s.v % 3], B = s.back, P = s.pose, run = P === 'runA' ? 1 : P === 'runB' ? -1 : 0, gun = s.kind === 'gun', hitP = P === 'hit', dead = P === 'dead', bob = run ? -3 : 0;
  // ขา
  const fl = run ? [-9, run > 0 ? -13 : 0] : P === 'thrust' ? [-14, 1] : [-8, 0], fr = run ? [9, run > 0 ? 0 : -13] : P === 'thrust' ? [13, -3] : [8, 0];
  for (const [f, h] of [[fl, -6], [fr, 6]]) { limb(g, [[h, -27 + bob], [f[0] * 1.15, (f[1] - 27) / 2 - 1], [f[0], f[1] - 5]], 7.5, sk); if (gun) limb(g, [[f[0] * 1.08, f[1] - 13], [f[0], f[1] - 6]], 8.2, '#efe3cf'); part(g, `M${f[0] - 6} ${f[1] - 5} q6 -4 11 0 q3 6 -1 7 h-10 q-3 -2 0 -7 Z`, gun ? '#4a2d25' : sk, { sx: 2, sy: 2, w: 2.2 }); }
  g.save(); g.translate(0, bob); if (run) g.rotate(run * .035); if (hitP) g.rotate(-.22); if (P === 'thrust') g.translate(2, 3);
  // อาวุธที่อยู่ข้างหน้าลำตัวเมื่อมองจากหลัง ต้องวาดก่อนตัว
  const W = weaponOf(s); if (B) { limb(g, [[11, -46], W.e2, W.h2], 6.6, gun ? C.c : sk); W.draw(g); hand(g, ...W.h2, sk); }
  // โจงกระเบน / ผ้านุ่ง
  part(g, 'M-13 -33 Q-16 -20 -14 -14 Q-7 -10 -2 -16 L0 -20 L2 -16 Q7 -10 14 -14 Q16 -20 13 -33 Z', C.d, { in(g) { g.strokeStyle = C.trim; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-17, -16); g.quadraticCurveTo(-7, -10, -1, -18); g.quadraticCurveTo(7, -10, 17, -16); g.stroke(); g.strokeStyle = 'rgba(30,5,30,.4)'; g.lineWidth = 1.4; for (const x of [-8, -3, 4, 9]) { g.beginPath(); g.moveTo(x * .8, -32); g.lineTo(x * 1.1, -17); g.stroke(); } } });
  // ลำตัว
  const body = 'M-13 -50 Q0 -55 13 -50 Q15 -42 12 -31 Q0 -27 -12 -31 Q-15 -42 -13 -50 Z';
  if (gun) part(g, body, C.c, { in(g) { g.strokeStyle = '#efe3cf'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(-13, -51); g.lineTo(10, -31); g.stroke(); g.strokeStyle = C.trim; g.lineWidth = 2; g.beginPath(); if (B) { g.moveTo(0, -46); g.lineTo(0, -30); } else { g.moveTo(1, -52); g.lineTo(1, -30); } g.stroke(); g.fillStyle = '#ffe9a0'; if (!B) for (const y of [-46, -41, -36]) { g.beginPath(); g.arc(-2, y, 1.3, 0, TAU); g.fill(); } } });
  else part(g, body, sk, { in(g) { g.strokeStyle = 'rgba(90,30,30,.55)'; g.lineWidth = 1.5; g.beginPath(); if (B) { g.moveTo(0, -48); g.lineTo(0, -34); g.moveTo(-9, -45); g.quadraticCurveTo(-5, -40, -7, -37); g.moveTo(9, -45); g.quadraticCurveTo(5, -40, 7, -37); } else { g.moveTo(-9, -42); g.quadraticCurveTo(-4, -39, 0, -42); g.quadraticCurveTo(4, -39, 9, -42); g.moveTo(0, -41); g.lineTo(0, -33); } g.stroke(); if (s.v === 1 || s.side === 'foe' && s.v === 2) { g.strokeStyle = 'rgba(40,40,90,.55)'; g.lineWidth = 1.2; for (const y of [-47, -44]) { g.beginPath(); g.moveTo(-10, y); g.lineTo(10, y + 1); g.stroke(); } } } });
  // ผ้าคาดเอว
  part(g, 'M-13.5 -35 Q0 -30 13.5 -35 L13 -29 Q0 -25 -13 -29 Z', C.trim, { sy: 2, sx: 3, w: 2.2 }); if (gun && B) part(g, 'M-12 -36 h11 v10 h-11 Z', '#6b3b23', { sx: 2, sy: 2, w: 2.2, in(g) { g.fillStyle = '#f0c24a'; g.fillRect(-8, -33, 3, 3); } }); if (!B) part(g, 'M-4 -30 q-3 9 0 13 l5 -1 q-2 -7 1 -12 Z', C.trim, { sx: 2, sy: 1, w: 2 });
  if (B) limb(g, [[-12, -46], W.e1, W.h1], 6.6, gun ? C.c : sk), hand(g, ...W.h1, sk);
  head(g, s, C, sk);
  if (!B) { limb(g, [[-12, -46], W.e1, W.h1], 6.6, gun ? C.c : sk); limb(g, [[12, -46], W.e2, W.h2], 6.6, gun ? C.c : sk); W.draw(g); hand(g, ...W.h1, sk); hand(g, ...W.h2, sk); }
  g.restore();
}
function weaponOf(s) { // ตำแหน่งมือ ศอก และเส้นอาวุธในแต่ละท่า
  let P = s.pose; const B = s.back, C = SIDE[s.side], run = P.startsWith('run'), m = B ? 1 : -1, o = (h1, e1, h2, e2, draw) => ({ h1, e1, h2, e2, draw, low: draw.low });
  if (P === 'hit' || P === 'dead') return o([-26, -62], [-22, -44], [25, -66], [23, -46], () => {});
  if (s.kind === 'none') return o([-19, -26], [-24, -38], [19, -26], [24, -38], () => {});
  if (s.kind === 'bow') return o([-25, -46], [-24, -38], [10, -40], [24, -34], g => { g.save(); g.translate(-20, -46); g.scale(-.72, .72); GUNS.bow.draw(g); g.restore(); });
  if (s.kind === 'gun') { const heavy = s.gunK === 'modern' || s.gunK === 'rail', musket = (g, a, b) => firearm(g, s, a, b);
    if (heavy && (P === 'idle' || run)) return o([-12, -38], [-25, -32], [13, -26], [25, -32], g => { g.save(); g.translate(14, -29); g.scale(-.93, .93); g.rotate(-.42); GUNS[s.gunK].draw(g); g.restore(); });
    if (heavy && P === 'load') s = { ...s, pose: 'aim' }, P = 'aim';
    if (P === 'aim') return o([2, -66], [-16, -52], [15, -55], [23, -44], g => { if (B && s.board) plank(g, -14); musket(g, [13, -52], [13 - 3 * m, B ? -112 : -30]); if (!B && s.board) plank(g, 14); });
    if (P === 'load') return o([4, -58], [-16, -44], [17, -34], [22, -42], g => { musket(g, [18, -6], [14, -82]); line(g, 10, -96, 9, -60, 1.6, '#d8c9a0', 2.4); });
    if (P === 'thrust') return o([4, -62], [-14, -50], [17, -44], [24, -40], g => musket(g, [18, -36], [2, B ? -100 : -22]));
    return o([-15, -30], [-19, -40], [18, -38], [23, -45], g => musket(g, [17, -30], [27, -104]));
  }
  if (s.kind === 'spear') {
    if (P === 'thrust') return o([0, -58], [-17, -50], [19, -42], [24, -46], g => { spear(g, B ? [28, -14] : [30, -62], B ? [-8, -118] : [-26, -12], C.trim); if (s.fire) B ? blaze(g, -9, -120, -1.9) : blaze(g, -28, -10, 2.4); });
    if (run) return o([-6, -44], [-20, -46], [18, -38], [24, -46], g => spear(g, B ? [32, -14] : [36, -50], B ? [-16, -104] : [-38, -34], C.trim));
    return o([-14, -30], [-19, -40], [19, -46], [23, -42], Object.assign(g => spear(g, [20, 2], [21, -128], C.trim), { low: 1 }));
  }
  const up = P === 'runA' || P === 'idle', sw = P === 'thrust'; // ดาบ + โล่
  return { ...o([-17, -42], [-21, -44], sw ? [20, -40] : up ? [22, -66] : [23, -50], sw ? [24, -46] : [25, -48], g => { saber(g, s, sw ? [20, -40] : up ? [22, -66] : [23, -50], sw ? [-8, B ? -86 : -10] : up ? [34, -108] : [46, -86]); if (!B && !s.rank && !s.noSh) s.tiger ? rattan(g) : shield(g, -19, -38, C); }) };
}
const rattan = g => { part(g, oval(-14, -30, 19, 19), '#c9a46a', { sx: 6, w: 3 }); g.strokeStyle = '#8a5a30'; g.lineWidth = 1.8; for (const r of [14, 9.5]) { g.beginPath(); g.arc(-14, -30, r, 0, TAU); g.stroke(); } part(g, oval(-14, -30, 5.4, 5.4), '#d8342b', { w: 2 }); };
function shield(g, x, y, C) { part(g, oval(x, y, 12.5, 14.5), '#a2562a', { w: 2.6, in(g) { g.strokeStyle = C.c; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, 9, 11, 0, 0, TAU); g.stroke(); } }); part(g, oval(x, y, 3.8, 4.2), '#f0c24a', { sx: 1, sy: 1, w: 1.8 }); }
function head(g, s, C, sk) {
  const B = s.back, v = s.v, y = -71; g.save(); g.translate(0, y); g.rotate([0, .05, -.05, .02][v % 4]);
  if (B) part(g, oval(17.6, 3, 4, 5.4), sk, { sx: 1.5, sy: 1 });
  const skull = 'M-18 -3 Q-19 -22 0 -23 Q19 -22 18 -3 Q18 13 9 18 Q0 22 -9 18 Q-18 13 -18 -3 Z';
  part(g, skull, sk, { sx: 7, sy: 4, in(g) { if (B) { g.fillStyle = HAIR; g.beginPath(); g.moveTo(-22, -26); g.lineTo(22, -26); g.lineTo(20, 0); g.quadraticCurveTo(12, 9, 0, 9); g.quadraticCurveTo(-12, 9, -20, 0); g.fill(); g.strokeStyle = '#4a3340'; g.lineWidth = 1.6; for (const x of [-11, -5, 1, 7]) { g.beginPath(); g.moveTo(x, -20); g.quadraticCurveTo(x - 1.5, -6, x, 5); g.stroke(); } } } });
  if (!B) {
    for (const k of [-1, 1]) part(g, oval(k * 18.5, 2, 3.4, 5), sk, { sx: 1, sy: 1, w: 2.2 });
    const X = s.pose === 'dead' || s.pose === 'hit'; g.lineCap = 'round'; g.strokeStyle = INK;
    for (const k of [-1, 1]) if (X) { g.lineWidth = 2.2; g.beginPath(); g.moveTo(k * 8 - 3, -2); g.lineTo(k * 8 + 3, 4); g.moveTo(k * 8 + 3, -2); g.lineTo(k * 8 - 3, 4); g.stroke(); } else {
      g.fillStyle = '#fff8ee'; g.beginPath(); g.ellipse(k * 7.6, 1.5, 4.2, 4.8, 0, 0, TAU); g.fill(); g.lineWidth = 1.3; g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(k * 7 - .4, 2, 2.1, 2.9, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(k * 7 - 1.2, .8, .9, 0, TAU); g.fill();
      g.lineWidth = 3; g.beginPath(); g.moveTo(k * 2.8, -4.4); g.lineTo(k * 12.5, -7.6 + (v === 3 ? 2.5 : 0)); g.stroke(); }
    g.lineWidth = 1.7; g.beginPath(); g.moveTo(0, 4); g.quadraticCurveTo(2.8, 7.5, -.8, 8); g.stroke();
    if (v % 2 === 0 || s.pose === 'thrust' || X) part(g, 'M-6 11.5 Q0 9.5 6 11.5 Q4.5 18 0 18 Q-4.5 18 -6 11.5 Z', '#6d1424', { sh: 0, w: 2, in(g) { } }), g.fillStyle = '#fff', g.fillRect(-4, 11.2, 8, 2); else { g.lineWidth = 2; g.beginPath(); g.moveTo(-4.5, 13.5); g.quadraticCurveTo(0, 11.6, 4.5, 13.8); g.stroke(); }
    if (v === 1) { g.strokeStyle = HAIR; g.lineWidth = 3; g.beginPath(); g.moveTo(-6.5, 11.2); g.quadraticCurveTo(-3, 8.4, 0, 9.4); g.quadraticCurveTo(3, 8.4, 6.5, 11.2); g.stroke(); }
    if (v === 2) { g.strokeStyle = 'rgba(150,40,40,.8)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(10, 6); g.lineTo(14, 12); g.stroke(); }
  }
  // เครื่องหัว: ปืนฝ่ายเรา = หมวกลงรัก, หอกฝ่ายเรา = ผมจุกผ้าคาด, พม่า = ผ้าโพกหัว
  if (s.side === 'us' && s.kind === 'gun') { part(g, 'M-19 -9 Q-17 -25 -5 -30 L0 -37 L5 -30 Q17 -25 19 -9 Q0 -3 -19 -9 Z', C.hat, { sx: 7, in(g) { g.strokeStyle = '#6b5490'; g.lineWidth = 2; for (const x of [-10, 0, 10]) { g.beginPath(); g.moveTo(x * .35, -31); g.quadraticCurveTo(x * .9, -20, x, -6); g.stroke(); } } }); part(g, 'M-24 -8 Q0 -16 24 -8 Q23 -3 19 -3 Q0 -9 -19 -3 Q-23 -3 -24 -8 Z', '#f0c24a', { sx: 4, sy: 2, w: 2.4 }); part(g, oval(0, -37, 2.8, 3.2), '#f0c24a', { sx: 1, sy: 1, w: 2 }); }
  else if (s.side === 'us') { if (!B) part(g, 'M-18 -7 Q-20 -24 0 -25 Q20 -24 18 -7 Q12 -14 5 -12 Q0 -16 -6 -12 Q-13 -13 -18 -7 Z', HAIR, { shade: 'rgba(120,80,110,.35)', sx: -5, sy: -3 }); part(g, oval(1, -28, 6.5, 6), HAIR, { shade: 'rgba(120,80,110,.4)', sx: -2, sy: -2 }); part(g, 'M-18.6 -10 Q0 -17 18.6 -10 L18.8 -4 Q0 -11 -18.8 -4 Z', '#c8261f', { sx: 4, sy: 2, w: 2.2 }); if (B) part(g, 'M-2 -11 L-9 2 L-4 3 L0 -7 L6 4 L10 1 L3 -11 Z', '#c8261f', { sx: 2, sy: 1, w: 2 }); }
  else { if (!B) part(g, 'M-18 -4 Q-19 -14 -15 -16 L15 -16 Q19 -14 18 -4 Q15 -10 12 -11 L-12 -11 Q-15 -10 -18 -4 Z', HAIR, { w: 1.6 }); const hc = v === 3 ? C.c : C.hat; part(g, 'M-20 -9 Q-21 -24 -2 -26 Q20 -27 20 -9 Q0 -18 -20 -9 Z', hc, { sx: 6, in(g) { g.strokeStyle = 'rgba(80,40,110,.5)'; g.lineWidth = 1.8; for (const k of [0, 5, 10]) { g.beginPath(); g.moveTo(-20, -12 - k); g.quadraticCurveTo(0, -22 - k * .7, 20, -13 - k); g.stroke(); } } }); part(g, 'M9 -23 Q19 -37 27 -32 Q25 -23 14 -19 Z', hc, { sx: 3, sy: 2 }); part(g, 'M10 -21 Q22 -24 25 -15 Q18 -13 11 -17 Z', hc, { sx: 2, sy: 2 }); }
  g.restore();
}
// ---------- ช้างศึก แม่ทัพ และฉัตร (เท้าที่ 0,0 สูงราว 230) ----------
function elephant(g, side, back, f) {
  const C = SIDE[side], G = '#8b88a6', GD = '#77739a', step = f ? 4 : -4;
  for (const [x, s] of [[-30, step], [30, -step], [-17, -step], [17, step]].slice(back ? 0 : 2).concat(back ? [] : [[-30, step], [30, -step]])) { part(g, `M${x - 13} -58 L${x - 12} ${-4 + Math.min(0, s)} q12 6 24 0 L${x + 13} -58 Z`, G, { sx: 7, sy: 0, w: 3 }); g.fillStyle = '#efe0c8'; for (const k of [-7, 0, 7]) { g.beginPath(); g.ellipse(x + k, -3 + Math.min(0, s), 3, 3.4, 0, Math.PI, TAU); g.fill(); } }
  part(g, oval(0, -88, 52, 48), G, { sx: 14, sy: 8, w: 3.4 });
  if (back) { for (const k of [-1, 1]) part(g, `M${k * 34} -126 Q${k * 78} -132 ${k * 72} -92 Q${k * 58} -74 ${k * 44} -88 Z`, GD, { sx: 5, w: 3.2 }); part(g, 'M-50 -100 Q-46 -144 0 -146 Q46 -144 50 -100 L46 -62 Q0 -46 -46 -62 Z', C.c, { sx: 12, sy: 6, w: 3.2, in(g) { g.strokeStyle = C.trim; g.lineWidth = 7; g.beginPath(); g.moveTo(-48, -66); g.quadraticCurveTo(0, -50, 48, -66); g.stroke(); g.strokeStyle = '#f7dc8a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-50, -74); g.quadraticCurveTo(0, -58, 50, -74); g.stroke(); for (const [x, y] of [[-26, -98], [0, -92], [26, -98], [-13, -118], [13, -118]]) { g.fillStyle = '#f7dc8a'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 8, a = i * TAU / 8; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } } }); limb(g, [[0, -66], [6, -46], [2 + step, -28]], 5, G); line(g, 2 + step, -28, 3 + step, -20, 4, HAIR, 3); }
  else {
    for (const k of [-1, 1]) part(g, `M${k * 24} -138 Q${k * 80} -152 ${k * 76} -100 Q${k * 62} -66 ${k * 30} -84 Z`, GD, { sx: 6, w: 3.2, in(g) { g.fillStyle = 'rgba(215,140,150,.45)'; g.beginPath(); g.ellipse(k * 54, -108, 15, 20, 0, 0, TAU); g.fill(); } });
    part(g, 'M-33 -130 Q-30 -160 0 -160 Q30 -160 33 -130 Q34 -100 20 -86 Q15 -60 13 -40 Q12 -24 24 -24 Q26 -12 12 -12 Q-8 -14 -9 -40 Q-10 -62 -20 -86 Q-34 -100 -33 -130 Z', G, { sx: 9, sy: 5, w: 3.4, in(g) { g.strokeStyle = 'rgba(50,40,80,.5)'; g.lineWidth = 2; for (let y = -78; y < -26; y += 8) { g.beginPath(); g.moveTo(-14, y); g.quadraticCurveTo(0, y + 5, 16, y); g.stroke(); } } });
    for (const k of [-1, 1]) { part(g, `M${k * 17} -88 Q${k * 26} -58 ${k * 44} -56 Q${k * 28} -48 ${k * 11} -80 Z`, '#fff3da', { sx: 2, sy: 3, w: 2.8 }); part(g, `M${k * 20} -72 l${k * 7} 9 l${k * 5} -6 l${k * -6} -8 Z`, '#f0c24a', { sh: 0, w: 2 }); g.fillStyle = INK; g.beginPath(); g.ellipse(k * 20, -114, 3.6, 4.6, 0, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.moveTo(k * 11, -121); g.lineTo(k * 28, -125); g.stroke(); }
    part(g, 'M-28 -146 Q0 -168 28 -146 L15 -126 L0 -104 L-15 -126 Z', C.c, { sx: 7, w: 3, in(g) { g.strokeStyle = '#f7dc8a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-26, -143); g.lineTo(0, -110); g.lineTo(26, -143); g.stroke(); g.fillStyle = C.trim; g.beginPath(); g.arc(0, -138, 6, 0, TAU); g.fill(); } });
  }
  // แม่ทัพบนคอช้าง + ฉัตรสามชั้น
  line(g, back ? -20 : 22, -146, back ? -20 : 22, -250, 3, '#a9682f'); for (const [y, r] of [[-232, 25], [-248, 18], [-261, 11]]) part(g, `M${(back ? -20 : 22) - r} ${y} Q${back ? -20 : 22} ${y - r * .95} ${(back ? -20 : 22) + r} ${y} L${(back ? -20 : 22) + r} ${y + 6} Q${back ? -20 : 22} ${y + 1} ${(back ? -20 : 22) - r} ${y + 6} Z`, side === 'us' ? '#fff3da' : C.c, { sx: 7, sy: 2, w: 2.6, in(g) { g.strokeStyle = '#e0a52c'; g.lineWidth = 4; g.beginPath(); g.moveTo(-60, y + 5); g.lineTo(60, y + 5); g.stroke(); } });
  g.save(); g.translate(0, -122); g.beginPath(); g.rect(-60, -140, 120, 118); g.clip(); man(g, { side, back, kind: side === 'us' ? 'gun' : 'sword', pose: 'idle', v: 1 }); g.restore();
}
// ---------- คลังรูป: วาดครั้งเดียว เก็บสามขนาด ----------
const LOD = [2.6, 1.1, .42], cache = new Map();
function img(key, w, h, ax, ay, lod, paint, scale = 1) { const k = key + '|' + lod; let c = cache.get(k); if (c) return c; const s = LOD[lod] * scale; c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const g = c.getContext('2d'); g.scale(s, s); g.translate(ax, ay); paint(g); c.ax = ax / w; c.ay = ay / h; c.uw = w; c.uh = h; cache.set(k, c); return c; }
const manImg = (s, lod) => img(`${s.side}${+s.back}${s.kind}${s.pose}${s.v}`, 130, 150, 62, 138, lod, g => man(g, s));
const eleImg = (side, back, f, lod) => img(`ele${side}${+back}${f}`, 190, 290, 95, 280, lod, g => elephant(g, side, back, f), .8);
function shadowOf(c) { if (c.sh) return c.sh; const s = document.createElement('canvas'); s.width = Math.ceil(c.width / 2); s.height = Math.ceil(c.height / 2); const g = s.getContext('2d'); g.drawImage(c, 0, 0, s.width, s.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#3a1238'; g.fillRect(0, 0, s.width, s.height); return c.sh = s; }
function toon(g, circles, cols, ink = 5) { // พุ่มไม้ เมฆ ควัน: วงกลมหลายวงรวมเป็นก้อนเดียว ขอบเดียว
  const p = new Path2D(); for (const [x, y, r] of circles) p.addPath(oval(x, y, r, r * .86)); if (ink) { g.strokeStyle = INK; g.lineWidth = ink; g.lineJoin = 'round'; g.stroke(p); } g.fillStyle = cols[0]; g.fill(p);
  g.save(); g.clip(p); for (const [k, c] of [[.16, cols[1]], [.42, cols[2]]]) if (c) { const q = new Path2D(); for (const [x, y, r] of circles) q.addPath(oval(x - r * k, y - r * k * .9, r * (1 - k * .55), r * .86 * (1 - k * .55))); g.fillStyle = c; g.fill(q); } g.restore();
}
const treeImg = (v, lod) => img('tree' + v, 260, 300, 130, 290, lod, g => { const R = rng(91 + v * 7); part(g, 'M-14 0 Q-6 -40 -12 -90 L-46 -140 L-36 -146 L-6 -112 L0 -160 L10 -160 L10 -112 L44 -150 L52 -142 L16 -84 Q12 -40 22 0 Z', '#7a4a33', { sx: 9, w: 4 }); const cs = []; for (let i = 0; i < 15; i++) { const a = R() * TAU, r = Math.sqrt(R()); cs.push([Math.cos(a) * r * 82, -190 + Math.sin(a) * r * 52, 30 + R() * 18]); } toon(g, cs, ['#3e6a34', '#5d8f3c', '#86b348'], 7); g.fillStyle = 'rgba(30,60,35,.55)'; for (let i = 0; i < 26; i++) { const c = cs[i % 15], a = R() * TAU; g.beginPath(); g.ellipse(c[0] + Math.cos(a) * 20, c[1] + Math.sin(a) * 15, 7, 3.4, a, 0, TAU); g.fill(); } }, .8);
const palmImg = (v, lod) => img('palm' + v, 200, 420, 100, 412, lod, g => { // ต้นตาล
  part(g, `M-8 0 Q${-4 + v * 5} -180 -6 -320 L6 -320 Q${8 + v * 5} -180 10 0 Z`, '#6d5148', { sx: 6, w: 4, in(g) { g.strokeStyle = 'rgba(40,20,30,.45)'; g.lineWidth = 3; for (let y = -10; y > -320; y -= 13) { g.beginPath(); g.moveTo(-14, y); g.lineTo(18, y - 3); g.stroke(); } } });
  for (let i = 0; i < 15; i++) { const a = -Math.PI * 1.32 + i / 14 * Math.PI * 1.64, L = 56 + (i * 37 % 17), x = Math.cos(a) * L, y = -326 + Math.sin(a) * L * .85; line(g, 0, -322, x * .55, -326 + (y + 326) * .55, 3, '#8a9a3e', 4); g.save(); g.translate(x * .6, -326 + (y + 326) * .6); g.rotate(a); const p = new Path2D(); p.moveTo(-6, 0); for (let k = -4; k <= 4; k++) { const b = k * .27; p.lineTo(Math.cos(b) * 38, Math.sin(b) * 38); p.lineTo(Math.cos(b + .13) * 24, Math.sin(b + .13) * 24); } p.closePath(); part(g, p, i % 3 ? '#6f9a3c' : '#54803a', { sx: 6, sy: 6, w: 3.4 }); g.restore(); } }, .7);
const puffImg = v => img('puff' + v, 120, 110, 60, 56, 1, g => { const R = rng(7 + v), cs = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; cs.push([Math.cos(a) * 24 * R(), Math.sin(a) * 18 * R(), 18 + R() * 12]); } toon(g, cs, ['#b9a3b4', '#e4d6d6', '#fff6ea'], 0); });
const dustImg = () => img('dust', 120, 90, 60, 60, 1, g => toon(g, [[-24, 0, 20], [0, -12, 26], [26, 0, 19], [4, 6, 20]], ['#b57a4c', '#d9a368', '#f0c78a'], 0));
const starImg = v => img('star' + v, 90, 90, 45, 45, 1, g => { for (const [r, c] of [[40, INK], [36, '#ff8a1e'], [26, '#ffd23c'], [15, '#fffbe0']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 18; i++) { const q = i % 2 ? r * .48 : r * (i % 4 ? .82 : 1), a = i / 18 * TAU + v; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } });
const tuftImg = (v, lod) => img('tuft' + v, 60, 46, 30, 44, lod, g => { const R = rng(33 + v); for (let i = 0; i < 9; i++) { const x = (i - 4) * 3.4, L = 16 + R() * 20; part(g, `M${x - 2} 0 Q${x} ${-L * .6} ${x * 1.9} ${-L} Q${x + 3} ${-L * .5} ${x + 2} 0 Z`, ['#d8a83e', '#c08a30', '#e9c65c'][i % 3], { sh: 0, w: 1.6 }); } });

export function createBattle(cv, log, o = {}) {
  const PER = 50, dry = !!o.dry, still = !!o.still, R = rng(o.seed || 11), ctx = cv.getContext('2d'), D = log.days, first = o.first;
  const dur = D.map((_, i) => i === 0 ? 9 : i === 1 ? 7 : 5), start = []; let acc = 0; for (const d of dur) { start.push(acc); acc += d; } const fightEnd = acc, total = fightEnd + 9;
  const S = { t: 0, total, fightEnd, units: [], fx: [], deadList: [], view: 0, shake: 0, day: 0, now: {}, over: false };
  const COLS = { us: 17, foe: 19 }, SP = { us: 1.22, foe: 1.18 }, ROW = 1.42, corpse = [];
  // ตั้งแถว
  for (const [side, list] of [['foe', Array(Math.round(first.foe / PER)).fill('x').map((_, i) => i % 5 < 3 ? 'spear' : 'sword')], ['us', [...Array(Math.round(first.gun / PER)).fill('gun'), ...Array(Math.round((first.us - first.gun) / PER)).fill('spear')]]]) list.forEach((kind, i) => { const col = i % COLS[side]; S.units.push({ side, kind, col, row: Math.floor(i / COLS[side]), x: (col - (COLS[side] - 1) / 2) * SP[side], z: 0, jx: (R() - .5) * .5, jz: (R() - .5) * .7, v: Math.floor(R() * 4), ph: R(), face: 0, tall: .93 + R() * .16 }); });
  const GEN = { foe: { x: 5.2, back: 11 }, us: { x: -8.2, back: 2.6 } };
  const day = () => { let i = 0; while (i < D.length - 1 && S.t >= start[i + 1]) i++; return i; };
  const front = t => { const a = start[1] + dur[1] * .45, b = start[2] ?? fightEnd; return t < a ? lerp(31, 13.5, t / a) : t < b ? lerp(13.5, 1.75, ease((t - a) / (b - a))) : 1.75; };
  const contact = () => S.t >= (start[2] ?? 1e9) - .25;
  function queue() { for (const side of ['us', 'foe']) for (let c = 0; c < COLS[side]; c++) { const l = S.units.filter(u => u.side === side && u.col === c && !u.dead), sw = side === 'us' && S.t > start[1] + dur[1] * .5; l.sort((a, b) => sw && a.kind !== b.kind ? (a.kind === 'spear' ? -1 : 1) : a.row - b.row); l.forEach((u, i) => u.row = i); } }
  const target = (k, i, f) => { const p = i ? D[i - 1] : first; return lerp(p[k], D[i][k], f); };
  function kill(u, slow) { u.dead = S.t; u.spin = (R() - .5) * .6 + (u.side === 'foe' ? 1 : -1); corpse.push(u); if (corpse.length > 130) { const q = corpse.shift(); q.gone = true; } }
  const live = (side, kind) => S.units.filter(u => u.side === side && !u.dead && (!kind || (kind === 'gun') === (u.kind === 'gun')));
  function cull(side, kind, want, cap) { const l = live(side, kind); let n = Math.min(cap, l.length - Math.round(want / PER)), hit = false; while (n-- > 0) { const near = l.filter(u => !u.dead && u.row < (contact() ? 2 : 5)), pool = near.length ? near : l.filter(u => !u.dead); if (!pool.length) break; kill(pool[Math.floor(R() * pool.length)]); hit = true; } if (hit) queue(); }
  const fx = (k, x, y, z, life, size, more) => S.fx.length < 170 && S.fx.push({ k, x, y, z, t: 0, life, size, v: Math.floor(R() * 3), ...more });
  let volleyAt = 1.6, volley = 0, sw = false, trick = 0;
  queue(); for (const u of S.units) u.z = slotZ(u);
  function slotZ(u) { return u.side === 'us' ? -(u.row * ROW) + u.jz * .5 : front(S.t) + u.row * ROW + u.jz; }
  function step(dt) {
    S.t = Math.min(total, S.t + dt); const i = day(), f = clamp((S.t - start[i]) / dur[i]), over = S.t >= fightEnd, C = contact(); S.day = i + 1; S.over = over;
    S.now = { us: target('us', i, f), foe: target('foe', i, f), mu: target('mu', i, f), mf: target('mf', i, f), shot: D.slice(0, i).reduce((n, d) => n + d.shot, 0) + D[i].shot * f, phase: over ? 'end' : C ? 'melee' : S.t > start[1] + dur[1] * .45 ? 'charge' : 'far' };
    if (!sw && S.t > start[1] + dur[1] * .5) { sw = true; queue(); }
    // ยิงเป็นตับ
    if (!dry && !over && S.t > volleyAt) { const r = volley++ % 3; volleyAt = S.t + (C ? 1.7 : 1.5); for (const u of live('us', 'gun')) if (u.row % 3 === r && u.row < 9) u.fire = S.t + u.ph * .32; cull('foe', null, S.now.foe, 9); if (!C) for (let n = 0; n < 5; n++) fx('hit', (R() - .5) * 14, .8, front(S.t) + R() * 3, .22, .9); }
    trick += dt; if (trick > .45) { trick = 0; if (C || dry) cull('foe', null, S.now.foe, 2); cull('us', 'gun', target('gun', i, f), 1); cull('us', 'spear', S.now.us - target('gun', i, f), 1); if (C && !over) { fx('hit', (R() - .5) * 12, 1 + R() * .6, .9, .2, .8); S.shake = Math.max(S.shake, .35); } if (S.now.phase === 'charge') for (let n = 0; n < 4; n++) fx('dust', (R() - .5) * 20, .2, front(S.t) + R() * 4, 1.1, 1.5); }
    for (const u of S.units) { if (u.dead) continue;
      const flee = over && u.side === (log.win > 0 ? 'foe' : 'us'), dir = u.side === 'foe' ? 1 : -1, k = 1 - Math.exp(-dt * 3.2);
      if (flee) { u.flee = Math.min(1, (u.flee || 0) + dt * (.7 + u.ph)); u.z += dir * dt * (4.2 + u.ph * 3) * u.flee; u.x += (u.ph - .5) * dt * 1.6; u.mv = 1; continue; }
      const gx = GEN[u.side], tz = slotZ(u) + (over && log.win < 0 && u.side === 'foe' ? -(S.t - fightEnd) * 1.4 : 0), gz = genZ(u.side); let tx = (u.col - (COLS[u.side] - 1) / 2) * SP[u.side] + u.jx; if (Math.abs(tz - gz) < 1.9 && Math.abs(tx - gx.x) < 1.9) tx = gx.x + Math.sign(tx - gx.x || 1) * 1.9;
      const oz = u.z, ox = u.x; u.z += (tz - u.z) * k; u.x += (tx - u.x) * k; u.mv = Math.hypot(u.z - oz, u.x - ox) / dt > .55;
      if (u.fire && S.t >= u.fire) { u.fired = S.t; u.fire = 0; fx('flash', u.x + .2, 1.95 * u.tall, u.z + .5, .13, 1); fx('smoke', u.x + .25, 2, u.z + .9, 2.3 + R(), 1.1, { vx: .5 + R() * .5, vy: .45 }); S.shake = Math.max(S.shake, .22); } }
    for (const p of S.fx) { p.t += dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; } S.fx = S.fx.filter(p => p.t < p.life); S.shake *= Math.exp(-dt * 5);
    camera(dt);
  }
  const genZ = side => side === 'foe' ? front(S.t) + GEN.foe.back + (S.over ? (log.win > 0 ? 1 : -1) * (S.t - fightEnd) * (log.win > 0 ? 4 : 1) : 0) : -GEN.us.back - (S.over && log.win < 0 ? (S.t - fightEnd) * 3.4 : 0);
  // ---------- กล้อง ----------
  const cam = { x: -5, y: 9, z: -31, p: .2 }; let cut = 0;
  const VIEWS = [null, { x: 0, y: 3.1, z: -8.4, p: .1 }, { x: 0, y: 15, z: -22, p: .5 }, { x: 1.2, y: 2.9, z: -3.7, p: .1 }];
  function shot() { if (S.view) return VIEWS[S.view]; const t = S.t, i = S.day - 1; if (S.over) return log.win > 0 ? { x: 0, y: 4.6, z: -9, p: .13 } : { x: 0, y: 6, z: -21, p: .16 }; if (t < 3.4) return { x: -2, y: 7, z: -24, p: .19 }; if (t < start[1]) return { x: -.6, y: 3.2, z: -8.2, p: .1 }; if (S.now.phase === 'charge') return { x: .6, y: 3.6, z: -5.6, p: .12 }; if (S.now.phase === 'far') return { x: 1, y: 6.2, z: -12, p: .22 }; return i % 2 ? { x: 1, y: 9.5, z: -13.5, p: .42 } : { x: -.8, y: 3.7, z: -5.2, p: .17 }; }
  function camera(dt) { const q = shot(), k = 1 - Math.exp(-dt * 1.5); for (const a of ['x', 'y', 'z', 'p']) cam[a] += (q[a] - cam[a]) * k; }
  // ---------- ฉากหลังไกล ----------
  let W = 0, H = 0, F = 0, far = null;
  function size() { const b = cv.getBoundingClientRect(), d = Math.min(o.dpr || 2, devicePixelRatio || 1), w = Math.round(b.width * d), h = Math.round(b.height * d); if (w === W && h === H || !w) return; cv.width = W = w; cv.height = H = h; F = H * .72; far = backdrop(); }
  function backdrop() { const c = document.createElement('canvas'), w = W * 1.3, h = H * .34, g = c.getContext('2d'), r = rng(5); c.width = w; c.height = h; const u = H / 800;
    for (const [n, amp, base, cols, dots] of [[7, 170, 150, ['#8d5a86', '#a56c8c'], 0], [9, 105, 95, ['#6a4a70', '#82587a'], 60]]) for (let i = 0; i < n; i++) { const x = (i + .5 + (r() - .5) * .6) / n * w, a = amp * (.55 + r() * .6) * u, ww = (60 + r() * 60) * u * (dots ? 1.5 : 1.15); const p = new Path2D(); p.moveTo(x - ww, h); p.bezierCurveTo(x - ww * .75, h - a * .9, x - ww * .4, h - a * 1.05, x - ww * .05, h - a * 1.05); p.bezierCurveTo(x + ww * .3, h - a * 1.02, x + ww * .5, h - a * .5, x + ww, h); g.fillStyle = cols[0]; g.fill(p); g.save(); g.clip(p); g.fillStyle = cols[1]; g.translate(-ww * .28, a * .08); g.fill(p); g.restore(); g.strokeStyle = 'rgba(50,20,50,.55)'; g.lineWidth = 2 * u; g.stroke(p); for (let k = 0; k < dots / 4; k++) { g.fillStyle = k % 2 ? '#4f3f5c' : '#93698a'; g.beginPath(); g.ellipse(x + (r() - .5) * ww * 1.1, h - r() * a * .7, 7 * u, 5 * u, 0, 0, TAU); g.fill(); } }
    // เจดีย์กับแนวไม้
    for (const [x, k] of [[.24, 1], [.3, .62], [.74, .8]]) { g.save(); g.translate(w * x, h - 6 * u); g.scale(u * k, u * k); part(g, 'M-34 0 L-34 -10 L-27 -10 L-27 -20 L-21 -20 Q-20 -46 -8 -54 L-8 -62 L-5 -62 L-1 -112 L1 -112 L5 -62 L8 -62 L8 -54 Q20 -46 21 -20 L27 -20 L27 -10 L34 -10 L34 0 Z', '#e0a266', { sx: 9, w: 3 }); g.restore(); }
    for (const [cols, y, n] of [[['#4a4a4c', '#5f6048', null], 12, 46], [['#3f4a34', '#5d6b38', '#7f8740'], 3, 40]]) { const cs = []; for (let i = 0; i <= n; i++) cs.push([i / n * w, h - (y + r() * 7) * u, (13 + r() * 10) * u]); toon(g, cs, cols, 2.4 * u); }
    return c; }
  const clouds = [...Array(9)].map((_, i) => ({ x: R() * 1.4 - .2, y: .05 + R() * .62, s: .5 + R() * .8, v: i % 3, d: .002 + R() * .004 }));
  const cloudImg = (v, k) => img('cloud' + v + k, 300, 130, 150, 90, 1, g => { const r = rng(17 + v * 5), cs = [[-95, 6, 22], [95, 6, 22]]; for (let i = 0; i < 7; i++) cs.push([(i - 3) * 27, -r() * 26, 24 + r() * 18]); g.beginPath(); g.rect(-150, -90, 300, 106); g.clip(); toon(g, cs, k ? ['#c95a6a', '#ef8468', '#ffb37a'] : ['#e9a08c', '#ffc9a0', '#ffe6bd'], 0); });
  const proj = (x, y, z) => { const dz = z - cam.z, dy = y - cam.y, s = Math.sin(cam.p), c = Math.cos(cam.p), zc = dz * c - dy * s, k = F / zc; return [W / 2 + (x - cam.x) * k + ox, H * .5 - (dy * c + dz * s) * k + oy, k, zc]; };
  let ox = 0, oy = 0; const deco = [...Array(230)].map(() => ({ x: (R() - .5) * 70, z: -34 + R() * 100, v: Math.floor(R() * 3), s: .6 + R() * .7, r: R() })), streak = [...Array(260)].map(() => ({ x: (R() - .5) * 60, z: -34 + R() * 85, l: .5 + R() * 1.6, a: (R() - .5) * .8, c: R() })), wood = [...Array(26)].map((_, i) => ({ t: i % 5 < 3 ? 'palm' : 'tree', x: (i % 2 ? 1 : -1) * (15 + R() * 26), z: 4 + R() * 62, v: i % 2, s: .85 + R() * .4 }));
  function bill(c, x, y, z, u, alpha, flip, rot, squash) { const [sx, sy, k, zc] = proj(x, y, z); if (zc < .9) return; const h = k * u / 100, w = c.uw * h, hh = c.uh * h; if (sx + w < 0 || sx - w > W || sy - hh > H || sy + hh * .3 < 0) return; ctx.globalAlpha = alpha * clamp((zc - .9) / .9); if (rot || flip || squash) { ctx.save(); ctx.translate(sx, sy); if (squash) ctx.scale(1, squash); if (rot) ctx.rotate(rot); if (flip) ctx.scale(-1, 1); ctx.drawImage(c, -c.ax * w, -c.ay * hh, w, hh); ctx.restore(); } else ctx.drawImage(c, sx - c.ax * w, sy - c.ay * hh, w, hh); }
  const lodOf = (z, u) => { const px = F / Math.max(.5, z - cam.z) * u; return px > 190 ? 0 : px > 62 ? 1 : 2; };
  function cast(c, x, z, u) { const a = proj(x, 0, z), b = proj(x + u * .95, 0, z - u * .75); if (a[3] < 1 || b[3] < .7) return; const h = u / 100, q = shadowOf(c); ctx.save(); ctx.globalAlpha = .36; ctx.transform(a[2] * h, 0, -(b[0] - a[0]) / 100, -(b[1] - a[1]) / 100, a[0], a[1]); ctx.drawImage(q, -c.ax * c.uw, -c.ay * c.uh, c.uw, c.uh); ctx.restore(); }
  function flag(x, z, side, s, ph) { const a = proj(x, 0, z), b = proj(x, 4.3 * s, z); if (a[3] < 1.2) return; const k = a[2], w = k * 1.9 * s, h = k * .78 * s, lw = Math.max(1, k * .045), C = SIDE[side]; ctx.globalAlpha = 1; ctx.lineCap = 'round'; for (const [c, q] of [[INK, lw * 2.1], [side === 'us' ? '#b06c30' : '#8c5a3a', lw * 1.1]]) { ctx.strokeStyle = c; ctx.lineWidth = q; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    const wv = u => Math.sin(S.t * 4.2 + ph - u * 5) * h * .16 * u, top = [], bot = []; for (let i = 0; i <= 8; i++) { const u = i / 8; top.push([b[0] + w * u, b[1] + h * .08 + wv(u) + h * .1 * u]); bot.push([b[0] + w * u * (1), b[1] + h * (1 - .1 * u) + wv(u)]); } const path = q => { const p = new Path2D(), m = h * q; top.forEach(([X, Y], i) => i ? p.lineTo(X - (i === 8 ? m * 2 : 0), Y + m) : p.moveTo(X + m, Y + m)); p.lineTo(b[0] + w * .72, b[1] + h * .52 + wv(.72)); bot.reverse().forEach(([X, Y], i) => p.lineTo(X + (i === 8 ? m : i ? 0 : -m * 2), Y - m)); bot.reverse(); p.closePath(); return p; };
    const p = path(0); ctx.fillStyle = side === 'us' ? '#c8261f' : '#f3d9a0'; ctx.fill(p); if (k > 9) { ctx.fillStyle = C.c; ctx.fill(path(.13)); ctx.fillStyle = 'rgba(60,10,60,.22)'; ctx.save(); ctx.clip(p); for (const u of [.2, .62]) { const c = b[0] + w * (u + .06 * Math.sin(S.t * 4.2 + ph)); ctx.fillRect(c, b[1] - h, w * .13, h * 3); } ctx.restore(); ctx.fillStyle = side === 'us' ? '#fff3da' : '#f3d9a0'; ctx.beginPath(); const X = b[0] + w * .34, Y = b[1] + h * .53 + wv(.34); for (let i = 0; i < 16; i++) { const r = h * (i % 2 ? .12 : .24), an = i / 16 * TAU; ctx.lineTo(X + Math.cos(an) * r, Y + Math.sin(an) * r); } ctx.fill(); } ctx.strokeStyle = INK; ctx.lineWidth = lw * .8; ctx.lineJoin = 'round'; ctx.stroke(p); }
  function poseOf(u) { const t = S.t + u.ph * 7; if (u.flee || u.mv) return (t * 5 | 0) % 2 ? 'runA' : 'runB'; if (u.fired && S.t - u.fired < .35) return 'aim'; if (S.over) return (t * 2.6 | 0) % 2 && log.win > 0 === (u.side === 'us') && u.kind !== 'gun' ? 'runA' : 'idle';
    if (u.row === 0 && contact()) return (t * 2.4 % 1) < .45 ? 'thrust' : 'idle'; if (u.side === 'foe') return S.now.phase === 'melee' ? (t * 1.6 % 1 < .3 ? 'thrust' : 'idle') : (t * 4.4 | 0) % 2 ? 'runA' : 'runB'; if (u.kind === 'gun' && !dry) return u.fire || u.row < 3 && (S.t * .7 + u.row / 3) % 1 > .55 ? 'aim' : u.row < 9 && u.fired ? 'load' : 'idle'; return 'idle'; }
  function draw() {
    size(); if (!W) return; const t = S.t, sk = still ? 0 : S.shake * H * .006; ox = Math.sin(t * 61) * sk; oy = Math.cos(t * 47) * sk; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.imageSmoothingQuality = 'medium';
    const hz = H * .5 - F * Math.tan(cam.p) + oy, k = clamp(t / total), pan = -cam.x * W * .006;
    // ฟ้า ดวงอาทิตย์ เมฆ
    const mix = (a, b) => `rgb(${a.map((x, i) => Math.round(lerp(x, b[i], k))).join()})`; let g = ctx.createLinearGradient(0, hz - H * .75, 0, hz); g.addColorStop(0, mix([58, 92, 170], [38, 28, 92])); g.addColorStop(.45, mix([150, 128, 178], [128, 56, 120])); g.addColorStop(.78, mix([246, 170, 120], [240, 104, 74])); g.addColorStop(1, mix([255, 220, 150], [255, 178, 92])); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, hz) + 4);
    const sx = W * .7 + pan, sy = hz - H * lerp(.2, .09, k), sr = H * .042; g = ctx.createRadialGradient(sx, sy, sr * .5, sx, sy, sr * 7); g.addColorStop(0, 'rgba(255,240,190,.9)'); g.addColorStop(.25, 'rgba(255,200,120,.42)'); g.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, hz)); ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
    for (const c of clouds) { const im = cloudImg(c.v, k > .5 ? 1 : 0), w = H * .34 * c.s, x = (((c.x + (still ? 0 : t * c.d)) % 1.5) - .25) * W; ctx.globalAlpha = .92; ctx.drawImage(im, x - w / 2 + pan, hz - H * .62 * (1 - c.y * .8), w, w * 130 / 300); } ctx.globalAlpha = 1;
    ctx.drawImage(far, (W - far.width) / 2 + pan * 1.6, hz - far.height + 3);
    // พื้นนา
    g = ctx.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#e7b25c'); g.addColorStop(.12, '#d6973f'); g.addColorStop(.5, '#b97a34'); g.addColorStop(1, '#8d5628'); ctx.fillStyle = g; ctx.fillRect(0, hz, W, H - hz + 2);
    for (let z = 60; z > -34; z -= 9.4) { const a = proj(0, 0, z), b = proj(0, 0, z - .5); if (b[3] < 1.2) break; ctx.fillStyle = 'rgba(120,70,40,.42)'; ctx.fillRect(0, a[1], W, Math.max(1, b[1] - a[1])); ctx.fillStyle = 'rgba(255,215,130,.35)'; ctx.fillRect(0, a[1], W, Math.max(1, (b[1] - a[1]) * .35)); }
    ctx.lineCap = 'round'; for (const s of streak) { const a = proj(s.x, 0, s.z), b = proj(s.x + s.l, 0, s.z + s.a); if (a[3] < 1 || b[3] < 1 || a[0] < -200 || a[0] > W + 200) continue; ctx.strokeStyle = s.c > .5 ? 'rgba(255,214,120,.4)' : 'rgba(96,48,36,.34)'; ctx.lineWidth = Math.max(1, a[2] * .05); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    // เรียงจากไกลมาใกล้
    const L = []; for (const w of wood) L.push([w.z, 0, w]); for (const d of deco) if (d.z > cam.z + 1) L.push([d.z, 1, d]); for (const u of S.units) if (!u.gone && u.z > cam.z + .8) L.push([u.z + (u.dead ? .4 : 0), 2, u]); for (const s of ['us', 'foe']) L.push([genZ(s), 3, s]); for (const p of S.fx) L.push([p.z, 4, p]);
    for (const [side, xs] of [['foe', [-8.6, -5.4, -1.8, 1.6, 8.2, 10]], ['us', [-6.2, 3.1, 6.6, 9.4]]]) xs.forEach((x, i) => { const run = S.over && (log.win > 0) === (side === 'foe'), z = side === 'foe' ? front(t) + 2.4 + (i * 37 % 11) : -2.8 - (i * 29 % 9); if (!(run && t - fightEnd > 1.2 + i * .3)) L.push([z + (run ? (side === 'foe' ? 1 : -1) * (t - fightEnd) * 5 : 0), 5, { x, side, i }]); }); L.sort((a, b) => b[0] - a[0]);
    const pics = L.map(([z, kd, u]) => { if (kd !== 2) return null; const back = (u.side === 'us') !== !!(u.flee > .12), pose = u.dead ? (S.t - u.dead < .3 ? 'hit' : 'dead') : poseOf(u); return manImg({ side: u.side, back: u.dead ? false : back, kind: u.kind, pose, v: u.v }, lodOf(z, 1.75)); });
    L.forEach(([z, kd, u], i) => { if (kd === 2 && !u.dead && F / (z - cam.z) * 1.75 > 34) cast(pics[i], u.x, z, 1.75); else if (kd === 2 && !u.dead) { const p = proj(u.x, 0, z); ctx.globalAlpha = .3; ctx.fillStyle = '#3a1238'; ctx.beginPath(); ctx.ellipse(p[0] + p[2] * .4, p[1], p[2] * .75, p[2] * .16, 0, 0, TAU); ctx.fill(); } });
    L.forEach(([z, kd, u], i) => {
      if (kd === 0) bill(u.t === 'palm' ? palmImg(u.v, lodOf(z, 6)) : treeImg(u.v, lodOf(z, 6)), u.x, 0, z, u.t === 'palm' ? 2.3 * u.s : 2.5 * u.s, 1);
      else if (kd === 1) bill(tuftImg(u.v, lodOf(z, 1)), u.x, 0, z, 1.15 * u.s, 1);
      else if (kd === 2) { if (u.dead) { const q = clamp((S.t - u.dead) / .5); bill(pics[i], u.x, .02, z, 1.75, 1, false, u.spin > 0 ? ease(q) * 1.5 : -ease(q) * 1.5, lerp(1, .55, q)); } else bill(pics[i], u.x, !still && (u.mv || S.over && u.side === (log.win > 0 ? 'us' : 'foe')) ? Math.abs(Math.sin((S.t + u.ph * 7) * 8)) * .09 : 0, z, 1.75 * u.tall, 1, u.flee && u.ph > .5); }
      else if (kd === 3) { const run = S.over && (log.win > 0) === (u === 'foe'), mv = run || u === 'foe' && S.now.phase !== 'melee', c = eleImg(u, (u === 'us') !== run, mv ? (t * 2.2 | 0) % 2 : 0, lodOf(z, 5)); cast(c, GEN[u].x, z, 1.75); bill(c, GEN[u].x, 0, z, 1.75, 1); }
      else if (kd === 4) { const q = u.t / u.life; if (u.k === 'smoke') bill(puffImg(u.v), u.x, u.y, z, u.size * (.75 + q * 1.1), Math.min(1, (1 - q) * 1.5) * .88); else if (u.k === 'dust') bill(dustImg(), u.x, u.y, z, u.size * (.7 + q), (1 - q) * .75); else bill(starImg(u.v), u.x, u.y, z, u.size * (u.k === 'flash' ? 1.1 : .8), 1); }
      else flag(u.x, z, u.side, 1, u.i * 1.7);
    }); ctx.globalAlpha = 1;
    // แสงรวมทั้งภาพ
    ctx.globalCompositeOperation = 'multiply'; g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix([255, 246, 240], [228, 196, 226])); g.addColorStop(.5, mix([255, 250, 238], [255, 222, 194])); g.addColorStop(1, mix([250, 226, 214], [214, 162, 172])); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'screen'; g = ctx.createRadialGradient(sx, sy, 0, sx, sy, H * .6); g.addColorStop(0, 'rgba(255,170,80,.38)'); g.addColorStop(1, 'rgba(255,140,60,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }
  step(.001); Object.assign(cam, { x: -5, y: 9, z: -31, p: .2 });
  return { step, draw, S };
}
export { part, limb, line, oval, toon, img, LOD, rng, clamp, lerp, ease, INK, SH, HAIR, TAU, shadowOf, treeImg, palmImg, puffImg, dustImg, man, spear, weaponOf, hand };

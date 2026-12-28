// กราฟิกการ์ตูนสำหรับแผนที่จริง: แทนรูปพิกเซลตามชื่อเดิมใน sprites.js วาดกำแพง คูเมือง และหมุดเมือง
import { part, line, oval, toon, img, rng, man, SIDE, INK, TAU, treeImg, palmImg, LOD } from './battle.js';
import { bld, civImg } from './art.js'; import { clothOf } from './dress.js'; import { ageOf } from './nations.js';
export const S = { k: 0 }; // ลำดับของสิ่งที่กำลังวาด: เลือกแบบเรือนและต้นไม้ให้คงที่เมื่อเลื่อนจอ
// ชื่อรูปเดิม -> [รูปการ์ตูน, แบบ, กว้างกี่หน่วย u]; หลายตัวเลือก = สลับตามตำแหน่ง
const M = {
  house: [['houseA', 0, 27], ['houseB', 1, 23], ['houseA', 1, 27], ['houseB', 0, 23]], house2: [['houseC', 0, 36], ['houseA', 2, 28], ['houseB', 2, 23]], raft: [['raft', 0, 26], ['raft', 1, 26]], wat: [['viharn', 0, 34]], prang: [['prang', 0, 27]], chedi: [['chedi', 1, 22]], palace: [['prasat', 0, 44]],
  boat: [['sampan', 0, 24], ['sampan', 2, 24]], market: [['stall', 0, 27], ['stall', 2, 27]], barracks: [['arsenal', 0, 40]], keep: [['fort', 0, 32]], granary: [['granary', 0, 36]], site: [['scaffold', 0, 34]], harbour: [['pier', 0, 42]], shipyard: [['pier', 0, 42]], foundry: [['arsenal', 0, 40]], sawmill: [['sawmill', 0, 38]], smithy: [['arsenal', 0, 30]], church: [['church', 0, 36]],
  cnhouse: [['china', 0, 28]], cnshop: [['china', 1, 30]], townhouse: [['dutch', 0, 32]], 
  shwe: [['chedi', 1, 36]], lannaviharn: [['viharn', 0, 36]], thatluang: [['chedi', 1, 36]], kampongayer: [['houseC', 0, 40]] };
const lodFor = need => need > 1.1 * .85 ? 0 : need > .42 * .85 ? 1 : 2;
const put = (g, c, x, y, w) => { const hh = w * c.height / c.width; g.imageSmoothingEnabled = true; g.drawImage(c, x - w * c.ax, y - hh * c.ay, w, hh); };
export const has = n => !!M[n];
export function spr(g, name, x, y, u, dpr) {
  if (name === 'tree' || name === 'palm') { const pal = name === 'palm' && S.k % 4 === 0, w = u * (pal ? 13 : 19); put(g, (pal ? palmImg : treeImg)(S.k % 3, 2), x, y, w); return true; }
  if (name === 'paddy') { // แปลงนาที่ชาวเมืองทำไว้: คันนาล้อมน้ำกับกอข้าว
    const w = u * 17, h = w * .56, q = () => { g.beginPath(); g.moveTo(x - w * .42, y - h); g.lineTo(x + w * .5, y - h * .92); g.lineTo(x + w * .42, y); g.lineTo(x - w * .5, y - h * .06); g.closePath(); };
    q(); g.fillStyle = '#8fc4a4'; g.fill(); g.lineJoin = 'round'; g.lineWidth = u * 2.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = u * 1.3; g.strokeStyle = '#c9a862'; g.stroke();
    g.fillStyle = '#4f8f4a'; for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) g.fillRect(x + (c - 2.1) * w * .17 + (r & 1) * w * .05, y - h * (.8 - r * .27), u * .9, u * 1.7);
    return true; }
  const l = M[name]; if (!l) return false; const [n, v, w0] = l[(S.k * 7 + (S.k >> 2)) % l.length], w = w0 * u * 1.18; put(g, bld(n, v, lodFor(w * dpr / 200)), x, y, w); return true;
}
// ---------- คูเมืองและกำแพง. wet[j] = ช่องประตูหรือริมน้ำ ----------
const at = (x0, y0, rx, ry, t) => [x0 + Math.cos(t) * rx, y0 + Math.sin(t) * ry];
export function moat(g, x0, y0, rx, ry, u, gates) { g.lineCap = 'butt'; for (const [c, w] of [[INK, 16.5], ['#e9d19a', 15], [INK, 11.6], ['#4fb3c8', 10], ['#7fd0da', 3]]) { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.ellipse(x0, y0, rx + 13 * u, ry + 13 * u, 0, 0, TAU); g.stroke(); }
  for (const t of gates) { const [ax, ay] = at(x0, y0, rx + 3 * u, ry + 3 * u, t), [bx, by] = at(x0, y0, rx + 23 * u, ry + 23 * u, t); g.lineCap = 'round'; for (const [c, w] of [[INK, 9], ['#c98a52', 7], ['#e0ad6e', 3]]) { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); } } }
const WALL = { 1: ['#b9733c', '#8d4f2b', '#d99a5c'], 2: ['#c9864e', '#9a5a36', '#e6b57c'], 3: ['#cf6f48', '#a34a34', '#f0c79a'] };
export function ring(g, x0, y0, rx, ry, u, wl, wet, front, dpr) {
  const n = wet.length, H = u * (wl > 2 ? 14 : wl > 1 ? 11 : 9), T = u * 4.2, [c, d, top] = WALL[wl], idx = [...Array(n).keys()].filter(j => (Math.sin((j + .5) / n * TAU) >= 0) === front);
  const runs = []; let run = null; const order = front ? idx : [...idx]; for (const j of order) { const cut = wet[j] || wet[(j + 1) % n]; if (cut || run && run.at(-1) !== j - 1) { run = null; } if (!cut) { if (!run) runs.push(run = []); run.push(j); } }
  for (const r of runs) { const P = [...r, r.at(-1) + 1].map(j => at(x0, y0, rx, ry, j / n * TAU)), I = [...r, r.at(-1) + 1].map(j => at(x0, y0, rx - T, ry - T, j / n * TAU)); if (P.length < 2) continue;
    const strip = (A, a, B, b) => { g.beginPath(); A.forEach(([x, y], i) => i ? g.lineTo(x, y - a) : g.moveTo(x, y - a)); for (let i = B.length - 1; i >= 0; i--) g.lineTo(B[i][0], B[i][1] - b); g.closePath(); };
    const F = front ? P : I; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = Math.max(1.6, u * 1.7); strip(F, 0, F, H); g.stroke(); g.fillStyle = front ? c : d; g.fill(); strip(P, H, I, H); g.stroke(); g.fillStyle = top; g.fill();
    if (front) { g.strokeStyle = d; g.lineWidth = Math.max(.7, u * .6); for (const k of [.36, .68]) { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y - H * k) : g.moveTo(x, y - H * k)); g.stroke(); } }
    const w = u * 2.6, mh = u * 2.8; g.lineWidth = Math.max(.9, u * .8); g.strokeStyle = INK; for (let i = 0; i < P.length; i++) { const [x, y] = P[i]; if (wl === 1) { g.fillStyle = i % 2 ? c : top; g.beginPath(); g.moveTo(x - w * .55, y - H * .5); g.lineTo(x - w * .55, y - H - mh * .6); g.lineTo(x, y - H - mh * 1.5); g.lineTo(x + w * .55, y - H - mh * .6); g.lineTo(x + w * .55, y - H * .5); g.closePath(); } else { g.fillStyle = front ? c : top; g.beginPath(); g.rect(x - w / 2, y - H - mh * .8, w, mh); } g.fill(); g.stroke(); } }
  if (wl > 1) { const step = Math.max(1, Math.round(n / 10)); for (const j of idx) { const gate = wet[j] !== wet[(j + 1) % n]; if (!gate && (j % step || wet[j])) continue; const [x, y] = at(x0, y0, rx, ry, (gate ? j + (wet[j] ? 1 : 0) : j) / n * TAU); put(g, tower(wl, dpr * u > 2 ? 0 : 1), x, y + u * 2, u * (gate ? 19 : 16)); } } }
export const tower = (wl, lod) => img('tower' + wl, 120, 190, 60, 178, lod, g => { const [c, d, t] = WALL[wl]; part(g, 'M-44 0 L-36 -96 L36 -96 L44 0 Q0 12 -44 0 Z', c, { sx: 15, w: 5, in(g) { g.strokeStyle = d; g.lineWidth = 3; for (const y of [-22, -46, -70]) { g.beginPath(); g.moveTo(-50, y); g.quadraticCurveTo(0, y + 8, 50, y); g.stroke(); } } }); part(g, oval(0, -46, 8, 13), '#4a2430', { sh: 0, w: 4 }); part(g, 'M-48 -92 h96 v-20 h-14 v-12 h-16 v12 h-10 v-12 h-16 v12 h-10 v-12 h-16 v12 h-14 Z', t, { sx: 9, w: 5 }); if (wl > 2) part(g, 'M-40 -118 Q-14 -132 0 -166 Q14 -132 40 -118 Q0 -108 -40 -118 Z', '#cf5a2c', { sx: 8, w: 5 }); });
// ---------- หมุดเมืองตอนซูมไกล: หมู่บ้าน เมืองรั้วไม้ เมืองกำแพง เมืองหลวง ----------
export function pin(g, x, y, w, kind, col, dpr) { put(g, img(`pin${kind}${col}`, 170, 170, 85, 140, w * dpr > 80 ? 1 : 2, g => { const flag = (x, y) => { line(g, x, y, x, y - 46, 6, '#8d4f2b', 5); part(g, `M${x + 3} ${y - 46} L${x + 40} ${y - 36} L${x + 3} ${y - 22} Z`, col, { sx: 3, w: 6 }); }, roof = (x, y, w, h, c) => part(g, `M${x - w / 2} ${y} Q${x - w * .2} ${y - h * .4} ${x} ${y - h} Q${x + w * .2} ${y - h * .4} ${x + w / 2} ${y} Z`, c, { sx: 8, w: 7 }), box = (x, y, w, h, c) => part(g, `M${x - w / 2} ${y} v${-h} h${w} v${h} Z`, c, { sx: 9, w: 7 });
  if (kind === 0) { box(0, 0, 62, 34, '#c98a52'); roof(0, -28, 100, 52, '#d2a052'); return; }
  if (kind > 2) { part(g, 'M-20 -40 L-17 -92 Q0 -134 17 -92 L20 -40 Z', '#f2bd3a', { sx: 9, w: 7 }); } else roof(4, -52, 84, 48, '#cf5a2c');
  if (kind > 2) { roof(-38, -46, 56, 40, '#cf5a2c'); roof(38, -46, 56, 40, '#cf5a2c'); }
  const c = kind === 1 ? '#b9733c' : '#cf6f48', t = kind === 1 ? '#d99a5c' : '#f0c79a'; part(g, 'M-62 0 v-46 h12 v10 h14 v-10 h14 v10 h14 v-10 h16 v10 h14 v-10 h14 v10 h14 v-10 h12 v46 Q0 14 -62 0 Z', c, { sx: 10, w: 7 }); part(g, 'M-15 5 v-20 Q0 -36 15 -20 V5 Z', '#4a2430', { sh: 0, w: 5 });
  if (kind > 1) for (const k of [-1, 1]) { box(k * 64, 4, 34, 70, c); part(g, `M${k * 64 - 22} -62 h44 v-18 h-11 v8 h-11 v-8 h-11 v8 h-11 Z`, t, { w: 6 }); } flag(kind > 2 ? 0 : -30, kind > 2 ? -108 : -66); }), x, y + w * .1, w); }
// ---------- คนบนแผนที่: ขบวนทัพกับกองคาราวาน เดินเรียงตามทาง ----------
const dim = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .66).toString(16).padStart(2, '0')).join('');
const troop = (col, kind, pose, back, v, lod, owner, age) => { const id = col + (owner || ''); SIDE[id] ??= { ...SIDE.us, c: col, d: dim(col), hat: col, cut: 0, ...clothOf(owner, col) }; return img(`mt${id}${kind}${pose}${+back}${v}${age}`, 130, 158, 62, 146, lod, g => man(g, { side: id, back, kind, pose, v, age, plain: age >= 0 })); };
// P = จุดบนจอจากหัวขบวนย้อนไปท้าย; h = ความสูงคน; rows แถว แถวละ 3 คน; lead = ช้างนำ; crew = คนธรรมดา (ชนิดใน art.js) แทนทหาร
export function column(g, P, { h, rows, col = '#d9a441', gun = 0, lead, crew, run, t, dpr, wide = 3, owner, tech = 0 }) {
  const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = [], ok = /^#[0-9a-f]{6}$/i.test(col) ? col : '#d9a441', lod = h * dpr * 1.5 > 90 ? 1 : 2;
  const at = s => { let i = 1; while (i < D.length - 1 && D[i] < s) i++; const a = P[i - 1], b = P[i] || a, l = D[i] - D[i - 1] || 1, k = (s - D[i - 1]) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (a[0] - b[0]) / l, (a[1] - b[1]) / l]; };
  for (let r = 0; r < rows; r++) { const s = (r + (lead && r ? .7 : 0)) * h * .62; if (s > D.at(-1) && r) break; const [x, y, dx, dy] = at(s); if (lead && !r) { L.push([y, bld('elephant', 0, h * dpr * 2 > 110 ? 1 : 2), x, y, h * 2.1 * 2.3 / 2.62, dx > .05, 0]); continue; }
    for (let c = 0; c < wide; c++) { const o = (c - (wide - 1) / 2) * h * .56, X = x - dy * o + (r % 2) * h * .06, Y = y + dx * o * .8, k = r * 3 + c, step = run ? (t * 5 + k * .37 | 0) % 2 : 0; L.push([Y, crew ? civImg({ kind: crew[k % crew.length], v: k % 8, pose: run ? 'ab'[step] : 'stand', back: dy < -.7 }, lod) : troop(ok, gun && k % 3 < gun ? 'gun' : r % 2 ? 'sword' : 'spear', run ? step ? 'runA' : 'runB' : 'idle', dy < -.5, k % 3, lod, owner, gun > 2 ? Math.max(0, ageOf(tech)) : -1), X, Y, 0, crew ? dx < 0 : dx > 0 !== dy < -.5, step]); } }
  L.sort((a, b) => a[0] - b[0]); g.imageSmoothingEnabled = true; for (const [, c, x, y, w0, flip, up] of L) { const w = w0 || c.uw * h / 118, H = w * c.uh / c.uw; g.save(); g.translate(x, y - up * h * .05); if (flip) g.scale(-1, 1); g.drawImage(c, -c.ax * w, -c.ay * H, w, H); g.restore(); } }
// ลูกศรเส้นทางทัพแบบแถบทึบ P = จุดบนจอจากต้นทางไปหัวลูกศร
export function band(g, P, col, w) { if (P.length < 2) return; const [bx, by] = P.at(-1); let i = P.length - 2; while (i && Math.hypot(bx - P[i][0], by - P[i][1]) < w * 2.4) i--; const an = Math.atan2(by - P[i][1], bx - P[i][0]), nx = bx - Math.cos(an) * w * 2, ny = by - Math.sin(an) * w * 2, Q = [...P.slice(0, i + 1), [nx, ny]]; g.save(); g.lineJoin = g.lineCap = 'round'; const head = () => { g.beginPath(); g.moveTo(bx, by); g.lineTo(nx + Math.sin(an) * w * 1.4, ny - Math.cos(an) * w * 1.4); g.lineTo(nx - Math.sin(an) * w * 1.4, ny + Math.cos(an) * w * 1.4); g.closePath(); };
  for (const [c, k] of [[INK, w + 2.6], [col, w]]) { g.strokeStyle = g.fillStyle = c; g.lineWidth = k; g.beginPath(); Q.forEach(p => g.lineTo(...p)); g.stroke(); if (c === INK) { g.lineWidth = 2.6; head(); g.stroke(); } } head(); g.fill(); g.restore(); }

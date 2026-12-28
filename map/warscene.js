// ฉากศึกการ์ตูนในจอศึกของเกม: army.js เดินทหารรายคน warview.js วาด. ผลแพ้ชนะและยอดตายมาจาก sim.js ทุกวัน ฉากนี้แค่แสดงให้ตรง
import { createWar, TYPES } from './army.js'; import { createView, COL } from './warview.js'; import { SIDE } from './battle.js'; import { clothOf } from './dress.js';
const MAX = 2400, STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]; // MAX = ตัวทหารรวมสองฝ่ายบนจอ (มือถือผู้ใช้ 2,900 ตัวลื่น)
// ปืนใหญ่หนึ่งกระบอกหรือรถถังหนึ่งคันแทนทหาร 20 ตัว
const MIX = (tech, role) => role === 'shock' ? tech >= 7 ? { soldier: .3, tank: .04 } : tech >= 3 ? { horse: 1 } : { horse: .9, ele: .02 }
  : role === 'anti' ? tech >= 7 ? { rocket: tech >= 9 ? .8 : .4, soldier: tech >= 9 ? .2 : .6 } : tech >= 5 ? { gatling: .02, rifle: .6 } : tech >= 3 ? { spear: .5, gun: .5 } : { spear: 1 }
  : role === 'guns' ? { cannon: .05, [tech >= 7 ? 'soldier' : tech >= 5 ? 'rifle' : 'gun']: .3 }
  : tech >= 7 ? { soldier: 1 } : tech >= 5 ? { rifle: 1 } : tech >= 3 ? { gun: 1 } : { spear: .6, sword: .4 };
// สีประจำแคว้น: เงาเข้มลงหนึ่งขั้น. สองฝ่ายสีใกล้กันเกินไปให้ข้าศึกใช้สีม่วงเดิม
const FOE = '#7b3fb5', rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), dark = c => '#' + rgb(c).map(v => Math.round(v * .66).toString(16).padStart(2, '0')).join(''), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const paint = (us, foe, uo, fo) => { const ok = c => /^#[0-9a-f]{6}$/i.test(c || ''), a = ok(us) ? us : '#f2b31b', pick = ok(foe) ? foe : FOE, b = far(a, pick) > 90 ? pick : far(a, FOE) > 90 ? FOE : '#f2b31b'; [[0, 'us', a], [1, 'foe', b]].forEach(([s, k, c]) => { COL[s].c = SIDE[k].c = c; COL[s].d = SIDE[k].d = dark(c); });
  // ชุดตามชาติ (dress.js) ธงยังเป็นสีแคว้น. สีเสื้อใกล้กันเกินไป: กรุงศรีกับพม่าคงสีไว้ อีกฝ่ายเปลี่ยนเป็นม่วงหรือแดง
  const A = clothOf(uo, a), B = clothOf(fo, b), near = (x, y) => far(x, y) <= 90, alt = x => near(x, FOE) ? '#b8433a' : FOE, p = A ? A.cl : a; let q = B ? B.cl : A && ok(foe) ? foe : b;
  const own = ['ava', 'ayutthaya']; if (near(p, q) && !(own.includes(uo) && own.includes(fo))) { if (own.includes(fo) && A) A.cl = alt(q); else q = alt(p); } if (B) B.cl = q; else { SIDE.foe.c = q; SIDE.foe.d = dark(q); }
  SIDE.us.cut = A?.cut; SIDE.us.cl = A?.cl; SIDE.foe.cut = B?.cut; SIDE.foe.cl = B?.cl; };
// ชุดเกราะที่บินรบ (suit) หรือโดรนสามลำ: ใช้ทั้งในจอศึกและตอนบินบนแผนที่ (app.js drawFlight)
export function suitArt(g, x, y, s, dir, suit) { g.save(); g.translate(x, y); g.scale(s * dir, s); g.lineWidth = 2; g.strokeStyle = '#2a1420'; g.lineJoin = 'round'; const P = (d, c) => { const p = new Path2D(d); g.fillStyle = c; g.fill(p); g.stroke(p); };
  if (!suit) for (const [a, b] of [[-14, 2], [2, -8], [12, 6]]) { P(`M${a - 9} ${b - 4} h18 v2 h-18 Z`, '#cfd6dd'); P(`M${a - 5} ${b - 2} h10 v6 h-10 Z`, '#4b5560'); }
  else { g.rotate(.9); P('M-5 12 L-7 27 L-2 27 L0 13 L2 27 L7 27 L5 12 Z', '#b3261e'); g.fillStyle = '#ffd23c'; for (const q of [-4.5, 4.5]) { g.beginPath(); g.moveTo(q - 3, 28); g.lineTo(q, 42); g.lineTo(q + 3, 28); g.fill(); } P('M-8 -5 L-14 9 L-10 11 L-5 2 Z M8 -5 L13 -17 L9 -19 L4 -6 Z', '#b3261e'); P('M-8 -6 Q0 -10 8 -6 L6 13 L-6 13 Z', '#c9302a'); P('M-6 -14 Q-6 -22 0 -22 Q6 -22 6 -14 Q5 -8 0 -8 Q-5 -8 -6 -14 Z', '#c9302a'); P('M-4 -16 h8 l-1 6 h-6 Z', '#f0b93a'); g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill(); }
  g.restore(); }
let S = null;
export function warScene() {
  if (S) return S;
  const host = document.createElement('div'), cv = document.createElement('canvas'), o = { dpr: 2, anim: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 2 }; host.className = 'wview'; host.append(cv);
  let air = null, hit = 0, W = null, V = null, acc = 0, per = 1, stop = 0, free = false; // free = ผู้เล่นเลื่อนกล้องเองแล้ว
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), P = new Map(); let pinch = 0;
  const lim = () => { const C = V.C; C.td = clamp(C.td, 26, 380); C.tx = clamp(C.tx, -140, 140); C.tz = clamp(C.tz, -170, 150); };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; free = true; }; cv.onpointerup = cv.onpointercancel = e => { P.delete(e.pointerId); pinch = 0; };
  cv.onpointermove = e => { const q = P.get(e.pointerId); if (!q || !V) return; const C = V.C, s = cv.clientHeight / cv.height * V.scale; C.tx -= (e.clientX - q[0]) / s / P.size; C.tz += (e.clientY - q[1]) / s / P.size * 1.3; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { C.td *= pinch / d; C.d = C.td; } pinch = d; } lim(); C.x = C.tx; C.z = C.tz; };
  cv.addEventListener('wheel', e => { e.preventDefault(); free = true; V.C.td *= Math.exp(e.deltaY * .0015); lim(); }, { passive: false });
  // กล้องพอดีกับกองที่ยังสู้ เว้นที่ให้แถบบนล่าง
  const look = () => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const add = (x, z, m) => { x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); z0 = Math.min(z0, z - m); z1 = Math.max(z1, z + m); }; for (const r of W.regs) if (r.alive && !r.off && (!r.rout || W.t - r.rout < 6)) add(r.cx, r.cz, 14); if (W.fort) { add(W.fort.x, W.fort.zf, 6); add(-W.fort.x, W.fort.zf, 6); } if (x1 < x0) return;
    const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight, F = Math.max(h * .95, w * .72), d = Math.max((x1 - x0) * F / w * 1.12, (z1 - z0) * F * .76 / (h * .6), 85); Object.assign(V.C, { tx: (x0 + x1) / 2, tz: (z0 + z1) / 2 - d * .07, td: Math.min(330, d) }); };
  // units: [[เทค, จำนวนนาย, ประเภท]] -> กองย่อยตามขนาดกองของชนิดนั้น
  const regs = units => { const n = {}; for (const [tech, men, role] of units) for (const [t, k] of Object.entries(MIX(tech, role))) n[t] = (n[t] || 0) + men / per * k; return Object.entries(n).flatMap(([t, v]) => { const heads = Math.max(1, Math.round(v)), c = Math.max(1, Math.round(heads / TYPES[t].size)); return Array.from({ length: c }, (_, i) => ({ t, n: Math.floor(heads / c) + (i < heads % c) })); }); };
  return S = { host, get per() { return per; }, get war() { return W; }, get view() { return V; },
    // us/foe = { units, color, skill, bold, dry, gas }, fort = { side: 0 เรา 1 ข้าศึก, lv } หรือ null, homes = บ้านเรือนไทยหลังกำแพง
    start({ us, foe, fort, homes, seed }) { const men = [...us.units, ...foe.units].reduce((n, u) => n + u[1], 0); per = STEPS.find(k => men / k <= MAX) || Math.ceil(men / MAX); paint(us.color, foe.color, us.owner, foe.owner); o.city = fort?.lv > 1; o.homes = !!(fort && homes);
      const side = (q, i) => ({ regs: regs(q.units), plan: fort?.side === i ? 'fort' : q.bold ? 'rush' : 'flank', skill: q.skill || 0, dry: q.dry, gas: q.gas }); if (fort) (fort.side ? us : foe).bold = true; // ตีกำแพงต้องบุกตรง
      W = createWar({ us: side(us, 0), foe: side(foe, 1), seed }); W.cap = [0, 0]; if (fort) { const s = 1 - fort.side, d = (s ? -1 : 1) * 50, A = W.A; for (const r of W.regs) if (r.side === s) { r.cz += d; r.hz += d; } for (let i = 0; i < W.N; i++) if (W.regs[A.rg[i]].side === s) A.z[i] += d; } for (let i = 0; i < 50; i++) W.step(); // ผู้ตีเมืองเริ่มใกล้กำแพง ไม่ต้องรอเดิน
      W.shots.length = W.booms.length = 0; stop = 0; acc = 0; air = null; hit = 0; V ??= createView(cv, o); V.set(W);
      look(); const C = V.C; free = false; C.x = C.tx; C.z = C.tz; C.d = C.td * 1.25; },
    // ยอดตายสะสมเป็นสัดส่วนของทัพ และขวัญ 0-1 ของแต่ละฝั่ง
    day(dead, morale) { [0, 1].forEach(s => { W.cap[s] = Math.max(W.cap[s], Math.round(W.start[s] * clamp(dead[s], 0, 1))); for (const r of W.regs) if (r.side === s) r.mor = r.m0 * clamp(morale[s], .02, 1); }); },
    air(k) { air = k; }, // ของที่ตัวเอกพกมาบินรบอยู่ไหม (ชื่อใน persona.js ITEMS)
    dry(s) { for (const r of W.regs) if (r.side === s) r.shots = 0; },
    end(win) { W.brk = [win <= 0, win >= 0]; W.over = W.t; W.win = win; stop = W.t + 30; },
    frame(dt, go, speed) { if (go && !(stop && W.t > stop)) { acc += dt * Math.min(3, speed) * 2.2; const t0 = performance.now(); while (acc >= .1) { if (performance.now() - t0 > 12) { acc = 0; break; } W.step(); acc -= .1; } } else acc = 0; if (!free) look(); V.step(dt); if (air && !stop && o.anim && W.t > hit) { hit = W.t + 1.4; const l = W.regs.filter(r => r.side && r.alive && !r.off); S.aim = l[Math.floor(W.t * 7) % (l.length || 1)]; if (S.aim) W.booms.push(S.aim.cx, S.aim.cz, 0); } V.draw(acc);
      if (air && !stop && S.aim) { const [g, proj] = V.pen, a = S.aim, x = a.cx + Math.sin(W.t * .9) * 22, p = proj(x, 15 + Math.sin(W.t * 2), a.cz - 8), q = proj(a.cx, 0, a.cz); if (p[3] > 4 && q[3] > 4) { if (hit - W.t > 1.1) { g.lineCap = 'round'; for (const [c, w] of [['rgba(120,220,255,.6)', 9], ['#f2fdff', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } } suitArt(g, p[0], p[1], Math.max(1.3, p[2] * .16), Math.cos(W.t * .9) < 0 ? -1 : 1, air === 'suit'); } } } };
}

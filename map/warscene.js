// ฉากศึกการ์ตูนในจอศึกของเกม: army.js เดินทหารรายคน warview.js วาด. ผลแพ้ชนะและยอดตายมาจาก sim.js ทุกวัน ฉากนี้แค่แสดงให้ตรง
import { createWar, TYPES } from './army.js'; import { createView, COL } from './warview.js'; import { SIDE } from './battle.js';
const MAX = 2400, STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]; // MAX = ตัวทหารรวมสองฝ่ายบนจอ (มือถือผู้ใช้ 2,900 ตัวลื่น)
// ปืนใหญ่หนึ่งกระบอกหรือรถถังหนึ่งคันแทนทหาร 20 ตัว
const MIX = (tech, role) => role === 'shock' ? tech >= 7 ? { soldier: .3, tank: .04 } : tech >= 3 ? { horse: 1 } : { horse: .9, ele: .02 }
  : role === 'anti' ? tech >= 7 ? { rocket: tech >= 9 ? .8 : .4, soldier: tech >= 9 ? .2 : .6 } : tech >= 5 ? { gatling: .02, rifle: .6 } : tech >= 3 ? { spear: .5, gun: .5 } : { spear: 1 }
  : role === 'guns' ? { cannon: .05, [tech >= 7 ? 'soldier' : tech >= 5 ? 'rifle' : 'gun']: .3 }
  : tech >= 7 ? { soldier: 1 } : tech >= 5 ? { rifle: 1 } : tech >= 3 ? { gun: 1 } : { spear: .6, sword: .4 };
// สีประจำแคว้น: เงาเข้มลงหนึ่งขั้น. สองฝ่ายสีใกล้กันเกินไปให้ข้าศึกใช้สีม่วงเดิม
const FOE = '#7b3fb5', rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), dark = c => '#' + rgb(c).map(v => Math.round(v * .66).toString(16).padStart(2, '0')).join(''), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const paint = (us, foe) => { const ok = c => /^#[0-9a-f]{6}$/i.test(c || ''), a = ok(us) ? us : '#f2b31b', pick = ok(foe) ? foe : FOE, b = far(a, pick) > 90 ? pick : far(a, FOE) > 90 ? FOE : '#f2b31b'; [[0, 'us', a], [1, 'foe', b]].forEach(([s, k, c]) => { COL[s].c = SIDE[k].c = c; COL[s].d = SIDE[k].d = dark(c); }); };
let S = null;
export function warScene() {
  if (S) return S;
  const host = document.createElement('div'), cv = document.createElement('canvas'), o = { dpr: 2, anim: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 2 }; host.className = 'wview'; host.append(cv);
  let W = null, V = null, acc = 0, per = 1, stop = 0, free = false; // free = ผู้เล่นเลื่อนกล้องเองแล้ว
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
    start({ us, foe, fort, homes, seed }) { const men = [...us.units, ...foe.units].reduce((n, u) => n + u[1], 0); per = STEPS.find(k => men / k <= MAX) || Math.ceil(men / MAX); paint(us.color, foe.color); o.city = fort?.lv > 1; o.homes = !!(fort && homes);
      const side = (q, i) => ({ regs: regs(q.units), plan: fort?.side === i ? 'fort' : q.bold ? 'rush' : 'flank', skill: q.skill || 0, dry: q.dry, gas: q.gas }); if (fort) (fort.side ? us : foe).bold = true; // ตีกำแพงต้องบุกตรง
      W = createWar({ us: side(us, 0), foe: side(foe, 1), seed }); W.cap = [0, 0]; if (fort) { const s = 1 - fort.side, d = (s ? -1 : 1) * 50, A = W.A; for (const r of W.regs) if (r.side === s) { r.cz += d; r.hz += d; } for (let i = 0; i < W.N; i++) if (W.regs[A.rg[i]].side === s) A.z[i] += d; } for (let i = 0; i < 50; i++) W.step(); // ผู้ตีเมืองเริ่มใกล้กำแพง ไม่ต้องรอเดิน
      W.shots.length = W.booms.length = 0; stop = 0; acc = 0; V ??= createView(cv, o); V.set(W);
      look(); const C = V.C; free = false; C.x = C.tx; C.z = C.tz; C.d = C.td * 1.25; },
    // ยอดตายสะสมเป็นสัดส่วนของทัพ และขวัญ 0-1 ของแต่ละฝั่ง
    day(dead, morale) { [0, 1].forEach(s => { W.cap[s] = Math.max(W.cap[s], Math.round(W.start[s] * clamp(dead[s], 0, 1))); for (const r of W.regs) if (r.side === s) r.mor = r.m0 * clamp(morale[s], .02, 1); }); },
    dry(s) { for (const r of W.regs) if (r.side === s) r.shots = 0; },
    end(win) { W.brk = [win <= 0, win >= 0]; W.over = W.t; W.win = win; stop = W.t + 30; },
    frame(dt, go, speed) { if (go && !(stop && W.t > stop)) { acc += dt * Math.min(3, speed) * 2.2; const t0 = performance.now(); while (acc >= .1) { if (performance.now() - t0 > 12) { acc = 0; break; } W.step(); acc -= .1; } } else acc = 0; if (!free) look(); V.step(dt); V.draw(acc); } };
}

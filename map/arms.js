// ทัพบกสี่ประเภท ชนะทางกันแบบ Hearts of Iron 4 หลักเดียวกับเรือใน navy.js: ทัพม้าและรถถังบุกทหารราบแตก หน่วยสกัดหยุดม้าและรถถัง ทหารราบชนะหน่วยสกัด ปืนใหญ่ถล่มทั้งสองพวกแต่กลัวม้า
// hit = แรงที่ลงกับแต่ละประเภท (คูณกับจำนวนคน เทค กระสุน และแม่ทัพใน sim.js). ตัวเลขเป็นค่าตั้งต้น ปรับที่นี่ที่เดียว
export const ROLES = {
  foot: { name: 'ทหารราบ', icon: '🪖', hit: { foot: 1, shock: .85, anti: 1.35, guns: 1.1 }, good: 'ชนะหน่วยสกัด และคุ้มกันปืนใหญ่', bad: 'แพ้ทางม้า รถถัง และปืนใหญ่' },
  shock: { name: 'ม้าและรถถัง', icon: '🐎', hit: { foot: 1.25, shock: 1, anti: .65, guns: 1.6 }, good: 'บุกทหารราบแตก และเข้าถึงปืนใหญ่ที่ไม่มีคนคุ้มกัน', bad: 'แพ้ทางหน่วยสกัด' },
  anti: { name: 'หน่วยสกัด', icon: '🔱', hit: { foot: .85, shock: 1.7, anti: 1, guns: .95 }, good: 'หยุดม้าและรถถัง', bad: 'แพ้ทางทหารราบ และปืนใหญ่' },
  guns: { name: 'ปืนใหญ่', icon: '💣', hit: { foot: 1.3, shock: .8, anti: 1.25, guns: 1 }, good: 'ถล่มทหารราบและหน่วยสกัด', bad: 'แพ้ทางม้าและรถถัง ถ้าไม่มีทหารคุ้มกัน' } };
export const RK = Object.keys(ROLES), GUARD = 2; // GUARD = ทหารราบหรือหน่วยสกัดกี่คนต่อทหารปืนใหญ่หนึ่งคนจึงคุ้มกันได้เต็มที่
export const roleOf = U => U?.role || 'foot'; // ยูนิตเดิมและยูนิตที่คิดขึ้นเองเป็นทหารราบ
export const guardOf = m => m.guns ? Math.min(1, (m.foot + m.anti) / (GUARD * m.guns)) : 1;
// แรงที่ฝั่ง a (แรงรวมแต่ละประเภท) ลงกับฝั่ง b (จำนวนคนแต่ละประเภท) แยกตามประเภทที่โดน. ทหารราบล้วนเจอทหารราบล้วนได้เท่าสูตรเดิม
export function strike(a, b) { const men = RK.reduce((n, j) => n + b[j], 0) || 1, g = guardOf(b), out = {}; for (const j of RK) out[j] = b[j] / men * RK.reduce((n, i) => { let h = ROLES[i].hit[j]; if (i === 'shock' && j === 'guns') h += (.7 - h) * g; return n + a[i] * h; }, 0); return out; }
// แบบแผนทัพของแคว้นที่เกมเล่นให้ คงที่ต่อแคว้น
const STYLES = [{ foot: .45, shock: .15, anti: .15, guns: .25 }, { foot: .4, shock: .35, anti: .1, guns: .15 }, { foot: .45, shock: .15, anti: .25, guns: .15 }];
export const styleOf = id => STYLES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % 3];
// ประเภทที่ทัพขาดมากที่สุดเทียบกับแบบแผน จากประเภทที่ฝึกได้ (can)
export const lacking = (id, men, can) => { const s = styleOf(id), all = RK.reduce((n, k) => n + men[k], 0) || 1; return can.map(k => [k, s[k] - men[k] / all]).sort((x, y) => y[1] - x[1])[0]; };

// เรือสี่ประเภท ชนะทางกันแบบ Hearts of Iron 4: เรือเร็วไล่เรือซุ่ม เรือซุ่มจมเรือใหญ่ เรือใหญ่ยิงเรือเร็ว เรือบรรทุกเครื่องบินตีเรือใหญ่จากไกล
// v = ค่าของเรือหนึ่งลำ (ราคา ลูกเรือ และแรงคิดตามนี้ ของแพงเท่ากันจึงแรงเท่ากันก่อนคิดชนะทาง), hit = แรงที่ยิงใส่แต่ละประเภท. ตัวเลขเป็นค่าตั้งต้น ปรับที่นี่ที่เดียว
export const HULLS = {
  fast: { name: 'เรือเร็ว', icon: '💨', v: 1, tech: 1, hit: { fast: 1, heavy: .75, raider: 1.6, carrier: 1.2 }, good: 'ไล่เรือซุ่ม คุ้มกันเรือใหญ่', bad: 'แพ้ทางเรือใหญ่' },
  heavy: { name: 'เรือใหญ่', icon: '🛡', v: 3, tech: 1, hit: { fast: 1.4, heavy: 1, raider: .75, carrier: .9 }, good: 'ยิงเรือเร็วแตก', bad: 'แพ้ทางเรือซุ่ม ถ้าไม่มีเรือเร็วคุ้มกัน' },
  raider: { name: 'เรือซุ่ม', icon: '🔥', v: 1, tech: 1, hit: { fast: .75, heavy: 1.7, raider: 1, carrier: 1.9 }, good: 'จมเรือใหญ่และเรือบรรทุก', bad: 'แพ้ทางเรือเร็ว' },
  carrier: { name: 'เรือบรรทุกเครื่องบิน', icon: '✈', v: 4, tech: 7, hit: { fast: 1, heavy: 1.5, raider: .75, carrier: 1 }, good: 'ตีเรือใหญ่จากไกล', bad: 'แพ้ทางเรือซุ่ม ถ้าไม่มีเรือเร็วคุ้มกัน' } };
export const KINDS = Object.keys(HULLS), SCREEN = 2; // SCREEN = เรือเร็วกี่ลำต่อเรือใหญ่หนึ่งลำจึงคุ้มกันได้เต็มที่
export const STEP = 1.6; // เทคสูงกว่าหนึ่งขั้น ยิงแรงและทนกว่ากี่เท่า
// เหมือนหน่วยทัพบก (UNIT_TYPES): เทคติดตัวเรือตั้งแต่วันที่ต่อ เรือเก่าไม่เก่งขึ้นเองเมื่อค้นเทคใหม่ได้. รุ่นเรือ = ประเภท+เทค เช่น 'heavy7'
export const kindOf = c => c.replace(/\d+$/, ''), techOf = c => +c.match(/\d+$/)[0], newer = (a, b) => HULLS[kindOf(b)].v - HULLS[kindOf(a)].v || techOf(b) - techOf(a);
const total = m => Object.values(m).reduce((a, b) => a + b, 0);
// กองเรือเก็บ n (จำนวนลำ) และ k (กี่ลำในแต่ละรุ่น) ลำที่ไม่ได้จดรุ่น (เซฟเก่า) คือเรือเร็วเทค t
export const mixOf = (q, t = 2) => { const m = {}; for (const c in q.k) if (q.k[c] > 0) m[c] = q.k[c]; const rest = q.n - total(m); if (rest > 0) m['fast' + t] = (m['fast' + t] || 0) + rest; return m; };
export const sumMix = l => { const m = {}; for (const q of l) for (const [c, n] of Object.entries(mixOf(q))) m[c] = (m[c] || 0) + n; return m; };
export const mixVal = m => Object.entries(m).reduce((n, [c, x]) => n + x * HULLS[kindOf(c)].v, 0), valOf = q => mixVal(mixOf(q));
export const byKind = m => { const o = { fast: 0, heavy: 0, raider: 0, carrier: 0 }; for (const c in m) o[kindOf(c)] += m[c]; return o; };
// เรือหายไปจากที่อื่น (โจรสลัด ค้าขาย): ตัดลำที่ถูกและเก่าที่สุดก่อน
export const clip = (k, n) => { let over = total(k) - n; for (const c of Object.keys(k).sort(newer).reverse()) { const x = Math.max(0, Math.min(over, k[c])); k[c] -= x; over -= x; if (!k[c]) delete k[c]; } return k; };
// เรือเร็วที่มาด้วยกันกันเรือซุ่มไม่ให้ถึงเรือใหญ่: 0 = ไม่มีใครคุ้มกัน 1 = คุ้มกันเต็มที่
export const screenOf = m => { const b = byKind(m); return b.heavy + b.carrier ? Math.min(1, b.fast / (SCREEN * (b.heavy + b.carrier))) : 1; };
// ค่าของเรือแต่ละรุ่นในกอง b ที่กอง a ทำลายได้ ก่อนคูณแม่ทัพและดวง (ยิงกระจายตามขนาดของแต่ละรุ่น). fire(รุ่น) = กระสุนและเชื้อเพลิงของกอง a
export function hits(a, b, fire = () => 1) { const V = mixVal(b) || 1, s = screenOf(b), out = {}; for (const j in b) { const J = kindOf(j); out[j] = b[j] * HULLS[J].v / V / STEP ** (techOf(j) - 2) * Object.entries(a).reduce((n, [i, x]) => { const I = kindOf(i); let h = HULLS[I].hit[J]; if (I === 'raider' && (J === 'heavy' || J === 'carrier')) h += (.6 - h) * s; return n + x * HULLS[I].v * h * STEP ** (techOf(i) - 2) * fire(i); }, 0); } return out; }
// แคว้นที่เกมเล่นให้มีแบบแผนของตัวเอง: แบ่งกำลังมูลค่า n ลำเรือเร็วเป็นกองผสมเทค t
const STYLES = [[.3, .2], [.6, .1], [.1, .55]];
export function doctrine(id, t, n) { const [h, r] = STYLES[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 3], air = t >= HULLS.carrier.tech ? h * .5 : 0, heavy = Math.floor(n * (h - air) / 3), raider = Math.floor(n * r), carrier = Math.floor(n * air / 4), fast = n - heavy * 3 - raider - carrier * 4, k = {}; for (const [i, x] of Object.entries({ fast, heavy, raider, carrier })) if (x) k[i + t] = x; return { n: total(k), k }; }
export const mixText = m => { const b = byKind(m); return KINDS.filter(i => b[i]).map(i => `${HULLS[i].name} ${b[i]}`).join(' · '); };

// node map/world.test.js — one self-check for the patch engine + geography
import assert from 'node:assert/strict';
import { SEED, isLand, checkPath, extractPatches, applyPatch, replay, stocksAt, dateTH, taskDue, power, armyStacks, marchPos } from './world.js';

// seed geography: every real site on land, every fleet path at sea
for (const s of SEED.sites) if (s.pop > 0 && s.id !== 'pak') assert.ok(isLand(s.lon, s.lat), `site ${s.id} should be on land`);
for (const f of SEED.fleets) assert.deepEqual(checkPath(f.path, f.mode === 'patrol'), [], `fleet ${f.id} crosses land`);
assert.ok(checkPath([[100.5, 13.3], [104.5, 13.3]]).length, 'Gulf→Cambodia overland must warn');
assert.ok(checkPath([[99, 4.2], [103.5, 4.5]]).length, 'cutting across the Malay peninsula must warn');
assert.ok(isLand(2.35, 48.86) && isLand(-99.1, 19.4) && !isLand(-30, 30) && !isLand(51, 42), 'world coastlines: Paris/Mexico land, Atlantic/Caspian water');
for (const s of SEED.sites) assert.ok(SEED.factions[s.owner], `site ${s.id} owner ${s.owner} has a faction`);
// fog: seed reveals the story region only
const fogged = (st, lon, lat) => !st.explored.some(([x, y, r]) => Math.hypot(x - lon, y - lat) < r);
assert.ok(!fogged(SEED, 100.45, 13.55) && fogged(SEED, 2.35, 48.86) && fogged(SEED, 139.7, 35.7), 'fort explored, Paris/Edo fogged');

const log = `กัปตันสั่งยิง...
\`\`\`worldpatch
{ "ep": 99, "ops": [
  { "op": "set", "path": "res.shells127", "value": 150 },
  { "op": "site", "id": "chan", "set": { "pop": 8400, "industry": 3 } },
  { "op": "site", "id": "sulu", "set": { "status": "ruined" } },
  { "op": "addSite", "site": { "id": "nbeach", "name": "ค่ายชายหาดเหนือ", "lon": 100.7, "lat": 13.55, "owner": "fort", "kind": "town", "pop": 200, "walls": 1, "industry": 0, "status": "ok" } },
  { "op": "fleet", "id": "dd", "set": { "mode": "battle", "path": [[100.6,13.3],[100.9,12.9]] } },
  { "op": "removeFleet", "id": "ava13" },
  { "op": "arrow", "arrow": { "id": "ava3", "owner": "ava", "from": [96,21.5], "to": [97.6,16.6], "label": "ภัยอังวะรอบสาม", "style": "threat" } },
  { "op": "event", "text": "<img src=x onerror=alert(1)>", "at": "fort", "kind": "war" },
  { "op": "site", "id": "nope", "set": { "pop": 1 } },
  { "op": "set", "path": "__proto__.polluted", "value": 1 },
  { "op": "site", "id": "fort", "set": { "__proto__": { "x": 1 }, "walls": 9 } },
  { "op": "fleet", "id": "pad2", "set": { "path": [[100.5,13.3],[104.5,13.3]] } },
  { "op": "meta", "set": { "pending": "รอกัปตัน: …" } }
]}
\`\`\``;
const { patches, errors } = extractPatches(log);
assert.equal(errors.length, 0); assert.equal(patches.length, 1);
const r = applyPatch(SEED, patches[0]);
const s = r.state, site = id => s.sites.find(x => x.id === id);
assert.equal(s.res.shells127, 150); assert.equal(site('chan').pop, 8400); assert.equal(site('nbeach').lon, 100.7);
assert.equal(s.fleets.find(f => f.id === 'dd').mode, 'battle'); assert.ok(!s.fleets.find(f => f.id === 'ava13'));
assert.equal(s.arrows.find(a => a.id === 'ava3').via.length, 0);
assert.equal(s.events.at(-1).text, '<img src=x onerror=alert(1)>'); // stored as plain text; UI uses textContent/fillText
assert.equal(site('fort').walls, 3, 'walls clamp to 3');
assert.equal({}.polluted, undefined); assert.equal({}.x, undefined);
assert.ok(r.warnings.some(w => w.includes('nope')), 'unknown id warns');
assert.ok(r.warnings.some(w => w.includes('pad2') && w.includes('แผ่นดิน')), 'land path warns');
assert.equal(s.meta.episode, 99); assert.equal(SEED.meta.episode, 98, 'seed not mutated');
assert.ok(applyPatch(s, patches[0]).skipped, 'same ep twice is skipped');
assert.equal(replay(SEED, [patches[0], patches[0]]).state.events.length, SEED.events.length + 1);
assert.ok(applyPatch(SEED, { ops: [] }).skipped);
const f = applyPatch(SEED, { ep: 99, ops: [{ op: 'reveal', at: 'edo', r: 4 }, { op: 'event', text: 'พบเรือฝรั่งเศส', at: 'pondicherry', kind: 'diplo' },
  { op: 'addFleet', fleet: { id: 'scout', owner: 'fort', kind: 'destroyer', mode: 'transit', path: [[97.9, 5.2], [92, 5.8], [81.9, 6.2]] } }] }).state;
assert.ok(!fogged(f, 139.7, 35.7) && !fogged(f, 79.83, 11.93) && !fogged(f, 88, 6), 'reveal op, event contact and player fleet path lift the fog');
assert.ok(fogged(f, 2.35, 48.86), 'Paris still fogged');
const g = applyPatch(SEED, { ep: 99, ops: [{ op: 'build', at: 'fort', add: 'radar' }, { op: 'build', at: 'fort', add: 'spaceport' }, { op: 'build', at: 'samut', remove: 'farm' },
  { op: 'addFleet', fleet: { id: 'heli', owner: 'fort', kind: 'helicopter', mode: 'transit', path: [[100.45, 13.55], [101, 15]] } },
  { op: 'addSite', site: { id: 'radar1', name: 'สถานีเรดาร์', lon: 100.9, lat: 12.7, owner: 'fort', kind: 'radar', pop: 50 } }] });
assert.ok(g.state.sites.find(x => x.id === 'fort').buildings.includes('radar') && !g.state.sites.find(x => x.id === 'samut').buildings.includes('farm'));
assert.ok(g.warnings.some(w => w.includes('spaceport')) && !g.warnings.some(w => w.includes('heli')), 'unknown building warns; aircraft may fly over land');
assert.equal(g.state.sites.find(x => x.id === 'radar1').kind, 'radar');
// real time: monthly accrual, costed tasks, voyages
const rt = applyPatch(SEED, { ep: 99, ops: [{ op: 'clock', day: 65 },
  { op: 'task', task: { id: 'radar', label: 'สร้างสถานีเรดาร์', days: 60, at: 'fort', cost: { steelKg: 300 }, then: [{ op: 'build', at: 'fort', add: 'radar' }] } },
  { op: 'task', task: { id: 'toobig', label: 'ต่อเรือเหล็ก', days: 300, cost: { steelKg: 99999 } } },
  { op: 'task', task: { id: 'lanka', label: 'เรือพิฆาตไปลังกา', days: 20, fleet: 'dd', major: true, path: [[100.5, 13.3], [101.5, 11], [102.5, 6.5]] } }] });
assert.equal(rt.state.res.oil, 300 + 150 * 2, 'two month boundaries crossed by day 65'); assert.equal(rt.state.res.steelKg, 500 + 280 - 300, 'accrual then task cost');
assert.deepEqual(stocksAt(rt.state, 95), { oil: 750, steelKg: 620, ironKg: 4700, parts: 12000 }, 'projection one more month ahead');
assert.ok(rt.state.tasks.find(x => x.id === 'radar').start === 65 && !rt.state.tasks.find(x => x.id === 'toobig') && rt.warnings.some(w => w.includes('ไม่พอ')));
const ddf = rt.state.fleets.find(x => x.id === 'dd'); assert.ok(ddf.mode === 'goto' && ddf.dep === 65 && ddf.days === 20);
assert.equal(applyPatch(rt.state, { ep: 100, ops: [{ op: 'clock', day: 10 }] }).state.clock.day, 65, 'clock never goes back');
assert.equal(dateTH(0), '1 ม.ค. 2314'); assert.equal(dateTH(59), '1 มี.ค. 2314'); assert.equal(taskDue(SEED.tasks[0]), 270);
// power + modifiers
const p0 = power(SEED, 'fort'), u = id => p0.units.find(x => x.id === id);
assert.equal(u('riflemen').power, Math.round(4000 * 1.3)); assert.equal(u('sharpshooters').power, Math.round(110 * 1.3 ** 6)); assert.equal(u('destroyer').power, Math.round(60 * 1.3 ** 8));
assert.equal(p0.land, Math.round((u('riflemen').power + u('sharpshooters').power + u('sailors').power) * .9), 'land = per-unit tech power, rice -10%');
const up = applyPatch(SEED, { ep: 99, ops: [{ op: 'set', path: 'factions.fort.units.riflemen.tech', value: 5 }] }).state;
assert.equal(power(up, 'fort').units.find(x => x.id === 'riflemen').power, Math.round(4000 * 1.3 ** 3), 'upgrading one unit\'s weapons raises only that unit');
assert.ok(p0.mods.some(m => m.id === 'rice') && p0.mods.some(m => m.id === 'forts') && p0.defense > p0.land);
const pw = applyPatch(SEED, { ep: 99, ops: [{ op: 'set', path: 'res.shells127', value: 50 }, { op: 'modifier', mod: { id: 'morale', faction: 'fort', label: 'ขวัญดีหลังชนะ', pct: 10, type: 'all', days: 30 } },
  { op: 'modifier', mod: { id: 'bad', faction: 'nobody', label: 'x', pct: 5 } }] });
const p1 = power(pw.state, 'fort'); assert.ok(p1.mods.some(m => m.id === 'lowshells') && p1.mods.some(m => m.id === 'morale') && pw.warnings.length === 1);
assert.ok(!power(applyPatch(pw.state, { ep: 100, ops: [{ op: 'clock', day: 31 }] }).state, 'fort').mods.some(m => m.id === 'morale'), 'modifier expires');
assert.equal(power(SEED, 'ava').land, Math.round(40000 * 1.15), 'ava land tech 2 = x1, veterans +15%');
// army stacks
const st0 = armyStacks(SEED), fortA = st0.find(a => a.owner === 'fort'), avaA = st0.find(a => a.owner === 'ava');
assert.ok(fortA.auto && fortA.men === 4000 + 110 + 1700 && avaA.men === 40000 && avaA.lon === 95.98, 'auto stacks at capitals');
const ar = applyPatch(SEED, { ep: 99, ops: [{ op: 'army', army: { id: 'ava-south', owner: 'ava', label: 'ทัพใต้', at: 'mottama', men: 15000, morale: 70, battle: true } },
  { op: 'army', army: { id: 'ava-south', men: 12000 } }, { op: 'army', army: { id: 'x', owner: 'nobody', at: 'fort' } }] });
const as = armyStacks(ar.state).filter(a => a.owner === 'ava'), sub = as.find(a => !a.auto), main = as.find(a => a.auto);
assert.ok(sub.men === 12000 && sub.morale === 70 && sub.battle && ar.warnings.length === 1, 'explicit army updates in place');
assert.equal(main.men, 40000 - 12000, 'main stack keeps the rest');
assert.equal(armyStacks(applyPatch(ar.state, { ep: 100, ops: [{ op: 'removeArmy', id: 'ava-south' }] }).state).find(a => a.owner === 'ava').men, 40000);
// marching
const mr = applyPatch(SEED, { ep: 99, ops: [{ op: 'army', army: { id: 'col', owner: 'fort', label: 'กองเดินทัพ', at: 'fort', men: 500 } },
  { op: 'task', task: { id: 'm1', label: 'เดินทัพไปชลบุรี', days: 10, army: 'col', at: 'chon', path: [[100.98, 13.36]] } },
  { op: 'task', task: { id: 'hid', label: 'พายุ', days: 30, hidden: true } }] }).state;
const col = mr.armies.find(a => a.id === 'col');
assert.deepEqual(marchPos(col, 0), [100.45, 13.55]); assert.deepEqual(marchPos(col, 10), [100.98, 13.36]);
assert.ok(Math.abs(marchPos(col, 5)[0] - 100.715) < 1e-9, 'halfway after half the days');
assert.ok(mr.tasks.find(x => x.id === 'hid').hidden, 'hidden tasks stay hidden');
const arrived = applyPatch(mr, { ep: 100, ops: [{ op: 'army', army: { id: 'col', lon: 100.98, lat: 13.36, stop: true } }] }).state.armies.find(a => a.id === 'col');
assert.ok(!arrived.path && arrived.lon === 100.98, 'arrival clears the march');
console.log('ok');
{ // แม่น้ำสายหลัก: เจ้าพระยาจากนครสวรรค์ผ่านอยุธยาและบางกอกถึงทะเล สาขาต่อกันสนิท
  const { RIVERS, isLand } = await import('./world.js');
  const gap = (p, r) => { let m = 9; for (let i = 0; i + 1 < r.length; i++) { const [a, b] = [r[i], r[i + 1]], x = b[0] - a[0], y = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); m = Math.min(m, Math.hypot(p[0] - a[0] - x * u, p[1] - a[1] - y * u)); } return m; };
  const from = (x, y) => RIVERS.find(r => Math.hypot(r[0][0] - x, r[0][1] - y) < .06), chao = from(100.14, 15.7);
  for (const p of [[100.56, 14.35], [100.49, 13.74]]) if (gap(p, chao) > .05) throw new Error('เจ้าพระยาไม่ผ่าน ' + p);
  for (const r of [chao, from(101.71, 13.99), from(98.89, 16.18), from(100.14, 15.23) || RIVERS.find(r => gap([100.28, 13.51], r) < .02)]) if (isLand(...r.at(-1))) throw new Error('แม่น้ำไม่ถึงทะเล ' + r.at(-1));
  for (const [x, y] of [[98.89, 19.71], [101.17, 19.32], [101.27, 17.23]]) if (gap(from(x, y).at(-1), chao) > .02) throw new Error('สาขาไม่ต่อเจ้าพระยา ' + x);
  const { ferries } = await import('./terrain.js'), at = (lon, lat) => ({ lon, lat }); // ทัพจากสุพรรณบุรีถึงอยุธยาต้องลงเรือ จากลพบุรีไม่ต้อง
  if (ferries(at(100.12, 14.47), at(100.56, 14.35)) !== 1 || ferries(at(100.65, 14.8), at(100.56, 14.35)) !== 0) throw new Error('ข้ามเจ้าพระยา');
}

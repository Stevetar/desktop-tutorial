// every kit (each culture and era) and every town landmark must name a sprite that exists, and every sprite must draw without error
import assert from 'node:assert';
import { BUILDINGS } from './sim.js';
import { SPRITES, ERA, KITS, REALM, UNIT, kitOf, cultureOf, landmarks } from './sprites.js';
const names = new Set(['boat', ...Object.values(UNIT)]); // app.js draws the boat by name, the units through UNIT
for (const [id, k] of Object.entries(KITS)) { for (const b of Object.keys(BUILDINGS)) assert(k.b[b], id + ': no look for ' + b); for (const n of [k.house, k.house2, k.landmark, k.tree, k.raft, ...k.walls, ...Object.values(k.b)]) if (n) { assert(SPRITES[n], 'no sprite ' + n); names.add(n); } }
for (const n of Object.values(REALM)) { assert(SPRITES[n], 'no sprite ' + n); names.add(n); }
for (const n of landmarks('กรุงศรีอยุธยา')) { assert(SPRITES[n], 'no sprite ' + n); names.add(n); }
assert.deepEqual([...names].sort(), Object.keys(SPRITES).sort(), 'a sprite nobody uses, or a name nobody drew');
const draw = () => {}; for (const [n, [w, h, f]] of Object.entries(SPRITES)) { assert(w > 0 && h > 0, n); f({ px: draw, roof: draw, wall: draw, blob: draw }); }
for (const [lo, la, o, c] of [[100.5, 14.3, 0, 'sea'], [2.3, 48.8, 0, 'west'], [-74, 40.7, 'dutch', 'west'], [-76, 43, 'iroquois', 'america'], [116, 40, 0, 'china'], [139, 35.7, 0, 'japan'], [129.9, 32.8, 0, 'japan'], [127.7, 26.2, 0, 'japan'], [127, 37.6, 0, 'korea'], [129, 35.1, 0, 'korea'], [121.5, 31.2, 0, 'china'], [78, 28, 0, 'india'], [51, 32, 0, 'islam'], [29, 41, 0, 'islam'], [5.6, 6.3, 0, 'africa'], [107, 48, 0, 'steppe'], [37.6, 55.7, 0, 'west']])
  assert.equal(cultureOf(lo, la, o), c, lo + ',' + la);
assert.notEqual(kitOf(1657, 100.5, 14.3).house, kitOf(ERA.modern, 100.5, 14.3).house); assert.notEqual(kitOf(ERA.modern, 100.5, 14.3).house, kitOf(ERA.future, 100.5, 14.3).house);
assert.equal(landmarks('เมืองอื่น').length, 0);
console.log('sprites ok: ' + names.size + ' รูป ' + Object.keys(KITS).length + ' ชุด · อาคารเฉพาะ ' + Object.keys(REALM).length + ' อาณาจักร');
{ const { clothOf, LOOK } = await import('./dress.js'), { looks, ageOf } = await import('./nations.js'), { ASIA_REALMS } = await import('./asia.js'), { ERAS, eraWorld } = await import('./era.js'), W = await import('./world.js');
  assert.equal(LOOK, 2); assert.equal(clothOf('ava', '#6b4f8a').cut, 'b'); assert.equal(clothOf('ayutthaya', '#c9a227').cl, '#34509a'); assert.deepEqual(clothOf('hero', '#c23b3b'), { cut: 's', cl: '#c23b3b', own: 'hero' }); assert.equal(clothOf('dutch', '#d07a2e').cut, 'e'); assert.equal(clothOf('hero', undefined), null); assert.equal(clothOf('ไม่มีจริง', '#d07a2e'), null);
  // ทุกแคว้นในทุกยุคเริ่มเกมมีชุด และทุกชุดมีครบทุกยุค
  const ids = new Set(Object.keys(ASIA_REALMS)); for (const y of [1764, 1657]) for (const id of Object.keys(eraWorld(W.SEED, y).factions)) ids.add(id); ids.delete('neutral'); const bare = [...ids].filter(id => !clothOf(id, '#7a5a9a')); assert.deepEqual(bare, []);
  for (const id of ids) { const D = clothOf(id, '#7a5a9a'); for (const age of [-1, 0, 1, 2, 3]) for (const rank of [0, 1, 2]) assert.ok(looks(D.cut, D.cl, { age, rank, own: id, kind: 'gun' })?.c || age < 0 && 'sb'.includes(D.cut), `${id} ${age}`); }
  assert.deepEqual([2, 5, 7, 9, 10].map(ageOf), [-1, 0, 1, 2, 3]); console.log('ชุดตามชาติ ok ' + ids.size + ' แคว้น'); }
{ // คนบนแผนที่ไม่ซ้ำกัน: 12 คนต่างกันหมด และเมืองทุกแบบรู้ว่าคนแต่งตัวทรงไหน
  const { MEN, wearOf, FOLK_CUTS, holdOf } = await import('./people.js'), { TOWNS } = await import('./folk.js'); assert.equal(new Set(MEN.map(q => JSON.stringify(q))).size, 12);
  const thai = Object.keys(TOWNS).filter(k => !wearOf(k)); assert.deepEqual(thai.sort(), ['ahom', 'khmer', 'lanna', 'lao', 'siam']);
  for (const k of [...Object.keys(TOWNS), 'west', 'america', 'china', 'japan', 'korea', 'india', 'islam', 'steppe', 'africa']) assert.ok(!wearOf(k) || FOLK_CUTS.includes(wearOf(k)), k);
  assert.ok(new Set(MEN.map((_, v) => holdOf(v))).size >= 6); console.log('คนบนแผนที่ ok ' + MEN.length + ' คน ' + FOLK_CUTS.length + ' ทรง'); }

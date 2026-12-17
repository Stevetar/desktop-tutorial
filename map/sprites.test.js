// every kit in every era and every town landmark must name a sprite that exists
import assert from 'node:assert';
import { BUILDINGS } from './sim.js';
import { SPRITES, ERA, kitOf, landmarks } from './sprites.js';
const spots = [[100.5, 14.3], [2, 48], [78, 28], [-75, 40]], names = new Set();
for (const y of [1657, ERA.modern, ERA.future]) for (const [lo, la] of spots) { const k = kitOf(y, lo, la); for (const b of Object.keys(BUILDINGS)) assert(k.b[b], 'no look for ' + b); for (const n of [k.house, k.house2, k.landmark, k.tree, k.raft, ...k.walls, ...Object.values(k.b)]) if (n) { assert(SPRITES[n], 'no sprite ' + n); names.add(n); } }
for (const n of landmarks('กรุงศรีอยุธยา')) { assert(SPRITES[n], 'no sprite ' + n); names.add(n); }
assert.notEqual(kitOf(1657, 100.5, 14.3).house, kitOf(ERA.modern, 100.5, 14.3).house); assert.notEqual(kitOf(ERA.modern, 100.5, 14.3).house, kitOf(ERA.future, 100.5, 14.3).house);
assert.equal(landmarks('เมืองอื่น').length, 0);
console.log('sprites ok: ' + names.size + ' รูปใช้อยู่ จาก ' + Object.keys(SPRITES).length);

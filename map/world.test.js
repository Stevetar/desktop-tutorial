// node map/world.test.js — one self-check for the patch engine + geography
import assert from 'node:assert/strict';
import { SEED, isLand, checkPath, extractPatches, applyPatch, replay } from './world.js';

// seed geography: every real site on land, every fleet path at sea
for (const s of SEED.sites) if (s.pop > 0 && s.id !== 'pak') assert.ok(isLand(s.lon, s.lat), `site ${s.id} should be on land`);
for (const f of SEED.fleets) assert.deepEqual(checkPath(f.path, f.mode === 'patrol'), [], `fleet ${f.id} crosses land`);
assert.ok(checkPath([[100.5, 13.3], [104.5, 13.3]]).length, 'Gulf→Cambodia overland must warn');
assert.ok(checkPath([[99, 4.2], [103.5, 4.5]]).length, 'cutting across the Malay peninsula must warn');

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
console.log('ok');

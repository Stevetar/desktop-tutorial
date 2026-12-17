// Pixel sprites for the near-zoom town scene, drawn by code on a small grid and cached once per name.
// ponytail: ~35 tiny canvases, well under 100 KB of RAM, nothing downloaded. If an art pack arrives, replace a draw fn with drawImage of the pack's tile; kits and landmarks stay as they are.
// To add a unique building: one entry in SPRITES, then name it in a kit (per era) or in LANDMARK (per town).
const P = { wood: '#6b4a2b', plank: '#b98a55', dark: '#3a2a18', thatch: '#a8793a', thatchHi: '#c99a52', tile: '#b2442f', tileHi: '#d2644a', white: '#efe6d0', shade: '#c9bda0', gold: '#e3b93c', goldHi: '#f7dc7a',
  stone: '#9a968c', stoneHi: '#bcb8ac', brick: '#a0522d', brickHi: '#c06a40', leaf: '#2f6a32', leafHi: '#4f9a46', trunk: '#5a3d22', glass: '#6fc3e0', glassHi: '#b8ecff', steel: '#7d8a96', neon: '#5ff0d0',
  pastel: '#e8c9a0', sky: '#a9c8d8', slate: '#55606a', slateHi: '#74808a', mud: '#c9a877', mudHi: '#a88a5a', green: '#2e6b4a', concrete: '#cfcfc8', skin: '#e8c9a0', cloth: '#7a2a2a' };

// name: [width, height, draw(r, t)]; r(colour, x, y, w, h) fills a rect, t(colour, highlight, x, y, w, rows) stacks a gable roof upward from row y
export const SPRITES = {
  // ---- old era, South-East Asia ----
  house: [16, 16, (r, t) => { for (const x of [3, 7, 12]) r(P.wood, x, 12, 1, 4); r(P.wood, 2, 11, 12, 1); r(P.plank, 3, 7, 10, 4); r(P.dark, 7, 8, 2, 3); r(P.dark, 4, 8, 2, 2); t(P.thatch, P.thatchHi, 1, 6, 14, 5); r(P.thatch, 0, 5); r(P.thatch, 15, 5); r(P.thatch, 7, 1, 2, 1); }],
  house2: [16, 16, (r, t) => { for (const x of [2, 6, 10, 13]) r(P.wood, x, 12, 1, 4); r(P.wood, 1, 11, 14, 1); r(P.plank, 2, 7, 12, 4); r(P.dark, 5, 8, 2, 3); r(P.dark, 9, 8, 2, 2); r(P.wood, 13, 12, 2, 1); r(P.wood, 14, 13, 2, 1); t(P.tile, P.tileHi, 0, 6, 16, 5); r(P.gold, 7, 1, 2, 1); }],
  raft: [16, 12, (r, t) => { r(P.wood, 0, 9, 16, 2); r(P.dark, 0, 11, 16, 1); r(P.plank, 3, 5, 10, 4); r(P.dark, 7, 6, 2, 3); t(P.thatch, P.thatchHi, 2, 4, 12, 4); }],
  wat: [20, 20, (r, t) => { r(P.white, 2, 16, 16, 4); r(P.shade, 2, 19, 16, 1); r(P.white, 3, 11, 14, 5); r(P.tile, 9, 13, 2, 5); r(P.dark, 5, 12, 1, 3); r(P.dark, 14, 12, 1, 3); t(P.tile, P.tileHi, 1, 10, 18, 3); r(P.gold, 0, 9); r(P.gold, 19, 9); t(P.green, P.tileHi, 4, 7, 12, 3); t(P.tile, P.tileHi, 7, 4, 6, 2); r(P.gold, 9, 1, 2, 2); }],
  prang: [14, 26, r => { r(P.stone, 1, 22, 12, 4); r(P.stoneHi, 1, 22, 12, 1); [10, 10, 8, 8, 8, 6, 6, 4, 4, 2].forEach((w, i) => { r(P.stone, 7 - w / 2, 20 - i * 2, w, 2); r(P.stoneHi, 7 - w / 2, 20 - i * 2, w, 1); r(P.shade, 7 - w / 2, 20 - i * 2, 1, 2); }); r(P.dark, 6, 19, 2, 3); r(P.gold, 6, 0, 2, 2); }],
  palace: [28, 20, (r, t) => { r(P.white, 1, 12, 26, 8); r(P.shade, 1, 19, 26, 1); r(P.tile, 13, 14, 2, 6); for (const x of [4, 8, 18, 22]) { r(P.gold, x, 13, 2, 1); r(P.dark, x, 14, 2, 3); } t(P.tile, P.tileHi, 0, 11, 28, 3); t(P.green, P.tileHi, 5, 8, 18, 2); t(P.tile, P.tileHi, 8, 6, 12, 3); r(P.gold, 12, 3, 4, 1); r(P.gold, 13, 0, 2, 3); }],
  chedi: [14, 20, r => { r(P.white, 1, 17, 12, 3); r(P.shade, 1, 19, 12, 1); r(P.gold, 3, 13, 8, 4); r(P.gold, 4, 10, 6, 3); r(P.gold, 5, 8, 4, 2); r(P.gold, 6, 2, 2, 6); r(P.goldHi, 3, 13, 2, 4); r(P.goldHi, 4, 10, 1, 3); r(P.goldHi, 6, 2, 1, 6); }],
  palm: [10, 18, r => { r(P.trunk, 4, 6, 2, 12); r(P.leaf, 1, 2, 8, 3); r(P.leaf, 0, 4, 2, 3); r(P.leaf, 8, 4, 2, 3); r(P.leafHi, 3, 1, 4, 2); r(P.leaf, 4, 0, 2, 1); r(P.dark, 4, 5, 2, 1); }],
  tree: [12, 14, r => { r(P.trunk, 5, 9, 2, 5); r(P.leaf, 1, 3, 10, 6); r(P.leaf, 3, 1, 6, 2); r(P.leaf, 2, 9, 3, 1); r(P.leaf, 7, 9, 3, 1); r(P.leafHi, 2, 2, 5, 3); }],
  palisade: [8, 8, r => { for (const x of [0, 2, 4, 6]) { r(P.wood, x, 1, 2, 7); r(P.plank, x, 1, 1, 2); } }],
  wall: [8, 8, r => { r(P.brick, 0, 2, 8, 6); r(P.brickHi, 0, 2, 8, 1); r(P.brick, 0, 0, 2, 2); r(P.brick, 4, 0, 2, 2); r(P.dark, 0, 7, 8, 1); }],
  boat: [12, 5, r => { r(P.wood, 1, 2, 10, 2); r(P.wood, 0, 1, 2, 1); r(P.wood, 10, 1, 2, 1); r(P.dark, 2, 4, 8, 1); r(P.skin, 6, 0); r(P.cloth, 6, 1); }],
  // ---- old era, the West ----
  cottage: [16, 16, (r, t) => { r(P.white, 2, 9, 12, 7); for (const x of [2, 7, 13]) r(P.dark, x, 9, 1, 7); r(P.wood, 9, 12, 2, 4); r(P.glass, 4, 11, 2, 2); r(P.brick, 11, 2, 2, 4); t(P.tile, P.tileHi, 1, 8, 14, 5); }],
  townhouse: [14, 18, (r, t) => { r(P.brick, 2, 6, 10, 12); r(P.brickHi, 2, 6, 1, 12); for (const y of [8, 12]) for (const x of [4, 8]) r(P.glass, x, y, 2, 2); r(P.wood, 6, 15, 2, 3); t(P.slate, P.slateHi, 1, 5, 12, 4); }],
  church: [18, 26, (r, t) => { r(P.stone, 2, 8, 6, 18); r(P.stoneHi, 2, 8, 1, 18); r(P.glass, 4, 11, 2, 4); t(P.slate, P.slateHi, 2, 7, 6, 3); r(P.gold, 4, 0, 2, 5); r(P.gold, 3, 1, 4, 1); r(P.stoneHi, 8, 16, 10, 10); r(P.wood, 12, 21, 2, 5); t(P.slate, P.slateHi, 7, 15, 12, 4); }],
  // ---- old era, everywhere else ----
  hut: [14, 14, (r, t) => { r(P.mud, 3, 8, 8, 6); r(P.mudHi, 3, 13, 8, 1); r(P.dark, 6, 10, 2, 4); t(P.thatch, P.thatchHi, 1, 7, 12, 5); }],
  hut2: [16, 14, r => { r(P.mud, 1, 6, 14, 8); r(P.mudHi, 1, 6, 14, 1); r(P.mudHi, 1, 13, 14, 1); r(P.dark, 7, 9, 2, 5); r(P.dark, 3, 8, 2, 2); r(P.dark, 11, 8, 2, 2); r(P.wood, 0, 5, 16, 1); }],
  hall: [22, 18, (r, t) => { r(P.plank, 2, 9, 18, 9); r(P.shade, 2, 17, 18, 1); r(P.dark, 10, 12, 2, 6); r(P.tile, 4, 10, 1, 8); r(P.tile, 17, 10, 1, 8); t(P.tile, P.tileHi, 0, 8, 22, 5); r(P.gold, 10, 3, 2, 1); }],
  // ---- modern era ----
  shop: [12, 18, r => { r(P.pastel, 1, 4, 10, 14); r(P.shade, 1, 4, 10, 1); r(P.tile, 0, 3, 12, 1); r(P.sky, 3, 6, 2, 3); r(P.sky, 7, 6, 2, 3); r(P.tile, 0, 11, 12, 2); r(P.white, 2, 11, 2, 2); r(P.white, 6, 11, 2, 2); r(P.dark, 4, 14, 4, 4); }],
  flat: [14, 22, r => { r(P.concrete, 1, 2, 12, 20); r(P.shade, 1, 2, 1, 20); for (let y = 4; y < 18; y += 3) for (const x of [3, 6, 9]) r(P.sky, x, y, 2, 2); r(P.dark, 6, 19, 2, 3); r(P.steel, 8, 0, 3, 2); }],
  station: [26, 22, r => { r(P.brickHi, 0, 12, 26, 10); r(P.slate, 0, 10, 26, 2); for (let x = 2; x < 24; x += 5) r(P.dark, x, 16, 3, 6); r(P.brick, 10, 1, 6, 11); r(P.slate, 9, 0, 8, 1); r(P.white, 12, 3, 2, 2); r(P.shade, 0, 21, 26, 1); }],
  // ---- future era ----
  pod: [14, 12, r => { r(P.white, 2, 6, 10, 6); r(P.white, 3, 4, 8, 2); r(P.white, 5, 3, 4, 1); r(P.glass, 4, 6, 6, 3); r(P.glassHi, 4, 6, 2, 1); r(P.neon, 2, 11, 10, 1); }],
  tower: [12, 26, r => { r(P.glass, 2, 2, 8, 24); r(P.glassHi, 2, 2, 2, 24); for (const y of [6, 12, 18]) r(P.steel, 2, y, 8, 1); r(P.neon, 5, 0, 2, 2); r(P.slate, 2, 25, 8, 1); }],
  spire: [20, 32, r => { r(P.white, 2, 28, 16, 4); r(P.steel, 8, 4, 4, 24); r(P.glass, 3, 10, 14, 3); r(P.glassHi, 3, 10, 14, 1); r(P.glass, 5, 18, 10, 3); r(P.glassHi, 5, 18, 10, 1); r(P.neon, 9, 0, 2, 4); r(P.neon, 2, 31, 16, 1); }],
  ftree: [10, 14, r => { r(P.steel, 4, 8, 2, 6); r(P.leafHi, 1, 2, 8, 6); r(P.leaf, 1, 6, 8, 2); r(P.neon, 1, 2, 8, 1); }],
  fwall: [8, 8, r => { r(P.steel, 0, 0, 2, 8); r(P.neon, 2, 3, 6, 1); r(P.neon, 2, 5, 6, 1); }],
  // ---- what the player builds (farm, market, barracks, apothecary, fort), one look per era ----
  paddy: [16, 10, r => { r(P.mudHi, 0, 0, 16, 10); r('#6fa8a0', 1, 1, 14, 8); for (let y = 2; y < 9; y += 2) for (let x = 2; x < 14; x += 2) r(P.leafHi, x, y); }],
  market: [18, 14, r => { for (const x of [1, 7, 13]) { r(P.wood, x, 6, 1, 8); r(P.wood, x + 3, 6, 1, 8); r(P.plank, x, 10, 4, 2); r(x === 7 ? P.gold : P.tile, x - 1, 4, 6, 2); r(P.white, x, 4, 1, 2); r(P.white, x + 3, 4, 1, 2); r(x === 7 ? P.leafHi : P.goldHi, x + 1, 9, 2, 1); } }],
  barracks: [20, 14, (r, t) => { r(P.plank, 1, 8, 15, 6); r(P.dark, 4, 10, 2, 4); r(P.dark, 10, 10, 2, 4); t(P.thatch, P.thatchHi, 0, 7, 17, 4); r(P.wood, 18, 1, 1, 13); r(P.cloth, 15, 1, 3, 3); r(P.steel, 13, 9, 1, 5); r(P.steel, 15, 9, 1, 5); }],
  apoth: [14, 16, (r, t) => { for (const x of [3, 10]) r(P.wood, x, 12, 1, 4); r(P.white, 2, 7, 10, 5); r(P.dark, 6, 9, 2, 3); r(P.green, 3, 8, 2, 2); r(P.green, 9, 8, 2, 2); t(P.green, P.leafHi, 1, 6, 12, 4); r(P.goldHi, 6, 1, 2, 1); }],
  keep: [10, 18, r => { r(P.brick, 1, 4, 8, 14); r(P.brickHi, 1, 4, 2, 14); for (const x of [0, 4, 8]) r(P.brick, x, 2, 2, 2); r(P.brick, 0, 4, 10, 1); r(P.dark, 4, 9, 2, 3); r(P.dark, 4, 15, 2, 3); }],
  store: [16, 14, r => { r(P.pastel, 1, 3, 14, 11); r(P.tile, 0, 2, 16, 2); r(P.sky, 2, 7, 5, 4); r(P.sky, 9, 7, 5, 4); r(P.dark, 7, 9, 2, 5); r(P.white, 4, 2, 8, 2); }],
  base: [20, 14, r => { r('#6b7a4a', 1, 6, 14, 8); r('#84935c', 2, 4, 12, 2); r('#84935c', 4, 3, 8, 1); r(P.dark, 5, 9, 6, 5); r(P.steel, 18, 0, 1, 14); r(P.cloth, 15, 0, 3, 3); }],
  clinic: [16, 16, r => { r(P.white, 1, 4, 14, 12); r(P.shade, 1, 4, 14, 1); r(P.tile, 7, 6, 2, 4); r(P.tile, 6, 7, 4, 2); r(P.sky, 3, 11, 2, 2); r(P.sky, 11, 11, 2, 2); r(P.dark, 7, 12, 2, 4); }],
  dome: [16, 12, r => { r(P.glass, 2, 5, 12, 7); r(P.glass, 4, 3, 8, 2); r(P.glass, 6, 2, 4, 1); r(P.glassHi, 3, 5, 2, 3); r(P.leafHi, 3, 9, 10, 2); r(P.neon, 1, 11, 14, 1); }],
  hub: [16, 16, r => { r(P.white, 2, 8, 12, 8); r(P.glass, 3, 9, 10, 3); r(P.steel, 7, 3, 2, 5); r(P.neon, 4, 2, 8, 1); r(P.neon, 2, 15, 12, 1); r(P.goldHi, 5, 13, 2, 2); r(P.glassHi, 9, 13, 2, 2); }],
  fbase: [18, 14, r => { r(P.slate, 1, 6, 16, 8); r(P.slateHi, 1, 6, 16, 1); r(P.steel, 3, 3, 4, 3); r(P.neon, 8, 4, 6, 1); r(P.dark, 6, 9, 6, 5); r(P.neon, 1, 13, 16, 1); }],
  medbay: [14, 14, r => { r(P.white, 1, 5, 12, 9); r(P.white, 3, 3, 8, 2); r(P.neon, 6, 6, 2, 5); r(P.neon, 4, 8, 6, 1); r(P.glass, 2, 11, 2, 2); r(P.glass, 10, 11, 2, 2); }],
};

// starting values: the year a town's look changes. An object so a test or a later setting can move them
export const ERA = { modern: 1870, future: 2050 };
const WALLS = [null, 'palisade', 'wall', 'wall'];
// b: the sprite for each thing the player builds (keys = sim.js BUILDINGS)
const OLD = { farm: 'paddy', market: 'market', barracks: 'barracks', hospital: 'apoth', fort: 'keep' };
const KITS = {
  sea: { house: 'house', house2: 'house2', raft: 'raft', landmark: 'wat', tree: 'palm', walls: WALLS, b: OLD },
  west: { house: 'cottage', house2: 'townhouse', landmark: 'church', tree: 'tree', walls: WALLS, b: OLD },
  plain: { house: 'hut', house2: 'hut2', landmark: 'hall', tree: 'tree', walls: WALLS, b: OLD },
  modern: { house: 'shop', house2: 'flat', landmark: 'station', tree: 'tree', walls: WALLS, b: { farm: 'paddy', market: 'store', barracks: 'base', hospital: 'clinic', fort: 'keep' } },
  future: { house: 'pod', house2: 'tower', landmark: 'spire', tree: 'ftree', walls: [null, 'fwall', 'fwall', 'fwall'], b: { farm: 'dome', market: 'hub', barracks: 'fbase', hospital: 'medbay', fort: 'spire' } },
};
// ponytail: region by a lon/lat box, not by culture; give a country its own kit here when one is drawn
export const kitOf = (year, lon, lat) => KITS[year >= ERA.future ? 'future' : year >= ERA.modern ? 'modern' : lon > 92 && lon < 110 && lat > -10 && lat < 24 ? 'sea' : lon < 45 && lat > 35 || lon < -30 ? 'west' : 'plain'];
// a town's own buildings stand at its centre in every era (heritage stays when the houses around it change)
const LANDMARK = [['อยุธยา', ['prang', 'palace', 'chedi']], ['ลพบุรี', ['prang']], ['หงสาวดี', ['chedi']], ['อังวะ', ['chedi']], ['เชียงใหม่', ['chedi']], ['หลวงพระบาง', ['chedi']]];
export const landmarks = name => LANDMARK.find(([k]) => String(name).includes(k))?.[1] || [];

const made = {};
export function sprite(name) {
  if (made[name]) return made[name];
  const [w, h, draw] = SPRITES[name], c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
  const r = (col, x, y, rw = 1, rh = 1) => { g.fillStyle = col; g.fillRect(x, y, rw, rh); };
  const t = (col, hi, x, y, rw, rows) => { for (let i = 0; i < rows; i++) { r(col, x + i, y - i, rw - 2 * i, 1); r(hi, x + i, y - i, Math.max(1, (rw - 2 * i) / 3 | 0), 1); } };
  draw(r, t); return made[name] = polish(c, w, h);
}
// The art pass, once per sprite: double the grid, then light every piece from the top-left (lit top edges, dark right and bottom edges, the right side a shade darker),
// add a little grain and a dark outline. One pass for every sprite keeps the whole scene in one style. c.k = 2 tells the renderer the grid was doubled.
export const LOOK = { lit: 1.2, dark: .74, side: .9, grain: .07, line: [38, 28, 22, 215] };
function polish(src, w, h) {
  const a = src.getContext('2d').getImageData(0, 0, w, h).data, W = w * 2 + 2, H = h * 2 + 2, c = document.createElement('canvas'); c.width = W; c.height = H; c.k = 2;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!on(x, y)) continue; const i = (y * w + x) * 4, top = !on(x, y - 1), left = !on(x - 1, y), right = !on(x + 1, y), bot = !on(x, y + 1);
    for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
      let m = x > w * .6 ? LOOK.side : 1; if (top && !sy || left && !sx) m *= LOOK.lit; if (right && sx || bot && sy) m *= LOOK.dark;
      m *= 1 + (((x * 2 + sx) * 73 + (y * 2 + sy) * 151 + (x * 2 + sx) * (y * 2 + sy) * 7) % 11 / 10 - .5) * LOOK.grain;
      const o = ((y * 2 + sy + 1) * W + x * 2 + sx + 1) * 4; for (let k = 0; k < 3; k++) d[o + k] = Math.min(255, a[i + k] * m); d[o + 3] = 255; } }
  const full = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] === 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!full(x, y) && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1))) d.set(LOOK.line, (y * W + x) * 4);
  g.putImageData(img, 0, 0); return c;
}

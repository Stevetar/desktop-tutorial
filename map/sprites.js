// Pixel sprites for the near-zoom town scene, drawn by code on a small grid and cached once per name.
// ponytail: ~35 tiny canvases, well under 100 KB of RAM, nothing downloaded. If an art pack arrives, replace a draw fn with drawImage of the pack's tile; kits and landmarks stay as they are.
// To add a unique building: one entry in SPRITES, then name it in a kit (per era) or in LANDMARK (per town).
const P = { wood: '#6b4a2b', plank: '#b98a55', dark: '#3a2a18', thatch: '#a8793a', thatchHi: '#c99a52', tile: '#b2442f', tileHi: '#d2644a', white: '#efe6d0', shade: '#c9bda0', gold: '#e3b93c', goldHi: '#f7dc7a',
  stone: '#9a968c', stoneHi: '#bcb8ac', brick: '#a0522d', brickHi: '#c06a40', leaf: '#2f6a32', leafHi: '#4f9a46', trunk: '#5a3d22', glass: '#6fc3e0', glassHi: '#b8ecff', steel: '#7d8a96', neon: '#5ff0d0',
  pastel: '#e8c9a0', sky: '#a9c8d8', slate: '#55606a', slateHi: '#74808a', mud: '#c9a877', mudHi: '#a88a5a', green: '#2e6b4a', concrete: '#cfcfc8', skin: '#e8c9a0', cloth: '#7a2a2a' };

// name: [width, height, draw(r, t)]; r(colour, x, y, w, h) fills a rect, t(colour, highlight, x, y, w, rows) stacks a gable roof upward from row y
export const SPRITES = {
  // ---- old era, South-East Asia ----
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
  store: [16, 14, r => { r(P.pastel, 1, 3, 14, 11); r(P.tile, 0, 2, 16, 2); r(P.sky, 2, 7, 5, 4); r(P.sky, 9, 7, 5, 4); r(P.dark, 7, 9, 2, 5); r(P.white, 4, 2, 8, 2); }],
  base: [20, 14, r => { r('#6b7a4a', 1, 6, 14, 8); r('#84935c', 2, 4, 12, 2); r('#84935c', 4, 3, 8, 1); r(P.dark, 5, 9, 6, 5); r(P.steel, 18, 0, 1, 14); r(P.cloth, 15, 0, 3, 3); }],
  clinic: [16, 16, r => { r(P.white, 1, 4, 14, 12); r(P.shade, 1, 4, 14, 1); r(P.tile, 7, 6, 2, 4); r(P.tile, 6, 7, 4, 2); r(P.sky, 3, 11, 2, 2); r(P.sky, 11, 11, 2, 2); r(P.dark, 7, 12, 2, 4); }],
  dome: [16, 12, r => { r(P.glass, 2, 5, 12, 7); r(P.glass, 4, 3, 8, 2); r(P.glass, 6, 2, 4, 1); r(P.glassHi, 3, 5, 2, 3); r(P.leafHi, 3, 9, 10, 2); r(P.neon, 1, 11, 14, 1); }],
  hub: [16, 16, r => { r(P.white, 2, 8, 12, 8); r(P.glass, 3, 9, 10, 3); r(P.steel, 7, 3, 2, 5); r(P.neon, 4, 2, 8, 1); r(P.neon, 2, 15, 12, 1); r(P.goldHi, 5, 13, 2, 2); r(P.glassHi, 9, 13, 2, 2); }],
  fbase: [18, 14, r => { r(P.slate, 1, 6, 16, 8); r(P.slateHi, 1, 6, 16, 1); r(P.steel, 3, 3, 4, 3); r(P.neon, 8, 4, 6, 1); r(P.dark, 6, 9, 6, 5); r(P.neon, 1, 13, 16, 1); }],
  medbay: [14, 14, r => { r(P.white, 1, 5, 12, 9); r(P.white, 3, 3, 8, 2); r(P.neon, 6, 6, 2, 5); r(P.neon, 4, 8, 6, 1); r(P.glass, 2, 11, 2, 2); r(P.glass, 10, 11, 2, 2); }],
};

// ---------- the detailed set (old era, South-East Asia and what the player builds), drawn by hand at twice the grid ----------
// Four shades per material, light from the top-left. H: px(col,x,y,w,h), roof(pal, topL,topR, botL,botR, y0,y1), wall(pal,x,y,w,h,step), blob(pal,cx,cy,rx,ry)
const TH = ['#e6bd6e', '#c8974c', '#a3753a', '#6e4c26'], WD = ['#a87a48', '#84603a', '#5e4228', '#3a2816'], PL = ['#d6ab72', '#b98a55', '#96693e', '#6b4a2b'], TL = ['#ec7c5a', '#c9553a', '#9e3b29', '#6e2619'],
  WH = ['#fbf5e4', '#e6dcc2', '#bfb292', '#8f8468'], GD = ['#fbe68a', '#e3b93c', '#b58a22', '#7a5a12'], GR = ['#58a878', '#33805a', '#215c40', '#143a28'], ST = ['#cfcabd', '#a8a396', '#7e796e', '#55514a'],
  BR = ['#d07a4c', '#a8552f', '#7e3c20', '#552612'], LF = ['#78c058', '#4a9a40', '#2f6e32', '#1c4a24'], WT = ['#a6d8d0', '#78b4ac', '#5a968e', '#3e746e'], DK = '#2a1c10';
const stilts = (px, xs, y, h) => { for (const x of xs) { px(WD[2], x, y, 2, h); px(WD[0], x, y, 1, h); } };
const ladder = (px, x, y, h) => { px(WD[1], x, y, 1, h); px(WD[1], x + 4, y, 1, h); for (let q = y + 2; q < y + h; q += 3) px(WD[0], x + 1, q, 3, 1); };
const ngao = (px, xl, xr, y, c = WD[2]) => { px(c, xl - 1, y - 1, 2, 1); px(c, xl - 2, y - 2); px(c, xr, y - 1, 2, 1); px(c, xr + 2, y - 2); }; // the upturned tips of a Thai roof
const flag = (px, x, y, h) => { px(WD[2], x, y, 1, h); px(TL[1], x + 1, y, 6, 4); px(TL[0], x + 1, y, 6, 1); px(TL[2], x + 5, y + 2, 2, 2); };
const HI = {
  house: [36, 36, ({ px, roof, wall }) => { stilts(px, [6, 13, 22, 29], 25, 11); px(DK, 8, 27, 4, 3); px(WD[1], 4, 24, 28, 2); px(WD[0], 4, 24, 28, 1); wall(PL, 6, 15, 24, 9, 3); px(DK, 9, 18, 4, 4); px(PL[0], 8, 18, 1, 4); px(DK, 17, 17, 5, 7); px(DK, 25, 18, 3, 3);
    ladder(px, 17, 24, 12); roof(TH, 9, 26, 2, 33, 4, 16); ngao(px, 9, 26, 4); px(TH[3], 6, 16, 24, 1); px(BR[1], 31, 31, 3, 4); px(BR[0], 31, 31, 3, 1); }],
  house2: [40, 38, ({ px, roof, wall }) => { stilts(px, [5, 12, 20, 28, 34], 27, 11); px(WD[1], 3, 26, 35, 2); px(WD[0], 3, 26, 35, 1); wall(PL, 5, 16, 30, 10, 4); for (const x of [8, 26]) { px(DK, x, 19, 4, 4); px(GD[1], x - 1, 18, 6, 1); } px(DK, 16, 18, 6, 8); px(GD[1], 15, 17, 8, 1);
    for (let x = 3; x < 38; x += 3) px(WD[0], x, 23, 1, 3); px(WD[0], 3, 23, 35, 1); ladder(px, 30, 26, 12); roof(TL, 10, 29, 2, 37, 9, 17); roof(TL, 14, 25, 9, 30, 3, 9); ngao(px, 14, 25, 3, GD[1]); ngao(px, 10, 29, 9, GD[1]); px(TL[3], 5, 17, 30, 1); }],
  raft: [36, 26, ({ px, roof, wall }) => { for (let x = 0; x < 36; x += 4) { px(WD[1], x, 19, 4, 5); px(WD[0], x, 19, 3, 1); px(WD[3], x + 3, 19, 1, 5); } px(WT[0], 0, 24, 36, 1); px(WT[2], 2, 25, 32, 1); wall(PL, 7, 11, 22, 8, 3); px(DK, 15, 13, 5, 6); px(DK, 10, 13, 3, 3); px(DK, 23, 13, 3, 3);
    roof(TH, 10, 25, 4, 31, 2, 11); ngao(px, 10, 25, 2); px(BR[1], 31, 15, 3, 4); px(BR[0], 31, 15, 3, 1); }],
  wat: [48, 46, ({ px, roof, wall }) => { px(WH[2], 2, 40, 44, 6); px(WH[0], 2, 40, 44, 1); px(WH[1], 4, 37, 40, 3); px(WH[0], 4, 37, 40, 1); for (let q = 0; q < 3; q++) px(ST[1 + q % 2], 20 - q, 40 + q * 2, 8 + q * 2, 2);
    wall(WH, 8, 25, 32, 12, 99); for (const x of [10, 16, 30, 36]) { px(TL[2], x, 28, 3, 6); px(GD[1], x - 1, 27, 5, 1); px(GD[0], x, 26, 3, 1); } px(TL[1], 21, 27, 6, 10); px(GD[1], 20, 26, 8, 1); px(GD[0], 22, 24, 4, 2); for (const x of [8, 39]) px(GD[1], x, 25, 1, 12);
    roof(TL, 12, 35, 3, 44, 18, 26); px(GR[1], 3, 26, 42, 1); px(GR[0], 3, 25, 4, 1); roof(TL, 15, 32, 8, 39, 11, 18); px(GR[1], 8, 18, 32, 1); roof(TL, 18, 29, 13, 34, 5, 11); px(GR[1], 13, 11, 22, 1);
    ngao(px, 18, 29, 5, GD[1]); ngao(px, 15, 32, 11, GD[1]); ngao(px, 12, 35, 18, GD[1]); px(GD[0], 17, 1, 1, 3); px(GD[0], 30, 1, 1, 3); }],
  prang: [30, 56, ({ px, wall }) => { for (let q = 0; q < 3; q++) { px(ST[1], q * 2, 50 - q * 3, 30 - q * 4, 3); px(ST[0], q * 2, 50 - q * 3, 30 - q * 4, 1); px(ST[3], q * 2, 52 - q * 3, 30 - q * 4, 1); } px(ST[2], 0, 53, 30, 3);
    [18, 18, 16, 16, 14, 14, 12, 12, 10, 8, 6, 4].forEach((w, i) => { const x = 15 - w / 2, y = 41 - i * 3; px(ST[1], x, y, w, 3); px(ST[0], x, y, Math.ceil(w / 3), 3); px(ST[2], x + w - Math.ceil(w / 4), y, Math.ceil(w / 4), 3); px(ST[3], x, y + 2, w, 1); px(ST[0], x - 1, y, 1, 1); px(ST[2], x + w, y, 1, 1); });
    px(DK, 13, 37, 4, 7); px(ST[0], 12, 36, 6, 1); px(GD[1], 14, 2, 2, 6); px(GD[0], 14, 2, 1, 6); px(GD[1], 12, 4, 6, 1); px(GD[0], 11, 2, 1, 2); px(GD[0], 18, 2, 1, 2); px(LF[2], 6, 30, 2, 2); px(LF[1], 21, 21, 2, 1); }],
  chedi: [30, 44, ({ px, blob }) => { for (let q = 0; q < 3; q++) { px(WH[1], q * 2, 40 - q * 3, 30 - q * 4, 3); px(WH[0], q * 2, 40 - q * 3, 30 - q * 4, 1); px(WH[2], 22 - q, 41 - q * 3, 8 - q, 2); } px(WH[3], 0, 43, 30, 1);
    px(GD[1], 7, 28, 16, 4); blob(GD, 15, 25, 9, 8); px(GD[2], 7, 31, 16, 1); px(GD[1], 11, 14, 8, 3); px(GD[0], 11, 14, 3, 3); px(GD[2], 11, 16, 8, 1);
    [6, 6, 4, 4, 4, 2, 2, 2].forEach((w, i) => { px(GD[1], 15 - w / 2, 12 - i * 1.5 | 0, w, 2); px(GD[0], 15 - w / 2, 12 - i * 1.5 | 0, 1, 2); }); px(GD[0], 14, 0, 1, 3); px(GD[2], 15, 1, 1, 2); }],
  palace: [64, 46, ({ px, roof, wall }) => { px(WH[2], 0, 40, 64, 6); px(WH[0], 0, 40, 64, 1); for (let q = 0; q < 3; q++) px(ST[1 + q % 2], 27 - q, 40 + q * 2, 10 + q * 2, 2);
    wall(WH, 3, 27, 58, 13, 99); for (let x = 6; x < 58; x += 7) if (x < 24 || x > 36) { px(TL[2], x, 30, 3, 6); px(GD[1], x - 1, 29, 5, 1); px(GD[0], x, 28, 3, 1); } px(TL[1], 28, 29, 8, 11); px(GD[1], 27, 28, 10, 1); px(GD[0], 30, 26, 4, 2);
    roof(TL, 8, 55, 1, 62, 20, 28); px(GR[1], 1, 28, 62, 1); roof(TL, 14, 49, 9, 54, 14, 20); px(GR[1], 9, 20, 46, 1); ngao(px, 8, 55, 20, GD[1]); ngao(px, 14, 49, 14, GD[1]);
    roof(GD, 27, 36, 21, 42, 9, 16); [10, 8, 6, 4, 2].forEach((w, i) => { px(GD[1], 32 - w / 2, 7 - i * 2, w, 2); px(GD[0], 32 - w / 2, 7 - i * 2, 1, 2); px(GD[2], 32 - w / 2, 8 - i * 2, w, 1); }); px(GD[0], 31, 0, 1, 2); }],
  palm: [24, 40, ({ px }) => { for (let y = 12; y < 40; y++) { const x = 11 + Math.round(Math.sin(y / 9) * 1.5); px(y % 4 ? WD[1] : WD[2], x, y, 3, 1); px(WD[0], x, y, 1, 1); }
    for (const [d, lift, len] of [[-1, .9, 11], [1, .9, 11], [-1, .25, 11], [1, .25, 11], [-1, -.35, 9], [1, -.35, 9]]) for (let t = 0; t < len; t++) { const x = 12 + d * t, y = Math.round(11 - lift * t + t * t * .09); px(LF[2], x, y + 1, 1, 2 + (t % 2)); px(lift > .5 ? LF[0] : LF[1], x, y, 1, 2); }
    px(LF[0], 11, 4, 2, 7); px(LF[1], 13, 5, 1, 6); px(WD[2], 10, 11, 2, 2); px(WD[1], 13, 12, 2, 2); }],
  tree: [28, 32, ({ px, blob }) => { px(WD[1], 12, 20, 4, 12); px(WD[0], 12, 20, 1, 12); px(WD[3], 15, 20, 1, 12); px(WD[2], 10, 30, 8, 2); blob(LF, 8, 15, 7, 6); blob(LF, 20, 15, 7, 6); blob(LF, 14, 10, 10, 9); px(LF[0], 10, 5, 3, 1); px(LF[0], 17, 8, 2, 1); px(LF[3], 13, 18, 3, 2); }],
  palisade: [16, 16, ({ px }) => { for (let x = 0; x < 16; x += 4) { px(WD[1], x, 4, 4, 12); px(WD[0], x, 4, 1, 12); px(WD[3], x + 3, 4, 1, 12); px(WD[1], x + 1, 2, 2, 2); px(WD[0], x + 1, 1, 1, 1); } px(WD[2], 0, 9, 16, 1); px(DK, 0, 15, 16, 1); }],
  wall: [16, 18, ({ px }) => { px(BR[1], 0, 6, 16, 12); for (let y = 8; y < 18; y += 3) { px(BR[2], 0, y, 16, 1); for (let x = (y % 2) * 3; x < 16; x += 6) px(BR[2], x, y - 2, 1, 2); } px(BR[0], 0, 6, 16, 1); px(BR[3], 0, 17, 16, 1);
    for (const x of [0, 10]) { px(BR[1], x, 1, 6, 5); px(BR[0], x, 1, 6, 1); px(BR[0], x, 1, 1, 5); px(BR[2], x + 5, 2, 1, 4); } px(WH[1], 0, 5, 16, 1); }],
  keep: [24, 42, ({ px }) => { px(BR[1], 3, 10, 18, 32); for (let y = 12; y < 42; y += 3) { px(BR[2], 3, y, 18, 1); for (let x = 4 + (y % 2) * 3; x < 21; x += 6) px(BR[2], x, y - 2, 1, 2); } px(BR[0], 3, 10, 3, 32); px(BR[2], 17, 10, 4, 32); px(BR[3], 3, 41, 18, 1);
    px(BR[1], 1, 7, 22, 4); px(BR[0], 1, 7, 22, 1); px(BR[3], 1, 10, 22, 1); for (const x of [1, 9, 17]) { px(BR[1], x, 3, 6, 4); px(BR[0], x, 3, 6, 1); px(BR[2], x + 5, 4, 1, 3); } px(DK, 11, 16, 2, 6); px(DK, 9, 33, 6, 9); px(BR[0], 8, 32, 8, 1); px(WD[1], 10, 35, 4, 7); }],
  boat: [28, 14, ({ px }) => { px(WD[1], 3, 8, 22, 3); px(WD[0], 3, 8, 22, 1); px(WD[1], 1, 7, 3, 2); px(WD[1], 24, 7, 3, 2); px(WD[0], 0, 6, 2, 1); px(WD[0], 26, 6, 2, 1); px(WD[3], 5, 11, 18, 1); px(WT[0], 2, 12, 24, 1);
    px(TH[1], 15, 2, 6, 1); px(TH[0], 16, 1, 4, 1); px(TH[0], 17, 0, 2, 1); px('#e8c9a0', 17, 3, 2, 2); px(TL[2], 16, 5, 4, 3); px(WD[0], 22, 4, 1, 8); px(BR[1], 8, 6, 3, 2); px(LF[1], 11, 6, 2, 2); }],
  paddy: [32, 22, ({ px }) => { px(PL[2], 0, 0, 32, 22); px(PL[1], 0, 0, 32, 1); px(PL[3], 0, 21, 32, 1); px(WT[1], 2, 2, 28, 18); px(WT[0], 2, 2, 28, 1); px(PL[2], 15, 2, 1, 18); px(PL[1], 2, 11, 28, 1);
    for (let y = 4; y < 20; y += 3) if (y !== 10) for (let x = 3 + (y % 2); x < 29; x += 3) if (x !== 15) { px(LF[1], x, y, 1, 2); px(LF[0], x, y - 1, 1, 1); } px(WT[0], 6, 7, 3, 1); px(WT[0], 21, 15, 4, 1); }],
  market: [44, 32, ({ px }) => { for (const [x0, a, b] of [[1, TL, WH], [23, GD, WH]]) { for (const x of [x0 + 1, x0 + 17]) { px(WD[2], x, 12, 2, 20); px(WD[0], x, 12, 1, 20); }
      for (let y = 0; y < 8; y++) for (let x = -y / 2 | 0; x < 20 + (y / 2 | 0); x++) px(((x + 20) / 3 | 0) % 2 ? a[y < 2 ? 0 : y > 6 ? 2 : 1] : b[y < 2 ? 0 : y > 6 ? 2 : 1], x0 + x, 5 + y);
      for (let x = x0 - 3; x < x0 + 23; x += 3) px(((x + 20) / 3 | 0) % 2 ? a[2] : b[2], x, 13, 2, 1); px(PL[1], x0, 23, 20, 3); px(PL[0], x0, 23, 20, 1); px(PL[3], x0, 26, 20, 1); px(WD[2], x0 + 2, 27, 2, 5); px(WD[2], x0 + 16, 27, 2, 5);
      [[LF[1], LF[0]], [TL[1], TL[0]], [GD[1], GD[0]], [BR[1], BR[0]]].forEach(([c, h], k) => { px(c, x0 + 2 + k * 4, 20, 3, 3); px(h, x0 + 2 + k * 4, 20, 2, 1); }); }
    px(TH[1], 20, 27, 5, 4); px(TH[0], 20, 27, 5, 1); px(TH[3], 20, 30, 5, 1); }],
  barracks: [48, 34, ({ px, roof, wall }) => { wall(PL, 3, 18, 34, 14, 4); px(PL[3], 3, 31, 34, 1); for (const x of [8, 26]) { px(DK, x, 22, 6, 10); px(WD[1], x - 1, 21, 8, 1); } px(DK, 18, 22, 4, 3);
    roof(TH, 8, 32, 0, 40, 6, 18); ngao(px, 8, 32, 6); px(TH[3], 3, 18, 34, 1); flag(px, 43, 2, 32); for (const x of [38, 40]) { px(WD[0], x, 16, 1, 16); px(ST[0], x, 13, 1, 3); } px(WD[1], 37, 24, 5, 1);
    for (let x = 0; x < 6; x += 2) px(WD[1], x, 26, 1, 8); px(WD[0], 0, 28, 6, 1); }],
  apoth: [32, 36, ({ px, roof, wall, blob }) => { stilts(px, [6, 14, 24], 26, 10); px(WD[1], 4, 25, 24, 2); px(WD[0], 4, 25, 24, 1); wall(WH, 5, 15, 22, 10, 99); px(DK, 13, 17, 5, 8); px(GR[1], 12, 16, 7, 1); for (const x of [7, 21]) { px(GR[2], x, 18, 4, 4); px(GR[0], x, 18, 4, 1); }
    ladder(px, 13, 25, 11); roof(GR, 9, 22, 2, 29, 5, 15); ngao(px, 9, 22, 5, GD[1]); px(GR[3], 5, 15, 22, 1); for (const x of [18, 22, 26]) { px(BR[1], x, 31, 3, 4); px(BR[0], x, 31, 3, 1); px(LF[0], x + 1, 29, 1, 2); } blob(LF, 3, 32, 3, 3); }],
};
Object.entries(HI).forEach(([k, v]) => { SPRITES[k] = [...v, true]; });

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
const hash = (x, y) => { const h = Math.imul(x * 374761393 + y * 668265263, 1274126177) >>> 0; return ((h ^ h >>> 13) >>> 0) % 100 / 100; };
export function sprite(name) {
  if (made[name]) return made[name];
  const [w, h, draw, hi] = SPRITES[name], c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
  const r = (col, x, y, rw = 1, rh = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh)); };
  const t = (col, hi, x, y, rw, rows) => { for (let i = 0; i < rows; i++) { r(col, x + i, y - i, rw - 2 * i, 1); r(hi, x + i, y - i, Math.max(1, (rw - 2 * i) / 3 | 0), 1); } };
  // a roof face from the ridge (y0) down to the eave (y1): lit ridge, courses of thatch or tile every third row, a darker right end and a dark eave
  const roof = (pal, tl, tr, bl, br, y0, y1) => { for (let y = y0; y <= y1; y++) { const k = (y - y0) / (y1 - y0), xl = Math.round(tl + (bl - tl) * k), xr = Math.round(tr + (br - tr) * k), i = y - y0;
    for (let x = xl; x <= xr; x++) r(pal[y === y1 ? 3 : i < 2 ? 0 : x > xr - (xr - xl) * .22 ? 2 : i % 3 === 2 ? 2 : hash(x, y) < .14 ? 0 : 1], x, y); } };
  const wall = (pal, x, y, w2, h2, step) => { r(pal[1], x, y, w2, h2); r(pal[2], x + Math.round(w2 * .78), y, w2 - Math.round(w2 * .78), h2); for (let q = x + step - 1; q < x + w2; q += step) r(pal[2], q, y, 1, h2); r(pal[0], x, y, 1, h2); r(pal[3], x, y + h2 - 1, w2, 1); };
  const blob = (pal, cx, cy, rx, ry) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { if (x * x / (rx * rx) + y * y / (ry * ry) > 1) continue; const v = -(x / rx + y / ry) / 2 + (hash(cx + x, cy + y) - .5) * .3; r(pal[v > .32 ? 0 : v > -.08 ? 1 : v > -.45 ? 2 : 3], cx + x, cy + y); } };
  if (hi) draw({ px: r, roof, wall, blob }); else draw(r, t);
  return made[name] = polish(c, w, h, hi);
}
// The finishing pass, once per sprite. A coarse sprite is doubled and lit from the top-left automatically; a detailed one (hi) is already shaded by hand and only gets grain and the outline.
// Either way c.k = 2: two sprite pixels per grid unit, so both kinds sit at the same size in the scene.
export const LOOK = { lit: 1.2, dark: .74, side: .9, grain: .07, line: [38, 28, 22, 215] };
function polish(src, w, h, hi) {
  const z = hi ? 1 : 2, a = src.getContext('2d').getImageData(0, 0, w, h).data, W = w * z + 2, H = h * z + 2, c = document.createElement('canvas'); c.width = W; c.height = H; c.k = 2;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!on(x, y)) continue; const i = (y * w + x) * 4, top = !on(x, y - 1), left = !on(x - 1, y), right = !on(x + 1, y), bot = !on(x, y + 1);
    for (let sy = 0; sy < z; sy++) for (let sx = 0; sx < z; sx++) {
      let m = 1; if (!hi) { if (x > w * .6) m = LOOK.side; if (top && !sy || left && !sx) m *= LOOK.lit; if (right && sx || bot && sy) m *= LOOK.dark; }
      m *= 1 + (hash(x * z + sx, y * z + sy) - .5) * LOOK.grain;
      const o = ((y * z + sy + 1) * W + x * z + sx + 1) * 4; for (let k = 0; k < 3; k++) d[o + k] = Math.min(255, a[i + k] * m); d[o + 3] = 255; } }
  const full = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] === 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!full(x, y) && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1))) d.set(LOOK.line, (y * W + x) * 4);
  g.putImageData(img, 0, 0); return c;
}

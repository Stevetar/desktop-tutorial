// Pixel sprites for the near-zoom town scene. Every sprite is drawn by code, by hand, on a small grid and cached once per name.
// ponytail: ~75 tiny canvases, a few hundred KB of RAM at most, made only when first seen, nothing downloaded. If an art pack arrives, replace a draw fn with drawImage of the pack's tile; kits and landmarks stay as they are.
// To add a unique building: one entry in SPRITES, then name it in a kit (per era and culture) or in LANDMARK (per town).
// Four shades per material, light from the top-left. H: px(col,x,y,w,h), roof(pal, topL,topR, botL,botR, y0,y1), wall(pal,x,y,w,h,step), blob(pal,cx,cy,rx,ry,half)
const TH = ['#e6bd6e', '#c8974c', '#a3753a', '#6e4c26'], WD = ['#a87a48', '#84603a', '#5e4228', '#3a2816'], PL = ['#d6ab72', '#b98a55', '#96693e', '#6b4a2b'], TL = ['#ec7c5a', '#c9553a', '#9e3b29', '#6e2619'],
  WH = ['#fbf5e4', '#e6dcc2', '#bfb292', '#8f8468'], GD = ['#fbe68a', '#e3b93c', '#b58a22', '#7a5a12'], GR = ['#58a878', '#33805a', '#215c40', '#143a28'], ST = ['#cfcabd', '#a8a396', '#7e796e', '#55514a'],
  BR = ['#d07a4c', '#a8552f', '#7e3c20', '#552612'], LF = ['#78c058', '#4a9a40', '#2f6e32', '#1c4a24'], WT = ['#a6d8d0', '#78b4ac', '#5a968e', '#3e746e'], DK = '#2a1c10';
const stilts = (px, xs, y, h) => { for (const x of xs) { px(WD[2], x, y, 2, h); px(WD[0], x, y, 1, h); } };
const ladder = (px, x, y, h) => { px(WD[1], x, y, 1, h); px(WD[1], x + 4, y, 1, h); for (let q = y + 2; q < y + h; q += 3) px(WD[0], x + 1, q, 3, 1); };
const ngao = (px, xl, xr, y, c = WD[2]) => { px(c, xl - 1, y - 1, 2, 1); px(c, xl - 2, y - 2); px(c, xr, y - 1, 2, 1); px(c, xr + 2, y - 2); }; // the upturned tips of a Thai roof
const flag = (px, x, y, h) => { px(WD[2], x, y, 1, h); px(TL[1], x + 1, y, 6, 4); px(TL[0], x + 1, y, 6, 1); px(TL[2], x + 5, y + 2, 2, 2); };
const SL = ['#9aa6b2', '#6d7984', '#505a64', '#363e46'], MU = ['#ecd0a0', '#c9a877', '#a3845a', '#74603e'], PK = ['#f8e0c6', '#e2bf9c', '#bc9874', '#8a6c4e'], GT = ['#a2aba8', '#767f7c', '#565e5c', '#3a403e'],
  RD = ['#e4563f', '#b8382a', '#8a261c', '#5a1610'], SK = ['#f4e2c0', '#d4b98c', '#a88e64', '#74603e'], CN = ['#f2f2ee', '#d2d2ca', '#a6a69e', '#74746e'], GL = ['#d0f4ff', '#7cc8e4', '#4a98b8', '#2c6884'],
  TQ = ['#96e4dc', '#4fb8b0', '#2f8a86', '#1c5c5a'], MT = ['#bcc8d4', '#8494a2', '#5c6a78', '#3c4652'], OL = ['#9aa870', '#7a8a52', '#5a6a3a', '#3c4826'], NE = '#5ff0d0';
const win = (px, x, y, w = 4, h = 4, c = GL) => { px(DK, x - 1, y - 1, w + 2, h + 2); px(c[2], x, y, w, h); px(c[0], x, y, w, 1); px(c[1], x, y + 1, 1, h - 1); };
const arch = (px, x, y, w, h, c = DK) => { px(c, x, y + 1, w, h - 1); px(c, x + 1, y, w - 2, 1); };
const bricks = (px, pal, x, y, w, h) => { px(pal[1], x, y, w, h); for (let q = y + 2; q < y + h; q += 3) { px(pal[2], x, q, w, 1); for (let p = x + 1 + (q % 2) * 3; p < x + w; p += 6) px(pal[2], p, q - 2, 1, 2); } px(pal[0], x, y, 2, h); px(pal[2], x + w - Math.ceil(w / 5), y, Math.ceil(w / 5), h); px(pal[3], x, y + h - 1, w, 1); };
const tiers = (px, pal, cx, y, ws, th = 3) => ws.forEach((w, i) => { const x = cx - w / 2, q = y - i * th; px(pal[1], x, q, w, th); px(pal[0], x, q, Math.ceil(w / 3), th); px(pal[2], x + w - Math.ceil(w / 4), q, Math.ceil(w / 4), th); px(pal[3], x, q + th - 1, w, 1); });
export const SPRITES = {
  // ---- South-East Asia, and what the player builds ----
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
  // ---- the West: Europe and its colonies ----
  cottage: [36, 34, ({ px, roof, wall }) => { wall(WH, 5, 16, 26, 16, 99); for (const x of [5, 17, 29]) px(WD[2], x, 16, 2, 16); px(WD[2], 5, 23, 26, 1); for (let q = 0; q < 5; q++) { px(WD[2], 8 + q, 17 + q); px(WD[2], 27 - q, 17 + q); } px(WD[1], 20, 24, 6, 8); px(WD[0], 20, 24, 1, 8); px(GD[1], 24, 28); win(px, 9, 25, 5, 4);
    px(BR[1], 25, 1, 4, 8); px(BR[0], 25, 1, 4, 1); px(BR[2], 28, 2, 1, 7); roof(TH, 11, 24, 2, 33, 4, 16); px(TH[3], 5, 16, 26, 1); px(LF[1], 1, 30, 4, 3); px(TL[0], 2, 30); px(GD[0], 3, 31); }],
  townhouse: [30, 46, ({ px, roof }) => { bricks(px, BR, 3, 14, 24, 32); for (const y of [18, 27]) for (const x of [7, 18]) { win(px, x, y, 5, 5); px(WH[0], x - 1, y + 6, 7, 1); } px(WD[2], 12, 36, 6, 10); px(WD[0], 12, 36, 1, 10); px(WH[1], 11, 35, 8, 1); win(px, 6, 37, 4, 5); win(px, 21, 37, 4, 5);
    px(BR[1], 21, 1, 4, 8); px(BR[0], 21, 1, 4, 1); roof(SL, 9, 20, 2, 27, 4, 14); px(SL[3], 3, 14, 24, 1); px(WH[1], 12, 8, 5, 5); win(px, 13, 9, 3, 3); }],
  church: [42, 58, ({ px, roof, wall }) => { wall(ST, 15, 36, 25, 22, 99); for (const x of [19, 26, 33]) { arch(px, x, 41, 4, 9, GL[2]); px(GL[0], x + 1, 42, 1, 3); } roof(SL, 17, 37, 13, 41, 27, 36); wall(ST, 2, 20, 13, 38, 99); arch(px, 6, 26, 5, 8); px(GD[1], 8, 29, 1, 3);
    arch(px, 5, 46, 7, 12, WD[2]); px(WD[0], 8, 47, 1, 11); px(ST[0], 1, 19, 15, 2); px(ST[3], 1, 21, 15, 1); roof(SL, 8, 8, 2, 14, 4, 19); px(GD[1], 8, 0, 1, 5); px(GD[1], 6, 1, 5, 1); px(WH[0], 6, 38, 5, 5); px(DK, 8, 39, 1, 3); px(DK, 7, 40, 3, 1); }],
  // ---- East Asia ----
  cnhouse: [38, 30, ({ px, roof, wall }) => { px(ST[1], 3, 27, 32, 3); px(ST[0], 3, 27, 32, 1); wall(WH, 5, 17, 28, 10, 99); for (const x of [5, 13, 23, 31]) { px(RD[1], x, 17, 2, 10); px(RD[0], x, 17, 1, 10); } px(RD[2], 16, 19, 6, 8); px(GD[1], 18, 23, 2, 1);
    for (const x of [8, 26]) { px(WD[2], x, 20, 4, 4); px(WH[0], x + 1, 21, 1, 2); px(WH[0], x + 3, 21, 1, 2); } roof(GT, 10, 27, 1, 36, 8, 17); ngao(px, 2, 35, 17, GT[2]); px(GT[0], 10, 7, 18, 1); px(GT[3], 9, 6, 2, 2); px(GT[3], 27, 6, 2, 2); }],
  cnshop: [34, 44, ({ px, roof, wall, blob }) => { wall(PL, 4, 30, 26, 14, 99); px(DK, 7, 33, 20, 11); px(PL[1], 7, 39, 20, 2); px(PL[0], 7, 39, 20, 1); px(TL[1], 9, 37, 3, 2); px(LF[1], 14, 37, 3, 2); px(GD[1], 20, 37, 3, 2); roof(GT, 6, 27, 1, 32, 26, 30); ngao(px, 2, 31, 30, GT[2]);
    wall(WD, 6, 17, 22, 9, 4); for (const x of [9, 20]) { px(DK, x, 19, 5, 5); px(WH[0], x + 2, 19, 1, 5); } roof(GT, 10, 23, 2, 31, 7, 17); ngao(px, 3, 30, 17, GT[2]); px(GT[0], 10, 6, 14, 1); blob(RD, 5, 34, 2, 2); blob(RD, 29, 34, 2, 2); px(GD[1], 15, 19, 3, 6); px(RD[1], 16, 20, 1, 4); }],
  pagoda: [36, 62, ({ px, roof, wall }) => { px(ST[1], 3, 56, 30, 6); px(ST[0], 3, 56, 30, 1); px(ST[3], 3, 61, 30, 1); for (let i = 0; i < 5; i++) { const w = 24 - i * 3, x = 18 - w / 2 | 0, y = 50 - i * 9; wall(i % 2 ? WH : RD, x, y, w, 6, 99); px(DK, 17, y + 1, 2, 5); px(GD[1], x + 2, y + 2, 2, 2); px(GD[1], x + w - 4, y + 2, 2, 2);
      roof(GT, x + 2, x + w - 3, x - 4, x + w + 3, y - 3, y); ngao(px, x - 3, x + w + 2, y, GD[1]); } px(GD[1], 17, 1, 2, 10); px(GD[0], 17, 1, 1, 10); px(GD[1], 16, 4, 4, 1); px(GD[1], 16, 7, 4, 1); }],
  pine: [22, 40, ({ px, roof }) => { px(WD[1], 9, 30, 4, 10); px(WD[0], 9, 30, 1, 10); px(WD[3], 12, 30, 1, 10); const P = [LF[1], LF[2], LF[3], LF[3]]; roof(P, 10, 11, 1, 20, 20, 31); roof(P, 10, 11, 3, 18, 11, 22); roof(P, 10, 11, 5, 16, 2, 13); px(LF[0], 9, 4, 2, 2); px(LF[0], 7, 14, 2, 2); px(LF[0], 5, 24, 3, 2); }],
  // ---- India ----
  inhouse: [34, 28, ({ px, wall }) => { wall(PK, 3, 10, 28, 18, 99); px(PK[0], 2, 7, 30, 3); px(PK[2], 2, 9, 30, 1); for (let x = 3; x < 31; x += 4) px(PK[2], x, 7, 1, 2); arch(px, 14, 17, 6, 11, WD[2]); px(WD[0], 16, 18, 1, 10); for (const x of [6, 24]) { px(DK, x, 15, 4, 5); px(TQ[1], x - 1, 15, 1, 5); px(TQ[1], x + 4, 15, 1, 5); }
    px(TL[1], 11, 13, 12, 3); px(TL[0], 11, 13, 12, 1); px(TL[2], 11, 15, 12, 1); px(BR[1], 28, 24, 3, 4); px(BR[0], 28, 24, 3, 1); px(GD[1], 4, 25, 3, 3); }],
  haveli: [40, 42, ({ px, wall, blob }) => { wall(PK, 3, 12, 34, 30, 99); px(PK[0], 2, 10, 36, 2); px(PK[3], 2, 12, 36, 1); for (const x of [7, 14, 23, 30]) { arch(px, x, 16, 4, 6); px(TQ[1], x, 22, 4, 1); } px(WD[1], 2, 25, 36, 2); px(WD[0], 2, 25, 36, 1); for (let x = 3; x < 38; x += 3) px(WD[2], x, 27, 1, 3); px(WD[3], 2, 30, 36, 1);
    arch(px, 16, 32, 8, 10, WD[2]); px(GD[1], 19, 33, 2, 9); for (const x of [7, 30]) arch(px, x, 34, 4, 6); for (const x of [8, 32]) { px(PK[1], x - 3, 6, 1, 4); px(PK[1], x + 3, 6, 1, 4); blob(WH, x, 6, 4, 4, true); px(GD[1], x, 0, 1, 2); } }],
  temple: [38, 58, ({ px, wall }) => { px(ST[1], 0, 52, 38, 6); px(ST[0], 0, 52, 38, 1); px(ST[3], 0, 57, 38, 1); wall(PK, 3, 40, 32, 12, 99); for (const x of [6, 12, 24, 30]) { px(PK[0], x, 41, 2, 11); px(PK[3], x + 2, 41, 1, 11); } arch(px, 16, 43, 6, 9); px(GD[1], 18, 46, 2, 2); px(PK[0], 2, 38, 34, 2); px(PK[3], 2, 40, 34, 1);
    tiers(px, PK, 19, 35, [26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 6]); for (let y = 6; y < 37; y += 1) px(PK[3], 19, y, 1, 1); px(PK[0], 15, 2, 8, 3); px(PK[3], 15, 4, 8, 1); px(GD[1], 18, 0, 2, 2); px(TL[1], 21, 0, 5, 3); px(TL[0], 21, 0, 5, 1); }],
  // ---- the Islamic world ----
  adobe: [34, 26, ({ px, wall }) => { wall(MU, 3, 9, 28, 17, 99); px(MU[0], 2, 6, 30, 3); px(MU[2], 2, 8, 30, 1); px(MU[0], 2, 4, 3, 2); px(MU[0], 29, 4, 3, 2); for (let x = 5; x < 30; x += 5) { px(WD[2], x, 11, 2, 1); px(WD[3], x, 12, 2, 1); } arch(px, 14, 16, 6, 10, TQ[2]); px(TQ[0], 15, 17, 1, 9); px(DK, 7, 15, 3, 3); px(DK, 24, 15, 3, 3);
    px(BR[1], 27, 22, 3, 4); px(BR[0], 27, 22, 3, 1); px(TL[1], 4, 20, 6, 2); px(WH[0], 4, 20, 6, 1); }],
  domehouse: [38, 36, ({ px, wall, blob }) => { wall(WH, 3, 18, 32, 18, 99); px(WH[0], 2, 16, 34, 2); px(WH[3], 2, 18, 34, 1); blob(WH, 16, 16, 9, 10, true); px(GD[1], 16, 4, 1, 3); wall(MU, 29, 4, 6, 13, 2); px(DK, 30, 6, 4, 4); px(MU[0], 28, 3, 8, 1);
    arch(px, 13, 24, 7, 12, TQ[2]); px(TQ[0], 14, 25, 1, 11); px(GD[1], 16, 30); for (const x of [6, 25]) { arch(px, x, 23, 4, 6); px(WD[1], x, 26, 4, 1); px(WD[1], x + 2, 23, 1, 6); } px(LF[1], 0, 32, 3, 4); px(LF[0], 1, 31); }],
  mosque: [50, 58, ({ px, wall, blob }) => { px(ST[1], 0, 54, 38, 4); px(ST[0], 0, 54, 38, 1); wall(WH, 3, 36, 32, 18, 99); px(TQ[1], 3, 36, 32, 2); px(TQ[0], 3, 36, 32, 1); for (const x of [6, 14, 26]) arch(px, x, 42, 5, 12, x === 14 ? WD[2] : DK); arch(px, 13, 40, 9, 14, TQ[2]); arch(px, 15, 43, 5, 11, WD[2]);
    px(WH[1], 9, 32, 20, 4); px(WH[0], 9, 32, 20, 1); blob(TQ, 19, 32, 11, 13, true); px(GD[1], 19, 16, 1, 3); px(GD[0], 18, 12, 3, 1); px(GD[0], 17, 13, 1, 2); px(GD[0], 18, 15, 3, 1); wall(WH, 40, 12, 6, 46, 99); px(WH[1], 38, 22, 10, 3); px(WH[0], 38, 22, 10, 1); px(WH[3], 38, 24, 10, 1); px(DK, 42, 15, 2, 5);
    px(TQ[1], 40, 34, 6, 2); blob(TQ, 43, 12, 4, 6, true); px(GD[1], 43, 2, 1, 4); }],
  // ---- Africa south of the Sahara ----
  roundhut: [30, 32, ({ px, roof, wall }) => { wall(MU, 6, 18, 18, 14, 99); px(MU[2], 6, 18, 2, 14); px(MU[1], 8, 18, 2, 14); arch(px, 12, 22, 6, 10); px(TL[1], 6, 21, 18, 1); px(WH[0], 6, 22, 5, 1); px(WH[0], 19, 22, 5, 1); roof(TH, 14, 15, 2, 27, 3, 19); px(TH[3], 14, 1, 2, 3); px(BR[1], 25, 28, 3, 4); px(BR[0], 25, 28, 3, 1); }],
  mudhouse: [36, 26, ({ px, wall }) => { wall(MU, 3, 8, 30, 18, 99); px(MU[0], 2, 6, 32, 2); px(MU[3], 2, 8, 32, 1); for (let x = 4; x < 32; x += 4) { px(TL[1], x, 11, 2, 2); px(WH[0], x + 2, 11, 2, 2); px(DK, x, 13, 4, 1); } arch(px, 15, 16, 6, 10); px(DK, 7, 17, 3, 3); px(DK, 26, 17, 3, 3); px(WD[2], 5, 5, 1, 3); px(WD[2], 30, 5, 1, 3);
    px(TH[1], 0, 21, 4, 5); px(TH[0], 0, 21, 4, 1); px(TH[3], 0, 25, 4, 1); }],
  sahel: [46, 52, ({ px, wall }) => { wall(MU, 4, 28, 38, 24, 99); for (const [cx, top] of [[10, 12], [23, 4], [36, 12]]) { for (let y = top; y < 30; y++) { const w = 4 + (y - top) / 4 | 0; px(MU[1], cx - w, y, w * 2, 1); px(MU[0], cx - w, y, 2, 1); px(MU[2], cx + w - 2, y, 2, 1); }
      for (let y = top + 5; y < 28; y += 5) { px(WD[2], cx - 8, y, 4, 1); px(WD[2], cx + 4, y, 4, 1); } px(MU[0], cx - 1, top - 3, 2, 3); px(WH[0], cx - 1, top - 4, 2, 1); } for (let x = 6; x < 42; x += 6) { px(WD[2], x, 33, 3, 1); px(WD[2], x, 41, 3, 1); } arch(px, 20, 40, 6, 12); px(MU[3], 4, 51, 38, 1); for (let x = 4; x < 42; x += 4) px(MU[0], x, 26, 2, 2); }],
  acacia: [34, 30, ({ px, blob }) => { px(WD[1], 16, 12, 2, 18); px(WD[0], 16, 12, 1, 18); for (let q = 0; q < 6; q++) { px(WD[1], 15 - q, 13 - q, 2, 1); px(WD[1], 18 + q, 13 - q, 2, 1); } blob(LF, 17, 7, 16, 5); blob(LF, 8, 9, 7, 3); blob(LF, 26, 9, 7, 3); px(LF[0], 12, 3, 5, 1); px(LF[0], 22, 4, 3, 1); }],
  // ---- the first nations of the Americas ----
  tipi: [28, 36, ({ px, roof }) => { roof(SK, 13, 14, 2, 25, 6, 34); px(TL[1], 6, 26, 16, 2); for (let x = 7; x < 22; x += 4) px(DK, x, 26, 2, 2); px(TL[2], 10, 14, 8, 1); roof([DK, DK, DK, DK], 13, 14, 11, 16, 24, 34); for (const [d, x] of [[-1, 12], [1, 15]]) for (let q = 0; q < 6; q++) px(WD[2], x + d * q, 5 - q); px(WD[2], 13, 0, 1, 6); px(SK[3], 2, 35, 24, 1); }],
  longhouse: [46, 26, ({ px, roof, wall }) => { wall(WD, 2, 13, 42, 13, 4); for (let x = 4; x < 44; x += 8) px(WD[0], x, 16, 4, 1); roof(PL, 8, 37, 1, 44, 4, 13); for (let x = 5; x < 42; x += 6) px(PL[3], x, 6, 1, 7); arch(px, 20, 16, 6, 10); px(SK[1], 20, 16, 2, 9); px(DK, 21, 3, 4, 2); px(ST[0], 22, 0, 2, 2); px(ST[1], 24, 1, 2, 1); px(WD[3], 2, 25, 42, 1); }],
  totem: [40, 50, ({ px, roof, wall }) => { wall(WD, 2, 26, 26, 24, 3); roof(WD, 13, 16, 0, 29, 14, 26); px(RD[1], 8, 30, 14, 12); px(WH[0], 10, 32, 4, 4); px(WH[0], 16, 32, 4, 4); px(DK, 11, 33, 2, 2); px(DK, 17, 33, 2, 2); px(DK, 12, 38, 6, 2); arch(px, 12, 42, 6, 8); px(WD[1], 32, 6, 5, 44); px(WD[0], 32, 6, 1, 44);
    for (const [y, c] of [[8, RD[1]], [18, TQ[1]], [28, RD[1]], [38, WH[1]]]) { px(c, 32, y, 5, 6); px(DK, 33, y + 1, 1, 2); px(DK, 35, y + 1, 1, 2); px(WH[0], 33, y + 4, 3, 1); } px(RD[1], 27, 16, 5, 2); px(RD[1], 37, 16, 3, 2); px(DK, 33, 4, 3, 2); }],
  // ---- the steppe and the north ----
  yurt: [32, 26, ({ px, roof, wall }) => { wall(WH, 4, 14, 24, 12, 99); px(TL[1], 4, 17, 24, 2); for (let x = 5; x < 28; x += 3) px(GD[1], x, 17, 1, 2); px(TL[1], 13, 16, 6, 10); px(GD[1], 13, 16, 6, 1); px(GD[1], 15, 20, 2, 2); roof(WH, 13, 18, 3, 28, 5, 14); for (let x = 6; x < 27; x += 5) px(WD[1], x, 13, 1, 2); px(WD[1], 13, 3, 6, 2); px(WD[0], 13, 3, 6, 1); }],
  cabin: [36, 30, ({ px, roof }) => { for (let y = 14; y < 30; y += 3) { px(WD[1], 4, y, 28, 3); px(WD[0], 4, y, 28, 1); px(WD[3], 4, y + 2, 28, 1); px(WD[2], 3, y, 2, 2); px(WD[2], 31, y, 2, 2); } px(WD[3], 17, 20, 6, 10); px(WD[1], 18, 21, 4, 9); win(px, 8, 19, 5, 4); win(px, 26, 19, 4, 4);
    px(ST[1], 25, 1, 4, 8); px(ST[0], 25, 1, 4, 1); roof(SL, 10, 25, 1, 34, 4, 14); px(WH[0], 12, 5, 8, 1); px(WH[0], 6, 10, 6, 1); }],
  woodhall: [46, 42, ({ px, roof, wall }) => { wall(WD, 5, 26, 36, 16, 3); arch(px, 19, 30, 8, 12); px(GD[1], 22, 31, 2, 11); for (const x of [9, 33]) win(px, x, 31, 4, 5, GD); roof(WD, 14, 31, 1, 44, 16, 26); for (let x = 4; x < 42; x += 4) px(WD[3], x, 24, 2, 2); wall(WD, 14, 10, 18, 6, 3); roof(WD, 19, 26, 10, 35, 3, 10);
    ngao(px, 19, 26, 3, GD[1]); ngao(px, 14, 31, 16, GD[1]); px(TL[1], 22, 12, 2, 3); }],
  // ---- modern era ----
  shophouse: [28, 44, ({ px, wall }) => { wall(PK, 2, 6, 24, 38, 99); px(TL[1], 1, 4, 26, 2); px(TL[0], 1, 4, 26, 1); px(TL[3], 1, 6, 26, 1); for (const y of [10, 20]) for (const x of [5, 16]) { win(px, x, y, 6, 6); px(GR[1], x - 2, y, 1, 6); px(GR[1], x + 7, y, 1, 6); } for (let x = 0; x < 28; x += 4) { px(TL[1], x, 29, 2, 3); px(WH[0], x + 2, 29, 2, 3); } px(TL[3], 0, 32, 28, 1);
    px(DK, 4, 34, 20, 10); px(GL[1], 5, 35, 8, 7); px(GL[0], 5, 35, 8, 1); px(WD[1], 16, 35, 6, 9); px(GD[1], 20, 39); px(WH[0], 5, 26, 18, 2); px(RD[1], 7, 26, 3, 2); px(RD[1], 12, 26, 5, 2); }],
  apartment: [34, 56, ({ px, wall }) => { wall(CN, 2, 6, 30, 50, 99); px(CN[0], 1, 4, 32, 2); px(CN[3], 1, 6, 32, 1); for (let y = 10; y < 46; y += 9) { for (const x of [5, 14, 23]) win(px, x, y, 6, 5); px(CN[2], 2, y + 6, 30, 1); px(MT[1], 4, y + 7, 26, 1); } px(MT[2], 13, 47, 8, 9); px(GL[1], 14, 48, 6, 8); px(GL[0], 14, 48, 6, 1);
    px(MT[1], 22, 0, 6, 4); px(MT[0], 22, 0, 6, 1); px(MT[2], 8, 1, 1, 3); px(LF[1], 3, 52, 6, 4); px(LF[0], 4, 51, 3, 1); px(LF[1], 25, 52, 6, 4); }],
  station: [62, 50, ({ px, roof, wall }) => { bricks(px, BR, 2, 28, 58, 22); for (let x = 6; x < 56; x += 10) if (x < 24 || x > 34) { arch(px, x, 34, 6, 10, GL[2]); px(GL[0], x + 1, 35, 1, 8); px(WH[0], x - 1, 44, 8, 1); } arch(px, 27, 36, 8, 14, WD[2]); px(GL[1], 29, 38, 4, 5); roof(SL, 6, 55, 0, 61, 21, 28);
    bricks(px, BR, 24, 6, 14, 22); px(WH[0], 27, 10, 8, 8); px(DK, 28, 11, 6, 6); px(WH[0], 29, 12, 4, 4); px(DK, 31, 12, 1, 3); px(DK, 31, 14, 2, 1); roof(SL, 30, 31, 22, 39, 0, 6); px(GD[1], 30, 0, 2, 1); px(WH[1], 0, 47, 62, 3); px(WH[0], 0, 47, 62, 1); }],
  store: [36, 30, ({ px, wall }) => { wall(PK, 2, 6, 32, 24, 99); px(RD[1], 1, 4, 34, 6); px(RD[0], 1, 4, 34, 1); px(RD[3], 1, 9, 34, 1); px(WH[0], 6, 6, 24, 2); for (let x = 0; x < 36; x += 4) { px(GR[1], x, 12, 2, 3); px(WH[0], x + 2, 12, 2, 3); } px(GR[3], 0, 15, 36, 1); px(DK, 4, 17, 28, 13); px(GL[1], 5, 18, 10, 10); px(GL[0], 5, 18, 10, 1);
    px(GL[1], 21, 18, 10, 10); px(GL[0], 21, 18, 10, 1); px(WD[1], 16, 18, 4, 12); px(TL[1], 7, 24, 3, 3); px(GD[1], 11, 25, 2, 2); px(LF[1], 23, 24, 3, 3); px(TL[1], 27, 25, 2, 2); }],
  base: [46, 30, ({ px, roof, wall }) => { wall(OL, 2, 14, 34, 16, 4); roof(OL, 8, 29, 0, 37, 6, 14); px(DK, 12, 18, 12, 12); px(OL[2], 12, 18, 12, 2); px(MT[1], 13, 22, 10, 1); px(MT[1], 13, 26, 10, 1); win(px, 28, 19, 5, 4); flag(px, 41, 1, 29); for (let x = 37; x < 46; x += 3) { px(MT[2], x, 22, 1, 8); px(MT[1], x, 21, 1, 1); } px(MT[1], 37, 24, 9, 1); px(WH[0], 4, 16, 4, 3); px(RD[1], 5, 17, 2, 1); }],
  clinic: [34, 36, ({ px, wall }) => { wall(CN, 2, 8, 30, 28, 99); px(CN[0], 1, 6, 32, 2); px(CN[3], 1, 8, 32, 1); px(WH[0], 12, 10, 10, 10); px(RD[1], 16, 11, 2, 8); px(RD[1], 13, 14, 8, 2); for (const x of [4, 25]) for (const y of [12, 22]) win(px, x, y, 5, 5); px(MT[2], 12, 24, 10, 12); px(GL[1], 13, 25, 8, 11); px(GL[0], 13, 25, 8, 1); px(MT[2], 17, 25, 1, 11);
    px(GR[1], 10, 22, 14, 2); px(GR[0], 10, 22, 14, 1); }],
  mwall: [16, 18, ({ px }) => { px(CN[1], 0, 6, 16, 12); px(CN[0], 0, 6, 16, 1); px(CN[3], 0, 17, 16, 1); px(CN[2], 7, 7, 1, 10); for (let x = 1; x < 16; x += 3) px(MT[2], x, 1, 1, 5); px(MT[1], 0, 2, 16, 1); px(MT[1], 0, 4, 16, 1); }],
  mkeep: [24, 42, ({ px, wall }) => { wall(CN, 4, 12, 16, 30, 99); px(MT[1], 2, 6, 20, 6); px(MT[0], 2, 6, 20, 1); px(MT[3], 2, 11, 20, 1); px(GL[2], 4, 7, 16, 3); px(GL[0], 4, 7, 16, 1); px(MT[2], 11, 0, 1, 6); px(RD[1], 11, 0, 2, 1); px(DK, 9, 33, 6, 9); px(MT[1], 10, 34, 4, 8); px(OL[1], 4, 20, 16, 3); px(OL[2], 4, 22, 16, 1); }],
  // ---- future era ----
  pod: [30, 26, ({ px, blob }) => { blob(CN, 15, 16, 13, 12, true); px(CN[1], 2, 16, 26, 8); px(CN[0], 2, 16, 2, 8); px(CN[2], 24, 16, 4, 8); px(CN[3], 2, 23, 26, 1); px(GL[2], 7, 10, 16, 7); px(GL[1], 8, 10, 14, 6); px(GL[0], 8, 10, 6, 2); px(MT[2], 12, 17, 6, 7); px(NE, 13, 18, 4, 1); px(NE, 2, 24, 26, 1); px(MT[2], 5, 25, 3, 1); px(MT[2], 22, 25, 3, 1); }],
  ftower: [26, 62, ({ px }) => { px(GL[1], 4, 8, 18, 54); px(GL[0], 4, 8, 5, 54); px(GL[2], 17, 8, 5, 54); for (let y = 12; y < 60; y += 4) px(GL[3], 4, y, 18, 1); for (const y of [20, 36, 52]) { px(MT[1], 2, y, 22, 2); px(MT[0], 2, y, 22, 1); px(LF[1], 3, y - 2, 4, 2); px(LF[0], 19, y - 2, 3, 2); } px(MT[1], 8, 4, 10, 4); px(MT[0], 8, 4, 10, 1);
    px(NE, 12, 0, 2, 4); px(NE, 4, 61, 18, 1); px(DK, 10, 55, 6, 6); px(NE, 12, 56, 2, 5); }],
  spire: [40, 72, ({ px, blob }) => { px(CN[1], 4, 64, 32, 8); px(CN[0], 4, 64, 32, 1); px(NE, 4, 71, 32, 1); px(MT[1], 17, 10, 6, 54); px(MT[0], 17, 10, 2, 54); px(MT[2], 21, 10, 2, 54); for (const [y, r] of [[52, 14], [36, 11], [22, 8]]) { px(GL[1], 20 - r, y, r * 2, 5); px(GL[0], 20 - r, y, r * 2, 1); px(GL[3], 20 - r, y + 4, r * 2, 1); px(GL[0], 20 - r, y, 3, 5); px(NE, 20 - r, y + 5, r * 2, 1); }
    blob(GL, 20, 10, 5, 5); px(NE, 19, 0, 2, 6); px(DK, 17, 66, 6, 6); }],
  ftree: [22, 32, ({ px, blob }) => { px(MT[1], 10, 16, 2, 16); px(MT[0], 10, 16, 1, 16); blob(LF, 11, 10, 10, 9); px(NE, 2, 12, 18, 1); px(NE, 5, 6, 12, 1); px(MT[2], 7, 30, 8, 2); }],
  fwall: [16, 18, ({ px }) => { px(MT[1], 0, 2, 3, 16); px(MT[0], 0, 2, 1, 16); px(MT[3], 0, 17, 16, 1); for (const y of [5, 9, 13]) { px(NE, 3, y, 13, 1); px('#2c8a7a', 3, y + 1, 13, 1); } px(NE, 0, 0, 3, 2); }],
  fkeep: [24, 44, ({ px, blob }) => { px(MT[1], 6, 12, 12, 32); px(MT[0], 6, 12, 3, 32); px(MT[2], 15, 12, 3, 32); blob(GL, 12, 10, 9, 8); px(MT[2], 2, 12, 20, 2); px(NE, 2, 14, 20, 1); for (const y of [20, 28, 36]) px(NE, 8, y, 8, 1); px(NE, 11, 0, 2, 3); px(DK, 9, 38, 6, 6); }],
  fdome: [34, 26, ({ px, blob }) => { px(MT[1], 0, 20, 34, 6); px(MT[0], 0, 20, 34, 1); px(NE, 0, 25, 34, 1); blob(GL, 17, 20, 15, 17, true); for (let x = 6; x < 30; x += 4) { px(LF[1], x, 15, 2, 5); px(LF[0], x, 14, 2, 1); } px(GL[0], 8, 8, 5, 2); px(MT[2], 16, 3, 1, 17); px(MT[2], 2, 12, 30, 1); }],
  hub: [36, 36, ({ px, blob }) => { px(CN[1], 3, 16, 30, 20); px(CN[0], 3, 16, 3, 20); px(CN[2], 28, 16, 5, 20); px(CN[3], 3, 35, 30, 1); blob(CN, 18, 16, 15, 8, true); px(GL[1], 6, 20, 24, 8); px(GL[0], 6, 20, 24, 1); px(DK, 14, 28, 8, 8); px(NE, 15, 29, 6, 1);
    for (const [x, c] of [[8, GD[1]], [13, TL[1]], [20, NE], [25, LF[0]]]) px(c, x, 23, 3, 3); px(MT[1], 17, 2, 2, 8); px(NE, 12, 4, 12, 1); px(NE, 3, 34, 30, 1); }],
  fbase: [42, 30, ({ px, wall }) => { wall(MT, 2, 12, 38, 18, 6); px(MT[0], 1, 10, 40, 2); px(MT[3], 1, 12, 40, 1); px(DK, 14, 17, 14, 13); px(NE, 14, 17, 14, 1); px(MT[2], 15, 21, 12, 1); px(MT[2], 15, 25, 12, 1); px(MT[1], 5, 3, 8, 7); px(MT[0], 5, 3, 8, 1); px(MT[2], 11, 0, 8, 2); px(NE, 30, 15, 6, 2); px(RD[1], 4, 15, 4, 2); px(NE, 2, 29, 38, 1); }],
  medbay: [32, 30, ({ px, blob }) => { px(CN[1], 2, 10, 28, 20); px(CN[0], 2, 10, 3, 20); px(CN[2], 25, 10, 5, 20); blob(CN, 16, 10, 14, 8, true); px(NE, 14, 6, 4, 12); px(NE, 10, 10, 12, 4); px(GL[1], 5, 20, 6, 6); px(GL[0], 5, 20, 6, 1); px(GL[1], 21, 20, 6, 6); px(GL[0], 21, 20, 6, 1); px(DK, 13, 21, 6, 9); px(NE, 2, 29, 28, 1); }],
};

// starting values: the year a town's look changes. An object so a test or a later setting can move them
export const ERA = { modern: 1870, future: 2050 };
const WALLS = [null, 'palisade', 'wall', 'wall'];
// b: the sprite for each thing the player builds (keys = sim.js BUILDINGS). ponytail: every old-era culture shares one set; give a kit its own `b` when one is drawn
const OLD = { farm: 'paddy', market: 'market', barracks: 'barracks', hospital: 'apoth', fort: 'keep' };
const kit = (house, house2, landmark, tree, walls = WALLS, b = OLD) => ({ house, house2, landmark, tree, walls, b });
export const KITS = {
  sea: { ...kit('house', 'house2', 'wat', 'palm'), raft: 'raft' }, west: kit('cottage', 'townhouse', 'church', 'tree'), china: kit('cnhouse', 'cnshop', 'pagoda', 'pine'), india: kit('inhouse', 'haveli', 'temple', 'palm'),
  islam: kit('adobe', 'domehouse', 'mosque', 'palm'), africa: kit('roundhut', 'mudhouse', 'sahel', 'acacia'), america: kit('tipi', 'longhouse', 'totem', 'pine'), steppe: kit('yurt', 'cabin', 'woodhall', 'pine'),
  modern: kit('shophouse', 'apartment', 'station', 'tree', [null, 'mwall', 'mwall', 'mwall'], { farm: 'paddy', market: 'store', barracks: 'base', hospital: 'clinic', fort: 'mkeep' }),
  future: kit('pod', 'ftower', 'spire', 'ftree', [null, 'fwall', 'fwall', 'fwall'], { farm: 'fdome', market: 'hub', barracks: 'fbase', hospital: 'medbay', fort: 'fkeep' }),
};
const NATIVE = ['iroquois', 'cherokee', 'comanche', 'sioux', 'mapuche', 'maya'];
// ponytail: culture by a lon/lat box (and the owner for the first nations), not by a culture field on the country; refine the boxes or pass more owners here when a region looks wrong
export const cultureOf = (lon, lat, owner) => NATIVE.includes(owner) ? 'america' : lon < -30 ? 'west' : lon < 26 && lat > 35.5 || lon < 60 && lat > 42 ? 'west'
  : lon > 92 && lon < 135 && lat > -11 && lat < 24 ? 'sea' : lon > 98 && lat >= 20 && lat < 44 ? 'china' : lon > 66 && lon <= 98 && lat > 5 && lat < 35 ? 'india'
  : lon < 76 && lat > 12 && lat <= 43 ? 'islam' : lon < 52 && lat <= 12 ? 'africa' : lat > 35 ? 'steppe' : 'sea';
export const kitOf = (year, lon, lat, owner) => KITS[year >= ERA.future ? 'future' : year >= ERA.modern ? 'modern' : cultureOf(lon, lat, owner)];
// a town's own buildings stand at its centre in every era (heritage stays when the houses around it change)
const LANDMARK = [['อยุธยา', ['prang', 'palace', 'chedi']], ['ลพบุรี', ['prang']], ['หงสาวดี', ['chedi']], ['อังวะ', ['chedi']], ['เชียงใหม่', ['chedi']], ['หลวงพระบาง', ['chedi']]];
export const landmarks = name => LANDMARK.find(([k]) => String(name).includes(k))?.[1] || [];

const made = {};
const hash = (x, y) => { const h = Math.imul(x * 374761393 + y * 668265263, 1274126177) >>> 0; return ((h ^ h >>> 13) >>> 0) % 100 / 100; };
export const LOOK = { grain: .07, line: [38, 28, 22, 215] };
export function sprite(name) {
  if (made[name]) return made[name];
  const [w, h, draw] = SPRITES[name], W = w + 2, H = h + 2, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; c.k = 2; // k: sprite pixels per grid unit
  const img = g.createImageData(W, H), d = img.data, hex = {};
  const px = (col, x, y, rw = 1, rh = 1) => { const v = hex[col] ??= [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)); x = Math.round(x); y = Math.round(y); rw = Math.round(rw); rh = Math.round(rh);
    for (let q = Math.max(0, y); q < Math.min(h, y + rh); q++) for (let p = Math.max(0, x); p < Math.min(w, x + rw); p++) { const o = ((q + 1) * W + p + 1) * 4, m = 1 + (hash(p, q) - .5) * LOOK.grain; d[o] = Math.min(255, v[0] * m); d[o + 1] = Math.min(255, v[1] * m); d[o + 2] = Math.min(255, v[2] * m); d[o + 3] = 255; } };
  // a roof face from the ridge (y0) down to the eave (y1): lit ridge, courses of thatch or tile every third row, a darker right end and a dark eave
  const roof = (pal, tl, tr, bl, br, y0, y1) => { for (let y = y0; y <= y1; y++) { const k = (y - y0) / (y1 - y0), xl = Math.round(tl + (bl - tl) * k), xr = Math.round(tr + (br - tr) * k), i = y - y0;
    for (let x = xl; x <= xr; x++) px(pal[y === y1 ? 3 : i < 2 ? 0 : x > xr - (xr - xl) * .22 ? 2 : i % 3 === 2 ? 2 : hash(x, y) < .14 ? 0 : 1], x, y); } };
  const wall = (pal, x, y, w2, h2, step) => { px(pal[1], x, y, w2, h2); px(pal[2], x + Math.round(w2 * .78), y, w2 - Math.round(w2 * .78), h2); for (let q = x + step - 1; q < x + w2; q += step) px(pal[2], q, y, 1, h2); px(pal[0], x, y, 1, h2); px(pal[3], x, y + h2 - 1, w2, 1); };
  const blob = (pal, cx, cy, rx, ry, half) => { for (let y = -ry; y <= (half ? 0 : ry); y++) for (let x = -rx; x <= rx; x++) { if (x * x / (rx * rx) + y * y / (ry * ry) > 1) continue; const v = -(x / rx + y / ry) / 2 + (hash(cx + x, cy + y) - .5) * .3; px(pal[v > .32 ? 0 : v > -.08 ? 1 : v > -.45 ? 2 : 3], cx + x, cy + y); } };
  draw({ px, roof, wall, blob });
  const full = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] === 255; // the dark outline around the whole piece
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!full(x, y) && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1))) d.set(LOOK.line, (y * W + x) * 4);
  g.putImageData(img, 0, 0); return made[name] = c;
}

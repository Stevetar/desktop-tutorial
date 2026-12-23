// node build-elev.mjs scores.bin ne_10m_rivers_lake_centerlines.json > elev.js
// scores.bin: two float32 grids of 900 × 660 cells of 0.1° (lon 60..150, lat 54..-12, north first), ruggedness then mean height in metres, reduced from the
// Terrain Tiles data set on AWS (SRTM, GMTED2010, ETOPO1; zoom 6): ruggedness = local relief (p90-p10 in the cell and its neighbours) + how far the cell stands above the land around it.
// Rivers: Natural Earth 1:10m (public domain). Passes: named ones below, then the cheapest crossing wherever two neighbouring towns would have to walk a very long way round.
import { readFileSync } from 'node:fs';
import { SEED, LAND } from './world.js';
import { eraWorld } from './era.js';
import { landRaster, buildGeo } from './sim.js';
const W = 900, H = 660, LON = 60, LAT = 54, f = new Float32Array(new Uint8Array(readFileSync(process.argv[2])).buffer), S = f.subarray(0, W * H), M = f.subarray(W * H);
const L = Uint8Array.from(S, s => Math.min(11, Math.floor(s / 90))), WALL = 6, CL = Uint8Array.from(M, m => m > 5000 ? 4 : m > 3500 ? 3 : m > 1800 ? 2 : m > 700 ? 1 : 0);
const at = (lon, lat) => Math.floor((LAT - lat) * 10) * W + Math.floor((lon - LON) * 10);
const PASSES = [[98.4, 15.3], [98.9, 16.75], [99.35, 11.75], [98.95, 14.05], [101.3, 14.65], [103.8, 14.42], [106.6, 16.62], [105.75, 17.68], [105.2, 18.4], [108.12, 16.2], [94.3, 20.0], [94.6, 18.75], [71.1, 34.1], [88.85, 27.35], [76.75, 10.75], [73.4, 18.75], [114.3, 25.35], [115.8, 40.4], [107.3, 33.2], [100.1, 18.35], [99.95, 19.6], [101.1, 16.6], [103.9, 22.4]];
for (const p of PASSES) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const i = at(...p) + y * W + x; if (L[i] >= WALL) L[i] = WALL - 1; }
// Dijkstra on the grid: a wall cell costs as much as walking 12 open ones round it
let cut = 0, pairs = 0;
for (const era of [1657, 1764]) { const geo = buildGeo(eraWorld(SEED, era).sites, landRaster(LAND)), inG = s => s.lon > LON + 1 && s.lon < 149 && s.lat > -11 && s.lat < 53;
  geo.seats.forEach((a, i) => { for (const [j] of geo.adj[i]) { const b = geo.seats[j]; if (j < i || !inG(a) || !inG(b)) continue; pairs++;
    const x0 = Math.max(0, Math.floor((Math.min(a.lon, b.lon) - 2 - LON) * 10)), x1 = Math.min(W - 1, Math.floor((Math.max(a.lon, b.lon) + 2 - LON) * 10)), y0 = Math.max(0, Math.floor((LAT - Math.max(a.lat, b.lat) - 2) * 10)), y1 = Math.min(H - 1, Math.floor((LAT - Math.min(a.lat, b.lat) + 2) * 10)), w = x1 - x0 + 1, h = y1 - y0 + 1;
    const open = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) open[y * w + x] = geo.provAt(LON + (x0 + x + .5) / 10, LAT - (y0 + y + .5) / 10) >= 0 ? 1 : 0;
    const near = s => { const cx = Math.floor((s.lon - LON) * 10) - x0, cy = Math.floor((LAT - s.lat) * 10) - y0; let best = -1, bd = 99; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const X = cx + x, Y = cy + y; if (X >= 0 && Y >= 0 && X < w && Y < h && open[Y * w + X] && x * x + y * y < bd) { bd = x * x + y * y; best = Y * w + X; } } return best; }, s = near(a), t = near(b); if (s < 0 || t < 0) continue;
    const G = k => (y0 + (k / w | 0)) * W + x0 + k % w, cost = k => L[G(k)] >= WALL ? 12 : 1 + L[G(k)] * .1, g = new Float64Array(w * h).fill(Infinity), prev = new Int32Array(w * h).fill(-1), B = [[s]]; g[s] = 0; // buckets of cost ×2
    for (let q = 0; q < B.length; q++) for (const u of B[q] || []) { if (Math.floor(g[u] * 2) !== q) continue; const ux = u % w, uy = u / w | 0; for (const [dx, dy, dl] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]) { const X = ux + dx, Y = uy + dy, v = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || !open[v]) continue; const d = g[u] + dl * cost(v); if (d < g[v]) { g[v] = d; prev[v] = u; (B[Math.floor(d * 2)] ??= []).push(v); } } }
    if (g[t] === Infinity) continue; for (let v = t; v >= 0; v = prev[v]) if (L[G(v)] >= WALL) { L[G(v)] = WALL - 1; cut++; } } });
}
// a town never stands on a wall
for (const era of [1657, 1764]) for (const s of eraWorld(SEED, era).sites) if (s.lon > LON + .1 && s.lon < 149.8 && s.lat > -11.8 && s.lat < 53.8) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const i = at(s.lon, s.lat) + y * W + x; if (L[i] >= WALL) { L[i] = WALL - 1; } }
let out = '', n = 0; for (let i = 0; i < W * H;) { const c = L[i] + CL[i] * 12; let k = 1; while (i + k < W * H && L[i + k] + CL[i + k] * 12 === c) k++; i += k; out += String.fromCharCode(48 + c); for (let r = k - 1; r > 0; r = Math.floor(r / 18)) out += String.fromCharCode(108 + r % 18); n++; }
const rdp = (p, tol) => { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-9; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = l < 1e-6 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs(dy * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / l; if (d > m) { m = d; k = i; } } return m > tol ? [...rdp(p.slice(0, k + 1), tol).slice(0, -1), ...rdp(p.slice(k), tol)] : [a, b]; };
const big = [], small = []; for (const x of JSON.parse(readFileSync(process.argv[3], 'utf8')).features) { if (!x.geometry || !/River/.test(x.properties.featurecla)) continue; const g = x.geometry;
  for (const l of g.type === 'MultiLineString' ? g.coordinates : [g.coordinates]) { const p = l.filter(q => q[0] > 62 && q[0] < 150 && q[1] > -12 && q[1] < 54); if (p.length > 1) (x.properties.scalerank <= 6 ? big : small).push(rdp(p.map(q => [+q[0].toFixed(2), +q[1].toFixed(2)]), .02)); } }
console.error({ pairs, cut, walls: L.filter(x => x >= WALL).length, land: M.filter(x => x > 1).length, runs: n, rle: out.length, big: big.length, small: small.length, pts: [...big, ...small].flat().length });
console.log('// generated by build-elev.mjs: ruggedness and height of Asia (Terrain Tiles on AWS: SRTM, GMTED2010, ETOPO1) and its rivers (Natural Earth 1:10m, public domain)');
console.log(`export const GRID = { lon0: ${LON}, lat1: ${LAT}, res: .1, cols: ${W}, rows: ${H}, wall: ${WALL} };\nexport const RLE = ${JSON.stringify(out)};`);
console.log(`export const RIVERS_BIG = ${JSON.stringify(big)};\nexport const RIVERS_SMALL = ${JSON.stringify(small)};`);

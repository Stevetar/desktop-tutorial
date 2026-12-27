# python3 build-rivers.py riv.pkl elev.js > elev.new.js   แม่น้ำสายหลักของไทยจากเส้นจริง แทนของ Natural Earth ที่ขาดและคลาดเคลื่อน
# elev.js ต้องเป็นไฟล์ที่เพิ่งสร้างจาก build-elev.mjs (รันซ้ำบนไฟล์เดิมจะได้แม่น้ำซ้อน)
# riv.pkl = [(class, name, names, shapely geometry)] ของ Overture Maps base/water (ข้อมูล © OpenStreetMap contributors, ODbL) ในกรอบ 97-106E 5-21N
import sys, json, pickle, heapq, math, collections, subprocess
from shapely.geometry import LineString
osm = pickle.load(open(sys.argv[1], 'rb')); src = open(sys.argv[2]).read().rstrip().split('\n')
def read(tag): i = next(i for i, l in enumerate(src) if l.startswith(f'export const {tag} =')); return i, json.loads(src[i].split('=', 1)[1].strip().rstrip(';'))
def course(names, a, b):  # ทางน้ำจาก a ถึง b; ช่วงที่เส้นขาด (อ่างเก็บน้ำ) ข้ามด้วยเส้นตรง คิดระยะ 6 เท่า
    adj = collections.defaultdict(dict); ends = []
    for _, n, _, g in osm:
        if n not in ['แม่น้ำ' + x for x in names] or 'Line' not in g.geom_type: continue
        for l in getattr(g, 'geoms', [g]):
            P = [(round(x, 5), round(y, 5)) for x, y in l.coords]; ends += [P[0], P[-1]]
            for p, q in zip(P, P[1:]): adj[p][q] = adj[q][p] = math.dist(p, q)
    for i, p in enumerate(ends):
        for q in ends[:i]:
            d = math.dist(p, q)
            if 0 < d < .75: adj[p].setdefault(q, d * 6); adj[q].setdefault(p, d * 6)
    s, t = [min(adj, key=lambda p: math.dist(p, z)) for z in (a, b)]; D = {s: 0}; prev = {}; h = [(0, s)]
    while h:
        d, p = heapq.heappop(h)
        if p == t: break
        if d > D[p]: continue
        for q, w in adj[p].items():
            if d + w < D.get(q, 1e9): D[q] = d + w; prev[q] = p; heapq.heappush(h, (d + w, q))
    P = [t]
    while P[-1] != s: P.append(prev[P[-1]])
    return P[::-1]
# ชื่อ, ต้น, ปลาย, แม่น้ำที่ไหลลง (None = ทะเล)
LIST = [('เจ้าพระยา', (100.14, 15.7), (100.59, 13.54), None), ('ท่าจีน', (100.08, 15.23), (100.28, 13.51), None), ('น่าน', (101.17, 19.32), (100.14, 15.7), 'เจ้าพระยา'), ('ปิง', (98.89, 19.71), (100.14, 15.7), 'เจ้าพระยา'),
  ('ยม', (100.28, 19.16), (100.26, 15.87), 'น่าน'), ('วัง', (99.62, 19.4), (99.06, 17.12), 'ปิง'), ('ป่าสัก', (101.27, 17.23), (100.58, 14.34), 'เจ้าพระยา'), ('ลพบุรี', (100.41, 14.88), (100.58, 14.36), 'ป่าสัก'),
  ('แควใหญ่+แม่กลอง', (99.13, 14.41), (100.01, 13.35), None), ('แควน้อย', (98.6, 14.79), (99.53, 14.02), 'แควใหญ่+แม่กลอง'), ('ปราจีนบุรี+บางปะกง', (101.71, 13.99), (100.97, 13.47), None), ('เพชรบุรี', (99.31, 12.76), (99.99, 13.22), None),
  ('ตาปี', (99.72, 8.53), (99.31, 9.23), None), ('ปัตตานี', (101.13, 5.75), (101.24, 6.9), None), ('จันทบุรี', (102.16, 12.98), (102.06, 12.48), None), ('ตรัง', (99.62, 8.01), (99.5, 7.31), None),
  ('มูล', (102.12, 14.45), (105.51, 15.32), 'MEKONG'), ('ชี', (101.5, 16.29), (104.71, 15.18), 'มูล'), ('สงคราม', (103.41, 17.66), (104.47, 17.65), 'MEKONG'), ('เลย', (101.5, 17.27), (101.6, 17.86), 'MEKONG'), ('กก', (99.35, 20.1), (100.14, 20.25), 'MEKONG'), ('อิง', (99.97, 19.21), (100.45, 20.21), 'MEKONG')]
bi, big = read('RIVERS_BIG'); si, small = read('RIVERS_SMALL')
# ของเดิมที่ถูกแทน: จำด้วยจุดเริ่ม
OLD = {(98.89, 16.18), (99.15, 14.41), (101.18, 19.33), (100.55, 17.78), (98.86, 19.78), (98.96, 17.24), (100.14, 15.71), (100.08, 15.24), (102, 14.28), (101.41, 16.37)}
n0 = len(small); small = [r for r in small if tuple(r[0]) not in OLD]; assert n0 - len(small) in (0, len(OLD)), n0 - len(small)
def near(p, R): return min(((math.dist(p, q), i, q) for i, r in enumerate(R) for a, b in zip(r, r[1:]) for k in range(21) for q in [(a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20)]), key=lambda v: v[0])
done = {}
for name, a, b, into in LIST:
    P = [list(map(lambda v: round(v, 3), p)) for p in LineString(course(name.split('+'), a, b)).simplify(.006).coords]
    if into:
        d, _, q = near(P[-1], big if into == 'MEKONG' else [done[into]]); print(name, 'joins', into, round(d, 3), file=sys.stderr); assert d < .12, name
        P.append([round(v, 3) for v in q])
    if name == 'ท่าจีน': P.insert(0, [round(v, 3) for v in near(P[0], [done['เจ้าพระยา']])[2]])
    if name == 'แควใหญ่+แม่กลอง': P = [[98.89, 16.18], [98.8, 15.9], [98.93, 15.6], [98.93, 15.3], [99.04, 15.04], [99.1, 14.7]] + P  # เหนือเขื่อน
    done[name] = P
big.append(done.pop('เจ้าพระยา'))  # ผู้ใช้เลือก (27 ธ.ค.): เจ้าพระยาเป็นแม่น้ำใหญ่ ทัพต้องลงเรือข้าม
small += list(done.values()) + [[[103.69, 13.22], [104.23, 12.71], [104.61, 12.38]], [[104.13, 12.7], [104.23, 12.71]], [[102.78, 18.71], [102.57, 18.55]]]  # โตนเลสาบ และอ่างน้ำงึม
json.dump({'big': big, 'small': small}, open('/tmp/rv.json', 'w'))
# ปากแม่น้ำทุกสายต้องถึงทะเล: หาทะเลที่ลึกพอด้วยแนวชายฝั่งของเกม
JS = """import {isLand} from '%s/world.js'; import fs from 'node:fs'; const D=JSON.parse(fs.readFileSync('/tmp/rv.json')),A=[...D.big,...D.small]; let n=0;
const seg=(p,r)=>{let m=9;for(let i=0;i+1<r.length;i++){const [a,b]=[r[i],r[i+1]],x=b[0]-a[0],y=b[1]-a[1],u=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));m=Math.min(m,Math.hypot(p[0]-a[0]-x*u,p[1]-a[1]-y*u))}return m};
const deep=(x,y)=>!isLand(x,y)&&[0,1,2,3,4,5,6,7].every(k=>!isLand(x+Math.cos(k*Math.PI/4)*.05,y+Math.sin(k*Math.PI/4)*.05));
for(const r of A)for(const end of [0,1]){const p=end?r.at(-1):r[0],q=end?r.at(-2):r[1];if(!q||A.some(o=>o!==r&&seg(p,o)<.02)||deep(...p))continue;let hit;const h=Math.atan2(p[1]-q[1],p[0]-q[0]);
 let near=9;for(let d=0;d<.22&&near>8;d+=.01)for(let k=0;k<32;k++)if(!isLand(p[0]+Math.cos(k/16*Math.PI)*d,p[1]+Math.sin(k/16*Math.PI)*d)){near=d;break}if(near>8)continue;
 for(let d=.01;d<.95&&!hit;d+=.01){let best=9;for(let k=0;k<32;k++){const a=k/16*Math.PI,x=p[0]+Math.cos(a)*d,y=p[1]+Math.sin(a)*d,t=Math.abs(Math.atan2(Math.sin(a-h),Math.cos(a-h)));if(t<best&&t<2.2&&deep(x,y)){best=t;hit=[+x.toFixed(3),+y.toFixed(3)]}}}
 if(hit){n++;console.error('mouth',p.join(),'->',hit.join());end?r.push(hit):r.unshift(hit)}else console.error('NO SEA',p.join())}
fs.writeFileSync('/tmp/rv.json',JSON.stringify(D));console.error(n,'mouths')""" % __import__('os').path.dirname(__import__('os').path.abspath(sys.argv[2]))
open('/tmp/rv.mjs', 'w').write(JS); subprocess.run(['node', '/tmp/rv.mjs'], check=True); D = json.load(open('/tmp/rv.json'))
src[0] = "// generated by build-elev.mjs: ruggedness and height of Asia (Terrain Tiles on AWS: SRTM, GMTED2010, ETOPO1) and its rivers (Natural Earth 1:10m, public domain). Thailand's rivers and every river mouth: build-rivers.py (Overture Maps, © OpenStreetMap contributors, ODbL)"
for i, tag, v in ((bi, 'RIVERS_BIG', D['big']), (si, 'RIVERS_SMALL', D['small'])): src[i] = f"export const {tag} = {json.dumps(v, separators=(',', ':'))};"
print('\n'.join(src))

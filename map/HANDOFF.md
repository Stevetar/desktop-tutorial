# HANDOFF — แผนที่ท่านเรือเหล็ก 1771 (สำหรับเซสชันใหม่)

อ่านไฟล์นี้ก่อนเริ่ม แล้วอ่าน `map/README.md`, `map/sim.js`, `map/sim.test.js`
Branch: `ccr-d6153f1d-if0nqc` · ทดสอบ: `cd map && npm test` (ต้องผ่านทุกครั้งก่อน commit)

## โปรเจกต์คืออะไร
แผนที่กราฟิกเรียลไทม์ของ RP ภาษาไทย "ท่านเรือเหล็ก 1771" (เรือพิฆาตนิวเคลียร์ย้อนไปปลายอยุธยา) เล่นบนมือถือ/iPad เป็นหลัก
เผยแพร่เป็น claude.ai Artifact: https://claude.ai/artifact/QRy6S6skXyAQF6dDc3GuyU (capability `db` + `sample`)
ไม่มีขั้น build: vanilla ES modules + Canvas2D; ทดสอบด้วย node + `node:assert`; Playwright/Chromium มีในเครื่องสำหรับสกรีนช็อต

## สถานะตอนนี้: กำลังเขียนระบบใหม่
ผู้ใช้บอกว่าระบบเดิม (patch engine ใน `world.js` + `app.js`) บั๊กเยอะ จึงสั่งเขียนใหม่เป็น **simulator ผสม Europa Universalis + WorldBox**:
ผู้เล่นดูโลกเดินเอง สั่งการผ่านแชท โลกทำตามกฎตายตัว

ขั้น 6 เสร็จและ publish แล้ว: หน้าแผนที่เปิดมาเป็นโลกจำลองใหม่ ระบบ patch เดิม (เรื่องเดิม 160 ตอน) ยังอยู่ครบ เข้าได้จากเมนู

### การตัดสินใจของผู้ใช้ (ห้ามเปลี่ยนเอง)
- ไม่มีโหมดพระเจ้า
- การรบใช้ลูกเต๋าแบบ EU (โชค ~±30%)
- แบบ WorldBox: ฝ่ายผู้เล่นมีระบบอัตโนมัติด้วย (คำสั่งผู้เล่นมาก่อน) และโลกเดินเอง
- เซฟใหม่ที่ผู้เล่นสร้างเองได้อิสระ
- โครงการกำหนดเอง (เช่น "โครงการรถถัง") ทำได้: ใช้เวลา + ทรัพยากร + ต้องมีเงื่อนไขก่อนหน้า + จำกัดด้วยระดับเทค → สร้างยูนิตชนิดใหม่
- เทคโนโลยีคิดต่อยูนิต (เฉพาะเทคการทหารของยูนิตนั้น) ไม่ใช่คะแนนรวมทั้งฝ่าย
- หมู่บ้านอิสระ: วางที่ไหนก็ได้บนบก ไม่ฟิกตำแหน่ง (ทำแล้ว)

## แผนขั้นตอน
| ขั้น | เนื้อหา | สถานะ |
|---|---|---|
| 0 | เทสต์ที่โหลดเซฟจริงก่อน publish | ยังไม่ทำ |
| 1 | จังหวัด, พรมแดน, เส้นทางบก, วงรอบรายวัน, เดินทัพ | ✅ |
| 2 | เศรษฐกิจรายเดือน, กำลังพล, เกณฑ์ทหาร, หมู่บ้านอิสระ, สิ่งก่อสร้าง, ทุกฝ่ายขยายเอง | ✅ (commit 5a602dd) |
| 3 | การรบลูกเต๋าแบบ EU หลายวัน (ถอย/เสริมกำลังกลางศึกได้), ล้อมเมือง, ยึดครอง (controller ≠ owner), สีแผนที่ตาม controller | ✅ |
| 4 | AI ทุกฝ่าย, การทูต สงคราม/สันติภาพ, เรือ + การเดินทางทางทะเล (ข้ามช่องแคบ/ตั้งหมู่บ้านข้ามทะเล), เหตุการณ์โลก | ✅ |
| 5 | แชท → คำสั่งที่ถูกตรวจ (LLM แปลงข้อความเป็น `command()`), โครงการกำหนดเอง, ขั้นสร้างโลกสำหรับเซฟใหม่, บันทึกประวัติ | ✅ |
| 6 | ต่อ sim เข้าหน้าแผนที่ (`app.js`) แทนระบบ patch (ระบบเดิมยังเข้าได้จากเมนู) | ✅ |

## `map/sim.js` — โครงสร้าง
- `landRaster(LAND)` → raster บก 0.25° · `buildGeo(SEED.sites, R)` → `{ seats, adj, cell, provAt(lon,lat), index }`
  - จังหวัด = เซลล์ "seat ที่ใกล้ที่สุดบนผืนแผ่นดินเดียวกัน" (เมืองจริง + seat เติม `w<lon>_<lat>` ทุก 5°) → 482 จังหวัด, 919 พรมแดน, ~200 ms
  - ไม่เชื่อมข้ามช่องแคบ (ใช้ landmass component แบบ 4-connected)
- `route(geo, a, b)` Dijkstra (null = ต้องใช้เรือ)
- state `st` (JSON ล้วน, deterministic, RNG mulberry32 เก็บใน `st.rng`):
  `{ v, rng, day, player, nextId, countries, provinces[{owner,controller,pop(ชนบท),fort,siege?:{by,days,need}}], settlements[{id,name,prov,lon,lat,pop,b:{building:level},seat?}], armies[{id,owner,prov,units,morale,path,km,retreat?}], wars[[a,b,วันเริ่ม]], queue, log }`, countries มี `ships` (จำนวนเรือขนส่ง)
- `command(st, geo, c)` → `{ok, reason|days, cost}` — ทางเดียวที่เปลี่ยนโลกนอกกฎรายวัน:
  `move {army,to,by}` · `retreat {army,by}` · `declare {by,target}` · `peace {by,target,annex?}` · `ships {by,prov,n}` · `project {by,id,name,tech,needs?}` · `recruit {by,prov,unit,men}` · `found {by,lon,lat,name?}` · `build {by,settlement,building}`
- `step(st, geo)` หนึ่งวัน: เดินทัพ (เข้าจังหวัดที่มีศัตรู = หยุด) → งานในคิวที่ครบกำหนด → `battles()` → `sieges()` → ขวัญฟื้นวันละ 0.05 → (ทุก 30 วัน) `colonize()` + `ai()` + `events()` + เศรษฐกิจ + หมู่บ้านโต/หด/ร้าง + `colonize()` AI
- `invariants(st, geo)` ต้องคืน `[]` เสมอ (เทสต์ + soak เรียก)
- ค่าคงที่: `UNIT_TYPES` (levy tech2, musket tech3), `BUILDINGS` (farm/market/barracks/fort ระดับ 1-3), `RULES` (ปรับสมดุลที่นี่ เช่น `settleChance .06`, `townGrowth .02`, `spacingKm 15`)
- `kind(s)`: village < 2000 ≤ town < 10000 ≤ city

## เทสต์ (`map/sim.test.js`)
จำนวนจังหวัด/สมมาตรของพรมแดน, เส้นทาง (Ava→อยุธยา มี; ไปญี่ปุ่น/ข้ามช่องแคบมะละกา/ซูลู ไม่มี), ตรวจคำสั่ง, วันถึงของทัพ, คนเกณฑ์ไม่หาย,
หมู่บ้าน (ทะเล/ดินแดนคนอื่น/ใกล้เกิน/ไม่มีคน = ปฏิเสธ; ดินแดนว่างถูกอ้างสิทธิ์; โต; ตลาด), soak 3×10 ปีคำสั่งสุ่ม + determinism (seed เดียวกัน = โลกเหมือนกัน)
ผลล่าสุด: 293 หมู่บ้านใหม่, จังหวัดมีเจ้าของ 170→282 ใน 10 ปี

## ขั้น 3 (เสร็จแล้ว) — การรบ
- สงคราม: `st.wars` = คู่ `[a,b]` ไม่มีพันธมิตร (`atWar(st,a,b)`) · `peace` = white peace คืนจังหวัดที่ยึดระหว่างคู่นั้นให้เจ้าของ (เงื่อนไขสันติภาพรอขั้น 4)
- รบรายวัน **ไม่มี state การรบ**: ทัพฝ่ายที่อยู่ในสงครามกันในจังหวัดเดียวกันวันนั้นรบกันหนึ่งรอบ → ทัพที่เดินเข้ามาร่วมรบเอง, ทัพที่ถอยออกก็หลุด
  - ความสูญเสีย = `strength` ฝ่ายตรงข้าม × `killRate .03` × โชค (ลูกเต๋า 0-9 → ×0.7…1.3) ÷ (1 + 0.25×ป้อม ถ้าผู้ตั้งรับเป็น controller)
  - `strength` = Σ คน × 1.3^(tech ของยูนิตนั้น − 2) (เทคต่อยูนิต) · ขวัญลด `3 × สัดส่วนที่เสีย + 0.02`/วัน · ขวัญ 0 = แตก (`shattered`) ถอยไปจังหวัดที่ตัวเองควบคุมที่ใกล้สุดและไม่มีศัตรู ถ้าไม่มีที่ไป = ถูกทำลาย
  - ผลการทดสอบ: ทัพเท่ากันชนะ ~1/3 แตกพร้อมกัน ~1/3 · 2:1 ชนะ 30/30 · ปืนคาบศิลา vs ทหารเกณฑ์ 30/30 · ศึกเฉลี่ย ~9 วัน
- `retreat`: ทัพที่กำลังรบถอยได้ (ระหว่างถอยไม่ถูกตี/ไม่หยุด) · ทัพที่กำลังรบสั่ง `move` ไม่ได้
- ล้อมเมือง: ทัพที่ไม่ได้เดิน ไม่ได้รบ อยู่ในจังหวัดที่ controller เป็นศัตรู → `p.siege` นับวันถึง `5 + fort×30×(0.7…1.3)` → `controller` เปลี่ยน (owner ไม่เปลี่ยน) · รบในวันนั้น = ล้อมใหม่ · ดินแดนว่าง (ไม่มี controller) ยึดไม่ได้ ต้อง `found`
- `mapColor(st,i)` → `{fill: สี controller, stripe: สีเจ้าของถ้าถูกยึด}` สำหรับขั้น 6
- invariants ใหม่: สงครามถูกต้อง/ไม่ซ้ำ, controller มีจริง, siege ต้องอยู่ในสงครามและมีทัพอยู่, ทัพไม่ว่าง, ขวัญ 0-1, ทัพถอยต้องมี path
- soak มีสงครามสุ่มทุก 30 วัน + ทัพมุ่งไปดินแดนศัตรู: ~110 วันรบ, ยึด ~98 ครั้งใน 10 ปี
- ponytail ที่ตั้งใจไว้: หนึ่งคู่ฝ่ายต่อจังหวัดต่อวัน, ไม่มีภูมิประเทศ, ขนาดทัพเท่าไรก็ล้อมได้, จังหวัดที่ถูกฝ่ายที่สามยึดต่อ (X เป็นเจ้าของ, Z ยึด แต่ X-Z ไม่ได้รบกัน) ค้างอยู่จนกว่าจะมีระบบสันติภาพขั้น 4, ล้มละลายยังไม่ทำให้ทหารหนี

## ขั้น 4 (เสร็จแล้ว) — AI, การทูต, เรือ, เหตุการณ์
- ทะเล: `buildGeo` ทำเครื่องหมาย `seat.coast` (จังหวัดติดทะเล) และ `geo.sea[i]` = เส้นทางเรือระหว่างเมืองท่าที่ห่างกันไม่เกิน `seaKm 600` (เส้นตรง, km ถูกย่อตาม `shipSpeed 80`)
  - `route(geo,a,b,true)` ใช้ทั้งบกและทะเล · `move` ลองทางบกก่อน ถ้าไม่มีจะไปทางเรือเมื่อ `ships × shipMen(100) ≥ คนในทัพ`
  - `ships {by,prov,n}` ต่อเรือที่เมืองท่าที่ควบคุม (2/ลำ, 60 วัน) · ฝ่ายเริ่มด้วยเรือ = `army.naval` เดิม (ฝ่ายเรือเหล็กเริ่ม 0)
  - `found` ข้ามทะเลได้เมื่อมีเรือ ≥ 1 และจังหวัดนั้นมีเส้นเรือถึงดินแดนเรา · `colonize()` ก็ใช้เส้นเรือเมื่อมีเรือ
- การทูต: `peace {annex:true}` = ผนวกจังหวัดของอีกฝ่ายที่เรายึดไว้ ทำได้เมื่ออีกฝ่ายไม่ได้ยึดของเราอยู่ (ไม่เช่นนั้น white peace)
- `ai()` รายเดือนทุกฝ่ายที่ `auto !== false`:
  - ไม่ได้รบ → โอกาส 3% ประกาศสงครามกับเพื่อนบ้านที่กำลังทัพ < 80% ของเรา · รบเกิน 180 วัน → 30% ขอผนวก, ไม่งั้น 5% white peace
  - เกณฑ์ทหาร ≤ 3000 ที่เมืองหลวง (ใช้เงินครึ่งคลัง/กำลังพลครึ่งหนึ่ง) · ทัพที่ว่าง (ไม่เดิน ไม่ถอย ไม่รบ) เดินไปจังหวัดศัตรูที่ใกล้สุดทางบก
  - **ฝ่ายผู้เล่น**: เกณฑ์/เดินทัพอัตโนมัติ (แตะเฉพาะทัพที่ว่าง = คำสั่งผู้เล่นมาก่อน) แต่ **ไม่ประกาศสงคราม/ไม่สงบศึกแทนผู้เล่น** และ AI ไม่ทำสันติภาพกับผู้เล่นเอง (ผู้เล่นต้องสั่ง `peace`)
- `events()` รายเดือนต่อฝ่าย: ข้าวดี 2% (+20 เงิน), โรคระบาด 1% (เมืองหนึ่ง −20% คน)
- soak 10 ปี: ~40 สงครามที่ AI ประกาศ, ~42 สันติภาพแบบผนวก, ~180 เหตุการณ์, invariants ผ่าน · soak ช้าลงเป็น ~8 วินาที (กองทัพ ~330 กอง ทำให้ `route` O(n²) ทำงานบ่อย)
- ponytail ที่ตั้งใจไว้: เรือเป็นแค่ความจุ (ไม่มีกองเรือ/รบทางเรือ/ค่าบำรุงเรือ), เส้นเรือเป็นเส้นตรงอาจพาดผ่านแหลม, AI ไม่วางแผน ไม่มีพันธมิตร, AI ไม่ต่อเรือเอง, กองทัพ AI ไม่รวมกอง (ถ้าช้าเกินให้รวมกองก่อน แล้วค่อยใช้ heap ใน `route`)

## ขั้น 5 (เสร็จแล้ว) — แชท→คำสั่ง, โครงการ, สร้างโลก, ประวัติ
- โครงการ `project {by,id,name,tech,needs}`: ทำได้ทีละโครงการ, เทคสูงสุด = เทคฝ่าย + 1, `needs` = ยูนิตที่เราเกณฑ์ได้หรือสิ่งก่อสร้างในเมืองที่เราควบคุม
  - ราคา `100×(tech−1)` · เวลา `60×(tech−1)` วัน · เสร็จแล้วเพิ่ม `st.units[id] = {name,tech,cost,by}` และยกเทคฝ่ายเป็น tech นั้น
  - ยูนิตจากโครงการเกณฑ์ได้เฉพาะฝ่ายเจ้าของ · `unitOf(st,u)` ใช้แทน `UNIT_TYPES[u]` ทุกที่ · `strength(st, side)` (เปลี่ยน signature)
  - "โครงการรถถัง" (tech 9) ต้องไต่ทีละขั้น เช่น rifle 4 → tank1 5 → … จึงไม่มีทางลัด
- เซฟใหม่: `newGame(geo, SEED.factions, {player:'me'})` แล้ว `addRealm(st, geo, {id,name,color,prov,men})` ตั้งฝ่ายผู้เล่นบนจังหวัดที่ไม่มีเจ้าของ (เงิน 100, กำลังพล 2000, ทัพทหารเกณฑ์ 2000, เมือง 1000 คน)
  - ponytail: ยังไม่มีหน้าเลือกตำแหน่ง/สุ่มโลก ขั้น 6 ทำ UI ให้แตะเลือกจังหวัดแล้วเรียก `addRealm`
- แชท→คำสั่ง: `orderGuide(st, geo)` = ข้อความสำหรับใส่ใน prompt ของโฮสต์ (รูปแบบคำสั่ง + สถานะฝ่ายผู้เล่น + id กองทัพ/เมือง)
  - โฮสต์ตอบพร้อมบล็อก ```` ```orders [ {...}, ... ] ``` ```` → `applyOrders(st, geo, text)` รันทีละคำสั่งในนาม `st.player` เสมอ (บังคับ `by` ทับ = ไม่มีโหมดพระเจ้า) จังหวัดใส่เป็น id/ชื่อเมืองได้
  - คืน `[{ok, reason|days, cost, order}]` ให้โฮสต์เล่าผลต่อ · JSON เสียไม่ทำให้พัง (ได้ `ok:false`)
- ประวัติ `st.log`: เหตุการณ์สำคัญ (สงคราม, สันติภาพ, ยึด, ทัพแตก, ตั้งหมู่บ้าน, สร้าง, โครงการ, เรือ, เหตุการณ์โลก, ล้มละลาย, ร้าง) + คำสั่งผู้เล่นทุกคำสั่ง `{day, t, ...}` เก็บล่าสุด 500 รายการ
- ขั้น 6 ต้องทำ: เรียก `sample` ด้วย `HOST_PROMPT` ใหม่ที่รวม `orderGuide()` แทน worldpatch, เก็บ state sim ลง db (เช่น `sim/main` + seed), วาดสีตาม `mapColor`, UI สร้างเซฟใหม่ (`addRealm`), แสดง `st.log`

## ขั้น 6 (เสร็จแล้ว) — sim ในหน้าแผนที่
- `app.js` มี `SIM` (localStorage `ironfort.mode`, ค่าเริ่ม `sim`; เมนู "📖 กลับไปเรื่องเดิม" สลับเป็น `patch` แล้ว reload) โค้ดระบบเดิมไม่ถูกลบ แค่ถูกกันไว้ด้วย `if (SIM)`
- ใช้ renderer เดิมทั้งหมดผ่าน adapter: `simView()` แปลง sim → รูปแบบ state เดิม (sites/factions/events/tasks/res), `simStacks()` → ป้ายกองทัพ (ตำแหน่งระหว่างจังหวัดตาม `km`, `path` เป็นเส้นเดินทัพ), `buildSimPolitical()` ระบายสีตาม controller + ลายทางสีเจ้าของเมื่อถูกยึด (คำนวณใหม่เฉพาะเมื่อมีจังหวัดเปลี่ยนมือ)
- นาฬิกา: `tickSim` เรียก `step()` ทีละวัน (สูงสุด 10 วัน/เฟรม) แล้ว `commitSim()` · เซฟเดือนละครั้ง + ตอนหยุดเวลา + หลังสั่งการ → localStorage `ironfort.sim.v1` และ db `sim/main` `{json, day, t}` · เปิดหน้า: โหลด `sim/main` ถ้าไปไกลกว่าเครื่องนี้และผ่าน `invariants`
- โลกใหม่เริ่ม 1 ม.ค. พ.ศ. 2307 (ค.ศ. 1764) ก่อนสงครามคราวเสียกรุงครั้งที่ 2: `era.js` `eraWorld(SEED)` ตัดฝ่ายจากเนื้อเรื่อง/หลังเสียกรุง (fort, sin, nakhon, krabi, tayson) แยกล้านช้างเป็นเวียงจันทน์/หลวงพระบาง/จำปาศักดิ์ เพิ่มฝ่าย `ayutthaya` (ทหาร 50000) + เมืองสยาม ~18 เมือง (อยุธยา 150000 คน, พิษณุโลก, โคราช, ตาก, ทวาย/มะริด ฯลฯ) · วันที่: `dTH(day)` = `dateTH(day − ERA.shift)` · `geo` สร้างจาก `WORLD_SITES` เซฟที่จำนวนจังหวัดไม่ตรงถูกทิ้ง (key `ironfort.sim.v3`)
- สร้างตัวละคร (อิสระ): เมนู `#newRealm` = ช่องเขียนเรื่องอิสระ → `sample.json` ให้โฮสต์ตอบ spec `{ruler,name,color,takeover,lon,lat,pop,treasury,manpower,ships,tech,units[],buildings,story}` → `conjure()`/`found()` เสกให้ครั้งเดียวตอนเริ่ม (จำกัดค่าไม่ให้พังเกม เช่น ทหาร ≤ 300000/หน่วย, เทค 2-10) · `takeover` = เล่นเป็นฝ่ายที่มีอยู่ (เช่น พระเจ้าเอกทัศ) · ที่ตั้งเป็นดินแดนของคนอื่นได้ (`addRealm` `force`) · ไม่มีพิกัด = ให้แตะเลือก · หน่วยที่เสก = ยูนิตใหม่ของฝ่ายนี้เท่านั้น · `co.ruler/co.story` ใส่ใน prompt โฮสต์ + เขียนลง `sim/memory` · หลังเริ่มเกมไม่มีโหมดพระเจ้า
- ปุ่ม "สั่งการหน่วยนี้" ขึ้นเฉพาะทัพของเราในโหมดใหม่
- เมืองหลวงของตัวละครใหม่ = site ใหม่ `{id:'me'}` ใน `sim.extraSites` → สร้าง `geo` ใหม่ (`makeGeo(extra)`) และสร้างโลกใหม่ด้วย seed เดิม (ยังวันที่ 0) จึงได้จังหวัดของตัวเองตรงจุดที่เลือก ไม่ยึดเมืองของคนอื่น · โหลดเซฟ/คลาวด์ก็สร้าง geo จาก `extraSites` ของเซฟนั้น
- `resolveProv(st, geo, v)` (sim.js): เลข/ id/ `{lon,lat}`/ ชื่อเมืองแบบตรงบางส่วน (ตัดวงเล็บและคำนำหน้า "เมือง/จังหวัด/กรุง") · `orderGuide` มีรายการ "จังหวัดรอบตัว" พร้อมเลขให้โฮสต์ใช้
- แชท: `simBrief()` (กติกาโฮสต์ใหม่ + `orderGuide` + เหตุการณ์ของเรา + ความจำ) → `applyOrders` → โน้ต "🗺 คำสั่ง x/y ผ่าน · ✗ เหตุผล" (ส่งกลับให้โฮสต์ในตาถัดไป) · แชท/ความจำแยกจากเรื่องเดิม: db `simchat/*`, `sim/memory`
- บันทึกเหตุการณ์ (📋) แสดงเฉพาะเหตุการณ์ที่เกี่ยวกับฝ่ายเรา + คำสั่งของเรา
- ซ่อนในโหมดใหม่: อำนาจทหาร, วาง worldpatch, เล่นย้อน (ยังผูกกับระบบเดิม)
- ทดสอบ: Playwright (`/opt/node-tools/node_modules/playwright`, Chrome `/usr/bin/google-chrome`) โหลดไฟล์ผ่าน `page.route` ไม่ต้องมีเซิร์ฟเวอร์ · mock `window.claude` (db + sample) เพื่อทดสอบแชท
- publish แล้ว: version `1796015346-ad46` (ก่อนหน้า = `1796010159-b567` ถ้าต้องย้อนกลับ) ไฟล์ที่ส่ง: index.html (ทั้งไฟล์), app.js, sim.js, world.js (land.js/thumb.png/HOST_PROMPT.md เดิมยังอยู่)
- หมอก (fog of war): `explore()` สะสม `sim.seen` = จังหวัดที่เราเคยควบคุม/เป็นเจ้าของ/มีทัพไปยืน + จังหวัดติดกัน (เซฟไปกับเกม) แล้วส่งเป็น `explored` ให้ระบบหมอกเดิม (รูละ 1-4° ตามระยะถึงเพื่อนบ้าน) · ช่วงเลือกอาณาจักรไม่มีหมอก
- ponytail ที่ตั้งใจไว้: หลายเครื่องเล่นพร้อมกันไม่ซิงก์สด (โหลดตอนเปิดเท่านั้น, เซฟล่าสุดชนะ), หมอกไม่ซ่อนข้อมูลจากโฮสต์ LLM (orderGuide ให้แค่ข้อมูลฝ่ายเราอยู่แล้ว), ยังไม่มีหน้าอำนาจทหารของ sim, ไม่มีกองเรือบนแผนที่

- การทูต (sim.js): `st.rel` ความสัมพันธ์รายคู่ (−100…100, ลดเข้าหา 0 เดือนละ 1), `co.allies` (สองทาง), `co.overlord` (ประเทศราชจ่าย 10% ของภาษี), `st.offers` (AI ขอสงบศึกกับผู้เล่น อายุ 60 วัน)
  คำสั่งใหม่: alliance / vassal / submit / break / gift / general · ผู้เล่นต้องผ่าน `accepts()` (ดูกำลังรวมพันธมิตร `blocMight`, `warScore`, ความสัมพันธ์) · ประกาศสงครามที่เสียเปรียบ (<0.7) ต้องส่ง `"confirm":true`
  ประกาศสงคราม: พันธมิตร/เจ้าเหนือหัว/ประเทศราชของเป้าหมายเข้าร่วม, ประเทศราชของผู้ประกาศเข้าร่วม (ยกเว้น `passive`), ประกาศใส่เจ้าเหนือหัว = สงครามกู้เอกราช
- ขุนพล: `a.general {name, skill 0-3}` +10%/ระดับใน `strength` · ผู้ปกครอง: `co.ruler`, `co.born` ตายตามอายุ (`rulers()`), ผู้ปกครองตามประวัติศาสตร์ `scripted` ไม่ตายสุ่ม
- ประวัติศาสตร์ (`history.js`, `chronicle(st, geo)` เรียกหลัง `step` ทุกวัน): EVENTS มีวันที่ `at`/`until`/`every` และเงื่อนไข · ไม่ขยับอาณาจักรของผู้เล่นเอง (`free`) · `a.goal` = ทัพตามบท (ตั้งค่ายข้างเมืองถ้ากองรักษาเมืองแข็งกว่า 1.5 เท่า), `co.defensive` = ทัพเฝ้าเมืองหลวง, `co.passive` = AI ไม่ประกาศสงครามเอง, `co.shield` = ฝ่ายนอกภูมิภาคไม่รุมจนถึงวันนั้น, `w[3]` = AI ห้ามสงบศึกก่อนวันนั้น
  `history.test.js`: seed 1 กรุงแตก 6 มิ.ย. 2310 · ทดลอง 8 seed แตกปี 2310 ใน 7 (ก.พ.–ธ.ค.) · ponytail: ทัพสวนกันกลางทางไม่รบ, จูนด้วยตัวเลข famine 6%/เดือน

## กฎการทำงานที่ต้องจำ (บทเรียนจากบั๊ก)
- **ห้ามแทรกคอมเมนต์ `//` กลางบรรทัดโค้ดที่เขียนบรรทัดเดียว** — มันกลืนโค้ดที่เหลือ (เกิดบั๊กแบบนี้ 4 ครั้งแล้ว) ใส่คอมเมนต์บรรทัดของตัวเองเท่านั้น
- รัน `node --check <file>` และ `npm test` หลังแก้ทุกครั้ง
- ผู้ใช้ใช้โหมด ponytail (โค้ดน้อยที่สุดที่ใช้ได้, ทำเครื่องหมาย `ponytail:` เมื่อจงใจทำง่าย)
- commit ลงท้ายด้วย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` แล้ว push `git push -u origin ccr-d6153f1d-if0nqc`
- คุยกับผู้ใช้เป็นภาษาไทย

## ระบบเดิม (อ้างอิงเท่านั้น)
- `world.js`: SEED (ฝ่าย + เมือง ~150 + `army: {land, naval, tech, navalTech}`, `fort.units`), `LAND`, `applyPatch` (op: set/site/build/fleet/army/task/clock/modifier/…), `power()`, `armyStacks()`, `replay`
- `app.js`: renderer, หมอก, ป้ายหน่วย EU, นาฬิกา, โฮสต์แชท (`sample`), ซิงก์ db
- db ของ artifact: `patches/ep-*` (ล่าสุด ep-000160, วันเกม ~392), `chat/*`, `memory/main`, `archive/*`, `clock/main`
- `HOST_PROMPT.md`: กติกาโฮสต์ RP ของระบบเดิม

## Eras (era.js ERAS, sim.era)
- New worlds default to 1657 (พ.ศ. 2200, Narai); the setup panel's ยุค select switches to 1764. Saves without `sim.era` are 1764.
- `sim.era`/`sim.year0` pick the world (eraWorld(SEED, year)), the date shift, the host texts and the history list (history.js EVENTS vs EVENTS_1657).
- 1657 script: rulers, Yongli flees (2202), Wu Sangui in Burma, Narai's Chiang Mai and Martaban campaigns, VOC blockade 2207, Lopburi, Songkhla 2223, Phaulkon, French embassy, Makassar revolt, Mergui war, Desfarges at Bangkok, the 2231 revolution.
- When the player is the campaigning realm, the event only tells them ("ตามพงศาวดาร ช่วงนี้…"). Wars with an end tag (w[4]) are closed only by the script, and the allies they called in make peace with them.

## Navy (sim.js intercept/fleets)
- Ships stay a per-realm pool, with no fleet pieces on the map. An army that lands after a sea leg, while an enemy with more ships has a port in reach, loses up to 30% of its men plus ships.
- Each month, warring realms whose ports are within 2 × seaKm fight a fleet battle. The weaker side is blockaded for a month (tax × 0.7). These show in the log as 'naval'.

## Resources (sim.js GOODS)
- Each province has one resource (geo.seats[i].res). It comes from era.js RES_AT, otherwise from a region pool chosen by a hash of the seat id.
- Effects: food adds 25% to that town's tax; a trade good adds +4 gold/month; iron makes musket recruits 30% cheaper; elephants add 10% to army strength and horses 5%. co.goods is recomputed monthly.
- Economy: taxPerPop .0003, upkeep .3/1000 men, and a 3% monthly court drain on the treasury. A bankrupt realm's troops desert at 3% a month.
- An army the player moves gets `manual` (travel days + 30), and the realm's automation leaves it alone until then. In peacetime the AI does not recruit from the player's manpower.

## History to the present (history.js BRIDGE, MODERN)
- An event's at/until are days from 1 Jan 1764, fixed when the module loads. Inside run(), D() returns the save's own day numbers, because chronicle sets REL.
- EVENTS (1764 era) = the 1764–1782 script + MODERN. EVENTS_1657 = Narai + BRIDGE (1689–1764) + a copy of the 1764 setup (id setup-1764) + EVENTS.
- Helpers:
  - colony(): cedes provinces by region boxes from listed realms. If the player is in the way, they get a war instead (2-year annex campaign).
  - rise(): a new or reborn realm at a seat site.
  - rename(), king(): name and ruler changes.
  - tidy(): removes realms that have no land left and moves capitals that were lost.
- tech-floor: every year the world's tech rises with the date. The West leads, Asia trails by 60 years before 1900, 30 before 1970, then 15. Japan catches up after Meiji.
- In a scripted world (st.done), AI peace never annexes, so only history and the player redraw borders. Without that, 260 years of AI wars left only about 20 realms.
- AI standing armies stay under 4% of the population, and idle armies standing in the same province merge.
- A failed sally only pauses a siege. Before this, a garrison that kept sallying out could hold a siege at 0 forever.
- Full-length check: `node /tmp/long.mjs 1764|1657` (about 1–2 minutes each). It is not in npm test.

## Diplomacy: access, truce, town demands
- `canPass(st, id, i)`: armies enter only own/unowned/enemy/friend land or a realm that gave `co.access`; AI walks through non-player realms with opinion ≥ 0. Fleets hug the coast freely; landing at the goal still needs access. Scripted armies (`a.goal`) ignore borders.
- `{type:'access', target, give?}`; `break` also ends access; declaring war ends it.
- Every peace adds `st.truces` `[a, b, untilDay]` (RULES.truceDays = 5 years). AI never declares in a truce; the player must `confirm`, and every realm's opinion of them drops 30.
- `{type:'peace', provs:[...]}` keeps only those occupied towns; the AI accepts up to the net count we hold (warScore).

## Supply, materials, automation limits
- Supply (monthly): an army outside its own/allies' land pays double upkeep and loses RULES.attrition (×2 when cut off from our land, ×½ with a food good). Scripted armies (`a.goal`) are exempt.
- BUILD_NEEDS: ships→teak, fort/barracks→iron, farm→any food, market→any trade good; without it cost × RULES.importCost.
- Player automation marches at most RULES.autoDays from where the army stands; every realm rebuilds ships toward `co.fleet` (its biggest fleet so far).
- The yearly tech floor now includes the player. Generals retire/die (`retired` event). Player-Ayutthaya (1657) gets the chronicle's heirs.
- Supply range (`supplyOf`): months abroad before attrition — levy 1, musket 2, rifles 3, infantry/armor 4; a mixed army uses its worst unit; `a.abroad` counts months. Monsoon (May–Oct, monsoon Asia box) ×2, armor without oil ×2, coastal army fed by sea (ships × shipMen ≥ men, no blockade).
- Disease: `st.sick` {prov: months left}, `st.immune` {prov: until day}. Monthly `disease()`: toll RULES.sickToll on the province and its towns, spread to land neighbours / sea lanes (×2 for cities), immunity after. Armies in a sick province or besieging > siegeSickDays lose sickArmy. Random seeds via RULES.plague; history `epidemic()` forces cholera 1820/1849, plague 1894, flu 1918. migrate() drops outbreaks.
- Player-only covert `plague` order (RULES.plotCost/plotWorks/plotCaught): enemy town next to our land or under our siege; caught → every realm −50 and the victim declares war. Order results may carry `note`, shown to the player after the host's text.
- orderGuide carries a Thai phrase → order cheat sheet so the host maps everyday speech to orders.

## Disease v2 (ก+ค)
- No random plague roll. Each settlement rolls `riskOf()` monthly: RULES.sickBase × size × market × coast × monsoon × siege(3) × broke(2) × big army(2) × closed gates(.5) × hospital.
- `hospital` (โอสถศาลา) cuts risk and deaths by 30%. `quarantine {prov, open?}` closes a town: no spread in or out, tax ×0.7. Tech 5 halves spread from that realm; tech 7 (vaccine) halves deaths.
- Intentional disease is player-only: `lore` (150, 180 days) → `strain {prov}` from our own town that is sick or recently recovered (30, 20% leak) → `plague {prov}` on a bordering or besieged enemy (50, works 70%, caught 40%).

## แผ่นดินกรุงศรี 2200 (รีเมค, ต้นแบบชิ้นแรก) — branch `kingdom-2200-proto` (ยังไม่ push)
- แนว CK3: ผู้เล่นเป็นคนคนเดียว (สามัญชนจากอนาคต) ไม่ใช่อาณาจักร เอกสารออกแบบ: https://claude.ai/artifact/CNeWTsooVU1WiNM3GUrep9
- `hero.js` (pure, มี RNG ของตัวเอง): `sim.hero {name, prov, money, fame, rel, acts, event, done, log}` · `act()` เดือนละ `ACTS` อย่าง · `monthEnd()` หักค่ากินอยู่ + สุ่มเหตุการณ์ 40% · `choose()` · ข้อมูลอยู่ใน `PEOPLE` / `ACTIONS` / `EVENTS`
- โหมดนี้ `sim.player = null` โลกเดินเองทั้งหมด ตัวละครไม่แตะ state ของ sim (`hero.test.js` ยืนยันว่าโลกเหมือนกันทุกบิต) จุดที่ app.js เช็ก `!sim.player` ถูกแก้เป็น `!sim.player && !sim.hero`
- UI: ปุ่ม `#nrHero` ในหน้าสร้างตัวละคร → แผง `#hero` (แทนแชท) + ป๊อปอัป `#heroEv` · เหตุการณ์หยุดเวลา · `⏭ จบเดือน` = `heroSkip()` เดิน 30 วันทันที
- ยังไม่ทำ: ยศ/ไพร่พล (ต่อเข้าระบบรบ), แชทกับตัวละคร, ข้ามยุค, ทายาท, ประวัติศาสตร์บิดเบี้ยว, เดินทางออกจากอยุธยา

### เมืองของตัวเองและเมืองอิสระ (hero.js ครึ่งล่าง)
- เตรียม: การกระทำ `rally` (ครัวเรือน ตามชื่อเสียง), `rice` (40 บาท/เดือน), `scout` (เปิดหมอกอีกชั้น ทำใน app.js `heroSay`) · ค้าขายเป็นสัดส่วนของทุน (ไม่เกิน 300 ต่อเที่ยว) เล่นตรง ๆ ราว 5 ปีถึงพร้อมตั้งเมือง
- `planTown(st, geo, h, 'vassal'|'free', lon, lat)` จ่าย `TOWN` (1000 บาท 200 ครัวเรือน ข้าว 6 เดือน, เมืองขึ้นต้องเป็นที่โปรดปราน narai ≥ 20 หรือสินบน +300) → 180 วัน → `settle()` เพิ่ม site `hero` ลง `sim.extraSites`, สร้าง geo ใหม่, `migrate()` โลกเดิม, `addRealm` ฝ่าย `hero`, `st.player = 'hero'` (แชทและคำสั่งเดิมกลับมาใช้ได้)
- ที่ตั้ง: บนบก พ้นหมอก ห่าง seat อื่น ≥ 0.25° ในดินแดนว่างหรือของกรุงศรี (กรุงศรีอ่อนแอ `weak()` = ที่ไหนก็ได้ = ทาง 3)
- `townMonth()`: อิสระ + ใกล้กรุง (≤ 15 วันเดินทัพ) ถูกรู้ทันที, ไกล 5%/เดือน → 1-3 เดือนเกิดเหตุการณ์ `tribute` (ยอม = เมืองขึ้น, ปฏิเสธ = กรุงศรี `declare`) · ไม่เกิดถ้า voc ≥ 40, การยอมรับจากกรุงศรี ≥ 80 หรือกรุงศรีอ่อนแอ · เมืองหลวงถูกยึด 3 เดือน = ถูกผนวก กลับเป็นสามัญชน (`T.lost`, ตั้งเมืองใหม่ยังไม่ได้)
- ปกครอง `rule()`: `co.taxRate` .7/1/1.3, `co.levy` 4/6/8, `co.tribute` .2 (sim.js อ่านสามค่านี้แบบ `?? ค่าเดิม` ฝ่ายอื่นจึงไม่เปลี่ยน), เกณฑ์ไพร่/ป้อม/สงบศึก/ประกาศอิสระ = `command()` เดิม, โอนเงิน 100 บาท = คลัง 10
- การยอมรับ `recog()` = ความสัมพันธ์รายคู่ของ sim ตัดช่วง 0-100 · `envoy` 50 บาท +5 · ต่างชาติ ≥ 50 = สถานีการค้า คลัง +2/เดือน
- ยังไม่ทำ: ทาง 1 (รอระบบยศ), ป้อมไม้/อิฐราคาบาทตามเอกสาร (ใช้ป้อมของ sim), เพดานความสงบ, ยศในเมือง, ผู้คุ้มครองขอสิทธิ์เพิ่มรายปี, ชื่อเสียง +100 เมื่อชนะทัพปราบ, เจรจาหลังรอด 12 เดือน (ใช้ข้อเสนอสงบศึกของ AI เดิมแทน)

### ยศและรับราชการ (hero.js ท้ายไฟล์)
- `RANKS` ไพร่ → พัน → หมื่น → ขุน → หลวง → พระ → พระยา → เจ้าพระยา (ศักดินา, ไพร่สูงสุด, ชื่อเสียงที่ต้องมี ตามเอกสาร) ชื่อเสียงไม่มีเพดาน 100 แล้ว
- การกระทำ: `patron` (ฝากตัวกับขุนเหล็ก/ออกพระเพทราชา ต้องสนิท 30) · `promote` (ชื่อเสียงถึง + มูลนาย + ผู้แต่งตั้งเห็นชอบ >20, ตั้งแต่พระ = พระนารายณ์, ตำแหน่งว่าง 50%) · `duty` (+10 ถึง 50) · `muster` (ไพร่เข้าสังกัด) · `post` (ขุนขึ้นไป ได้เมืองเล็กสุดของกรุงศรี) · `tend` (ความภักดีเมือง)
- `campaign()`: ไพร่ในสังกัดเป็นกองทัพของกรุงศรีแบบ `a.goal` ไปเมืองข้าศึกใกล้สุด · `serviceMonth()` สรุปผล (ชนะ +30 + คน/20, แตก −20), เบี้ยหวัดรายปี ศักดินา/100, ส่วยเจ้าเมือง 20/เดือน
- `secede()` ทาง 1: เจ้าเมือง + ภักดี ≥ 60 → `addRealm(force)` บนเมืองที่ครอง, เสียยศ, ขุนนาง −30, `T.punish` 2-6 เดือนแล้วกรุงศรี `declare` · รบครบ 12 เดือนเกิดเหตุการณ์ `parley` · ชนะทัพปราบ ชื่อเสียง +100
- ยศหลวงขึ้นไปตั้งเมืองขึ้นได้โดยไม่ต้องติดสินบน
- ยังไม่ทำ: ทัพปราบ 1.5 เท่า (ตอนนี้ AI ส่งทั้งกองทัพ), สภาขุนนาง, ความชอบธรรม, ค่าเมืองละเอียด (ไพร่หนี ความสงบ ข้าว ยกกระบัตร), ตำแหน่งรายชื่อ

### ย้ายค่าย (nomad) และสหายเป็นตัวละคร
- sim.js: คำสั่ง `{type:'camp', lon, lat}` สำหรับฝ่ายที่เมืองหลวงเป็น site ที่ผู้เล่นตั้งเอง (`campOf` = อยู่ใน `st.extraSites`), คนไม่เกิน `RULES.campPop` 5000, วันละ `campSpeed` 10 กม., ตั้งในแดนคนอื่นได้ (ความสัมพันธ์ −20) → `co.move {lon, lat, due}`
- ถึงวัน: app.js `campDay()` เรียก `moveCamp(st, og, mkGeo, factions, id)` ย้าย site แล้วสร้าง geo ใหม่ + `migrate()` (ผลข้างเคียงเดียวกับตอนตั้งเมือง) ทัพในค่ายไปด้วย จังหวัดเดิมกลับเป็นของเพื่อนบ้าน
- UI: เมนู ☰ → "⛺ ย้ายค่าย" แล้วแตะแผนที่ (ต้องพ้นหมอก) หรือสั่งผ่านแชท (อยู่ใน `orderGuide`)
- `simBrief`: โฮสต์เล่นสหายที่มีชื่อในเรื่องตัวละคร (AI คู่ใจ ฯลฯ) เป็นตัวละครที่มีนิสัยและความเห็น ผลในเกมยังต้องผ่าน orders

### ภูมิประเทศมีผลต่อเมือง (terrain.js + sim.js TERRAIN)
- `terrain.js` (ไฟล์ใหม่ pure): สูตรสันเขา ทะเลทราย ทุ่งหญ้า ฝน ที่เคยอยู่ใน app.js ย้ายมาที่นี่ app.js วาดแผนที่จากไฟล์นี้ และ `terrainAt(lon, lat)` คืนชนิดของจุดนั้น: `valley` (สูง > .5 หรือที่ต่ำที่เขาล้อม ≥ 3 ใน 8 ทิศ) · `cold` · `plain` (ที่ราบภาคกลาง หรือห่างแม่น้ำ `RIVERS` ไม่เกิน .3°) · `desert` · `steppe` · `forest` · `grass`
- `buildGeo` ใส่ `geo.seats[i].terrain` ให้ทุกจังหวัด (ที่ตั้งของ seat) · กำหนดมือได้ด้วย `site.terrain` หรือ `TERRAIN_AT` (ตอนนี้มีแค่เชียงใหม่ = valley เพราะสันเขาที่วาดไม่ล้อมเมือง)
- ตัวคูณทั้งหมดอยู่ใน `TERRAIN` ต้น sim.js (ไม่ใส่ = 1): `cap` เพดานประชากรเมือง · `grow` อัตราโตของเมือง · `def` ฝ่ายตั้งรับที่คุมจังหวัดเสียคนน้อยลงและถูกล้อมนานขึ้น · `march` ความยาวถนน (เฉลี่ยสองปลาย ใส่ลงใน `geo.adj` เลย จึงมีผลกับเส้นทาง วันเดินทัพ ระยะปราบ และย้ายค่ายพร้อมกัน เส้นทางเรือไม่เปลี่ยน) · `sick` โอกาสเกิดโรค · `hide` โอกาสที่กรุงศรีรู้ข่าวเมืองอิสระ (hero.js `townMonth`: ใกล้กรุง = 1 ไกล = `TOWN.spot` แล้วคูณ hide)
- ค่าตั้งต้น: ที่ราบลุ่มแม่น้ำ grow 1.5 def .8 sick 1.5 · หุบเขา cap .4 grow .5 def 1.5 march 1.5 hide .5 · ป่า cap .8 grow .8 def 1.2 march 1.25 sick 1.2 hide .3 · ทะเลทราย cap .3 grow .5 march 1.3 sick .7 · ทุ่งหญ้า cap .6 grow .8 def .9 march .8 · แดนหนาว cap .2 grow .4 march 1.3
- UI: การ์ดข้อมูลเมืองมีบรรทัดภูมิประเทศ · ตอนเลือกที่ตั้งเมือง แตะครั้งแรกบอกภูมิประเทศและผล แตะซ้ำที่เดิม (ไม่เกิน 40px) จึงตั้ง · แถวสรุปเมืองของเราบอกภูมิประเทศ · `orderGuide` บอกโฮสต์ · toast และการ์ดข้อมูลไม่ปิดเองจากคลิกที่ตามมาหลังแตะแผนที่ (400 ms)
- ทดสอบ: `sim.test.js` (ชนิดของจุดที่รู้ ถนน การโตและเพดาน การรบและการล้อม) · `hero.test.js` (ป่าซ่อนเมือง) · `node long.mjs 1657|1764` (ไม่อยู่ใน npm test ใช้ราว 8 นาที): กรุงแตกปี 2310 ใน 8 จาก 8 seed เดินถึงปี 2569 ไม่มี invariant พัง จำนวนฝ่ายเท่าก่อนแก้ทุกจุดตรวจ ประชากรในเมืองรวมลดจาก 25 ล้านเหลือ 20 ล้าน
- ponytail ที่ตั้งใจไว้: หนึ่งจังหวัดหนึ่งภูมิประเทศ วัดที่ seat · ประชากรชนบท (`p.pop`) ยังโตเท่ากันทุกที่ · เมืองที่ใหญ่เกินเพดานอยู่แล้วแค่หยุดโต ไม่หด · จุดเกิดยังเป็นอยุธยาเสมอ

### คุยกับตัวละคร (hero.js ท้ายไฟล์ + แถว 💬 ในแผงตัวละคร)
- หลักจากเอกสารออกแบบ: AI ไม่ได้ตัดสิน เกมตัดสินด้วยสูตร `talkScore` = ฐานคำขอ + 0.5 ความเห็น (`h.rel`) + 0.3 ความไว้ใจ (`h.trust`) + ผลประโยชน์ (เงินที่เสนอ ÷ 5 ไม่เกิน 20) + 10 log2((ชื่อเสียง + 20) ÷ (need + 20)) + นิสัย (`PEOPLE[x].like`) + น้ำเสียง (±5) ยอมเมื่อ > 0
- `ASKS`: `tip` ฐาน 0 (เงิน 2-6 ชื่อเสียง +1 ขอซ้ำได้ทุก 30 วัน) · `loan` −20 (ได้ `PEOPLE[x].loan` บาท เป็นหนี้ ×1.2 ครบ 360 วัน) · `vouch` −20 (ชื่อเสียง +5 + need ÷ 10) · `aid` −40 (ครัวเรือน +30 ข้าว +3) · อย่างหลังสามอย่างขอคนเดิมได้ปีละครั้ง · `none` = คุยทั่วไป ได้ความเห็น ±2 ตามน้ำเสียง
- `talkPrompt(h, who, said, when)` ส่งบัตรตัวละคร (บทบาท เป้าหมายลับ `goal`) สถานะเรา บันทึก 3 บรรทัดล่าสุด และบทสนทนากับคนนั้น 6 คู่ล่าสุด (`h.chat`) · AI ตอบ JSON `{ask, offer, tone, say, yes, no}` · `talk(h, who, said, r, day)` ตัดค่าทุกช่อง เลือกประโยค yes หรือ no ตามสูตร แล้วใช้ผลผ่าน `apply`
- เดือนละ `TALK.perMonth` 3 ครั้ง ไม่กินการกระทำ · หนี้ครบกำหนดใน `monthEnd` (`debts()`): มีเงินจ่ายเอง ความไว้ใจ +10 · ไม่มี = ความเห็น −30 ความไว้ใจ −30 ชื่อเสียง −10
- app.js `heroTalkSend`: `sample.json(prompt, { modelTier: 'quick', cache: false })` คำตอบที่อ่านไม่ได้ไม่นับครั้ง · `sample` ถูกตั้งแม้ไม่มี db แล้ว (เดิมต้องมีทั้งคู่)
- ยังไม่ทำ: คุยกับผู้นำต่างชาติและกรุงศรีในฐานะเจ้าเมือง (ใช้แชทโฮสต์เดิมไปก่อน) · สหาย AI ในโหมดตัวละคร · จับโกหก (ตอนนี้ AI ให้ tone −1 เท่านั้น) · คำขอตำแหน่ง ส่งทัพช่วย ทรยศนาย · เจรจา `parley` ผ่านแชท

### ค่าเมืองละเอียด (hero.js `CARE` + `townCare` · แถว 😌 ในแผงเมือง)
- มีเฉพาะเมืองของผู้เล่น เก็บใน `h.town`: `calm` ความสงบ 0-100 (เริ่ม 60) · `flee` อัตราไพร่หนี 0-60% (ใกล้กรุงเริ่ม 10 ไกลกรุง 25) · `rice` ข้าวในยุ้ง นับเป็นเดือน (เริ่ม 6 สูงสุด 24)
- ทุกเดือนใน `townMonth`: ข้าว −1 (สงคราม −1.5) · ความสงบ ± ตามภาษี (เบา +1 หนัก −2) และเกณฑ์แรงงาน (4 เดือน +2 · 8 เดือน −1) สงคราม −1 ข้าวหมด −5 · ไพร่หนี ± ตามเกณฑ์แรงงาน (±0.5) +1 เมื่อความสงบต่ำกว่า 40 +2 เมื่อรบในหน้าฝน · กำลังพลสำรองรั่วเดือนละ (อัตราหนี ÷ 12)% · ข้าวหมดหรือหนีถึง 30% พลเมืองลดเดือนละ 2%
- ต้นปี (วันหาร 360 ลงตัว) เก็บเกี่ยว: 13.5 เดือน × ฝน (สุ่ม .6-1.2 ด้วย `rnd(h)`) × เกณฑ์แรงงาน (4 เดือน 1.1 · 8 เดือน .85) × ภูมิประเทศ
- ความสงบต่ำกว่า 30 โจรปล้นคลังเดือนละ 10% · ต่ำกว่า 15 มีโอกาส 20% ต่อเดือนที่ชาวเมืองลุกฮือ (พลเมือง −10% ชื่อเสียง −10 ความสงบกลับไป 40)
- คำสั่งใหม่ใน `rule()` จ่ายด้วยเงินตัวละคร: `census` สักเลก 50 บาท กำลังพล +2% ของพลเมือง ความสงบ −5 ปีละครั้ง · `patrol` ปราบโจร ต้องมีทหาร 100 นายในเมือง ความสงบ +10 เดือนละครั้ง · `temple` บูรณะวัด 200 บาท ความสงบ +5 พระ +10 ชื่อเสียง +5 ปีละครั้ง · `grain` ซื้อข้าว 100 บาท +2 เดือน
- ยังไม่ทำ: ขุดคลอง ตลาด กรมการ ส่วยแทนแรง · เมืองอื่นในโลกไม่มีค่าเหล่านี้ · ชนะใจไพร่เมืองที่ยึดมา

### ทัพปราบ 1.5 เท่า (sim.js `march` + hero.js `townMonth`)
- `co.quota = { ฝ่าย: จำนวนคน }` บนประเทศผู้ส่งทัพ: `march` ส่งทัพออกนอกแดนตัวเองไปรบฝ่ายนั้นได้ไม่เกินจำนวนนี้ ทัพที่ใหญ่เกินถูกแบ่ง ส่วนเกินเป็นทัพใหม่เฝ้าบ้าน · ใช้เฉพาะตอนรบกับฝ่ายนั้นฝ่ายเดียวและไม่ถูกบุก · ทัพที่แพ้ถูกส่งชุดใหม่มาแทนจนเต็มโควตา · ไม่มี `quota` = พฤติกรรมเดิมทุกประการ
- hero.js ตั้ง `countries.ayutthaya.quota.hero` ทุกเดือน = max(`TOWN.forceMin` 300, `TOWN.force` 1.5 × ทหารของเรา) ตั้งแต่ยามสงบ ทัพแรกจึงถูกจำกัดด้วย
- การเจรจาหลังรบครบ 12 เดือน (`EVENTS.parley`) มีอยู่แล้วตั้งแต่ขั้นยศ
- ทดสอบ: `hero.test.js` บล็อกแยกตัว (ทัพปราบมากสุด 450 จากกองทัพกรุงศรี 59,958 คน)

### ครอบครัว ความตาย ทายาท และตั้งเมืองใหม่ (hero.js `KIN` + `kin()` · แถว 🎂 ในแผงตัวละคร)
- อายุ: `h.born` เป็นเลขวัน (ไม่มี = อายุ 25 ตอนวัน 0 เซฟเก่าจึงใช้ได้) `ageOf(h, day, who)` · การกระทำใหม่ `marry` (100 บาท ชื่อเสียง 20) และ `pupil` รับศิษย์เอก (50 บาท ชื่อเสียง 50 ศิษย์อายุ 15 มีได้ทีละคน) · `ACTIONS[x].run` ได้ `day` เป็นอาร์กิวเมนต์ที่ 4 แล้ว
- ต้นปีใน `monthEnd` (วันหาร 360 ลงตัว): แต่งงานแล้วมีลูก 20% ลูกไม่รอด 30% · โอกาสตาย = 2% + 0.2% ต่อปีที่อายุเกิน 40 − 1% สำหรับรุ่นแรก (`!h.gen` รู้เรื่องสุขอนามัย) รุ่นแรกรอดถึงอายุ 60 ราว 46%
- ตาย: ทายาท = `heirOf(h)` (ลูกหรือศิษย์ที่ติด `heir` จาก `setHeir(h, i)` ไม่ได้เลือก = คนแรก) รับช่วงในออบเจกต์ `h` เดิม: ชื่อและอายุของทายาท เงิน 80% ชื่อเสียง 50% (+100 ถ้าผู้ตายยศหลวงขึ้นไป) ความเห็นและความไว้ใจที่เป็นบวกเหลือครึ่ง ที่ติดลบอยู่ครบ ยศ มูลนาย ไพร่ ตำแหน่งเจ้าเมืองหาย เมืองของตัวเอง หนี้ และบทสนทนาส่งต่อ `h.gen` +1 · ไม่มีทายาท = `h.dead` ทำอะไรไม่ได้อีก หน้าจอบอกให้เริ่มโลกใหม่
- app.js `heroDay` หยุดเวลาและขึ้น toast ⚰ เมื่อเปลี่ยนรุ่นหรือสิ้นตระกูล · `townMonth` ตั้ง `co.ruler = h.name` ทุกเดือน
- ตั้งเมืองใหม่หลังเสียเมือง: `townBlock` ยอมเมื่อ `h.town.lost` · `h.town.site` = `hero2`, `hero3` ... เป็น id ของจุดบนแผนที่ (ประเทศยังเป็น `hero`) · `settle` ลบประเทศ `hero` เก่าที่ไม่มีจังหวัดก่อนตั้งใหม่ · app.js เก็บจุดเก่าไว้ใน `sim.extraSites` อยู่แล้ว
- ยังไม่ทำ: ตายในสนามรบหรือถูกประหาร · แบ่งมรดกพี่น้อง · ทายาทเด็ก (นับเป็นอายุ 15) · บันทึกความรู้อนาคต · ชื่อเสียงและฉายาตระกูล · แยกตัว (ทาง 1) ซ้ำหลังเสียเมืองยังถูกกันไว้

### ข้ามยุค (hero.js `SKIP` + `skipMonth` · ปุ่ม ⏩ ข้ามเวลา ในแถว 🎂)
- โลกยังจำลองทุกวันตามปกติ (`step` + `chronicle`) app.js `heroJumpRun(policy, years)` เดินทีละปีต่อเฟรม (10 ปีราว 3 วินาที) เรียก `skipMonth` แทน `monthEnd` แล้วเรียก `serviceMonth` และ `townMonth` ตามเดิม
- `skipMonth(h, policy, day)`: รายได้ต่อเดือน = 70% × `h.avg` × ตัวคูณนโยบาย (`h.avg` = รายได้สุทธิเฉลี่ยถ่วง 12 เดือน เก็บใน `monthEnd`) ไม่มีการกระทำและเหตุการณ์สุ่ม · ต้นปี: ความสัมพันธ์เข้าหา 0 ปีละ 5 แล้วเรียก `kin()` (แก่ ตาย มีลูก ทายาทรับช่วง)
- นโยบาย `SKIP.policies`: `trade` รายได้ ×1.3 · `serve` โอกาส 50% ต่อปีที่จะได้ลองเลื่อนยศ (ใช้เงื่อนไขของ `promote`) ความสัมพันธ์กับมูลนายไม่จาง · `hide` รายได้ ×.5 ความสัมพันธ์ไม่จาง · `build` รายได้ ×.5 ได้ครัวเรือน 20 + ชื่อเสียง ÷ 10 และข้าว 1 เดือนต่อปี
- `skipBlock` ข้ามไม่ได้เมื่อ: มีเหตุการณ์ค้าง กำลังตั้งเมือง ออกศึก หรือเมืองอยู่ในสงคราม · ระหว่างข้ามหยุดเองด้วยเงื่อนไขเดียวกันหรือเมื่อสิ้นตระกูล · `skipRisks` คำเตือนในหน้ายืนยัน (ไม่มีทายาท อายุ 50 ขึ้นไป กรุงศรียังไม่ตัดสินเรื่องเมือง มีหนี้)
- หลังข้าม: สรุป (เงิน ชื่อเสียง ยศ เกิด ตาย เหตุการณ์ประวัติศาสตร์ 6 เรื่องล่าสุดจาก `chronicle`) เก็บใน `h.saga` (12 ครั้งล่าสุด) อ่านย้อนได้ที่ 📜 พงศาวดารตระกูล ท้ายแผง
- ยังไม่ทำ: ความสงสัยและความลับรั่ว บันทึกความรู้ ค่าบิดเบี้ยว การลดยศ สรุปเทียบกับประวัติศาสตร์จริง · ข้ามเป็นจำนวนปี (5, 10, 25) ไม่ใช่กระโดดไปจุดลงของยุคถัดไป

### ประวัติศาสตร์บิดเบี้ยว (hero.js `WARP`, `LORE`, `TURNS`, `fateMonth` · แถบ 🔮 ท้ายแผงตัวละคร)
- `h.warp` ค่าบิดเบี้ยว 0-100 ลดปีละ 0.5 · `sureness(h)` ความแม่นของความรู้อนาคต = 100 − warp − 10 × `h.gen` · มีเฉพาะโลกที่เริ่มปี 2200 (`year0` 1657)
- `LORE`: 10 เหตุการณ์ของ `EVENTS_1657` ใน history.js พร้อมวันและคำบอกเล่า (วันคิดเองใน hero.js ด้วย `dayAt` ต้องแก้ให้ตรงถ้าแก้วันใน history.js) · `foresee(st, h)` คืน 3 เรื่องถัดไปที่ยังรู้ แต่ละเรื่องมีเกณฑ์คงที่ ความแม่นต่ำกว่าเกณฑ์เรื่องนั้นหายจากรายการ
- `TURNS` จุดเปลี่ยน 4 เรื่อง (ค่าบิดเบี้ยวตามเอกสาร): `phaulkon` +15 ยศขุนและพระนารายณ์ 20 โอกาส 60% · `mergui` +8 พระนารายณ์ 20 หรือขุนเหล็ก 40 โอกาส 60% · `desfarges` +10 ยศพระ โอกาส 50% · `revolution` +20 พระนารายณ์ 40 โอกาส 60% (หรือเข้ากับพระเพทราชา)
- `fateMonth(st, h)` เรียกทุกต้นเดือนหลัง `monthEnd`/`skipMonth`: 90 วันก่อนเหตุการณ์จริงตั้ง `h.event = 'turn_<id>'` (เฉพาะเรื่องที่ยังรู้) · ผลของตัวเลือกที่มี `bend: id` ทำให้ `choose` เรียก `bend()`: ใส่ id ลง `st.done` (history.js จะไม่ยิงเหตุการณ์นั้น) และเพิ่ม `h.warp`
- ทดสอบ: `hero.test.js` บล็อก warp · `LONG=1 node hero.test.js` เดินโลกจริงถึงปี 2231 แล้วเทียบ (แทรกแซง = ยังเป็นสมเด็จพระนารายณ์ ไม่แทรกแซง = สมเด็จพระเพทราชา)
- app.js: สรุปข้ามเวลาแสดงก่อนป๊อปอัปเหตุการณ์ที่ทำให้หยุด
- ยังไม่ทำ: ผลของค่าบิดเบี้ยวเกิน 30/60/85 ต่อโลก แรงผลักใหญ่ จุดเปลี่ยนอื่นในตาราง (สงขลา มักกะสัน ล้อมบางกอก ชิงราชย์) ทางชิงราชย์เองในปี 2231 บันทึกความรู้ข้ามรุ่น

### สภาขุนนางและความชอบธรรม (hero.js `COURT`, `MOTIONS`, `vote`, `courtMonth`, `LEGIT`, `legit`)
- ยศพระขึ้นไป (`COURT.seat` 5) กลางปี (วัน % 360 = 180) ได้ญัตติ 1 เรื่องจาก `MOTIONS` เป็นเหตุการณ์ `council_<id>` เลือกเห็นด้วย ค้าน หรืองดออกเสียง · เสียงเรา `voice(h)` = ศักดินา ÷ 1,000 + ชื่อเสียง ÷ 500 · ขุนนางอื่น `COURT.npc`: เพทราชา 6 เหล็ก 8 ที่เหลือ 6 (สุ่มข้าง)
- มติขัดพระราชประสงค์ (`M.king`) → ทรงค้านมติ 50% ทุกครั้งที่ค้าน `h.court` (ขุนนางไม่พอใจ) +5 · ลงคะแนนตรงกับใคร ความสัมพันธ์ ±5 (พระนารายณ์ ±3) ข้างเราชนะโดยไม่ถูกค้าน ชื่อเสียง +2
- `courtMonth` (เรียกจาก `fateMonth`): ถ้าเคยช่วยพระนารายณ์ไว้ (`h.bent` มี revolution) และ `h.court` ≥ 30 ต้นปีมีโอกาส 20% ที่พระเพทราชายึดอำนาจ (เปลี่ยน `ruler` ของกรุงศรี ตั้ง `h.coup`)
- `legit(h)`: เลือดกษัตริย์ +40 (`h.blood` ทายาทที่เกิดจากเจ้านายฝ่ายใน) แต่งเข้าราชวงศ์ +20 (`h.wife === 'royal'` ได้เมื่อแต่งงานตอนยศพระยาและพระนารายณ์ 60) พระสงฆ์ 50 ขึ้นไป +20 บุญ (`h.merit` บูรณะวัดครั้งละ 5) เกิน 50 +10 ฮอลันดาคุ้มครอง −20 เคยแยกตัว (`h.rebel`) −10 · ใช้ลดเกณฑ์ `TOWN.equal` ที่กรุงศรียอมรับเมืองอิสระ
- `choose`: `e` ของตัวเลือกเป็นฟังก์ชัน `(st, geo, h) => [ข้อความ, ผล]` ได้แล้ว
- ยังไม่ทำ: ญัตติสั่งโลกจริง (สงคราม สัญญา) · วังหน้า · ชิงราชย์เองและโหมดกษัตริย์ · หัวเมืองแข็งข้อเมื่อความชอบธรรมต่ำ

### ฝ่ายกู้เอกราช (hero.js `FREE`, `colonizer`, `freeMonth`, `riseNeed`, `uprise` · แถว 🔥 ในแผงตัวละคร)
- เข้าโหมดเมื่อเมืองหลวงกรุงศรี (`geo.index.ayutthaya`) มี `controller` เป็นชาติใน `FOREIGN` และผู้เล่นไม่มีเมืองของตัวเองที่ยังอยู่: `freeMonth(st, geo, h)` (เรียกทุกต้นเดือนใน app.js ก่อน `serviceMonth`) ตั้ง `h.free = { by, support, heat, cells, arms }` ล้างยศ มูลนาย ตำแหน่ง ไพร่ · กรุงพ้นมือต่างชาติเอง = ลบ `h.free`
- การกระทำ (ใน `ACTIONS` ใช้โควตาเดือนละ 2 ตามเดิม): `aid` ช่วยชาวบ้าน 20 บาท แรงสนับสนุน +3-6 · `cell` เครือข่ายลับ 50 บาท (สูงสุด 5 แต่ละแห่งแรงสนับสนุน +1 ต่อเดือน ปะทะชนะง่ายขึ้น 10%) ความสงสัย +5 · `arms` ซ่อนอาวุธ 100 บาทต่อ 100 คน ความสงสัย +8 · `raid` ปะทะ (ต้องมีอาวุธ 100) ชนะ 40% + เครือข่าย แรงสนับสนุน +8 แพ้เสียอาวุธ 50 ความสงสัย +10 · `rival` ขออาวุธจากชาติตะวันตกอื่น (ชื่อเสียง 50) สำเร็จ 50%
- ความสงสัยเย็นลงเดือนละ 3 · ทุกเดือนโอกาสถูกกวาดล้าง = ความสงสัย ÷ 300: เครือข่าย −1 อาวุธเหลือครึ่ง แรงสนับสนุน −10
- `riseNeed` เกณฑ์ลุกฮือ: แรงสนับสนุน 60 และอาวุธ ≥ ครึ่งหนึ่งของทหารผู้ยึดครองในจังหวัดกรุง (ขั้นต่ำ 200) ถ้าผู้ยึดครองติดสงครามกับฝ่ายอื่น เกณฑ์ทั้งสองเหลือครึ่ง
- `uprise`: กรุงถูกยึดระหว่างสงคราม = สั่ง `peace` ของ sim (คืนดินแดน พักรบ 5 ปี) · ถูกผนวกแล้ว = คืนจังหวัดให้กรุงศรี หรือ `addRealm` ตั้งกรุงศรีใหม่ถ้าไม่เหลือ (ผู้เล่นเป็น `ruler`) พร้อมพักรบ · ชื่อเสียง +200 `h.freed`++
- ทดสอบ: `hero.test.js` บล็อก resistance (3 กรณี: ยึดระหว่างสงคราม ผนวกแล้ว กรุงศรีไม่เหลือ) · เบราว์เซอร์ `/tmp/pw/t12.mjs` (แก้ save ให้ฝรั่งเศสคุมเมืองหลวง)
- ยังไม่ทำ: เมืองของผู้เล่นเองถูกยึด · คุยกับชาติคู่แข่งผ่านแชท (ตอนนี้ทอยโอกาส) · ถูกจับตัว · แรงกดดันตะวันตกจากค่าความเข้มแข็งของรัฐหลัง พ.ศ. 2369 (ในโลกตอนนี้ชาติตะวันตกแทบไม่เคยยึดกรุงศรีเอง จึงยังไม่เจอโหมดนี้ในการเล่นปกติ) · ผู้เล่นครองอาณาจักรหลังกู้กรุง
- แผงตัวละครบนมือถือ: แถวผูกมิตรและคุยพับอยู่ใน `<details>` "👥 ผู้คน" (ปิดเป็นค่าเริ่มต้น จำสถานะใน `heroPpl`) และ `#hero` สูงไม่เกิน 55vh · จอ 390×800 แผงสูง 383px ตอนเริ่มเกม

### ปุ่มกดในโหมดอาณาจักรและเร่ร่อน (app.js `order`, `pickMap`, `townActs`, `armyActs`, `talkActs`, `placeInfo`)
- ส่งคำสั่ง sim เดียวกับที่แชทใช้ (`command(sim, geo, { by: sim.player, ... })`) แล้วขึ้น toast ผลหรือเหตุผล ไม่เปลี่ยนกติกาของ sim · ไม่แสดงในโหมดตัวละคร (`sim.hero`)
- การ์ดเมืองของเรา: เกณฑ์ 500 นาย (2 ยูนิตดีสุดที่เทคถึง) ต่อเรือ 1 ลำ (เมืองท่า) สร้างอาคาร 5 แบบ ตั้งหมู่บ้านใหม่ (แตะแผนที่) และ ⛺ ย้ายค่ายถ้าเป็นค่ายหลวง
- การ์ดทัพของเรา: 🚩 ยกทัพ (แตะที่หมาย) ↩ ถอยเมื่อกำลังรบ และปุ่มเปิดการ์ดเมืองที่ทัพยืนอยู่ (ทัพบังเมืองตอนแตะ)
- การ์ดเมืองของฝ่ายอื่น: ขอผ่านแดน ขอเป็นพันธมิตร ส่งของขวัญ 50 ขอสงบศึก (ตอนรบกัน) · ประกาศสงครามยังต้องสั่งทางแชท
- `mapPick` แทน `campPick` เดิม: รอแตะแผนที่หนึ่งครั้ง กดเมนู ☰ เพื่อยกเลิก · ทดสอบเบราว์เซอร์ `/tmp/pw/t14.mjs`

### ผังตระกูล (hero.js `elder` + `h.tree` · app.js ปุ่ม 🌳 ในแถว 🎂)
- ตอนผู้นำตาย `kin()` เรียก `elder(h, day, heir)` เก็บ { name, born, died, wife, kids[] (heir = คนที่รับช่วง) } ลง `h.tree` (30 รุ่นล่าสุด) · save เก่าไม่มี `h.tree` = เห็นเฉพาะรุ่นปัจจุบัน
- app.js `heroTree`: ป๊อปอัปใน `#heroEv` วาดทุกรุ่นจาก `h.tree` + รุ่นปัจจุบัน (CSS `.tree` ใน index.html) · ทดสอบ `/tmp/pw/t15.mjs`
- ยังไม่ทำ: รูปหน้า พี่น้องสายรองและหลาน ชื่อคู่ครอง

### เรือนของตระกูลบนแผนที่ (app.js `drawHero` + `h.trail`)
- ซูมไกล: หมุดทอง 🧑 เหมือนเดิม · ซูมใกล้ (s ≥ ~1000): เรือนมุงจากพร้อมป้าย "เรือน<ชื่อ>" นอกกำแพงเมืองด้านตะวันตกเฉียงใต้ · เส้นประสีทองลากผ่านทุกที่ที่เคยอยู่ (`h.trail` 20 จุดล่าสุด `heroDay` เติมเมื่อ `h.prov` เปลี่ยน เทียบกับ `h.at`)

### พื้นผิวพิกเซลตอนซูมใกล้ (app.js `drawGround`, `makeTile`, `groundAt` · แทนชั้น bilinear ที่ลองไว้ก่อนหน้า)
- โลกแบ่งเป็น tile 32×32 "พิกเซลพื้น" (`PG` = RES ÷ 16 องศา) วาดครั้งเดียวจากสีของ raster เดิม (`R.px`) แล้วแคชใน `TILES` (สูงสุด 700, สร้างไม่เกิน 10 tile ต่อเฟรม) แสดงเมื่อ `cam.s` ≥ ~400-600
- `groundAt` อ่านสีจากตำแหน่งที่บิดด้วย value noise (±0.45 ช่อง) ขอบชายฝั่ง แม่น้ำ และทุ่งจึงไม่ตามตาราง · ลาย: น้ำมีริ้วคลื่น ตลิ่งเข้ม เขียวมีกอหญ้าและพุ่มไม้ ดินแห้งมีจุดประ · แยกประเภทจากสี (ฟ้า = น้ำ เขียว = พืช)
- บ้านที่ตกบนน้ำ (`!landAt`) มีแพไม้รองใต้ (เรือนแพ)
- ยังไม่ทำ: แม่น้ำต่อเนื่องเป็นเส้นโค้งจริง ร่องนา หน้าผา ถนนและสะพานในเมือง ต้นไม้และบ้านแบบสไปรต์พิกเซล

## สภาครอบครัวประจำปี (17 ธ.ค.)

- ทุกสิ้นปี (ถ้ายังไม่ตายและไม่มีเหตุการณ์ค้าง) `homeYear(h, day)` ใน hero.js เปิดเรื่องของบ้านหนึ่งเรื่องจาก `HOUSE`: อนาคตของลูก (`path`) แขกมาพัก (`guest`) ลูกออกเรือน (`wed`) พินัยกรรม (`will`) ทำบุญบ้าน (`rite`) เล่าความลับของตระกูล (`secret`). ไม่ซ้ำเรื่องเดิมสองปีติด (`h.lastHome`).
- ค่าตั้งต้นทั้งหมดอยู่ใน `HOME` ต้นไฟล์. ค่าใหม่ของตัวละคร: `h.warm` ความกลมเกลียว (-100..100), `h.will` (`one`/`split`), ลูกมี `school`/`work`/`wed`.
- ผลที่ตามมา: ลูกช่วยงานได้เงินปีละ `HOME.help` ต่อคน, ลูกเรียนวัดทำให้ทายาทรับชื่อเสียงเพิ่ม `HOME.school`, มรดกเงินคิดจาก `estate(h)` (พินัยกรรม + ความกลมเกลียว), เล่าความลับให้ทายาทช่วยลดความคลาดเคลื่อนของความรู้ข้ามรุ่น.
- `choose()` คืน `{title, said, changes[]}` แล้ว app.js แสดงหน้าต่าง "สิ่งที่เปลี่ยน" (`heroDone`) ต้องกด "รับทราบ" หนึ่งครั้ง. ใช้กับทุกเหตุการณ์ ไม่เฉพาะสภาครอบครัว.
- สูตรตัดสินทั้งหมด ไม่มี AI. ทดสอบ: บล็อกสุดท้ายของ hero.test.js (`home ok`).
- ยังไม่ทำ: แบ่งงานให้คนในบ้านตามนิสัย, เรือนที่โตได้, เรื่องของบ้านที่ขึ้นกับเหตุการณ์โลก.

## ฉากเมืองแบบสไปรต์พิกเซล แยกตามยุค (18 ธ.ค.)

- `sprites.js` (ไฟล์ใหม่ ต้องส่งขึ้น artifact ด้วย): `SPRITES` คือรูปพิกเซลที่วาดด้วยโค้ดบนกริดเล็ก แคชครั้งเดียวต่อชื่อ (`sprite(name)`), `kitOf(year, lon, lat)` เลือกชุดรูปตามยุคและภูมิภาค (เก่า: sea/west/plain, `ERA.modern` 1870, `ERA.future` 2050), `landmarks(name)` คือสิ่งก่อสร้างเฉพาะเมือง (อยุธยา: ปรางค์ วัง เจดีย์) ซึ่งอยู่ทุกยุค.
- เพิ่มสิ่งก่อสร้างเฉพาะ: เพิ่มหนึ่งรายการใน `SPRITES` แล้วใส่ชื่อใน `KITS` (ตามยุค) หรือ `LANDMARK` (ตามเมือง). ถ้ามีชุดรูปสำเร็จ ให้เปลี่ยน fn วาดเป็น drawImage ของรูปนั้น ส่วนอื่นไม่ต้องแก้.
- app.js `drawCity`: เมื่อ `cam.s >= SPR_MIN` (2000) และเมืองปกติหรือถูกล้อม จะวาดเรือนเป็นสไปรต์เรียงหลังมาหน้า (`a.order`) มีเงา ต้นไม้ กำแพงเป็นท่อน (`ring`) เรือ. ไฟไหม้ ซาก และกำลังบูรณะยังใช้รูปแบนเดิมเพราะมีแอนิเมชันอยู่แล้ว. ป่ารอบนอก (`drawTrees`) ใช้สไปรต์ต้นไม้ของชุดเดียวกัน.
- คุม RAM/CPU: สไปรต์ราว 26 รูปขนาดไม่เกิน 28x32 พิกเซล (ต่ำกว่า 100 KB), กระเบื้องพื้น `TILES` จำกัด 700 แผ่นและล้างทิ้งเมื่อซูมออกต่ำกว่า 300, ตัวคุมเฟรม `lite` ใน `frame` (เฉลี่ยเฟรมช้ากว่า ~30fps จะตัดคนเดิน เรือ ต้นไม้ในเมือง ป่าครึ่งหนึ่ง และสร้างกระเบื้องใหม่เฟรมละ 3 แทน 10 แล้วคืนเมื่อกลับเกิน ~45fps).
- ทดสอบ: `node sprites.test.js` (อยู่ใน npm test แล้ว), สคริปต์เบราว์เซอร์ t18 ตั้ง `ERA.modern = 0` / `ERA.future = 0` เพื่อดูยุคอื่น.
- ยังไม่ทำ: เมืองแบ่งขั้นหน้าตา (หมู่บ้าน/เมือง/กรุง) นอกจากจำนวนเรือน, เรือนของตระกูลแบบสไปรต์ที่โตได้, ชุดรูปเฉพาะจีน อินเดีย อิสลาม, เรือนแพบนแม่น้ำ (`landAt` มองแม่น้ำเป็นบก).

## อาคารตามสิ่งที่สร้าง และตำแหน่งไม่ทับน้ำ (18 ธ.ค.)

- สิ่งที่ผู้เล่นสร้าง (`BUILDINGS` ใน sim.js: farm market barracks hospital fort) มีรูปในฉากสไปรต์ ผ่าน `b` ของแต่ละชุดใน sprites.js `KITS` (ยุคเก่า/ใหม่/อนาคตคนละรูป). `simView` ส่งระดับมาใน `blv`; วาดหนึ่งรูปต่อระดับ (สูงสุด 3), ไร่นาเป็นแปลงนานอกกำแพง (5 + 2 ต่อระดับ), ป้อมระดับ 2 ขึ้นไปมีหอรบบนกำแพง. sprites.test.js บังคับว่าสิ่งก่อสร้างทุกชนิดต้องมีรูปในทุกชุด.
- ตำแหน่ง: `dryAt(lon, lat)` อ่านจากพื้นพิกเซลจริง (แม่น้ำนับเป็นน้ำ), `settleTown(a)` รันครั้งเดียวต่อที่ตั้งเมือง ย้ายเรือนที่ตกน้ำไปฝั่งที่ใกล้สุด เหลือ 1 ใน 6 ที่ชิดตลิ่งเป็นเรือนแพ (`h.raft`). สิ่งก่อสร้าง อาคารเฉพาะเมือง แปลงนา และคนเดินใช้ `dryNear`/`dryAt` เช่นกัน.
- กำแพงสไปรต์เว้นช่องตรงน้ำ (`a.wet`) มีหอประตูน้ำสองฝั่ง; กำแพงเส้นแบนตอนซูมกลางยังเป็นวงเดียว.
- ยังไม่ทำ: อาคารยังไม่เรียงหลังมาหน้ารวมกับเรือน.

## ยกระดับกราฟิกสไปรต์ (18 ธ.ค.)

- sprites.js `polish()` รันครั้งเดียวต่อรูป: ขยายกริดสองเท่า ลงแสงจากซ้ายบน (ขอบบน/ซ้ายสว่าง ขอบขวา/ล่างมืด ครึ่งขวามืดลงหนึ่งระดับ) เกรนเล็กน้อย และเส้นขอบเข้ม ค่าปรับอยู่ใน `LOOK`. รูปใหม่ทุกชิ้นได้สไตล์เดียวกันเองโดยไม่ต้องวาดเงาเอง. `c.k = 2` บอก `spr()` ว่ากริดถูกขยาย.
- app.js: ทางเดินดินจากใจกลางเมืองถึงเรือนทุกหลังที่สี่ (เฉพาะทางที่ไม่ข้ามน้ำ) และเงาทอดไปทางขวาล่างตามทิศแสง.
- แนวทางถัดไปถ้าจะให้ใกล้งานวาดมือขึ้น: เพิ่มรายละเอียดในรูปหลัก (เรือน วัด) ที่กริด 24-32, รั้วและสะพาน, คนและสัตว์แบบสไปรต์, หรือเสียบชุดรูปสำเร็จที่มีสิทธิ์ใช้.

## ชุดรูปอยุธยาแบบละเอียด (18 ธ.ค.)

- ผู้ใช้ติว่ารอบ `polish()` เป็นแค่ใส่เส้นขอบ จึงวาดใหม่ทั้งชุด: sprites.js `HI` (17 รูป: เรือน 2 แบบ เรือนแพ วัด ปรางค์ เจดีย์ วัง ต้นตาล ต้นไม้ รั้วไม้ กำแพงอิฐ หอรบ เรือ นา ตลาด ค่ายทหาร โอสถศาลา) วาดที่กริดสองเท่า วัสดุละ 4 เฉด แสงจากซ้ายบน ด้วยตัวช่วย `roof` (หลังคาเป็นชั้น) `wall` (ฝา) `blob` (ทรงกลมไล่เฉด) `ngao` `stilts` `ladder`.
- รูปละเอียด (ธง hi) ไม่ผ่านการลงแสงอัตโนมัติ ได้แค่เกรนกับเส้นขอบ. ชุดตะวันตก ที่อื่น ยุคใหม่ ยุคอนาคต ยังเป็นรูปหยาบ + ลงแสงอัตโนมัติ: วาดใหม่ด้วยตัวช่วยเดียวกันได้ทีละชิ้น.
- ดูทั้งชุดเร็ว ๆ: สคริปต์ /tmp/pw/sheet.mjs (import sprites.js ในหน้าเว็บแล้ววาดขยาย 4 เท่า).
- อาคารเฉพาะเมืองวาดทับเรือน (`late`) จะได้ไม่ถูกบัง.

## ชุดรูปหลายวัฒนธรรมตามยุค (18 ธ.ค.)

- sprites.js เขียนใหม่: ไม่มีรูปหยาบและการลงแสงอัตโนมัติแล้ว ทุกรูป (58 รูป) วาดมือด้วยตัวช่วย `px/roof/wall/blob` และ `win/arch/bricks/tiers/ngao/stilts/ladder/flag` แล้วได้เกรนกับเส้นขอบใน `sprite()`.
- `KITS` 10 ชุด: sea (อุษาคเนย์) west china india islam africa america steppe + modern + future. `cultureOf(lon, lat, owner)` เลือกวัฒนธรรมจากกล่องพิกัด และจากเจ้าของสำหรับชนพื้นเมืองอเมริกา (`NATIVE`). `kitOf(year, lon, lat, owner)`.
- สิ่งที่ผู้เล่นสร้าง (`b`) ในยุคเก่าทุกวัฒนธรรมยังใช้ชุดเดียว (`OLD` หน้าตาแบบอุษาคเนย์), กำแพงยุคเก่าใช้อิฐ/รั้วไม้ชุดเดียว. ยุคใหม่และอนาคตมีของตัวเองครบ.
- sprites.test.js: ทุกชุดต้องมีรูปครบ ทุกรูปต้องถูกใช้ ทุกรูปต้องวาดได้ และจุดตัวอย่าง 12 เมืองต้องได้วัฒนธรรมที่ถูก.
- ดูรูป: /tmp/pw/sheet.mjs <ไฟล์ออก> <ชื่อคั่นด้วยจุลภาค>, /tmp/pw/t19.mjs ถ่ายเมืองจริงของแต่ละวัฒนธรรม (เปิดหมอกด้วย `sim.seen`).
- ยังไม่ทำ: ญี่ปุ่น/เกาหลีใช้ชุดจีน, ยุคใหม่/อนาคตยังไม่แยกตามวัฒนธรรม, ธงเมืองทับอาคารกลางเมือง.

## ผังเมืองแบบวางแผน และอาคารเฉพาะอาณาจักร (18 ธ.ค.)

- ผู้ใช้ติว่าเมืองรก อยากได้ผังแบบเกมสร้างเมือง. app.js `LOT` + `settleTown(a, s)`: เรือนอยู่บนล็อตของตารางถนน (ถนนทุกคอลัมน์ที่ 4 และทุกแถวที่ 3) เรียงจากใกล้ที่ตั้งเมืองออกไป เฉพาะบนบก ล็อตริมตลิ่งสลับเป็นเรือนแพ. ใจกลาง (`a.core`) คือจุดใกล้สุดที่ลานทั้งลานอยู่บนบก. `a.blots` คือล็อตที่กันไว้ให้สิ่งที่ผู้เล่นสร้าง. `a.far` ทำให้กำแพง (`Rw`) ล้อมเรือนหลังนอกสุด.
- `townRoads(a, rw)`: ถนนเป็นช่วงบนบก แคชตามขนาดเมือง ถนนหลักสองเส้นกว้างกว่าและมีสะพานไม้ข้ามน้ำช่วงสั้น (ไม่เกิน 8 จุด). ลานกลางเมืองปูหิน อาคารสำคัญเรียงบนลาน ธงอยู่มุมลาน.
- ขนาดสไปรต์ลดเป็น `u = hs * .12` ให้พอดีล็อต.
- อาคารเฉพาะอาณาจักร: sprites.js `REALM` (id ประเทศ -> ชื่อรูป) 35 อาณาจักร 34 รูปใหม่ ตั้งในเมืองหลวงของอาณาจักรนั้นทุกยุค ไม่ว่าใครยึด (`simView` ส่ง `realm` = ประเทศที่มีเมืองหลวงในจังหวัดนั้น). อาณาจักรที่ยังไม่มี: ดูรายชื่อประเทศใน era.js เทียบกับ `REALM`.

## ผังเมืองแบบยุคกลาง แทนตาราง (18 ธ.ค.)

- ผู้ใช้ไม่เอาทั้งแบบโปรยมั่วและแบบตาราง ("บ้านจัดสรร"): ต้องการเมืองโตตามธรรมชาติแบบยุคกลาง อาคารมีสัดส่วน. ส่วน "planned towns" ข้างบน (LOT/townRoads/ตาราง) ถูกลบแล้ว.
- app.js `BURG` + `settleTown(a, s)`: ถนนหลักคดเคี้ยว 3 เส้นออกจากลาน (`a.core`), ถนนวงแหวน 2 วงรอบที่ตั้งเมือง, ถนนแยกออกจากวงแหวน (4 และ 7 เส้น). เรือนเกาะสองข้างถนน มีแถวหลังเมื่อมีที่ เว้นระยะ `BURG.gap` ไม่ทับถนน (`BURG.clear`) ไม่ลงน้ำ (ริมตลิ่งบางหลังเป็นเรือนแพ) เรียงจากที่ตั้งออกไป. สุ่มด้วย seed จาก id เมือง จึงได้ผังเดิมทุกครั้ง.
- สัดส่วน: `h.mid` (ใจกลาง) เรือนใหญ่กว่าและเป็นแบบที่สองมากกว่า ต้นไม้น้อย; ชานเมืองเรือนเล็ก ต้นไม้มาก. ลานเป็นรูปทรงไม่เรียบ ขนาดตามจำนวนอาคารสำคัญ (`a.pw`, `a.ph`).
- ถนนวาดเป็นเส้นโค้งเฉพาะช่วงบนบกและในเขตกำแพง; ถนนหลักข้ามน้ำช่วงสั้นด้วยสะพานไม้. ถนนที่ออกนอกเมือง (`rd.gate`) เปิดช่องประตูในกำแพง มีหอสองข้าง (ใช้กลไกเดียวกับประตูน้ำ `a.wet`).

## ขนาดเมืองตามประชากร และกำแพงเฉพาะเมืองใหญ่ (18 ธ.ค.)

- `houseCount` เป็นสเกลลอการิทึมของประชากร (300 คน = 6 หลัง, ล้านคน = 150 หลัง) หมู่บ้าน เมือง นคร มหานคร จึงต่างขนาดกันชัด. ประชากรมาจากเศรษฐกิจใน sim.js ที่มีอยู่แล้ว (โตรายเดือนถึงเพดาน `capOf`: ไร่นาเพิ่มเพดานและอัตราโต ตลาดเพิ่มเพดานและภาษี ภูมิประเทศ สินค้า คลังติดลบทำให้หด) ภาพจึงโตตามเศรษฐกิจเอง.
- ตลาดแต่ละระดับเพิ่มสัดส่วนเรือนแบบมีฐานะ.
- กำแพงที่ตาเห็น (`wl` ใน drawCity): หมู่บ้านต่ำกว่า 2,000 ไม่มีกำแพงเว้นแต่ป้อมระดับ 2+, เมืองต่ำกว่า 10,000 ได้แค่รั้วไม้เว้นแต่ป้อมระดับ 2+, เมืองหลวงและเมือง 10,000+ ตามระดับป้อมจริง. เป็นเรื่องภาพอย่างเดียว ระบบรบยังนับป้อมตามเดิม (ข้อมูลตั้งต้นให้ป้อมระดับ 1 กับแทบทุกเมือง).
- สคริปต์ /tmp/pw/t20.mjs ถ่ายเมือง 4 ขนาด.

## เส้นทางค้าทางเรือ (ระบบเรือ ชิ้นแรก)

- คำสั่งใหม่ `command {type:'trade', by, prov, to, n}` ใน sim.js: `prov` คือเมืองท่าที่เราควบคุม `to` คือเมืองท่าปลายทาง (ของใครก็ได้ที่ไม่ได้รบกัน) `n` คือจำนวนเรือ (ไม่ใส่ = เต็มเพดาน, 0 = เลิก) เก็บใน `co.routes = [{from, to, n, way, km}]`
- ค่าตั้งต้นใน `RULES`: `tradeShip .25` ต่อลำต่อเดือน, `tradeCap 10` ลำต่อเส้น, ยิ่งไกลยิ่งได้ (`1 + km/tradeFar 1500` สูงสุด `tradeFarMax 3` เท่า), สินค้าสองท่าต่างกันคูณ `tradeMix 1.5`, เจ้าของท่าปลายทางได้ `tradeShare .5` รายได้คิดด้วย `tradeGain(geo, r)` แล้วบวกเข้า `trade[id]` ในรอบเศรษฐกิจรายเดือน
- หยุดจ่ายเมื่อ: ถูกปิดอ่าว รบกับเจ้าของท่าปลายทาง หรือท่าใดท่าหนึ่งปิดเมือง เรือที่เสียไปตัดออกจากเส้นทางล่าสุดก่อน เสียท่าต้นทาง (หรือย้ายค่าย) เส้นทางจบ
- เรือบนเส้นทางค้ายังนับเป็นกองเรือของอาณาจักร (ขนทัพและรบได้เหมือนเดิม) ระบบทัพเรือเดิมไม่ถูกแก้
- `seaWay(geo, a, b)`: หาทางทะเลจริงด้วย BFS บนช่องทะเล 0.25° ในกรอบรอบสองท่า (`SEA`) แล้วดึงเส้นให้ตรงเท่าที่ไม่ตัดแผ่นดิน อ้อมทวีปไม่ได้ (เช่น ยุโรปมาเอเชีย) จะตอบว่าไม่มีทางเรือ
- app.js: ปุ่ม "⚓ เปิดเส้นทางค้า" และ "✕ เลิกค้า …" บนการ์ดเมืองท่าของเรา (`townActs`), เรือค้าแล่นไปกลับตาม `r.way` (`simFleets`, สำเภาหรือเรือสินค้ายุโรป), มีเรือแล้วมองเห็นเมืองท่าที่เรือไปถึง (`explore`)
- สั่งทางแชทได้ (เพิ่มใน `orderGuide`) ทดสอบใน sim.test.js ท้ายไฟล์ สคริปต์เบราว์เซอร์ t21
- ยังไม่ทำ: อาณาจักร AI เปิดเส้นทางเอง, โจรสลัดและการปล้นเรือค้า, สินค้าเฉพาะที่ได้จากการค้า (เช่น ซื้อเหล็ก), โหมดตัวละคร (hero) ลงทุนเรือค้า, เส้นทางข้ามทวีป

## โจรสลัดและเรือคุ้มกัน (ระบบเรือ ชิ้นที่สอง)

- `RULES.pirateRisk .04` ต่อ 1,000 กม. ต่อเดือน สูงสุด `pirateMax .25`; `pirateOdds(co, r)` คือโอกาสถูกปล้นของเส้นทาง r
- เรือคุ้มกัน = เรือของอาณาจักรที่ไม่ได้อยู่บนเส้นทางค้า (`co.ships` ลบผลรวม `routes[].n`) ความเสี่ยงลดตามสัดส่วน คุ้มกันเท่าจำนวนเรือค้า = ไม่เสี่ยง
- ถูกปล้น: เรือค้าจม 1 ลำ (ทั้ง `co.ships` และ `r.n`) เส้นทางนั้นไม่ได้เงินเดือนนั้น ออกเหตุการณ์ `{t:'pirate', by, prov, from}` (ข่าวใน app.js, อยู่ใน `LOGGED`)
- แสดง ☠% บนปุ่มเลิกค้า ในข้อความตอนเปิดเส้นทาง และในการ์ดกองเรือค้า
- ยังไม่ทำ: ปุ่มเลือกจำนวนเรือต่อเส้นทาง (ตอนนี้ปุ่มส่งเรือว่างทั้งหมด จะกันเรือไว้คุ้มกันต้องสั่งจำนวนทางแชท หรือต่อเรือเพิ่มทีหลัง), รังโจรสลัดบนแผนที่ที่ไปปราบได้, โจรสลัดปล้นอาณาจักร AI (AI ยังไม่มีเส้นทางค้า)

## ป้ายราคา และเส้นทางเดินทัพตามแผ่นดิน

- `PRICE.ships/build/recruit` ใน sim.js คือสูตรราคาเดียวที่ทั้งคำสั่งและปุ่มบนการ์ดเมืองใช้ (รวมค่าของนำเข้า ×1.5 เมื่อขาดวัสดุ และส่วนลดเหล็ก) ป้ายบนปุ่มจึงตรงกับเงินที่ถูกหักเสมอ
- `cellWay` (เดิมคือ `seaWay`) ใช้ได้ทั้งทะเลและบก: `landWay(geo, a, b)` หาทางบนช่องแผ่นดิน 0.1° ระหว่างเมืองติดกัน อ้อมอ่าวและทะเล
- app.js `legWay(a, b)` (แคชต่อคู่เมือง) + `wayCut`: `simStacks` วางตำแหน่งทัพและเส้นประตามทางนี้ ขาที่ข้ามทะเลใช้ `seaWay` และกองเรือลำเลียงแล่นตามทางเดียวกัน เป็นการวาดเท่านั้น ระยะทาง จำนวนวัน และกติการบยังมาจาก `geo.adj` เหมือนเดิม
- ยังไม่ทำ: ภูมิประเทศ (ภูเขา ป่า) ยังไม่ทำให้เส้นทางอ้อม, แม่น้ำยังข้ามได้ตรงๆ, ช่องละ 0.1° ทำให้เส้นเฉี่ยวน้ำตื้นริมฝั่งได้เล็กน้อย, สคริปต์เบราว์เซอร์ t23

## เส้นทางเดินทัพตามภูมิประเทศ (ส่วนการวาด)

- ของเดิมมีอยู่แล้ว (งานข้อ 1 ภูมิประเทศ): `geo.adj` ยืดระยะตาม `TERRAIN[..].march` ของสองเมือง และ `route()` เลือกทางที่ถึงเร็วสุด จำนวนวันจึงสนภูมิประเทศอยู่แล้วในระดับจังหวัด
- ที่เพิ่ม: `cellWay` เป็น A* ถ่วงน้ำหนักเมื่อมี `G.cost`; `LANDWAY.cost` = ตัวคูณ march ของภูมิประเทศ ณ ช่องนั้น + ความสูงสันเขา × `hill 4` + `ford 3` ถ้าช่องนั้นมีแม่น้ำ (`onRiver` ใน terrain.js) เส้นที่วาดจึงเลี่ยงสันเขา เดินตามที่ราบ และข้ามแม่น้ำน้อยครั้ง เป็นการวาดเท่านั้น
- เวลา: เฉลี่ย 3.5 มิลลิวินาทีต่อขา (สูงสุด 18) คิดเมื่อมีทัพเดินขานั้นครั้งแรกแล้วแคชใน `legWays`
- การ์ดทัพ: "ทางช้าเพราะผ่าน ⛰ หุบเขา …" จาก `stack.via`
- ยังไม่ทำ: เวลาเดินจริงยังคิดระดับจังหวัด (ไม่ได้คิดตามเส้นที่วาด), แม่น้ำยังไม่ทำให้เดินช้าในกติกา

## เทคกับสิ่งก่อสร้าง (ชิ้นแรก)

- `maxLv(co, k)`: ระดับสูงสุดของสิ่งก่อสร้าง = `maxLevel 3` + 1 ต่อทุก `techPerLevel 2` ระดับเทคที่เกิน 2 (เทค 8 = ระดับ 6, เทค 10 = 7) ป้อมคงที่ 3 เพราะกติกาล้อมเมืองเขียนไว้สำหรับกำแพง 0 ถึง 3
- สร้างเร็วขึ้น: จำนวนวัน ÷ (1 + `techBuild .15` × ระดับเทคที่เกิน 2) เทค 8 สร้างเร็วขึ้นราว 1.9 เท่า
- โอสถศาลาระดับสูง: ผลลดโรคไม่ต่ำกว่า 10% ของปกติ (`health` มีเพดาน)
- ปุ่มบนการ์ดเมืองแสดง "ระดับถัดไป/สูงสุด" และ "(สูงสุด)" เมื่อเต็ม
- ยังไม่ทำ: สิ่งก่อสร้างใหม่เฉพาะยุค (โรงงาน ทางรถไฟ ท่าเรือ มหาวิทยาลัย), ผลผลิตต่อระดับที่ดีขึ้นตามเทค, รูปสไปรต์ระดับ 4 ขึ้นไป

## ทรัพยากรสามทาง เมนูทรัพยากร และข้าหลวงมาถามตัว (18 ธ.ค.)

- **ซื้อของผ่านเรือค้า** (sim.js ในลูปเส้นทางค้ารายเดือน): เดือนที่เส้นทางจ่ายเงิน เรือนำสินค้าของเมืองท่าปลายทาง (`res` และ `deep` ถ้าเจ้าของเมืองมีเทคเห็น) เข้า `co.goods` และจดไว้ใน `co.bought` เดือนที่ถูกปล้น ปิดอ่าว รบกับผู้ขาย หรือปิดประตูเมือง ของไม่มา เรือ 1 ลำก็พอ ยังไม่คิดราคาต่อชนิด
- **สมุดทรัพยากร** `goodsBook(st, geo, me)`: ทุกชนิดใน `GOODS` พร้อม `lock` (เทคที่ต้องถึง) `have` (`own`/`buy`) และแหล่งใกล้สุดสามแบบ `free` (ที่ว่าง ไปตั้งเมือง) `port` (เมืองท่าที่ค้าได้) `held` (เมืองที่ต้องยึด) หน้าจอ: เมนู ☰ → "📦 ทรัพยากรของโลก" (`renderGoods`, `#goodsSheet`, แถวเป็น `<details>` กดแล้วมีปุ่มพาแผนที่ไปที่แหล่ง) ยังไม่กรองตามหมอกสงคราม
- **เจ้าแผ่นดินข้างเคียง** (ผู้เล่นเท่านั้น): `landlord()` = ฝ่ายที่มีแดนใกล้เมืองหลวงเราที่สุดในระยะ `envoyKm` ถ้าเขาแข็งกว่าเรา `envoyMight` เท่า อยู่ใกล้ครบ `envoyDays` ข้าหลวงมา (`st.envoy`, เหตุการณ์ `envoy`, นาฬิกาหยุด) คำสั่ง `{type:'answer', pick: submit|rent|free|leave, tone}` ตัดสินด้วย `envoyScore` (แสดงคะแนนบนปุ่ม) ผลเก็บใน `co.tie = {to, k: vassal|tenant|free|defied|leaving, due}` ผู้เช่าจ่าย `rentTax` ไม่ตอบใน `envoyWait` วันหรือไม่ย้ายตามสัญญา = แข็งเมือง ครบ `envoyGrace` เขาประกาศสงคราม AI ไม่เลือกผู้เช่าหรือผู้ที่ตนรับรองเป็นเหยื่อ ย้ายออกพ้นระยะแล้วล้างสถานะ หน้าจอ: `openEnvoy` (`#envoySheet`, เมนู "🤝 เจ้าแผ่นดินข้างเคียง") พิมพ์ตอบในแชทได้ (อยู่ใน `orderGuide`, `tone` ขยับคะแนนได้ไม่เกิน `envoyTone`)
- ทดสอบ: sim.test.js บล็อก goods book และ lord of the land; เบราว์เซอร์ /tmp/pw/t24.mjs
- ยังไม่ทำ: ทูตสัญจร ส่วยสามปี เกณฑ์ทัพ ส่งส่วยสองฝ่ายฟ้า ราคาสินค้านำเข้า ค้าทางบก AI ถามตัวกันเอง

## การทูตขั้น 2 ถึง 8 และแผนที่โฟกัสเอเชียตะวันออก (18 ธ.ค.)

ผู้ใช้สั่ง "ทำให้หมดไปเลย" ทุกข้อเป็นชิ้นแรก ค่าทั้งหมดอยู่ใน `RULES` ต้น sim.js

- **คณะทูต** คำสั่ง `mission {to, ask, gift, pledge, tone}`: `ASKS` (greet pact access alliance vassal submit china), `PLEDGE` (oath hostage marriage), คะแนน `missionScore()` (สูตรตัดสิน ไม่สุ่ม ยกเว้นถูกปล้นกลางทาง), เดินทาง `missionDays` (มีโทรเลขในเมืองหลวง = 1 วัน), ผลลง `co.known` `co.pacts` `co.overlord` `co.lord2` `co.pledge`; เกียรติ `honor()` ลดเมื่อผิดคำ (`declare` ทั้งที่มีคำมั่น/สงบศึก)
- **สาส์น** `st.mail` + `MAIL` (tribute levy side friend threat factory runaway refuge), คำสั่ง `reply {id|kind, pick}`, ไม่ตอบใน `letterDays` ใช้คำตอบตั้งต้น; ส่วยเมืองขึ้นของผู้เล่นสะสมเป็นรอบ `tributeDays` (`co.trib`); AI จะรุกผู้เล่นต้องส่งคำขู่ก่อน
- **ประชากรมีที่มา**: เกิด (`birth`) + ชนบทเข้าเมือง (`ruralPull` จาก `p.pop`) + ย้ายข้ามเมืองตามคะแนน `life()`; `s.flow` เก็บที่มาให้การ์ดเมือง (`flowLine` ใน app.js); สงบศึก `folk: true` กวาดต้อนคน
- **ข้อดีข้อเสียฝ่าย** `perksOf(co)` / `factionBook()`; ฝ่าย AI: โบนัสตาม `co.crew` (ลูกเรือแก่/ป่วย ไม่เพิ่ม), `strange` ลบคะแนนทูต, เทครั่ว `leak`
- **อาคารยุคหลัง** ใน `BUILDINGS`: foundry shipyard mill press works harbour telegraph power university (มี `tech`, บางหลังต้องติดทะเล, `matsFor` ต้องมีเหล็ก/ถ่านหิน); รูปใน sprites.js `LATE`
- **คาราวาน** `trade {land: true}`: ต้องมีสัญญาการค้า (`pactWith`), โจรป่า `banditRisk`, ผ่านแดนศัตรูไม่ได้; เส้นทางเรือที่ไม่มีสัญญาได้ `tradeNoPact` 60%
- **จิ้มก้องจีน** ask `china` + `chinaWay`
- **เขตเล่น** `REGION` (lon 88–150, lat −12–50) `inRegion` `provIn`: ผู้เล่นยกทัพ ตั้งเมือง ย้ายค่าย ค้า ส่งทูตออกนอกเขตไม่ได้ (`FAR`); โลกนอกเขตยังเดินตามประวัติศาสตร์และเข้ามาหาเราได้; app.js `explore` ไม่เปิดหมอกนอกเขต, `clampCam` ล็อกกล้อง, เริ่มเกม/สวมฝ่ายนอกเขตไม่ได้ (`setupTap`/`conjure`)
- หน้าจอ: ปุ่ม "✉ ส่งคณะทูต" บนการ์ดฝ่าย (`openMission`), เมนู ☰ "✉ สาส์นและเจ้าแผ่นดิน" (`openEnvoy`), "🧭 ฝ่ายของเรา" (`openFaction`), อาคารยุคหลังพับใน `<details class="era">`, `drawCaravans`
- ทดสอบ: sim.test.js บล็อก missions/tribute/population/buildings/caravans/china/region; เบราว์เซอร์ /tmp/pw/t25.mjs t26.mjs
- ยังไม่ทำ: ทูต/ตัวประกันเป็นตัวละคร, ทางรถไฟ/สนามบิน, AI ใช้คณะทูต คาราวาน อาคารยุคหลัง, ข่าวผิดคำเดินทางช้า, รูปอาคารยุคหลังแยกวัฒนธรรม, ราคาสินค้าที่ซื้อ, สมดุลระยะยาว (ประชากรโลกลดราว 0.3% ต่อปีเมื่อปล่อยนิ่ง)

## สำรวจหาแร่ (18 ธ.ค.)

- คำสั่ง `prospect {by, prov}` ในแดนที่เราคุม จ่าย `prospectCost` รอ `prospectDays` โอกาส `oreOdds` = `prospectOdds` × ภูมิประเทศ (หุบเขา 2.5 ป่า 1.5 ที่ราบลุ่ม .5) เจอของจาก `ORE` (เหล็กสามในห้า ดีบุก ทอง) เก็บใน `p.mine` เข้า `co.goods` และนับเป็นแหล่งของเราใน `goodsBook`; ไม่เจอได้ `p.dug` ลองซ้ำไม่ได้
- ปุ่ม "⛏ สำรวจหาแร่" บนการ์ดเมือง (เมืองเท่านั้น จังหวัดที่ไม่มีเมืองยังสำรวจผ่านปุ่มไม่ได้), เหตุการณ์ `prospect`
- เหล็กที่ตั้งไว้ใน era.js `RES_AT`: ลพบุรี ทังล็อง

## งานเหมาชุด: โรลเพลย์นักเดินทางข้ามเวลา (22 ธ.ค.)
ทิศทางจากผู้ใช้: คนจากอนาคตพร้อมอุปกรณ์ไฮเทค เอาตัวรอดก่อน แล้วสร้างอาณาจักรของตัวเอง สเกล นาโน (ตัวเอง สหาย ค่าย) ไมโคร (เมือง) มาโคร (อาณาจักร มอบงานเล็กให้คนอื่น). ระบบตัวตนและเอาตัวรอดอยู่ในโหมดตัวละครเท่านั้น (ปุ่ม "🧑 เล่นเป็นสามัญชนจากอนาคต") ไม่อยู่ในโหมดเร่ร่อน.
- hero.js `KIT` อุปกรณ์ 4 ชิ้น แบต สหาย AI (ความไว้ใจ) · `SURV`/`survive` สุขภาพ · ปุ่ม `future`: ก่อนมีเมืองขายความรู้ (`KIT.sell`), มีเมืองแล้วเทค +1 ปีละครั้ง · `fix` ซ่อมของ · รุ่นแรกไม่มีทายาท ไข้ประจำปีไม่ฆ่าถ้าสุขภาพเกิน 60
- hero.js `THRONE`/`EVENTS.throne` ชิงราชย์ (`h.throne`, `mergeTown`, ทายาทสืบต่อ) · `MOTIONS[..].run` มติสภามีผลจริง · `TURNS` 10 เรื่อง, `WARPS` ที่ค่าบิดเบี้ยว 30/60/85 · `CARE.canal/office/suai`
- sim.js `aiDeals` (AI ทูต ค้า สร้าง, สาส์น `offer` ถึงผู้เล่น) · `colonial` ปีละครั้ง 1820–1945 กับทุกอาณาจักรในเขตที่เทคตาม 2 ขั้น · `RULES.westTech` เทคของ AI เดินตามปี (เดิมค้างที่ 2–3 ตลอดกาล)
- sim.js กองเรือ `squad`/`sail`/`disband`, รังโจรสลัด `st.lairs`, เสนาบดี `steward`, `freeShips` = เรือที่ไม่ได้ค้าและไม่ได้อยู่ในกอง · app.js `squadActs`
- sprites.js ชุด `japan`, `korea` และ `REALM` 47 อาณาจักร (18 แห่งนอกเขตไม่มี เพราะหมอกบัง)
- วัดแล้ว (22 ธ.ค.): กรุงแตก 2310 ครบ 8 seed · คนในเมือง +0.5% ต่อปี (4 ทศวรรษแรก) · ตะวันตกคุม 10 → 33–37 จาก 91 จังหวัดในปี 1855 (ปฏิทินตั้งที่ 1815 ก่อนลดโอกาสจาก .6 เหลือ .45) · สามัญชนพร้อมตั้งเมืองเดือนที่ 47–85 (บอต 8 เกม)
- ยังไม่ทำ: ลองพิมพ์คุยกับ AI จริงบน claude.ai · รบทางเรือรายเดือนยังใช้เรือทั้งกองรวม · ภาพยุคใหม่/อนาคตยังชุดเดียวทุกวัฒนธรรม · ทางรถไฟ

## เดินบนแผนที่จริงแบบ Mount & Blade (23 ธ.ค.) `trek.js`
- ผู้ใช้ขอ: แตะตรงไหนตัวละครก็เดินไปตามเวลาจริง (RTS ไม่ใช่เทิร์นเบส) **ไม่จำกัดระยะ** เจอโจรและอุปสรรคแบบ Mount & Blade และตั้งเมืองเองฟรีได้เป็นทางเลือกเสริม โดยไม่ตัดแบบเสียเงิน
- `h.pos`/`h.was`/`h.way`/`h.sail`/`h.bands`/`h.inTown`/`h.guards` ค่าทั้งหมดอยู่ใน `TREK`, `BANDS`. เซฟเก่าไม่มี `h.pos`: `place()` ให้เริ่มที่เมืองที่อาศัย. `h.prov` ยังเป็นบ้าน ไม่ใช่ตำแหน่งที่ยืน
- `goTo` ใช้ `landWay` (รับ {lon,lat} ได้แล้ว) ถ้าบกไปไม่ถึงและยืนอยู่เมืองท่า เสนอเรือ (`quote`). `trekDay` ทุกวันจาก app.js `heroTrek`. สั่งเดินตอนเวลาหยุด = เวลาเดินเอง แล้วหยุดหลังถึงหนึ่งวัน (`h.auto`)
- โจรไล่เมื่ออยู่ใน `TREK.chase` และเราไม่ได้อยู่ในเมือง ทันแล้วเปิดเหตุการณ์ `ambush` (โอกาสจาก `fightOdds`/`fleeOdds` แสดงผ่าน `tip`). หลังปะทะพัก `peace` วัน กองเดิมไม่มายุ่ง `calm` วัน
- เหยียบจังหวัดใหม่มีโอกาส `find` เจอ `FINDS` (ซากจากฟ้า เสือ พรุ หมู่บ้านซ่อน ปรางค์ร้าง สายแร่)
- แรง (acts) ฟื้น 1 ทุก `REST` วันแทนแจกทั้งเดือน. งาน `IN_TOWN` ต้องอยู่ในเมือง. เอา `ACTIONS.scout` ออก เพราะหมอกเปิดตามที่เดิน
- ตั้งเมืองฟรี: mode `'self'` ค่าใน `TOWN.self` (แบต 60% 3 เดือน คน 150 ทหาร 30). ภายในเก็บเป็นเมือง `free` ปกติ
- สุ่มเล่น 8 ปี 4 seed: ถูกโจรดักราว 1 ครั้งต่อการเดิน 35 วัน เมืองฟรีใกล้กรุงที่ไม่มีใครดูแลอยู่ได้ 3–4 ปี
- ต้องส่ง trek.js ขึ้น artifact ด้วย. ยังไม่ทำ: กองโจรตีเมืองเรา, สนามรบย่อย, ให้สหายเดินแทน
- หมอก (23 ธ.ค.): เดิมจังหวัดที่ไม่มีเจ้าของถูกนับเป็นของเราตอนยังไม่มีอาณาจักร (`null === null` ใน `explore`) จึงเห็นมองโกล ทิเบต โชซอนตั้งแต่วันแรก แก้แล้ว เซฟเก่าปิดหมอกใหม่ครั้งเดียว (`h.fog`) แล้วเปิดคืนตามจังหวัดที่เคยเหยียบ (`h.trod`)
- 23 ธ.ค. ผู้ใช้สั่งเอา "จบเดือน" ออก (`heroSkip` ลบแล้ว อย่าใส่กลับ) เวลาเดินด้วยปุ่ม ▶ และความเร็วอย่างเดียว สิ้นเดือนยังคิดเองใน `heroMonth`. แผงตัวละครพับได้ทั้งแผงด้วยปุ่ม "▼ ปิดเมนู / ▲ เปิดเมนู" (`heroMin`) พับแล้วเหลือแถวตัวเลขอย่างเดียว

## ยูนิตเดินบนแผนที่ แตะแล้วโต้ตอบได้ (24 ธ.ค.) `trek.js` + `sprites.js`
- ผู้ใช้ขอ: กองทัพ คาราวาน ฯลฯ เดินไปมาแบบ Mount & Blade และ interact ได้
- `BANDS` มี 10 ชนิด: โจร 3, คาราวาน ลาดตระเวน ชาวบ้านอพยพ พระธุดงค์ ขบวนขุนนาง เดินระหว่างเมืองจริง (`route`), คนท้องถิ่น (`local`: ชาวนา หาบเร่) อยู่ใกล้ตัวให้เห็นตอนซูมใกล้. `h.bv` = รุ่นข้อมูล เซฟเก่าเติมกองใหม่เอง
- กองคิดเอง: ทหารไล่โจร โจรปล้นคาราวาน/ชาวบ้าน โจรหนีทหารและหนีเราเมื่อเราแข็งกว่า. ปะทะกันเอง = `clash` สู้กัน `TREK.fight` วัน เข้าไปทัน = เหตุการณ์ `rescue`
- แตะกอง = `bandInfo`, แตะกองทัพของ sim = `armyInfo` มีปุ่มเข้าหา. `seek` ตามไปหา ถึงแล้วเปิดเหตุการณ์ `meet...`. กองมิตรไม่บังคับให้คุย มีแต่โจรที่ไล่. `h.ride` = เดินไปด้วย/รับจ้างคุ้มกัน
- `need(h, st)` ของตัวเลือกรับ sim ได้แล้ว. รูปยูนิตอยู่ใน `UNIT` (มองขวา app กลับด้านเอง)
- ยังไม่ทำ: สู้กับกองทัพของอาณาจักรตรง ๆ จากตัวละคร, เรือสินค้า/โจรสลัดที่แตะคุยได้ตอนอยู่กลางทะเล

## ข่าวใกล้ตัวและน้ำหนักของกองทัพ (24 ธ.ค.)
- `newsOf` (trek.js): เล่าเฉพาะศึกที่ทั้งสองฝ่ายมีแผ่นดินในรัศมี `TREK.hear` (1,200 กม.) รอบตัวละคร และเตือนโจรที่ใกล้สุด
- `load(n, free)` (sim.js) คือสูตรน้ำหนักเดียวใช้ทุกกอง: เกิน free คน ช้าลง `RULES.marchDrag` ทุก 10 เท่า กองทัพใช้ `marchSpeed` (free 1,000), กองบนแผนที่ใช้ `bandSpeed`, ตัวเราใช้ `heroSpeed` (free 10) ทางเรือไม่คิดน้ำหนัก
- `armyCost`: วันที่เดินทัพ (`a.road`) ทำให้ค่าบำรุงเดือนนั้นแพงขึ้นสูงสุด `RULES.roadUpkeep` (50%) คูณกับ 2 เท่านอกแดน คนคุ้มกันกินเสบียง `TREK.food` ตามวันที่เดินทาง (`h.road`) เก็บใน `wages`
- app.js `WALK_SEC` 2.5 วินาทีต่อวันในโหมดตัวละคร (โหมดอื่น 1.5) · การ์ดกองบอกความเร็วและค่าเสบียง (`armyRoad`)

## เอเชียครบเมือง ภูเขากั้นทาง และพื้นแผนที่ใหม่ (24 ธ.ค.) `asia.js` `elev.js` `ground.js`
- ผู้ใช้ติว่าล้านนา ล้านช้าง เขมรโล่ง ขอให้ตรวจเอเชียใต้ถึงเอเชียตะวันออกทั้งหมด ให้โตต่อไปจนถึงยุคปัจจุบัน ภูเขาเดินเข้าไม่ได้ และพื้นผิวพิกเซลที่สะอาด ไม่หยาบ
- `asia.js`: `ASIA` เมือง 217 แห่ง, `ASIA_REALMS` แคว้นใหม่, `ASIA_FIX` แก้เมืองที่ผิดยุค, `RENAMES`/`RISES` ชื่อใหม่และเมืองที่เกิดทีหลัง (history.js `townsOf` ทำทุก 30 วัน ไม่ยุ่งเมืองของผู้เล่น). ประชากรเป็นค่าประมาณ
- `era.js` `LAYOUT = 3`: เซฟเก่า (2) ย้ายมาเองตามรหัสเมือง. เพิ่มเมืองอีกต้องเพิ่มเลข LAYOUT และสร้าง elev.js ใหม่
- `elev.js` สร้างจากความสูงจริงด้วย `build-elev.mjs` (AWS Terrain Tiles + Natural Earth) ช่องละ .1° เจาะช่องเขาให้เมืองข้างเคียงเดินถึงกัน **ห้ามแก้มือ**
- `terrain.js` `wallAt` = ภูเขาสูง, sim.js `walkAt` = เดินได้. กองทัพ คาราวาน ตัวละคร และโจรใช้ทางเดียวกัน (`landWay`). แตะภูเขาแล้วบอกว่าขึ้นไม่ได้
- `ground.js` วาดพื้นทั้งหมด: `landClass` บอกว่าช่องนั้นคืออะไร สีอยู่ใน `PAL`/`INK` ที่เดียว, `makeTile(lod)` 4 ความละเอียด (`LODS`), ต้นไม้/เนิน/ภูเขาเป็นตราประทับ ภูเขาประทับตรงช่องที่เดินไม่ได้. app.js `drawGround` วาดไทล์เฟรมละไม่เกิน 7 ms (3 ms ตอน `lite`)
- `REGION` ขยายตะวันตกถึงลองจิจูด 66 (อินเดียทั้งหมด)
- ต้องส่ง asia.js elev.js ground.js ขึ้น artifact ด้วย

- 24 ธ.ค. ทูตขอทำสัญญาการค้า (`aiDeals`) มาได้เฉพาะแคว้นที่ไปมาถึงกันจริง: แผ่นดินห่างกันไม่เกิน `RULES.envoyKm` หรือมีเมืองท่าทั้งสองฝ่าย (`tradeReach`) และค้างได้ทีละฉบับ

## ทุกกองบนแผนที่มีที่มา (25 ธ.ค.) `trek.js`
- ผู้ใช้ไม่เอากองที่เกิดจากอากาศ: `source()` บอกต้นทางของแต่ละชนิด ถ้าแถวนั้นไม่มีเหตุ ก็ไม่มีกองชนิดนั้น
- โจรป่า/โจรม้าออกจากซ่อง `lairOf(geo, เมือง)` (จุดเดิมเสมอ ในป่าหรือหุบเขา ห่างเมืองเกิน `TREK.wild`) ครบ `TREK.life` วันเดินกลับซ่อง (`b.den`, `b.back`) · ทหารหนีทัพมีเฉพาะที่มีทัพแตก (`shattered` ใน st.log) หรือเมืองถูกล้อม · ชาวบ้านอพยพออกจากเมืองที่ถูกล้อมหรือถูกยึดไปเมืองที่สงบ
- คาราวานออกจากเมืองตามขนาดประชากร ถึงปลายทางแล้วเข้าเมือง (`arrive`) · ลาดตระเวนไปกลับเมืองตัวเอง (`b.round`) · ขุนนางเดินเข้าเมืองหลวง · พระธุดงค์เดินต่อ (`b.wander`) · ชาวนา หาบเร่อยู่รอบหมู่บ้านที่ใกล้เราที่สุด (`homeNear`)
- `b.why` คือข้อความที่มาบนการ์ด · `h.bv = 3` เซฟเก่าเติมกองใหม่เอง
- ยังไม่ทำ: ซ่องโจรที่เห็นบนแผนที่และบุกปราบได้, คาราวานผูกกับสินค้าจริงของเมือง
- 25 ธ.ค. ซ่องโจรเห็นและปราบได้: `h.dens` ซ่องที่เคยเห็น (เข้าระยะ `TREK.sight`), `dens()`/`raid()`/เหตุการณ์ `raid`, ชนะแล้ว `h.razed[เมือง]` ซ่องร้าง `TREK.regrow` วัน คนในซ่อง `denMen` · app.js `denInfo`/`denHits`
- 25 ธ.ค. คาราวานขนของจริง: `b.cargo` = `res` ของเมืองต้นทาง ซื้อได้หนึ่งหาบ (`h.load`, `TREK.load`) เดินเข้าเมืองอื่นขายเอง ราคา `loadPrice` ตามระยะ เมืองที่มีของชนิดเดียวกันให้ 70% · ยังไม่ทำ: ราคาต่างกันตามชนิดสินค้า หาบได้หลายหาบตามจำนวนคน

## พิมพ์เองตอนเจอเหตุการณ์ (25 ธ.ค.)

ผู้ใช้บอกว่าเกมเป็นระบบและปุ่มมากไป ขาดโรลเพลย์ จึงเลือกให้พิมพ์เองได้ในเหตุการณ์ระหว่างทาง กติกา "สูตรตัดสิน AI แค่เล่า" ยังอยู่ครบ

- hero.js `TYPED` (ค่าตั้งต้น: โอกาส −10% / 0 / +7% / +15% ตามคะแนนความเข้าท่า −1..2), `actPrompt` (ส่งฉาก ตัวผู้เล่น และทางเลือกที่ทำได้ให้ AI จับคู่), `actRead` (ปัดคำตอบเพี้ยนหรือทางที่ทำไม่ได้ทิ้ง), `scenePrompt` (ให้ AI เล่าผลที่เกมตัดสินแล้วเป็นฉาก ห้ามเปลี่ยนผล)
- `choose(h, k, day, st, geo, edge)` ตั้ง `h.edge` ชั่วคราวระหว่างตัดสิน มีผลกับ `c.odds` และ trek.js `fightOdds`/`fleeOdds` แล้วลบทิ้ง
- app.js `heroActSend`: ช่องพิมพ์อยู่บนสุดของหน้าต่างเหตุการณ์ ปุ่มเดิมยังอยู่เป็นทางลัด ผลขึ้นทันที ฉากที่ AI เล่ามาแทนข้อความสำเร็จรูปเมื่อมาถึง ถ้า AI ล้มก็ใช้ข้อความเดิม
- ทดสอบ: hero.test.js บล็อก "typed ok", เบราว์เซอร์ /tmp/pw/t39.mjs (AI จำลอง) ยังไม่ได้ลองกับ AI จริงบน claude.ai
- ยังไม่ทำ (รอผู้ใช้ลองก่อน): พิมพ์เองในการกระทำประจำวัน บันทึกเรื่องเล่าของโลก คนมีชื่อที่จำเราได้ ห้ามเพิ่มระบบใหม่ก่อนถามผู้ใช้

## เล่าเรื่องทีละฉาก (Tell a Story, 25 ธ.ค.)

ผู้ใช้บอกว่าเกมน่าเบื่อเพราะเป็นลูปฟาร์ม (กดรับจ้าง ค้าขาย ซ้ำ ๆ) และขอให้เป็นแบบ Tell a Story ที่ยังอัปเกรดได้

- hero.js `STORY` (ค่าตั้งต้น: ฉากทุก 10 วัน ฉากเดิมกลับมาได้หลัง 120 วัน), `livelihood` (งานประจำ `h.job` เดินเองใน `monthEnd` เดือนละ `ACTS` ครั้ง เฉพาะตอนอยู่ในเมือง), `scene(st, h)` (เรียกจาก trek.js `trekDay` ตอนอยู่ในเมืองและไม่ได้เดินทาง ส่งเหตุการณ์เดิมหรือข้อเสนอ `s_*` มาเป็นฉาก ฉากแรกคือ `calling` ให้เลือกอาชีพ)
- ข้อเสนออัปเกรดเป็นฉาก: `viaAct` (ชักชวนคน ตุนข้าว แต่งงาน รับศิษย์) และ `viaRule` (ซื้อข้าวเข้ายุ้ง บูรณะวัด สักเลก ขุดคลอง ตั้งกรมการ) รับแล้วเรียก `ACTIONS[..].run` หรือ `rule()` เดิม ราคาและเพดานเดิมทั้งหมด ปุ่มอัปเกรดเดิมยังอยู่ในแผง
- เดินบนแผนที่จริง (`h.pos`) ไม่สุ่มเหตุการณ์รายเดือนใน `monthEnd` แล้ว ใช้ `scene()` แทน
- app.js: ปุ่มรับจ้าง ค้าขาย สอน ถูกแทนด้วยแถวเลือกงานประจำ, "📖 เรื่องของคุณ" (4 บรรทัดล่าสุดของ `h.log`) ขึ้นบนสุดของแผง, `heroTell` + hero.js `tellPrompt` ให้ AI เขียนบทเปิดฉากต่อจากเรื่องที่ผ่านมา (ข้อเท็จจริงและทางเลือกห้ามเปลี่ยน ล้มก็ใช้ข้อความเดิม)
- ทดสอบ: hero.test.js "story ok", เบราว์เซอร์ /tmp/pw/t40.mjs เทสต์โจรเดิมตั้ง `h.beat = 1e9` เพื่อปิดฉาก
- ยังไม่ทำ: ข้อเสนอสร้างป้อม เกณฑ์ไพร่ จ้างคนคุ้มกัน ราชการเป็นฉาก, เส้นเรื่องยาวหลายฉากต่อกัน, ฉากในโหมดเร่ร่อน (โหมดอาณาจักร) ยังไม่ได้ลองกับ AI จริง

## ตัวเอกเป็น NPC ผู้เล่นเป็นผู้บริหาร (25 ธ.ค.)

ผู้ใช้สั่ง: เอาระบบแตะให้เดินออก ให้ตัวเอกเป็น NPC ผู้เล่นคอยบริหารจัดการและตัดสินใจ เป็นเกมบริหารทรัพยากรอาณาจักร/กองทัพ และแก้เหตุการณ์ซ้อน จอมือถือรก บั๊กเซฟ

- บั๊กเซฟ (สาเหตุจริง): `let sample` ใน app.js ประกาศอยู่ใต้จุดที่ `renderHero` ถูกเรียกครั้งแรกตอนเปิดเกม เซฟที่มีเหตุการณ์ค้างจึงล้ม (ชื่อกลับเป็นท่านเรือเหล็ก แผนที่ว่าง ไม่มี AI) ย้ายขึ้นไปประกาศก่อนแล้ว บทเรียน: ตัวแปร `let/const` ระดับบนที่ `renderHero` ใช้ต้องอยู่เหนือโค้ดเปิดเกม ทดสอบด้วย /tmp/pw/t44.mjs (โหลดเซฟที่มีเหตุการณ์ค้าง)
- app.js `WALK = false`: ปิดการแตะแผนที่ให้เดิน ปุ่มเดินไปที่นี่ เข้าไปหากอง บุกซ่อง (โค้ดยังอยู่ ตั้ง true เพื่อเปิดคืน) trek.js `TREK.npc` + `home()`: ตัวเอกอยู่นอกเมืองก็เดินกลับเมืองที่ใกล้สุดเอง มีเมืองของตัวเองแล้วกลับไปอยู่เมืองนั้น
- ทีละหน้าต่าง: ตอนมีเรื่องให้ตัดสินใจ แผงตัวละครและแชทหลบ แจ้งเตือนถูกล้าง บนมือถือแผงพับเป็นค่าเริ่มต้น (ตัวเลข + เรื่องล่าสุดบรรทัดเดียว) แผงวางเหนือแชทตามความสูงจริง เปิดเกมแล้วกล้องไปที่ตัวเอก (`heroView`)
- ผลข้างเคียงที่ตั้งใจ: บุกซ่องโจร ซื้อของจากคาราวาน เข้าไปหากอง ทำไม่ได้แล้วจากหน้าจอ
- ยังไม่ทำ: หน้าบริหารอาณาจักร/กองทัพแบบรวมศูนย์สำหรับโหมดตัวละคร (ตอนนี้ใช้แผงเมืองเดิมกับการ์ดเมือง/ทัพบนแผนที่), ตัวเอกเดินทางเองตามเนื้อเรื่อง

## เหตุการณ์ตามสถานการณ์ ไม่มีการสุ่มวน (25 ธ.ค.)

ผู้ใช้สั่ง: เอา event loops ออกให้หมด event ต้องตามสถานการณ์ (ใช้ AI วิเคราะห์)

- hero.js `CUES`: เงื่อนไขจริงของแต่ละเรื่อง คืนประโยคบอกสภาพพร้อมตัวเลข (ไม่มีงาน, มีศึก, ข้าวในยุ้งต่ำ, ไพร่หนีเกิน `CARE.fleeBad`, ความสงบต่ำ, โจรชุม, ข้าวไม่พอและมีเงินขุดคลอง, มีศึกแต่ยังไม่สักเลก, คน/ข้าวยังไม่พอตั้งเมือง, โสด, ไม่มีผู้สืบทอด) `cues(st, h)` คืนเรื่องที่เป็นจริงตอนนี้เรียงตามความเร่งด่วน `raise(st, h, id)` ยกเรื่องขึ้นมา (เฉพาะ id ที่อยู่ใน cues) เก็บสภาพไว้ใน `h.why` `scene()` = ไม่มี AI หยิบเรื่องแรก
- เรื่องใหม่ `s_war` (เกณฑ์ไพร่/ขอสงบศึก) และ `s_flee` (ลดภาษี/ลดเกณฑ์แรง) ผ่าน `rule()` เดิม
- app.js `heroCue` (เรียกจาก `heroTrek` วันละครั้ง): มี AI ก็ส่ง `cuePrompt` ให้ AI เลือกเรื่องจากรายการและเขียนบทเปิดฉาก ตอบเพี้ยนหรือล้มก็ใช้เรื่องแรก ทางเลือกและผลยังเป็นของเกม หน้าต่างเหตุการณ์แสดงบรรทัด "สถานการณ์: ..."
- ถอดออก: การสุ่มจากกองเหตุการณ์ทั่วไป (ไข้ระบาด โจรปล้น ฮอลันดา ฯลฯ) และเรื่องสุ่มข้างทาง (`FINDS`) เมื่อ `TREK.npc` trek.js ไม่เรียก `scene` แล้ว
- ที่ยังเหลือและไม่ได้มาจาก CUES: สภาครอบครัวรายปี (`homeYear` สุ่มจากเรื่องที่เข้าเงื่อนไขอายุลูก), เหตุการณ์ของระบบเมือง/ราชการ/ชะตา (`tribute` ฯลฯ ที่มีเงื่อนไขของตัวเอง), ปะทะกองจริงบนแผนที่ และการสุ่มรายเดือนในโหมดไม่มี `h.pos` (เทสต์เก่า)
- ทดสอบ: hero.test.js "situation ok", /tmp/pw/t45.mjs ยังไม่ได้ลองกับ AI จริง

## พลเมืองของเมืองที่สร้างเองไม่เกิดจากอากาศ (25 ธ.ค.)

ผู้ใช้สั่ง: ระบบสร้างเมืองไม่อยากให้ชาวบ้านเกิดจากอากาศ ให้อิงชื่อเสียง/จำนวนผู้ติดตาม

- hero.js `TOWN.self` (ค่าตั้งต้น: `min` 10 ครัวเรือน, `house` 5 คนต่อครัวเรือน, `fame` 2 แต้มต่อครัวเรือน, `arm` .1 ทหาร, `call` .2 กำลังคนที่เรียกได้), `selfHouses(h)` = ผู้ติดตาม + ชื่อเสียง/2, `selfPop(h)`
- `townBlock` โหมด self: ครัวเรือนไม่ถึง `min` ตั้งไม่ได้ (sim ทิ้งชุมชนต่ำกว่า 50 คน) `planTown` ใช้ `selfPop` `settle` ตั้งพลเมืองของที่นั่ง ทหาร และกำลังคนจากพลเมืองจริง (เดิมได้ 150 คน ทหาร 30 กำลังคน 50 ฟรี)
- หลังตั้งเมือง: ครัวเรือนที่ชักชวนได้ (`h.folk`) ย้ายเข้าเมืองต้นเดือนใน `townMonth` และ `CUES.s_rally` มาเมื่อเมืองเล็กกว่า `STORY.small` 1000 คน
- index.html: บนมือถือ การ์ดข้อมูลบนแผนที่เปิดอยู่ แผงตัวละครจะหลบ
- เซฟเดิมที่ตั้งเมืองไปแล้วไม่ถูกแก้ย้อนหลัง

## เงินกองเดียว สร้างด้วยแรงงาน เขตสุวรรณภูมิ (25 ธ.ค.)

ผู้ใช้สั่ง: รวมระบบเงินเป็นอันเดียว, การสร้างไม่ควรใช้เงิน ให้สร้างเองตาม tech tree (แนว RimWorld/Civilization) เงินใช้ซื้อขายเท่านั้น, ย่อแผนที่ให้สุดที่พม่าทางตะวันตก ถึงจีนและญี่ปุ่นทางตะวันออก

- sim.js `REGION.lon0` 66 -> 92 (อินเดียกลับไปอยู่ใต้หมอก ข้อมูล asia.js ยังอยู่ ตั้งกลับเป็น 66 เพื่อเปิดคืน)
- hero.js `purse(st, h)`: มีเมืองแล้ว `h.money` กับ `co.treasury` เป็นกองเดียว 1 บาท = 1 หน่วยคลัง รวมส่วนที่เปลี่ยนของสองฝั่งทุกครั้งที่เรียก (app.js เรียกใน `renderHero` และ `heroTrek`) ปุ่มโอนเงินเข้าคลังถูกเอาออก (`rule('chest')` ยังอยู่ในโค้ดแต่ไม่มีปุ่ม)
- สร้างด้วยแรงงาน: sim.js คำสั่ง `build` ของฝ่ายผู้เล่น (`c.by === st.player`) ไม่หักเงิน กันกำลังคน `PRICE.work` (= ราคาเดิม × `RULES.workPer` 2 คน) ไว้ในคิว (`q.men`) แล้วคืนตอนสร้างเสร็จ ฝ่าย AI ยังจ่ายเงินตามเดิม เงื่อนไขเทค (`B.tech`, `maxLv`) และวัตถุดิบ (`matsFor`: เหล็ก ถ่านหิน) เหมือนเดิม
- hero.js `CARE`: บูรณะวัด ขุดคลอง ตั้งกรมการ ใช้ `work` (แรงงาน 40/60/30 คน ไม่คืน) แทนเงิน สักเลกไม่มีค่าใช้จ่าย ซื้อข้าวยังใช้เงินเพราะเป็นการซื้อ
- ที่ยังใช้เงิน: เกณฑ์ทหาร ต่อเรือ ค่าบำรุงทัพ ส่งทูต ตั้งเมืองแบบพาคนไป (1000 บาท) แต่งงาน รับศิษย์
- ยังไม่ทำ: คลังวัตถุดิบแบบนับจำนวน (ไม้ หิน ข้าว) และ tech tree ที่ผู้เล่นเลือกวิจัยเองทีละแขนง ตอนนี้วัตถุดิบยังเป็นแบบมี/ไม่มี และเทคเป็นระดับเดียว

## อาคารผลิตวัตถุดิบและเครื่องมือ (25 ธ.ค.)

ผู้ใช้สั่ง: วัตถุดิบและเครื่องมือให้มาจากสิ่งก่อสร้างในเมืองแบบ Civilization สร้างใช้เวลา เห็นอาคารจริงในเกม อัปเกรดตามยุค/เทคได้ (แทนข้อเสนอ "แบบในแท็บเล็ต")

- sim.js `BUILDINGS` เพิ่ม `sawmill` (ไม้ 20/เดือน/ระดับ) `quarry` (หิน 10) `smithy` (เครื่องมือ: แรงงานก่อสร้าง −`RULES.toolCut` 15% ต่อระดับ ผ่าน `co.fx.smithy`) ธง `hand: true` = ฝ่ายผู้เล่นสร้างเท่านั้น AI ข้าม
- คลัง `co.stock = { wood, stone }` (ชื่อใน `STOCK`, เพดาน `RULES.stockCap`) เติมรายเดือนเฉพาะฝ่ายผู้เล่น
- `PRICE.mats(co, s, k)`: ทุกอย่างใช้ไม้ = cost × ระดับ ยกเว้นโรงเลื่อยหลังแรก; หิน = ครึ่งหนึ่ง สำหรับป้อม อาคารยุคหลัง และระดับ 2 ขึ้นไป คำสั่ง `build` ของผู้เล่นหักจากคลัง ไม่มีของแจกตั้งต้น เซฟเก่าต้องสร้างโรงเลื่อยก่อน
- ภาพ: sprites.js รูปใหม่ `sawmill` `quarry` `smithy` และ `site` (นั่งร้าน ขึ้นระหว่างที่เมืองมีคิวก่อสร้าง ผ่าน `buildings` ใน `simView`) ช่องบนจอมี 🪵 ไม้ 🪨 หิน
- ระดับสูงสุดตามเทค (`maxLv`) และหน้าตาตามยุค (`ERA`) ใช้ของเดิม
- ยังไม่ทำ: tech tree เลือกวิจัยเอง, รูปอาคารเปลี่ยนตามระดับ (ตอนนี้ระดับสูงขึ้น = วางรูปเพิ่มสูงสุด 3), เหล็ก/ถ่านหินเป็นของนับจำนวน, ทหารและเรือใช้วัตถุดิบ, สคริปต์เบราว์เซอร์ t48

## Tech tree ที่เลือกวิจัยเอง (25 ธ.ค.)

- sim.js `TREE` (7 วิชา: forestry masonry tools rig plan drill era) แต่ละวิชามี `need` (อาคารของเรา) `after` (วิชาก่อนหน้า) `mats` (ไม้ หิน จาก `co.stock`) `days`; คำสั่ง `study { by, id }` ทีละวิชา เฉพาะฝ่ายผู้เล่น; `studyBlock` บอกเหตุที่ยังทำไม่ได้; รู้แล้วเก็บใน `co.know`
- ผล: forestry/masonry ผลผลิต ×1.5, tools แรงงาน ×.8 (`PRICE.work`), rig เวลาสร้าง ×.7, plan `maxLv` +1, drill เกณฑ์ทหาร ×.85, era (ทำซ้ำได้ แพงขึ้นตามเทค ต้องรู้ครบทุกวิชาและมีตลาดระดับ 2) เทค +1
- app.js `openTree` เมนู ☰ "🔬 วิชาการ" (ใช้แผ่น envoySheet) สคริปต์เบราว์เซอร์ t49
- คำสั่ง `project` เดิมทางแชท (ใช้เงิน ยกเทค) ยังอยู่ ยังไม่ได้ตัดสินว่าจะปิดสำหรับผู้เล่นไหม
- ยังไม่ทำ: วิชาของยุคหลัง (ตอนนี้มีชุดเดียว era ทำซ้ำ), ภาพผังต้นไม้แบบมีเส้นเชื่อม, AI ไม่ใช้ระบบนี้

## ทัพเห็นเป็นแถวทหารบนแผนที่จริง (25 ธ.ค.)

ผู้ใช้อยากได้ทัพสเกลถึงแสน มัดรวมแบบ CK3 ไม่มีฮีโร่ มีแต่แม่ทัพ และอยากเห็นในตัวเกมจริง (ไม่เอาหน้าจำลองแยก)

- app.js `TROOP`/`troopPer`/`troopCols`/`troopImg`/`drawTroops` เรียกจาก `drawCounters` เมื่อ `cam.s >= TROOP.min`: 1 ตัว = 100 นาย (ทัพใหญ่ขึ้นคนต่อตัวเพิ่ม ไม่เกิน `TROOP.max` ตัวต่อทัพ) ชนิดตัวตามเทคของหน่วย (หอก / ปืน / ยานเกราะ) สีตามฝ่าย
- แก้ตามที่ผู้ใช้ติ (ตัวใหญ่เกิน ลอยน้ำ): แถววางตามพื้นที่จริง (`TROOP.cw`/`ch` องศาต่อตัว) ขนาดตัวโตตามซูม เริ่มเห็นที่ `cam.s` 3000 ยืนเหนือกำแพงเมือง และทุกตัวอยู่บนบก (`dryAt`/`dryNear`, จำตำแหน่งใน `troopSpots`)
- ตอนรบ (`a.battle`) สองฝ่ายยืนแยกหันหน้าเข้าหากัน แถวปืนมีควัน แถวหน้าดันกัน เป็นภาพของตัวเลขเท่านั้น สูตรรบใน sim.js ไม่ถูกแตะ
- แม่ทัพมีอยู่แล้วใน sim.js (คำสั่ง `general`, `a.general.skill` 0-3 = +10% ต่อระดับ ใช้เงินแต่งตั้ง) ยังไม่มีความถนัดเฉพาะทางหรือที่มา
- ยังไม่ทำ: หน่วยชนิดใหม่ (ธนู ม้า ช้าง ปืนใหญ่) และการแพ้ทางในสูตรรบ, แม่ทัพมีความถนัดและที่มา, ฝึกเป็นกอง สคริปต์เบราว์เซอร์ t50
- หน้าจำลองแยกที่ผู้ใช้ไม่เอา: artifact slug b598e492-6098-40a1-8ee3-44dbb11d49c7 (เก็บไว้ดูตารางแพ้ทางได้)

## จอเตรียมทัพและจอศึกเล่นเอง (25 ธ.ค. ดึก)

มติของผู้ใช้ (จากเธรดไอเดีย บันทึกใน memory krungsri-ideas.md): รบเป็นหัวใจ เศรษฐกิจแบบ Victoria และขุนนางแบบ CK เป็นตัวส่ง; ผู้เล่นไม่คุมทัพระหว่างรบ ผลขึ้นกับเทคและแม่ทัพแบบเกม Paradox; ตอนรบเปิดจอศึกแยกจากแผนที่ กองพันสู้เอง ปุ่มมีแค่เร่งกับข้าม; เทคใหม่บดขยี้เทคเก่า จำกัดด้วยกระสุนและน้ำมันจากโรงงาน. ผู้ใช้ไม่เอาแถวทหารซ้อนบนแผนที่โลก และไม่เอาหน้าเดโมแยกนอกเกม

- เอา `drawTroops` (แถวทหารบนแผนที่) ออกแล้ว เหลือ `troopImg`/`troopKind` ไว้ใช้ในจอศึก
- app.js ส่วน "the battle screen": `warWatch` (เรียกท้าย `tickSim`: ศึกของเราที่เพิ่งเริ่ม หยุดเวลาแล้วเปิด `warBrief` ครั้งเดียวต่อศึก) `warBrief` (สองฝ่าย หน่วย แม่ทัพ ขวัญ คาดการณ์จาก `strength`, ปุ่ม รบและดูศึก / ถอยทัพ / ให้รบไปเอง) `warOpen`/`warFrame`/`warDay`/`warEnd` (สนาม canvas, 1 ตัว = `WAR.per` นาย ไม่เกิน `WAR.max` ตัวต่อฝ่าย, วันแรกยืนห่าง "ยิงไกล" จากนั้น "ประชิด", ตัวหายตามยอดตายจริงของ sim, ฝ่ายแพ้วิ่งหนี, สรุปยอดเสีย) การ์ดทัพมีปุ่ม "⚔ ดูศึก"
- เป็นภาพของตัวเลขใน sim เท่านั้น สูตรรบ ล้อมเมือง ทัพเรือไม่ถูกแตะ; index.html `#war` (ซ่อนเมื่อ `#heroEv` เปิด เพื่อให้มีหน้าต่างเดียว)
- ยังไม่ทำ (ต้องเสนอทางเลือกให้ผู้ใช้ก่อน): กระสุน/น้ำมันและโรงงาน, เทคบดขยี้ในสูตร (ตอนนี้ 1.3 เท่าต่อระดับ), ระยะยิงมีผลจริง, นิสัยแม่ทัพและข้อความตัดสินใจ, ปฏิกิริยาขุนนาง, เลือกแม่ทัพ/เบิกอาวุธในจอเตรียมทัพ. สคริปต์เบราว์เซอร์ t52

## ว่าราชการ: จอหลักของเกม (26 ธ.ค.)

มติผู้ใช้ (การ์ดในเธรดไอเดีย): "ว่าราชการ" เป็นจอหลักทั้งเกม เสริมกับจอศึก เรื่องโรงงาน แม่ทัพ สงคราม มาเป็นเรื่องให้ตัดสิน ฤดูละ 2 คำสั่ง หน้าโรงงานไว้ดูอย่างเดียว

- hero.js ท้ายไฟล์: `AUD` (ค่าตั้งต้น every 90 วัน, orders 2, seats 4, snub/thank/calm), `audience` (เปิดเมื่อมีเมือง ห่างครั้งก่อน 90 วัน และมีเรื่องจริงใน `CUES`; เรื่องที่เคยถูกเมินมาก่อน) `hear` (รับเรื่อง ใช้คำสั่ง 1 แล้วเปิดเป็นเหตุการณ์เดิม) `adjourn` (เรื่องที่เหลือถูกเมิน: ความสงบ −3 ต่อเรื่อง ใจผู้ทูล −10 จำใน `h.aud.snubs`/`loyal`) `officer`/`SEAT` (ใครเป็นคนทูล: แม่ทัพจริงของทัพเรา สหาย AI หรือตำแหน่งในเมือง)
- เรื่องใหม่ใน `CUES` จากระบบผลิตและทหาร: `a_saw` `a_quarry` `a_smithy` (สั่งสร้างผ่านคำสั่ง build เดิม) `a_study` (เริ่มวิชาถัดไปที่เรียนได้) `a_general` (ทัพ 200 นายขึ้นไปไม่มีแม่ทัพ)
- app.js: มีเมืองแล้ว `heroCue` ไม่ยกเรื่องทีละเรื่องอีก เรียก `audience` แทน (ไม่เปิดระหว่างมีศึกของเรา จอศึกมาก่อน); `renderHero` กิ่ง `h.aud?.open`; `worksLines`/`openWorks` หน้าโรงงานและคลังดูอย่างเดียว (เมนู ☰ และปุ่มในจอว่าราชการ)
- ไม่มีการสุ่ม ไม่มีปุ่มจบตา: เวลาเดินเองแล้วหยุดเมื่อมีผู้เข้าเฝ้า. ยังไม่มีเมือง (ช่วงเร่ร่อน) ใช้เรื่องทีละเรื่องแบบเดิม
- ยังไม่ทำ: ใจของขุนนางยังไม่มีผลนอกจากจำและแสดง, ขุนนางยังเป็นตำแหน่งไม่มีชื่อ/นิสัย, เรื่อง "สั่งทำศึก" จากจอว่าราชการ (ตอนนี้ศึกเปิดจอเตรียมทัพเองเมื่อทัพปะทะ), ผลศึกกลับมาเป็นเรื่องฤดูถัดไป, AI เล่าเปิดเรื่องในจอว่าราชการ, โหมดอาณาจักรที่ไม่มีตัวเอก. สคริปต์เบราว์เซอร์ t53

## กระสุน แม่ทัพ ขุนนาง สั่งทำศึก (26 ธ.ค.)

ผู้ใช้สั่ง "ต่อให้จบเลย" สำหรับแนวที่เลือกไว้ (เทคใหม่บดขยี้ จำกัดด้วยกระสุนจากโรงงาน, ผลขึ้นกับเทคและแม่ทัพ, ว่าราชการเป็นจอหลัก)

- sim.js กระสุน: `STOCK.ammo`, สิ่งก่อสร้าง `arsenal` (โรงกระสุน เฉพาะผู้เล่น ผลิต 100 ต่อเดือนต่อระดับ ใช้รูป foundry), `RULES.ammoPer/ammoKit/volley/dry`, `gunMen`, `ammoOf`; ใน `strength` หน่วยปืน (เทค 3+) ของผู้เล่นแรง ×volley เมื่อมีกระสุน เหลือ ×dry เมื่อหมด; `battles` หักกระสุนต่อวันรบและออกเหตุการณ์ `dry`; วันแรกของเกม/เซฟเก่าได้กระสุนที่ติดมากับทัพ ammoKit วันรบ. ponytail: ฝ่ายอื่นไม่นับกระสุน (ปืนเขาแรง ×1)
- sim.js แม่ทัพ: `NATURE` (ใจร้อน สุขุม ระวังตัว: hit/take), ตั้งแม่ทัพได้นิสัยสุ่มจาก seed, `xp` นับวันรบ ทุก `RULES.genXp` วันฝีมือ +1 ถึง `genMax` (เหตุการณ์ `seasoned`); แม่ทัพเซฟเก่าไม่มีนิสัย รบเท่าเดิม
- hero.js ว่าราชการ: ผู้ทูลมีชื่อ (`h.aud.men`), ใจต่ำกว่า `AUD.quit` ทิ้งตำแหน่ง (แม่ทัพทิ้งทัพ เมืองเสียความสงบ), เรื่องใหม่ `a_arsenal` `a_ammo` `a_strike` (ยกทัพไปหาข้าศึกที่ใกล้สุดด้วยคำสั่ง move เดิม) `a_won` `a_lost` (อ่านจาก st.log หลังว่าราชการครั้งก่อน) เรื่องทหารมาก่อน (`FIRST`)
- app.js: กระสุนในชิปบน คลัง จอเตรียมทัพ (`warAmmo`) บันทึกรายวันและสรุปศึก; นิสัยและวันผ่านศึกของแม่ทัพในการ์ดทัพและจอศึก
- ยังไม่ทำ: ฝ่าย AI นับกระสุน, น้ำมัน, ระยะยิงให้ฆ่าก่อนจริง, ล้อมเมืองใช้กระสุน, ใจขุนนางฝั่งบวก, AI เล่าเปิดเรื่องในจอว่าราชการ, โหมดอาณาจักรไม่มีจอว่าราชการ

## ตั้งเมืองเองด้วย AI ได้เสมอ (26 ธ.ค.)

ผู้ใช้ติดที่จอตั้งเมือง (ทุกปุ่มกดไม่ได้) และสั่งให้ตั้งได้ฟรีไม่มีเงื่อนไข อยู่คนเดียวกับ AI: `townBlock` โหมด self ไม่มีเงื่อนไขคน เงิน แบต แล้ว (เหลือแค่ที่ตั้งต้องเป็นแผ่นดินว่างและไม่ชิดเมืองอื่น); `selfPop` อย่างน้อย 1; sim.js ไม่ทิ้งเมืองหลวงของผู้เล่นที่คนต่ำกว่า 50; `TOWN.self.bots` 60 = แรงเครื่องจักรของสหาย AI เป็นขั้นต่ำของแรงงานเมืองที่สร้างเอง (settle และ townMonth) จึงสร้างโรงเลื่อยหลังแรกได้ คนเพิ่มจากชื่อเสียง ผู้ติดตาม และการย้ายเข้าตามกติกา sim เดิม. สคริปต์ t54 (เล่นเมืองคนเดียวถึงว่าราชการครั้งที่สอง: โรงเลื่อยเสร็จ ไม้เข้าคลัง). ข้อควรรู้: เมืองคนเดียวไม่มีทหาร ถ้าปฏิเสธส่วยกรุงศรีจะถูกปราบ

## แม่น้ำกั้นทาง และตั้งเมืองริมทะเล (26 ธ.ค.)

- ผู้ใช้สั่ง: แม่น้ำต้องมีผลกับภูมิประเทศ เดินข้ามเฉย ๆ ไม่ได้ ต้องอ้อมหรือลงเรือ. terrain.js `ferries(a, b)` นับแม่น้ำใหญ่ (`RIVERS_BIG`) ที่เส้นตรงระหว่างสองจุดข้ามจริง (ข้ามเลขคู่ = ฝั่งเดิม ไม่นับ); sim.js `buildGeo` บวก `RULES.ferryKm` (40 กม. = 2 วันเดินทัพ) ต่อครั้งเข้าไปในความยาวถนน (`geo.adj` ช่องที่สาม = จำนวนข้ามฟาก) เส้นทาง วันเดินทาง และ AI จึงอ้อมเองเมื่อคุ้มกว่า; คำสั่ง move คืน `ferry`; `LANDWAY.ford` 3 เป็น 8 (เส้นที่วาดและกองบนแผนที่เลี่ยงแม่น้ำมากขึ้น)
- ยังไม่ทำ: ภาพเรือตอนข้ามฟาก, แม่น้ำเล็กไม่กั้น, ตัวเอก/กองบนแผนที่ยังไม่เสียเวลาข้ามฟาก (แค่เลี่ยง), ล่องเรือตามแม่น้ำ, สะพาน/ท่าข้ามที่สร้างได้
- ตั้งเมืองริมทะเล: app.js `shore` (จุดที่แผนที่กติกาเป็นทะเลแต่อยู่ชิดฝั่ง ย้ายไปแผ่นดินที่ใกล้สุดภายใน 0.24°) ใช้ใน `heroTap` และปุ่มตั้งหมู่บ้าน; เอากฎ "ต้องพ้นหมอก" ออก (ตัวเอกเป็น NPC ผู้เล่นเดินไปเปิดหมอกเองไม่ได้); `townBlock` ไม่นับจุดป่าว่าง (filler) เป็นเมือง. สคริปต์ t55 t56

## แม่น้ำตอนซูมใกล้ (26 ธ.ค.)

ผู้ใช้ติว่าน่าเกลียด: ซูมใกล้แล้วแม่น้ำกว้างเป็นบล็อกหลายกิโลเมตร (วาดทั้งช่อง 0.05° ที่แม่น้ำผ่าน) คนและเรือนจึงลอยน้ำ. ground.js: `riverAt` (แถบตามแนวจริง กว้าง `RIVER_W` องศา ขอบมี noise, แบ่งถังช่อง 0.05°), `COURSE` (เส้นแม่น้ำตัดมุมสองรอบ ใช้วาดอย่างเดียว กติกายังใช้ RIVERS), `dryAt` ถือแถบนี้เป็นน้ำ ที่เหลือของช่องแม่น้ำเป็นบก. สคริปต์ t57

## กระสุนทุกฝ่าย สภาครอบครัวไม่สุ่ม เตือนก่อนปราบ เชื้อเพลิง (26 ธ.ค.)

มติผู้ใช้ 26 ธ.ค. ทั้งสี่ข้อ ตัวเลขเป็นค่าตั้งต้น

- **กระสุนทุกฝ่าย** (sim.js `fire`, `ammoOf(st, id)`, `battles`, `buildNext`): ทุกแคว้นมี `co.stock.ammo` ของตัวเอง ปืนที่มีอยู่ตอนเริ่มได้กระสุน `RULES.ammoKit` วันรบ ที่เหลือต้องมาจากโรงกระสุน (`arsenal` ไม่เป็น `hand` แล้ว ต้องเทค 3) ฝ่าย AI สร้างโรงกระสุนก่อนอย่างอื่นเมื่อกระสุนเหลือน้อยกว่าหนึ่งชุด หมดแล้วปืนเหลือ `RULES.dry` เหมือนเรา จอเตรียมทัพบอกกระสุนของข้าศึก (app.js `foeAmmo`). ทัพที่ไม่มีแคว้นไม่มีกระสุน. เทสต์ประวัติศาสตร์เปลี่ยน seed เป็น 1 (กรุงแตกปี 1767 ใน 5 จาก 8 seed เดิม 6 จาก 8)
- **สภาครอบครัว** (hero.js `HOME_ORDER`, `homeYear`): ไม่มีการสุ่มเรื่อง ทุกเรื่องมี `when` จากสภาพจริง เรียงตามความสำคัญ (ลูกถึงวัยเรียน, ออกเรือน, ความลับ, มรดก, ญาติมาพึ่งเมื่อเรามีชื่อและมีเงิน, ไม่ได้ทำบุญ `HOME.riteGap` ปี) ไม่มีเรื่องจริงก็ไม่มีสภา. ยังเหลือการสุ่มหนึ่งจุด: ผลของการเล่าความลับ (`HOME.rumor`)
- **เตือน ปรับ ยกทัพ** (hero.js `defy`, `TOWN.season`, `TOWN.fine`, `T.defy`): ปฏิเสธส่วยครั้งแรกเตือน ครั้งที่สองปรับ ครั้งที่สามตั้ง `T.punish` อีกหนึ่งฤดูจึงประกาศสงคราม ยอมขึ้นก่อนถึงวันก็ไม่ยกทัพ. ใช้กับเมืองของตัวละคร ไม่ได้แตะข้าหลวงในโหมดอาณาจักร (sim.js `tie: 'defied'`)
- **เชื้อเพลิง** (sim.js `fuelUse`, `fuelOf`, `burn`, `refinery`, `RULES.fuelKit`, `RULES.stall`): คลัง `co.stock.fuel` จากโรงกลั่น (เทค 6 ต้องมีน้ำมัน) หน่วยที่มีค่า `fuel` กินต่อวันที่เดินทัพหรือรบ หมดแล้วหน่วยนั้นแรงและเดินเหลือ `RULES.stall` ทหารราบสู้ต่อ ทุกแคว้นใช้กติกาเดียวกัน. ตอนนี้มีแค่ `armor` (.1 ต่อนาย). เธรดสนามจำลองเสนอ tank 1, heli 2, jet 4 ต่อคันต่อวัน: ใส่ค่า `fuel` ให้หน่วยพวกนั้นเมื่อเข้า `UNIT_TYPES`. ไม่มีจอใหม่: บรรทัดในจอเตรียมทัพ (`warFuel`) หน้าโรงงาน และเรื่อง `a_fuel` ในว่าราชการ
- ยังไม่ได้ทำ: `long.mjs` หลังเปลี่ยนกติกากระสุน, ศึกยานเกราะจริงในเบราว์เซอร์ (มีแต่เทสต์สูตร), เครื่องจริงและ AI จริง

## แมปและเมืองแบบการ์ตูนเส้นหนา (27 ธ.ค.) `toon.js` `art.js` `battle.js` `ground.js`
ผู้ใช้เลือก "เอาแมปกับเมืองเข้าก่อน" เปลี่ยนเฉพาะภาพ ไม่แตะสูตรเกมและเซฟ
- **พื้น** (ground.js `makeTile`): ข้อมูลภูมิประเทศชุดเดิม ลงสีใหม่ มี `LODS` 6 ระดับ พื้นลงสีเนียนเฉพาะตอนจอนิ่ง (app.js `stillAt`) เพราะเป็นตัวหน่วงตอนเลื่อน
- **เมือง** (toon.js): `spr` แทนรูปตามชื่อใน sprites.js ชื่อที่ไม่มีในตาราง `M` ใช้รูปพิกเซลเดิม (ญี่ปุ่น เกาหลี ตะวันตก อิสลาม ฯลฯ ตั้งใจให้คงวัฒนธรรมไว้); `ring` กำแพง `moat` คูน้ำเมื่อกำแพงระดับ 3 และไม่ติดน้ำ `pin` หมุดเมืองตอนซูมไกล; กำแพงยุคใหม่/อนาคตใช้รูปเดิม
- เมืองขึ้นเป็นรูปที่ `SPR_MIN` 640 (เดิม 2000) และเก็บเป็นภาพสำเร็จ (`a.bake`, `BAKED` สูงสุด 6 เมือง)
- battle.js = ชุดเครื่องมือวาดเส้นหนา + ฉากศึกการ์ตูน (`createBattle` ไม่ได้ใช้ในเกม)
- artifact ต้องส่ง toon.js art.js battle.js เพิ่ม
- ยังไม่ทำ: คน/กองที่เดินบนแผนที่ยังเป็นพิกเซล, วัดความลื่นบนมือถือจริง

## จอดูศึกแบบการ์ตูน (27 ธ.ค.) `warscene.js` `army.js` `warview.js`
ผู้ใช้เลือกเปลี่ยนฉาก "ดูศึก" เป็นศึกการ์ตูน. ผลแพ้ชนะยังมาจาก sim.js เหมือนเดิม
- `army.js` เดินทหารรายคน (มาจากสนามจำลอง) โหมดเกมใช้ `W.cap` (ล้มได้ถึงเท่าไร) กับ `W.brk` (ฝั่งไหนแตก): ยอดตายบนจอจึงตรงกับสูตรทุกวัน. `warview.js` วาดด้วย WebGL. `warscene.js` รวมกล้อง นิ้วเลื่อน/ซูม และแปลงหน่วยเป็นตัวทหาร (`MIX` ตามเทค, `MAX` 2,400 ตัวรวมสองฝ่าย, อัตรา 1 ตัว = กี่นายเลือกเอง)
- app.js `warOpen`/`warDay`/`warEnd`/`warFrame` เรียก `warScene()`; ระหว่างดูศึก 1 วัน = `WAR.day` 4 วินาที และไม่วาดแผนที่
- ฝ่ายที่คุมเมืองมีป้อมจะยืนหลังกำแพง (ป้อม 1 รั้วไม้, 2 ขึ้นไปอิฐ) บ้านและวัดหลังกำแพงมีเฉพาะเขต `sea`
- ทัพหนุนกลางศึกเข้าตัวเลขแต่ยังไม่มีตัวทหารเพิ่มบนจอ; ฮ. เครื่องบิน ปืนใหญ่ ช้าง ม้า วาดได้แล้วแต่เกมยังไม่มีหน่วยพวกนี้
- artifact ต้องส่ง warscene.js army.js warview.js เพิ่ม

## แมปและเมืองแบบภาพที่ผู้ใช้เลือก + ขบวนทัพ (27 ธ.ค.)

มติผู้ใช้ 10:22: เอากราฟิกเมืองแบบฉากลองเข้าเกมจริง และให้เห็นทัพเป็นหลายตัวเดินเป็นขบวน ไม่ใช่ยูนิตเดียว. เปลี่ยนเฉพาะภาพ ไม่แตะ sim.js

- ground.js `makeTile`: พื้นเขียวเรียบ แปลงนา ป่า ภูเขาหิน หมู่บ้านประดับ ถนน แม่น้ำมีตลิ่ง วาดละเอียด 3 เท่า; `setWorld(roads, towns)` บอกที่ที่ต้องเว้น; `strokeRivers`, `riverGap`; แม่น้ำกว้างขึ้นเล็กน้อย (`RIVER_W`)
- app.js `drawTowns`/`bakeTown`: ซูมราว 100-1,100 เมืองเป็นกลุ่มเรือนรอบวัด (ขนาดตามประชากร `townSize`) แทนหมุด; ใกล้กว่านั้นเป็นเมืองจริงเดิม (`NEAR_CITY`); เมืองพังยังใช้หมุดเดิม
- 27 ธ.ค. 11:00 ผู้ใช้สั่ง: ตัดแผ่นลานดินและขอบขาวใต้เมืองในภาพย่อ; คน ขบวนทัพ และกองต่าง ๆ เห็นเมื่อซูมตั้งแต่ `CROWD` (420) ไกลกว่านั้นทัพเหลือลูกศรกับป้าย ตัวเอกเหลือจุดทอง
- isle.js: กรุงศรีอยุธยาเป็นเกาะ มีแม่น้ำล้อม คลอง กำแพง วัง วัด คนเดิน เรือ (`drawIsleTown`) จำนวนเรือนตามประชากร อาคารที่ผู้เล่นสร้างอยู่ที่ `isleLots`; ไฟไหม้หรือพังกลับไปใช้ภาพเดิม; เฉพาะยุคก่อน 1870
- toon.js `column`/`band`: ทัพที่เดินอยู่เป็นขบวนบนลูกศรทึบ 3-9 แถว ช้างนำเมื่อเป็นทัพอุษาคเนย์เทคต่ำกว่า 5 ตั้งแต่ 1,000 นาย (ภาพอย่างเดียว ไม่มีหน่วยช้างในสูตร); กองบนแผนที่ (`CREW`) เดินหลายคนด้วย โจรม้ายังเป็นรูปเดิม; ทัพที่จอดในเมืองมีแค่ป้าย
- app.js `drawBase`: พื้น แม่น้ำ เมืองระยะกลาง วาดครั้งเดียวกว้างกว่าจอแล้วเลื่อนภาพ ถ้าเพิ่มสิ่งที่เปลี่ยนภาพพื้นต้องใส่ใน `baseV`

## แม่น้ำตรงภูมิประเทศจริง (27 ธ.ค. 11:41)
- ผู้ใช้สั่ง: เจ้าพระยาที่บางกอกต้องต่อถึงทะเล และภูมิประเทศหลักต้องถูก เพราะระบบเกมจะต่อยอดจากมัน.
- `build-rivers.py` แก้ `RIVERS_*` ใน elev.js: แม่น้ำไทยสายหลัก 22 เส้นจากเส้นจริง (Overture Maps, © OpenStreetMap contributors, ODbL) แทนของ Natural Earth 10 เส้นที่ขาด และต่อปากแม่น้ำทุกสายถึงทะเล. ถ้าสร้าง elev.js ใหม่ด้วย build-elev.mjs ต้องรันไฟล์นี้ต่อ. riv.pkl อยู่ที่ /mnt/project-files/krungsri-2200/rivers/.
- โตนเลสาบวาดใน ground.js (`h` = แม่น้ำกว้างพิเศษ) เป็นภาพอย่างเดียว กติกายังเป็นบก. ทะเลสาบสงขลาตามแนวชายฝั่งเดิม.
- 27 ธ.ค. 11:49 ผู้ใช้เลือก: เจ้าพระยา (นครสวรรค์ถึงทะเล) อยู่ใน `RIVERS_BIG` ทัพต้องลงเรือข้าม +40 กม. (2 วัน) กติกาเดียวกับโขง. อยุธยาอยู่ฝั่งตะวันออก บางกอกฝั่งตะวันตก. แม่น้ำไทยสายอื่นยังเดินข้ามได้.
- พื้นหาดไม่ลงสีเป็นช่องแล้ว เหลือแถบทรายตามแนวชายฝั่ง. เทสต์: ท้าย world.test.js.
- 27 ธ.ค. 11:53 ผู้ใช้ขอให้แม่น้ำกันเมืองได้มากกว่าแค่ช้าลง: ทัพที่เพิ่งข้ามแม่น้ำใหญ่ (`a.wet`) ตีแรงเหลือ `RULES.wetHit` .4 และล้อมนานขึ้น `wetSiege` 1.5 จนได้พัก `wetDays` 5 วันโดยไม่รบ ใช้กับทุกฝ่ายรวมผู้เล่น อยู่ใน `strength()` จึงนับในคาดการณ์ด้วย. จำลองคนเท่ากันบุกอยุธยาไม่มีป้อม: มาจากลพบุรีชนะ 93% จากสุพรรณบุรี 0%; ป้อม 2 ต้านทัพ 1.5 เท่าได้ 2 เท่าแตก. AI ยังไม่คิดเรื่องนี้ก่อนเลือกทางบุก.
- 27 ธ.ค. 12:00: ทัพ AI ชั่งก่อนข้ามแม่น้ำใหญ่ (sim.js `badLanding` ใน `march`): ถ้าแรงหลังขึ้นฝั่ง (`wetHit`) น้อยกว่าทัพที่รออยู่ จะอ้อมทางบก (`geo.dry`) หรือรอ. แคมเปญตามประวัติศาสตร์ (`a.goal`) ไม่ใช้กฎนี้. โลกจำลอง 8 ปี 3 seed: วันรบขณะเปียก 750 เหลือ 258.
- 27 ธ.ค. 12:00: เอา `TERRAIN.plain.def` .8 ออก (คนเท่ากันไม่มีป้อม ฝ่ายบุกชนะ 92% เพราะค่านี้) ตอนนี้ฝ่ายบุกชนะ 63 แพ้ 58 แตกพร้อมกัน 79 จาก 200 ศึก. การล้อมเมืองที่ราบนานขึ้น 25%.

## สมดุลกระสุนหลังรันโลกยาว (27 ธ.ค.)

วัดด้วยสคริปต์ชั่วคราว (โลก 1657 seed 1 ถึงปี 1800 และกรุงแตก 8 seed เทียบกับ `RULES.volley = dry = stall = 1` ซึ่งเท่ากับกติกาเดิม). `long.mjs` เองจะหยุดที่ assert กรุงแตก 6 จาก 8 จึงไม่ได้ใช้

- ที่พบ: `stockCap` 2000 กับโรงกระสุน 100 ต่อเดือนเล็กเกินสำหรับทัพหลักหมื่นถึงแสน แคว้นใหญ่ทุกแคว้นกระสุนเหลือ 0 ถึง 5 วันตลอด และ AI เกณฑ์ทหารปืนที่ไม่มีกระสุน (แรง 0.39 ของทหารเกณฑ์) กรุงแตกปี 1767 เหลือ 4 จาก 8 seed (กติกาเดิม 7 จาก 8)
- ที่ปรับ (sim.js): โรงกระสุนและโรงกลั่นผลิตตามขนาดเมือง (`RULES.worksPop` 5000 คน = ตามป้าย เมืองเล็กกว่าได้ตามป้าย) คลังกระสุนและเชื้อเพลิงเก็บได้สองชุดของปืนที่มี (ไม่ต่ำกว่า `stockCap`) AI เทค 3 สร้างโรงกระสุนก่อน และไม่เกณฑ์หน่วยปืนถ้าคลังกระสุนว่าง
- หลังปรับ: กรุงแตก 7 จาก 8 seed ไม่มีแคว้นไหนกระสุนหมด ณ ปี 1700 และ 1767 จำนวนเมืองของแคว้นใหญ่ใกล้กติกาเดิม
- ยังไม่ได้วัด: หลังปี 1767 บนค่าใหม่, ยุคยานเกราะ (ปี 1950 ขึ้นไป), และกระสุนของ AI แทบไม่ผูกมัดแล้ว (เต็มสองชุดเกือบตลอด) ถ้าอยากให้ศึกยาวทำให้ AI หมดกระสุนจริงให้ลด `worksPop` หรือเพดานสองชุด
- ของเดิมที่เห็นระหว่างวัด ไม่ได้แก้: โลก 1657 มีแคว้นชื่อ thonburi ถือ 42 เมืองตั้งแต่ปี 1700

## ขั้นการปกครอง: ค่าย แล้วสถาปนาเป็นเมือง (27 ธ.ค.)

ผู้ใช้อนุมัติ 27 ธ.ค. (สรุปอยู่ใน /mnt/project-files/krungsri-2200/คอนเซปต์เกม.md): ค่าย > เมือง > อาณาจักร. ชิ้นนี้ทำสองขั้นแรก

- hero.js `camp(h)`, `foundTown(st, geo, h, way)`, `T.stage`: เมืองที่ตั้งเอง (`self`) เริ่มเป็น `stage: 'camp'`. ในค่ายไม่มีว่าราชการ (`audience` คืน null) ไม่มีเรื่องของขุนนาง (`a_*` ถูกกรองใน `cues`) ตัวเอกหิวและป่วยได้ (`survive` ไม่นับค่ายเป็นเมือง) และกรุงศรียังไม่ทวงส่วย (`townMonth`)
- สถาปนา 3 ทาง: `self` ตั้งเอง กรุงศรีรู้ทันทีและนัดทวงส่วยใน `TOWN.season` วัน · `recog` ถวายของกำนัล `TOWN.recogGift` ไม่ถูกทวงส่วย · `vassal` ขอขึ้น. ไม่มีเงื่อนไขเวลา ผู้เล่นเลือกเอง
- app.js: แผงตัวเอกตอนเป็นค่าย (ปุ่ม "สร้างในค่าย" เปิดหน้าคลังพร้อมปุ่มสั่งสร้าง และ "สถาปนาเป็นเมือง") `heroCue` ไม่เปิดว่าราชการในค่าย
- เซฟเก่าและเมืองแบบเสียเงินไม่มี `T.stage` = เป็นเมืองแล้ว เล่นต่อได้ (สคริปต์ t53 ใช้เมืองแบบนี้ t58 เล่นค่ายจนสถาปนา)
- ยังไม่ทำ: ขั้นอาณาจักร, จำกัดข้าราชการ 3 ตำแหน่งและการแต่งตั้ง, โจรปล้นค่าย (ตอนนี้ตายได้จากหิวและป่วย), วางตำแหน่งอาคารเอง (ตอนนี้เลือกชนิด เกมวางให้), ระบบแนว CK3 (นิสัยและความพอใจของขุนนางมีผลกับการสถาปนา)

## ค่าย: โจรปล้น และวางอาคารเอง (27 ธ.ค.)

- **โจรปล้นค่าย** (hero.js `RAID`, `campDen`, `campRaid`, `DEN`): โจรมาจากซ่องจริงของ trek.js (`lairOf` ของเมืองที่ตั้งค่ายหรือเมืองติดกัน ยังไม่ถูกปราบ ห่างไม่เกิน `RAID.km`) จำนวนคนคือ `denMen` ไม่มีซ่องก็ไม่มีโจร. รู้ตัวก่อน `RAID.first` วัน แล้วมาทุก `RAID.every` วัน. คนเฝ้า = แรงงานว่าง (`co.manpower`) + ทหาร + ป้อม × `RAID.fort`. เฝ้าไม่พอเสียเงินและไม้หิน `RAID.take` ตัวเอกเจ็บ `RAID.hurt` ถึง 0 ตายจริง. `DEN` ถูก trek.js เติมตอนโหลด เพราะ hero.js นำเข้า trek.js ไม่ได้ (วนกัน)
- **วางอาคารเอง** (app.js `CAMP_KM`, `CAMP_ZOOM`, `openWorks`; sim.js คำสั่ง build รับ `at: [lon, lat]` เก็บใน `settlement.spot`): กดปุ่มสร้างในค่ายแล้วแตะจุดบนแผนที่ ต้องอยู่ในระยะ `CAMP_KM` และไม่ใช่น้ำ. ตำแหน่งมีผลกับภาพเท่านั้น (`s.spots`, `s.siteAt` ใน drawTown) การ์ดเมืองยังสั่งสร้างแบบเกมวางให้ได้เหมือนเดิม
- ในค่ายไม่มีเรื่องของข้าราชการ (`s_office` `s_canal` `s_census` `s_temple` `s_flee` และ `a_*`)
- ที่เห็นแล้วยังไม่แก้: ค่ายคนเดียววาดเป็นเรือน 7 หลัง (จำนวนเรือนเป็นสเกลของภาพเมืองเดิม) และงานประจำ "แบกสินค้าขึ้นลงสำเภา" ยังเดินอยู่ตอนอยู่ค่ายกลางป่า

## ข้าราชการ 3 ตำแหน่ง และขั้นอาณาจักร (27 ธ.ค.)

- hero.js `POSTS`, `JOBS`, `postCap`, `appoint(st, h, who)`, `T.posts`: เมืองที่สถาปนาจากค่ายแต่งตั้งได้ 3 ตำแหน่งจาก 6 (นายกอง นายยุ้ง สมุห์บัญชี หลวงพ่อ นายช่าง ขุน) `audience` รับเฉพาะเรื่องของตำแหน่งที่ตั้งไว้ กับสหาย AI คนในเรือน ผู้ใหญ่บ้าน. เมืองจากเซฟเก่าไม่มี `T.posts` = ครบทุกตำแหน่ง
- hero.js `crown(st, geo, h, way)`: เมืองที่ไม่เป็นเมืองขึ้นสถาปนาเป็นอาณาจักร (`T.stage = 'realm'`) `self` กรุงศรีนัดปราบใน `TOWN.season` วัน · `recog` ของกำนัล `TOWN.crownGift`. ได้ 5 ตำแหน่ง ชื่อเสียง `TOWN.crownFame`
- app.js: แถวข้าราชการและปุ่มสถาปนาอาณาจักรในแผงเมือง
- ยังไม่ทำ: เสนาบดีสี่กรมและเมืองขึ้นของเราเอง, ส่วนคล้าย CK3 (นิสัยของข้าราชการ ก๊ก ความชอบธรรมมีผลกับการสถาปนา), ผลร้ายของตำแหน่งที่ว่างมีแค่ "ไม่มีใครมาบอก"

## ภาพค่าย และนิสัยข้าราชการ (27 ธ.ค.)

- app.js `houseCount`: ที่ที่มีคนต่ำกว่า 30 วาดเรือน 1 หลังต่อ 5 คน (เดิมขั้นต่ำ 6 หลัง) ค่ายคนเดียวจึงเป็นเรือนหลังเดียว
- hero.js `MOOD`, `moodOf`, `loyalOf`, `AUD.devoted` (ผู้ใช้ขอ "คล้าย ck3 หน่อย" ต่อยอดความพอใจเดิม ไม่มีจอใหม่): ข้าราชการแต่ละคนมีนิสัย ซื่อตรง (ถูกเมินเสียใจครึ่งเดียว) ทะเยอทะยาน (เสียใจ 1.5 เท่า พอใจ 2 เท่า) เจียมตัว (ไม่ลาออก). ใจถึง 85 เรื่องของเขาไม่กินคำสั่งของฤดู. แสดงในแถวข้าราชการและในว่าราชการ
- ที่เห็นแล้วยังไม่แก้: ค่ายคนเดียวได้รับสาส์นขอทำสัญญาการค้าจากล้านนา, งานประจำแบกสำเภาในค่ายกลางป่า
- ยังไม่ทำและควรเสนอผู้ใช้ก่อน: ก๊กขุนนาง, แต่งงานผูกดองกับเมืองอื่น, เสนาบดีสี่กรม, เมืองขึ้นของเราเอง

## เมืองขึ้นของเราเอง และจตุสดมภ์ (27 ธ.ค.)

- เมืองขึ้นได้มาทางการทูตเดิม (sim.js mission ask `vassal`: แข็งกว่า 3 เท่าหรือชนะศึก) และส่งส่วยให้เจ้าทุกเดือนอยู่แล้ว
- hero.js `VASSAL`, `vassals`, `restive`, `breakAway`, เรื่อง `a_vassal` (ที่นั่ง `wang`): เมืองขึ้นที่ความสัมพันธ์ต่ำกว่า `VASSAL.sour` หรือกำลังเกิน `VASSAL.strong` ของเราถูกนำมาเสนอ ทางเลือก ของกำนัล ขู่ (ได้ผลเมื่อเราแรงกว่า `VASSAL.cow` เท่า) ปล่อยอิสระ. เมินครบ `VASSAL.snubs` ครั้งเขาเลิกขึ้น
- hero.js `MINISTRY`, `postName`: ขั้นอาณาจักรตำแหน่งเดิมเปลี่ยนชื่อเป็นกรมนา กรมคลัง กรมเวียง และมีกรมวัง (`wang`) ที่ตั้งได้เฉพาะอาณาจักร ไม่ตั้งกรมวังก็ไม่มีใครบอกเรื่องเมืองขึ้น
- ยังไม่ทำ: จำกัดการขอเมืองขึ้นให้เฉพาะขั้นอาณาจักร, เมืองขึ้นช่วยรบ, ข้าหลวงไปคุมเมืองขึ้น

## สถานะอยู่ที่เดียว (27 ธ.ค. 12:56)
- ผู้ใช้ขอให้สถานะอยู่ที่เดียว: ทุกค่าของแคว้นและตัวเอกอยู่ในแถบ `#res` ใต้ชื่อ (app.js `resChip`/`meters`) แผงล่างเหลือข่าวล่าสุดกับปุ่มเมนู. พับอยู่เห็นไอคอนและเฉพาะค่าที่ไม่เป็นศูนย์ แตะเพื่อดูทั้งหมดพร้อมชื่อ. เงินแสดงครั้งเดียว (มีเมืองแล้วใช้คลังเมือง). ค่าใหม่ให้เพิ่มที่นี่ อย่าใส่แผงล่าง.
- ป้าย "เรือน…" อยู่เหนือเรือน ไม่ทับชื่อเมือง.

## จำนวนเรือนตรงกันทุกระยะซูม (27 ธ.ค.)
- ผู้ใช้เจอ: ซูมออกเห็นบ้านราว 25 หลังกับวิหาร ซูมเข้าเหลือไม่กี่หลัง เพราะ `bakeTown` นับตาม `townSize` (เมืองหลวงอย่างน้อย 34) ไม่ได้ดูคน
- ตอนนี้ `bakeTown` ใช้ `a.n` (มาจาก `houseCount`) ตัวเดียวกับ `drawCity` เมืองใหญ่วาดเท่าที่พื้นที่พอและเพิ่มเมื่อซูมเข้า ไม่มีทางมากกว่าของจริง วิหารประจำเมืองขึ้นเมื่อ `a.n > 40` เหมือนกันสองระยะ
- `isCamp` (คนน้อยกว่า 30): ไม่มีวงดินใหญ่ ถนน ลานเมือง มีแค่ลานใต้เรือน เรือนหลังแรกคือเรือนของตัวเอก
- `drawHero` ใช้รูปเรือนการ์ตูน หาที่แห้งห่างแม่น้ำ หมุด 🏠 ลอยเหนือเมือง ชื่อกองที่ชิดชื่อตัวเอกไม่เขียน
- รูปการ์ตูนใหม่ `sawmill` (art.js) และ `smithy` ใช้รูปโรงงานอิฐ ยังเป็นพิกเซล: quarry mill press works telegraph power university apoth

## ไล่ซูมหาบั๊ก (27 ธ.ค.)
- ตัวทดสอบ: `zoom.mjs` ไล่ 44 ระยะ (18 ถึง 9000) ขาเข้าและขาออก, `zoom.py` หาระยะที่ภาพเปลี่ยนกะทันหัน, `smooth.mjs` วัดเวลาต่อเฟรม (ต้นฉบับ /mnt/project-files/krungsri-2200/zoom-test/)
- `TILES` ทิ้งแผ่นเก่าสุดก่อน ซึ่งคือแผ่นกลางจอ พื้นจึงกะพริบเป็นบล็อก: ตอนนี้แผ่นที่กำลังใช้ถูกย้ายไปท้ายคิว
- ground.js `slots`: ป่า เขา นา หมู่บ้านใช้ตารางตำแหน่งชุดเดียวทุกความละเอียด (`KEEP`) ห้ามผูกระยะห่างกับ lod อีก
- app.js `ashore`: พิกัดเมืองที่ตกทะเลขยับขึ้นฝั่ง (seats และภาพเมือง) เซฟเก็บพิกัดเดิม
- เมืองริมน้ำ: ลานดินวาดใต้เรือนบนบกแทนวงดินทั้งวง; `farTown`: ไกลสุดเห็นเฉพาะเมืองหลวงแคว้นอื่น; ป้ายทัพแคว้นอื่นที่จะทับกันไม่วาดเมื่อซูมต่ำกว่า 45
- `tilesFull`: ถ้าพื้นของระยะนี้หรือระยะข้างเคียงครบแล้ว ไม่วาดภาพหยาบข้างใต้. ความลื่นเท่ารุ่นเดิม (5% ช้าสุดราว 75 ms บนเครื่องทดสอบที่ไม่มีการ์ดจอ) ยังลดได้อีก: คอขวดคือ drawImage ใน drawBase ตอนซูมค้าง
- ระวัง: ไฟล์นี้บรรทัดยาว อย่าใส่ // กลางบรรทัด จะกลืนโค้ดที่เหลือ

## เล่นจริงตั้งแต่ค่ายจนมีเมืองขึ้น (27 ธ.ค. ผู้ทดสอบ)

เล่นด้วยตัวเล่นอัตโนมัติที่กดปุ่มจริงบนจอมือถือจำลอง (`/tmp/pw/t59.mjs <ปี> <pay|recog|defy> <วินาที> [assist]` หายได้ เขียนใหม่ตามแบบนี้: วน อ่านสถานะ กดเรื่องที่เด้ง ไม่มีอะไรก็ `setRunning(true)` ที่ speed 100).

แก้แล้ว:
- คนเฝ้าค่าย (`campDen`) นับเฉพาะชาวค่ายจริง คนคุ้มกัน ทหาร ป้อม หุ่นแรงงาน (`co.manpower`) ไม่นับ เดิมโจรไม่เคยปล้นได้เลย
- เมืองไม่มีขั้นต่ำ 50 คนอีก (เดิมอดอยากหรือลุกฮือแล้วค่าย 1 คนกลายเป็น 50 คน)
- วางอาคารข้างค่ายไม่ติดหมอก (`pickMap(hint, fn, free)`) และปุ่มสร้างในค่ายเป็นสีเทาเมื่อแรงงานหรือวัตถุดิบไม่พอ
- สาส์นใหม่เด้งทุกครั้ง (`tickSim` เทียบจำนวน `sim.mail`) เดิมสาส์นทวงส่วยไม่เด้ง ครบ 60 วันถือว่าแข็งเมืองแล้วเสียเมือง
- แรงงานของเมืองที่ตั้งเอง = มากสุดของหุ่น 60 กับ 20% ของคนในเมือง (เดิมค้างที่ 60 ตลอด สร้างตลาดไม่ได้)
- `a_need`: นายช่างขอสิ่งก่อสร้างที่วิชาถัดไปใช้ (ตลาด ค่ายทหาร) เดิมเมืองหยุดโตหลังรู้ 4 วิชาแรก; `a_arsenal`/`a_fuel` ไม่ขึ้นถ้าเทคยังไม่ถึง

ยังไม่ได้แก้ (เป็นเรื่องสมดุล ต้องให้ผู้ใช้หรือฝ่ายออกแบบเลือก):
- เงินของตัวเอกค้างราว 45 ถึง 60 ตลอด 7 ปี (งานประจำ +10 ต่อเดือน ถูกราชสำนัก 3% โจร และค่าต่าง ๆ กินหมด) ของกำนัลขอรับรอง 100 และ 500 จึงไปไม่ถึง ไม้กับหินกองเป็นพันแต่ขายไม่ได้
- ยอมส่งส่วยแล้วเป็นเมืองขึ้น จึงสถาปนาอาณาจักรไม่ได้จนกว่าจะแข็งเมือง
- ขอเมืองขึ้นด้วยทูตต้องได้ 70 คะแนน ความสัมพันธ์ 100 กับทัพ 40,000 ได้มากสุด 64 ทางเดียวที่เหลือคือชนะศึก
- ป้อมใช้แรงงาน 150 ค่ายมี 60 จึงสร้างในค่ายไม่ได้; โจรดักตีตัวเอกทั้งที่อยู่ในค่ายแล้วข้อความว่า "ฟื้นขึ้นมาในเมืองที่ใกล้ที่สุด"

## ปรับกติกาให้ไปถึงอาณาจักรได้เอง (27 ธ.ค. coordinator ตัดสินแทนผู้ใช้ ปรับกลับได้)

- ตลาดขายของเหลือ: hero.js `SELL = { keep: 100, wood: .5, stone: 1 }` และ `sell()` ใน `townMonth` ทุกเดือนขายไม้/หินส่วนที่เกิน `keep` คูณระดับตลาด เป็นเงินของตัวเอก ไม่มีตลาดไม่ขาย ไม่มีปุ่มใหม่
- หุ่นแรงงานของค่าย `TOWN.self.bots` 60 > 90 เพื่อให้ค่ายสร้างตลาดได้ (ตลาดใช้ 90 คน) ป้อมยังใช้ 150 สร้างในค่ายไม่ได้
- ประเทศราช: `crown(st, geo, h, 'raj')` สำหรับเมืองที่มี `co.overlord` ถวาย `TOWN.rajGift` 200 ได้ขั้นอาณาจักรโดยยังเป็นเมืองขึ้นและส่งส่วยต่อ ปุ่มอยู่ในแผงเมือง
- ขอเมืองขึ้นด้วยทูต: sim.js `ASKS.vassal` 70 > 55 (ความสัมพันธ์ 100 ได้ 40 กำลัง 4 เท่าได้ 20 ของกำนัลได้ถึง 15)
- ผลเล่นซ้ำ (ทางขอรับรอง ไม่มีใครช่วย): ถึงเมืองวันที่ 495 ถึงอาณาจักรวันที่ 1539 ค่ายโล่งนานสุด 206 วัน (เดิม 860) ยังไม่ได้เห็นเมืองขึ้นจากทูตโดยไม่เติมทัพ: อาณาจักรไม่มีทหารได้คะแนน -11 ถึง 5

## เรื่องขั้นอาณาจักรจากสภาพจริง (27 ธ.ค.)

- `a_levy` (แม่ทัพ): อาณาจักรที่ทหารน้อยกว่า `VASSAL.levy` (.05) ของพลเมืองในเมืองหลวง ไม่มีศึก ไม่มีการเกณฑ์ค้าง นายกองขอเกณฑ์ทหารเกณฑ์ (คำสั่ง recruit เดิม)
- `a_envoy` (กรมวัง): มีแคว้นในแผนที่ที่กำลังทัพไม่ถึง 1 ใน `VASSAL.over` (4) ของเรา: ยังไม่รู้จักก็ขอส่งสาส์นทำความรู้จัก รู้จักแล้วและ `missionScore` ผ่านด้วยของกำนัลที่จ่ายไหวก็ขอชวนมาขึ้น (คำสั่ง mission เดิม) ทูตยังไม่กลับไม่ขอซ้ำ
- ทั้งสองต้องใช้แผนที่ แต่ cues ได้แค่ (h, st): `townMonth` ฝาก geo ไว้ที่ตัวแปร `GEO` ใน hero.js
- เล่นจริง: ทางประเทศราชกดบนจอมือถือจำลองได้ (ถึงอาณาจักรวันที่ 1114 โดยยังขึ้นกับกรุงศรี) ส่วนเมืองขึ้นจากทูตยังไม่เกิดเอง: เมืองหลวงโตถึงราว 1,200 คนแล้วหยุด มีทหารได้ 100 นาย ไม่มีแคว้นไหนอ่อนกว่าเราสี่เท่า ช่วงอาณาจักรยังโล่งครั้งละ 200 ถึง 360 วัน ต้นเหตุคืออาณาจักรไม่มีทางโตต่อ (เมืองเดียว) ต้องออกแบบก่อนทำ

## อาณาจักรโตสองทาง (27 ธ.ค. ผู้ใช้เลือก "ทั้งสองทาง")

ทั้งหมดเป็นเรื่องที่กรมวัง (`wang`) นำมาในว่าราชการ ไม่มีจอใหม่ ค่าอยู่ที่ hero.js `FIEF`.
- `a_join` รับหัวเมืองเล็ก: เมืองเอกของจังหวัดที่ติดแดนเรา คนน้อยกว่าคนทั้งหมดที่เราปกครอง (`people(st)`) ไม่ใช่เมืองหลวงของเจ้าของ ไม่ใช่ของเจ้าเหนือหัวเรา ไม่ได้รบกัน ต้องมีชื่อเสียง `FIEF.fame` 80 เงิน `FIEF.gift` 150 ความสงบ `FIEF.calm` 30 ขึ้นไป รับแล้วจังหวัดเป็นของเรา เจ้าของเดิมเกลียดเรา 30 และเก็บเจ้าเมืองไว้ที่ `h.town.fiefs[prov] = { name, from, town, loyal }`
- ใจเจ้าเมือง (`fiefMonth`): บ้านเมืองสงบ ไม่อด ไม่มีศึก ใจขึ้นเดือนละ 1 ไม่งั้นลงเดือนละ 3 ต่ำกว่า 40 กรมวังมาทูล (`a_fief` ส่งของกำนัล 80 ใจ +25) เมินแล้วลงอีก 20 ถึง 0 เขาพาเมืองกลับไปหาเจ้าของเดิม
- `a_found` เมืองลูก: เมืองหลวงมีคน 800 ขึ้นไป แรงงาน 200 เงิน 20 และมีที่ว่างในแดนเรา (`foundSpot`) ใช้คำสั่ง found เดิมของ sim.js ไม่เกิน `FIEF.villages` 4 แห่งต่อจังหวัด ตั้งทีละแห่ง
- `a_levy` นับคนทั้งอาณาจักรแล้ว (เดิมนับเฉพาะเมืองหลวง)
- แผงเมืองขั้นอาณาจักรมีบรรทัด "🏯 หัวเมือง" บอกชื่อเจ้าเมืองและใจ
- เล่น 12 ปีบนจอมือถือจำลอง: อาณาจักรวันที่ 2353 รับหัวเมืองได้ 3 แห่ง คนขึ้นถึง 19,000 ทหาร 1,000 แล้วเจ้าเมืองทั้งสามหมดใจกลับไปกรุงศรีในปีที่ 10 ถึง 11 เพราะความสงบของเมืองต่ำ (ตัวเล่นรับได้ฤดูละ 2 เรื่อง ที่เหลือถูกเมิน) ยังไม่มีเมืองขึ้นจากทูต (ทัพ 1,000 ยังไม่มากกว่าใคร 4 เท่า) ช่วงอาณาจักรโล่งนานสุด 209 วัน

## เหตุการณ์ขึ้นทีละเรื่อง (27 ธ.ค. บั๊กจากมือถือผู้ใช้: เรื่องใหม่ขึ้นทับเรื่องที่กำลังอ่าน)
- hero.js `ask(h, id)`: ทางเดียวที่ใช้เปิดเหตุการณ์จากกติกาโลก (ส่วย เจรจา สภาครอบครัว ชิงราชย์) ถ้ามีเรื่องเปิดอยู่ เรื่องใหม่ต่อคิวใน `h.wait` (อยู่ในเซฟ) และ `choose0` หยิบเรื่องถัดไปเมื่อตอบเรื่องที่เปิดอยู่. `raise` (เรื่องที่ AI เลือก) ไม่เปิดทับเรื่องที่ค้างอยู่อีก (เดิมคำตอบ AI มาช้าแล้วทับได้).
- app.js: ผลของการตัดสินใจเก็บใน `h.res` (อยู่ในเซฟ รอดการเปิดใหม่) หน้าต่างผลขึ้นก่อนเรื่องถัดไปเสมอ และ `tickSim` ไม่เดินเวลาเมื่อ `h.res` ยังไม่ถูกกด "รับทราบ" (เดิมกด ▶ ตอนอ่านผลได้ แล้วเรื่องใหม่ทับ). `telling` แทน `r.telling`.
- `TOWN.heads` 30: เมืองที่คนในเมืองยังไม่ถึง ข้าหลวงยังไม่มาทวงส่วย (เดิมเมือง 1 คนโดนทวง). `tellPrompt` บอกจำนวนคนจริงและห้ามแต่งชาวบ้าน/คลองที่ไม่มี.
- ทดสอบ: hero.test.js "queue ok", เบราว์เซอร์ /tmp/pw/t60.mjs. ยังไม่ได้ลองกับ AI จริงและมือถือจริง.
- รวมใน commit นี้ด้วย (สมดุลหัวเมือง ยังไม่จบ): `CARE.mend`, `AUD.calmSmall`, `envoyPick` ใหม่ (ระยะ `VASSAL.km`, ผูกไมตรี `VASSAL.woo`), `FIEF.gift` ตามจำนวนคน, `FIEF.watch`. ยังเหลือ: อาณาจักรโตเร็วเกิน (24 เมืองใน 13 ปี) เจ้าของเดิมยังไม่ตอบโต้.
- เบรกหัวเมือง (27 ธ.ค. coordinator ให้ตัดสินตามคอนเซปต์ ปรับกลับได้): `FIEF.span` 4 กรมวังดูแลเจ้าเมืองได้ 4 คน เกินนั้น `joinPick` ไม่เสนอรับเพิ่ม. เล่น 12 ปีบนมือถือจำลอง (t59): แบบใส่ใจ 5 จังหวัด 27,600 คน เจ้าเมือง 4 คนใจ 100 ความสงบ 60 เงิน 2,000; แบบไม่รับเรื่องเลย ค้างเป็นเมือง 350 คน ความสงบ 34 ไม่ได้เป็นอาณาจักร. ยังไม่เกิดเมืองขึ้นจากทูต: ต้องมีทัพ 4 เท่าของเขา (`VASSAL.over`) เรามี 1,600 แคว้นอิสระที่เล็กสุดใกล้เรามี ~2,600. ช่วงท้ายมีแต่เรื่องตั้งเมืองลูกทุกฤดู (15 เมือง) และกรุงศรีหายเคืองเร็ว (ความสัมพันธ์กลับมา ~0).

## ช่วงอาณาจักรรอบสาม (27 ธ.ค. coordinator ตัดสินตามคอนเซปต์ ปรับกลับได้)
- ตั้งเมืองลูกไม่วนซ้ำ: `T.crowd` จำจำนวนคนเมืองหลวงตอนรับเรื่อง (`hear`) เสนออีกเมื่อคนถึง `FIEF.again` 1.25 เท่าของครั้งนั้น.
- เจ้านายเดิมจำเรื่องเสียเมือง: `fiefMonth` กดความสัมพันธ์ `FIEF.grudge` 4 ต่อเดือนจนถึง `FIEF.watch` ตราบที่ยังถือเมืองเขาและยังไม่จ่าย; ครบ `FIEF.year` และความสัมพันธ์ ≤ watch/2 กรมวังนำเรื่อง `a_claim` (`claimPick`/`claimEnd`): จ่ายค่าทำขวัญ (2 เท่าของกำนัลรับเมือง, `f.paid`) / คืนเมือง / ปฏิเสธ = `f.war` อีก `TOWN.season` วันเขาประกาศศึกถ้าทัพเขาไม่น้อยกว่าเรา.
- ทูตชวนเมืองขึ้น: `VASSAL.over` 4 > 1.2, `VASSAL.levy` .05 > .1, `VASSAL.warmTo` 100.
- เล่น 12 ปี (t59 care): 5 จังหวัด ทหาร 2,700 เจ้าเมือง 4 คนจ่ายค่าทำขวัญครบ ไม่มีศึก ได้เมืองขึ้น 1 แห่ง (ยะไข่) ตั้งเมืองลูก 5 ครั้ง (เดิมทุกฤดู). ยังไม่ได้ลองทางปฏิเสธจนเขายกทัพในการเล่นยาว (มีแค่เทสต์).
- ข้อความบนจอไม่เปลี่ยนเองระหว่างอ่าน (27 ธ.ค. บั๊กจากมือถือผู้ใช้: ข้อความสั้นของเหตุการณ์ถูกคำเล่าของ AI เขียนทับกลางคัน นี่คือ "เหตุการณ์ขึ้นซ้อน" ที่ผู้ใช้เห็น): app.js `TELL_MS` 4000 การ์ดเหตุการณ์และหน้าต่างผลขึ้น "✍ กำลังเล่าฉาก…" รอคำเล่า ถ้าไม่มาทันใช้ข้อความสั้นไปจนจบและทิ้งคำตอบที่มาช้า (`told.late`, `telling`). สคริปต์ /tmp/pw/t61.mjs (AI ปลอมช้า 1.5 และ 6.5 วินาที).

## ขอบหมอกเนียน (27 ธ.ค.)
- บล็อกสี่เหลี่ยมเข้มอ่อนใกล้เพชรบุรีคือชั้นหมอก (`fog` 1 ช่อง = `RES_W` องศา) ที่วาดแบบไม่เกลี่ย ไม่ใช่สีทะเล. ใน `frame()` เกลี่ยเมื่อช่องหนึ่งใหญ่กว่า 3 จุดจอ. เวลาเฟรมบนเครื่องทดสอบเท่าเดิม ยังไม่ได้วัดบนมือถือ/แท็บเล็ตจริง (ถ้าหน่วง ดูตรงนี้ก่อน)
- `zoom.mjs` เดิมเปิดหมอกออกทั้งหมดจึงไม่เคยเห็นบั๊กนี้: ใส่ `FOG=1` เพื่อไล่ซูมแบบมีหมอก
- ข้อความวัตถุดิบไม่พอ (27 ธ.ค. บั๊กผู้ใช้: อัปเกรดโรงเลื่อยเป็นระดับ 2 แต่เกมบอก "สร้างโรงเลื่อยก่อน"): sim.js `getMat` บอกตามของจริง มีโรงแล้ว = รอส่งของเดือนละเท่าไร กำลังสร้าง = อีกกี่วัน ยังไม่มี = ต้องสร้างก่อน และบอกระดับที่กำลังสั่ง. สคริปต์ t62.

## ขั้นใหม่: ค่าย > หมู่บ้าน > เมือง > อาณาจักร (27 ธ.ค. ผู้ใช้สั่ง "ตั้งเมืองก็คือตั้งเมือง ขยายแล้วจึงเป็นอาณาจักร" แทนกติกาสถาปนาแบบไม่มีเงื่อนไขข้างบน)
- ตัวเลขทั้งหมดอยู่ที่ hero.js `STEP`. ขั้นเก็บใน `T.stage` และสำเนาใน `co.rank` ของประเทศผู้เล่น (อาณาจักรและแคว้นอื่นไม่มี rank) ตั้งผ่าน `setStage` ที่เดียว. `camp(h)` = ค่ายหรือหมู่บ้าน.
- ค่าย > หมู่บ้าน เกิดเองใน `townMonth` (`hamlet`): คน 30 และมีไร่นา (ไม่มีอาคารยุ้ง จึงใช้ไร่นาแทน) แล้วข้าหลวงจะมาถามเรื่องส่วยในหนึ่งฤดู. หมู่บ้านปฏิเสธส่วยได้แค่ถูกเตือนกับปรับ ครั้งที่สาม (ยกทัพ) รอจนเป็นเมือง.
- หมู่บ้าน > เมือง (`foundTown`) และเมือง > อาณาจักร (`crown`) ตัดสินด้วย `stepNeeds(st, h, way)` รายการเดียวกับที่หน้าจอแสดง (app.js `needLine`).
  - เมือง ทุกทาง: ตลาด ข้าว 10 เดือน ความสงบ 50. อิสระ: คน 300 ป้อม ทหาร 100. รับรอง: คน 300 กรุงศรีพอใจ 10 ของกำนัล 100. ขึ้นตรง: คน 150.
  - อาณาจักร ทุกทาง: หัวเมืองหรือเมืองลูก 2 ข้าราชการครบ 3 ชื่อเสียง 50 คนทั้งหมด 4,000 (ขึ้นตรง 3,000; แบบเดิมเสนอ 5,000 แต่เล่นโดยไม่รับเมืองคนอื่นต้องรอราวปีที่ 12). อิสระ: `T.won` ต้านทัพปราบได้หนึ่งครั้ง. รับรอง: กรุงศรีพอใจ 20 ของกำนัล 300. ขึ้นตรง: ส่งส่วยครบรอบ (`co.paid`) ช่วยศึกถ้าเคยถูกเรียก (`co.called`/`co.helped`) ของกำนัล 200.
- โลกมองเราตามขั้น (sim.js): `small(co)` ค่าย/หมู่บ้านไม่มีสี (`faceOf` ใช้สีเจ้าของเดิม `co.host`) ไม่มีสาส์นหรือทูตจากแคว้นอื่น; เมืองมีสีรัศมี `TOWN_KM` รอบเมือง (app.js `buildSimPolitical`) และรับทูตค้าขาย; ทุกขั้นก่อนอาณาจักร AI ไม่ประกาศศึก ไม่ถูกลากเข้าศึกของคนอื่น และประกาศศึกเองไม่ได้นอกจากแข็งเมืองต่อเจ้าเหนือหัว.
- รับหัวเมืองและตั้งเมืองลูกได้ตั้งแต่ขั้นเมือง (ชื่อเสียง `FIEF.townFame`) เรื่องมากับผู้ใหญ่บ้านจนกว่าจะมีกรมวัง.
- เซฟเก่า: `restage` จัดขั้นครั้งเดียวตอนโหลด (`T.ladder` = จัดแล้ว) ไม่เลื่อนสูงกว่าเดิม. สำเนาเซฟเดิมอยู่ที่ localStorage `ironfort.sim.v3.before-ladder` และ db `sim/before-ladder` กู้โดยคัดกลับไปที่ `sim/main` (ต้องใช้โค้ดก่อนชุดนี้ ไม่งั้นถูกจัดขั้นอีก).
- `officer` เคยล้มเมื่อเซฟไม่มี `h.aud` ทำให้หน้าเกมไม่เปิด แก้แล้ว.
- ทดสอบ: hero.test.js "ladder ok", เบราว์เซอร์ t66 (เซฟเก่าเทียบเกมใหม่) t68 (แผงเมือง) t65 (เล่นเองตามทาง recog/pay/defy).

## ทางอิสระชนะทัพปราบได้ถ้าเตรียมตัว (27 ธ.ค.)
- เดิมแพ้เสมอเพราะ: คนตายของกรุงศรีมีมาแทนไม่รู้จบ, ปุ่มเกณฑ์ให้แต่หอก, ตลาดขายไม้จนเหลือ 100 แต่ขึ้นยุคต้องใช้ 150 (ขึ้นเทคไม่ได้ตลอดเกม), ทัพเราเดินเองออกไปตายในแดนเขา, กรุงศรีมีศึกสองด้านแล้วโควตาหาย ส่งมาทั้งกองทัพ
- ตอนนี้: `quota` หักคนตาย (sim.js `battles`), ทัพปราบมีตรา `a.host` (sim.js `march`), เหลือไม่ถึง `TOWN.broken` แล้วถอน (hero.js `townMonth`), `armsOf` เลือกอาวุธดีที่สุดที่มีกระสุน, `keepOf` กันของไว้ขึ้นยุค, ทัพของเมืองที่ตั้งเองไม่ยกไปตีเอง รักษาเมืองหลวงและช่วยเมืองของเราที่ถูกบุก (โหมดอาณาจักรเดิมไม่เปลี่ยน)
- `T.won` ได้เมื่อทัพเขาเสียเกินครึ่งหรือยืนครบ `TOWN.parley` เดือน (`T.beat`) สงบศึกก่อนนั้นเขากลับมาหลังพ้นพักรบ
- วัดผล (300 นาย ป้อม 1): ปืนมีกระสุนชนะ 5/5, ปืนไม่มีกระสุน 0/5, หอก 0/5, หอกป้อม 3 กับแม่ทัพ 3/5. เล่นยาว: เมืองวันที่ 1,440 ชนะศึกราววันที่ 1,750 อาณาจักรวันที่ 2,010
- ทุกแคว้นที่มาตีเมืองผู้เล่นเป็นทัพจำกัดแบบเดียวกัน (พม่าด้วย): `TOWN.force` 1.5 เท่าของทหารเรา ขั้นต่ำ `TOWN.forceMin` หรือ `TOWN.forcePop` 5% ของผู้คน เก็บขนาดตอนยกมาใน `T.hosts`. ศึกระหว่างแคว้นด้วยกันไม่ถูกจำกัด: กรุงแตก 2310 ยัง 7/8 seed เท่าเดิม

## ศึกเรือในทะเลและแม่น้ำใหญ่ (27 ธ.ค.)
- ผู้ใช้เลือก "ทะเลและแม่น้ำใหญ่". เมืองที่ใช้เรือได้ = `harbour` (ติดทะเลหรือใกล้แม่น้ำใหญ่ `byRiver`), เส้นทาง `waterWay` ผ่านทะเลและช่องแม่น้ำ (`onRiver`). เส้นทางค้ายังใช้ได้เฉพาะเมืองติดทะเลเหมือนเดิม
- กติกาอยู่ใน sim.js: `seaFights` (ใครเจอใครวันนี้), `seaDay` (รบวันละรอบ), `seaPower` (จำนวน × แม่ทัพ × `shipTech` ต่อขั้นเทค × `shipVolley` เมื่อมีกระสุน). เหลือไม่ถึง `seaBreak` แล้วถอยกลับท่า แพ้หน้าท่าตัวเองถูกปิดอ่าวหนึ่งเดือน. วัดแล้ว: เทค 3 มีกระสุนชนะเรือเทค 2 ได้ราว 4 เท่า ไม่มีกระสุนแพ้แม้จำนวนเท่ากัน
- ข้าศึกของผู้เล่นส่งกองเรือจริงจากท่าของเขา (เหตุการณ์ `fleet`) เฉพาะเมื่อเรามีเรือ จำนวน `foeShips` เท่าของเรา แพ้แล้วพัก `seaRest` วัน. แคว้นอื่นรบกันเองยังเป็นสูตรรายเดือนเดิม (`fleets`)
- เรือต้องมีลูกเรือจากกำลังพล (`crewShip`) ได้คืนเมื่อยุบกอง. โหมดตัวละครต่อเรือด้วยไม้ (`shipWood`) ไม่ใช้เงิน
- จอ: app.js `seaWatch`/`seaBrief`/`seaOpen`/`seaDay` ใช้หน้าต่าง `#war` เดิม (`warStage`), ภาพ seascene.js (ต้องส่งขึ้น artifact ด้วย). ยังไม่ทำ: ยึดเรือ, ขึ้นบกจากกองเรือ, เรือค้าในแม่น้ำ
- เรือหนึ่งแบบต่อหนึ่งขั้นเทค 2-10 (seascene.js `SHIPS`/`AGES`, อาวุธ: ธนู ปืนใหญ่ จรวด เลเซอร์) เพิ่มแบบใหม่ต้องเพิ่มทั้งสองรายการให้ลำดับตรงกัน. บนแผนที่ใช้ app.js `fleetKind`; ในแม่น้ำวาดลำเดียวเกาะลำน้ำที่วาด (`onWater`)

## เรือสี่ประเภท จุดแข็งจุดอ่อนแบบ Hearts of Iron 4 (27 ธ.ค.)
- `navy.js` (ไฟล์ใหม่ ต้องส่งขึ้น artifact ด้วย): `HULLS` ค่าเรือ ตารางชนะทาง (`hit`) และเทคขั้นต่ำ; `SCREEN` เรือเร็วคุ้มกันเรือใหญ่; `STEP` เทคละกี่เท่า; `doctrine` ส่วนผสมกองเรือของแคว้น AI.
- วงชนะทาง (ราคาเท่ากัน): เรือเร็ว > เรือซุ่ม > เรือใหญ่ > เรือเร็ว; เรือบรรทุกเครื่องบิน (เทค 7) > เรือใหญ่ แต่แพ้เรือซุ่ม; กองผสมชนะเฉลี่ยมากสุด.
- หลักเดียวกับทัพบก: เทคติดตัวเรือตั้งแต่วันที่ต่อ (รุ่นเรือ = ประเภท+เทค เช่น `heavy7` ใน `co.kinds` และ `q.k`), ต้องมีแร่/น้ำมันตามเทค (`hullTech` ใช้ `lacks`), เรือเทค 3+ ใช้กระสุน, เรือบรรทุกใช้เชื้อเพลิง (`RULES.airFuel`), ราคาเพิ่มตามเทค (`RULES.shipNew`), โบนัสสินค้าและแม่ทัพ.
- เซฟเก่า: เรือที่ไม่มีรุ่นกลายเป็นเรือเร็วเทคปัจจุบันครั้งเดียว. กองเรือ AI ใช้เทคปัจจุบันเสมอ. ทัพบกเองยังไม่มีตารางชนะทางระหว่างหน่วย.
- ศึก: ความเสียหายต่อวันไม่เกิน `seaDay` และย่อทั้งสองฝ่ายด้วยสัดส่วนเดียวกัน. ภาพเรือ 31 แบบใน seascene.js (`FAST` `HEAVY` `sub` `flat` ...).
- ยังไม่ทำ: ปรับปรุงเรือเก่าเป็นรุ่นใหม่, เลือกเองว่าลำไหนเข้ากอง (ตอนนี้เอาเรือใหญ่และใหม่ก่อน).

## ทัพบกสี่ประเภท จุดแข็งจุดอ่อนแบบ Hearts of Iron 4 (27 ธ.ค.)
- `arms.js` (ไฟล์ใหม่ ต้องส่งขึ้น artifact ด้วย): `ROLES` ตารางชนะทาง, `GUARD` คนคุ้มกันปืนใหญ่, `styleOf` แบบแผนทัพของแคว้น AI. หน่วยอยู่ใน sim.js `UNIT_TYPES` (`role`; ไม่มี role = ทหารราบ) ประเภทละหนึ่งหน่วยที่เทค 2 3 5 7 9 (ปืนใหญ่เริ่มเทค 3).
- วง: ม้าและรถถัง > ทหารราบ > หน่วยสกัด > ม้าและรถถัง; ปืนใหญ่ > ทหารราบและหน่วยสกัด แต่แพ้ม้าเมื่อไม่มีคนคุ้มกัน. ทหารราบล้วนเจอทหารราบล้วนได้ผลเท่าสูตรเดิม.
- `strength(st, side, foe)`: ใส่ foe จึงคิดชนะทาง. `wound` แบ่งคนตายตามประเภทที่โดน. `RULES.landDay` เพดานเสียต่อวัน ย่อสองฝ่ายเท่ากัน (ศึกเทคสูงเคยจบในวันเดียว).
- ทัพ AI ฝึกทหารราบเดิมเป็นหน่วยอื่นเดือนละ `RULES.drill` (คนเดิม เทคไม่สูงขึ้น จ่ายส่วนต่างราคา) จึงใช้กับเซฟเก่าและฉากประวัติศาสตร์ได้. ม้าในแคว้นที่ไม่มีม้าหรือช้างแพงขึ้น `importCost`.
- `unitOf` ให้ยูนิตที่ผู้เล่นคิดเองมาก่อน กันชื่อชนกับหน่วยใหม่.

## เปลี่ยนของเก่าเป็นรุ่นใหม่ และเรือช่วยทัพบก (27 ธ.ค. ผู้ใช้สั่ง "ต่อเลย")
- คำสั่ง `refit` (`what: army|ships`, sim.js `refitPlan`/`refit`): ทั้งอาณาจักรทีเดียว ประเภทเดิม จำนวนเดิม จ่ายส่วนต่างราคา ใช้ `RULES.refitDays`. ทหารเปลี่ยนเป็น `bestUnit` (ต้องมีกระสุน/น้ำมันของรุ่นนั้น) เรือในโหมดตัวละครใช้ไม้. แคว้น AI เปลี่ยนเองเมื่อคลังมีเกิน 3 เท่าของค่าใช้จ่าย. ปุ่มอยู่บนสุดของแผงเกณฑ์ทหารและต่อเรือ เห็นเฉพาะเมื่อมีของเก่า (app.js `refitRow`).
- ข้ามทะเล (`intercept`): เทียบ `seaOdds` ของกองเรือทั้งหมดสองฝ่าย (`navyOf`) แทนจำนวนลำ; มีกองเรือเราจอดต้นทางหรือปลายทาง เสียแค่ `RULES.escort` เท่า.
- เรือใหญ่และเรือบรรทุก เทค 3+ ที่จอดในจังหวัดที่รบ ยิงช่วยทัพบกเรา (`shoreGuns`) สูงสุด `RULES.shore` ต้องมีกระสุน ใช้กับทุกฝ่าย และคิดในคาดการณ์แล้ว.
- ยังไม่ทำ: เลือกเองว่าทัพไหนหรือลำไหนเปลี่ยนก่อน, เรือออกจากกองระหว่างเข้าอู่, ยึดเรือ. ทดสอบ: sim.test.js "refit ok", เบราว์เซอร์ t88.
- app.js `fmt` ต้องประกาศบนสุด: ข่าวใน `LOGTXT` ถูกแปลงตอนเปิดหน้า ถ้าใช้ตัวแปรที่ประกาศทีหลัง เกมจะเปิดไม่ขึ้น (ข่าว "สกัดทัพเรือ" เคยโดน). เพิ่มข่าวชนิดใหม่ให้รัน t89 (เซฟที่มีข่าวครบทุกชนิด).

## โรงงานและเสบียงแบบ Hearts of Iron 4 (27 ธ.ค. ผู้ใช้สั่ง "กระสุนหมด = โรงงานผลิตอาวุธไม่ทันแค่นั้น เอา Logic มาใส่เลย") แทนระบบกระสุนเดิมทั้งหมด
- ไม่มี `stock.ammo` แล้ว. `co.arms` = ชุดอาวุธที่แคว้นมีทั้งหมด แยกตามประเภทหน่วย (ทหารเทค 3+ คนละชุด เรือปืนลำละ `RULES.shipKit`). `needOf` = ต้องใช้, `armed` = มีกี่ส่วน. ครบ = แรงเต็ม (`volley`) ขาด = ลดเป็นเส้นตรงถึง `dry`.
- รบวันละสึก `RULES.wear` ต่อคน (`wearOut`). คนตายเอาอาวุธไปด้วย คนใหม่และทัพที่เกิดจากฉากประวัติศาสตร์มีของติดตัวมา (`muster` ทุกเช้า). เซฟเก่า: กระสุน 100 = 500 ชุด.
- `arsenal` = โรงงานอาวุธ: `produce` เดือนละ `lineOut` ต่อระดับ × ส่วนแบ่งสาย × ความชำนาญ (`effStart` เพิ่มเดือนละ `effUp`, เปลี่ยนรุ่นเหลือ `effSwap`) × `short` ถ้าขาดเหล็ก ÷ ราคารุ่น. แบ่งสายเองตามที่ขาด (`lineShares`) หรือเน้นสายเดียวด้วยคำสั่ง `lines`/`co.focus`.
- เกณฑ์ทหารและเปลี่ยนรุ่นใช้ของสำรองก่อน ส่วนที่ขาดจึงซื้อ (`recruitCost`, `kitShare`).
- เสบียง: `netOf` แผ่นดินที่ต่อถึงเมืองหลวง (บก หรือท่าถึงท่าถ้าไม่ถูกปิดอ่าว). ทัพนอกเครือข่ายเกิน `supplyOf` เดือน: `a.low` 1 (ติดแดนเรา) หรือ 2 (ถูกตัดขาด) แรงและการฟื้นขวัญลด (`lowHit`, `lowRest`) นอกจากคนหายแบบเดิม.
- จอ: app.js `lineRows` ในจอโรงงานและคลัง (แถวเดียวต่อสาย แตะเพื่อเน้น), `warAmmo`, `warLow`. ทดสอบ: sim.test.js "works ok", เบราว์เซอร์ t90. จำลองโลก 6 ปี 3 ยุค: แคว้นส่วนใหญ่อาวุธครบ แคว้นที่รบหนักตกถึง 0.4 แล้วสร้างโรงงานตามทัน.
- ยังไม่ทำ: อู่ต่อเรือเป็นสายผลิต, โรงงานพลเรือน, รถไฟ/คลังเสบียงที่ยึดได้, อาวุธแยกรุ่นในคลัง.
- เล่นซ้ำหลังชุดนี้ (27 ธ.ค. เทียบโค้ดเช้า 9e07790): กรุงแตกปี 2310 12 จาก 16 seed (เดิม 11 จาก 16) · อาณาจักรทางอิสระวันที่ 2,220 (เดิม 2,139) ขึ้นตรงวันที่ 1,645 (เดิม 1,800) ทางละหนึ่งเกมของบอต · ทางรับรอง บอตเดิมไปไม่ถึงทั้งก่อนและหลัง บอตที่เก็บเงินก่อนส่งของกำนัลถึงวันที่ 4,204 ติดที่เงิน 500 บาทกับความพอใจ 40 (`TOWN.crownGift`, `STEP`) ปรับแล้วข้อถัดไป
- ทางรับรอง (27 ธ.ค.): `TOWN.crownGift` 500 → 300 และ `STEP.realm.like` 40 → 20. ไม่เพิ่ม `TOWN.envoyGain` เพราะเมืองอิสระซื้อการยอมรับจากกรุงศรีได้ถูกลงด้วย. บอตสามแบบเป็นอาณาจักรวันที่ 3,526 / 3,925 / 4,200 (เดิม 4,204 จากบอตเดียว). จากนั้นลดคนทั้งหมดของทางรับรองเป็น 3,500 (`STEP.realm.people` แยกตามทาง) เล่นซ้ำหนึ่งรอบได้วันที่ 4,066: คนครบตั้งแต่วันที่ 1,809 แล้วติดที่เงิน (บอตหาได้ราววันละ 1 บาท หมดไปกับการรับหัวเมือง 650 และทูต 450) หยุดปรับไว้แค่นี้ รอผู้ใช้เล่นจริง

## เวลาเป็นชั่วโมง กลางวันและกลางคืน (27 ธ.ค. ผู้ใช้สั่ง)
- 1 วัน = 24 tick, 1 tick = 1 ชั่วโมง (แบบเดียวกับ Hearts of Iron 4). เป็นนาฬิกาบนจอ (app.js `HOURS`/`DAWN`/`hourNow`) กติกาใน sim.js ยังคิดวันละครั้งเหมือนเดิม ตอน 06:00 เหตุการณ์จึงมาตอนเช้า ส่วนวันที่บนแถบเปลี่ยนตอน 24:00
- ความเร็ว `SPEEDS` 1 2 5 10 25: 1× = 12.5 วินาทีต่อวันในโหมดตัวละคร (`WALK_SEC`), 5× = จังหวะ 1× เดิม, 25× = 5× เดิม. จอศึกยังมีแค่ 1 2 5 (`pace`)
- `drawNight` ผ้าคลุมมืดกับแสงไฟเมือง จางลงเมื่อเร่งเวลาและหายไปที่ 25× กันจอกะพริบ. ชั่วโมงเก็บใน `sim.hour` เซฟเก่าที่ไม่มีเริ่ม 06:00. กลางคืนเป็นภาพอย่างเดียว ยังไม่มีผลกับศึกหรือการเดิน
- สคริปต์ /tmp/pw/t100.mjs

## สร้างตัวละคร เมนู 6 แท็บ และผลของกลางคืน (27 ธ.ค. ผู้ใช้อนุมัติ mockup และขอนิสัยกับของให้เลือกมากขึ้น)
- `persona.js` (ใหม่ ต้องส่งขึ้น artifact): อดีต 12 นิสัย 28 ของ 24 ความถนัด 5 ความยาก 3. ทุกตัวเลือกเป็น `fx` = ส่วนต่างของคีย์ใน `KEYS` ข้อความบนจอสร้างจากเลขเดียวกัน (`says`). เพิ่มตัวเลือกใหม่ = เพิ่มบรรทัดเดียว ไม่ต้องแตะที่อื่น
- ใช้ค่าที่ไหน: เรื่องตัวคนและเมือง `mul(h, คีย์)`/`plus` ใน hero.js trek.js; เรื่องทั้งแคว้น `realmMe(h)` คัดลอกลง `co.me` ทุกเดือน แล้ว sim.js อ่านด้วย `meOf(co, คีย์)`. เซฟเก่าไม่มี `h.me` = ค่ากลางทุกอย่าง
- ของที่พก: `h.kit` = ที่ยังใช้ได้, `h.pack` = ที่พกมาแต่แรก (ซ่อมหรือหาอะไหล่ได้เฉพาะของใน pack, `lostKit`). ยาปฏิชีวนะ `once` ใช้แล้วหมด
- `create.js` (ใหม่ ต้องส่งขึ้น artifact): หน้าสร้างตัวละคร เร็ว/ขั้นสูง/เจ้าแคว้น (แบบเดิมที่ AI เสก และเป็นทางเดียวที่เลือกยุค 2307 ได้). ค่าจาก AI ผ่าน `persona()` เสมอ. app.js `startHero(d)`: ฤดู = เดินโลกจริงไปถึงวันนั้น, มีค่าย/เจ้าเมืองเล็ก = `planTown`+`heroSettle` ทันที (`homeSpot`, hero.js `startLord` ขึ้นกับกรุงศรี)
- เมนู: app.js `HQ`/`hq(tab)`/`page` วาดในแผ่น `#envoySheet.hq` วาดใหม่เฉพาะตอนเปิดหรือแตะ ไม่วาดตามเวลา (ข้อความห้ามเปลี่ยนตอนอ่าน). ราชการใช้ `courtEl` ที่ renderHero สร้าง แผงตัวละครเหลือปุ่มไปหน้านั้น
- แบ่งโรงงานเอง: คำสั่ง `lines` รับ `alloc: {foot,shock,anti,guns}` เป็นหลังเต็ม (`co.alloc`) หลังที่ไม่ได้แบ่งหยุดเฉย ไม่ส่ง alloc = กลับไปแบ่งเอง. เซฟเก่าที่มี `focus` ยังใช้ได้
- กลางคืน (sim.js `nightK`, `RULES.night*`): กติกายังคิดวันละครั้ง จึงใส่ค่าเฉลี่ยกลางวันกับกลางคืน. ฝ่ายบุกเสียแรงกว่าฝ่ายตั้งรับ เทค 6 ขึ้นไปหรือกล้องกลางคืนเสียน้อยลง. ระยะมองเห็นตัวเอกครึ่งเดียว เว้นมีโดรนหรือกล้อง (trek.js `eyeOf`)
- สมดุล: กรุงแตกปี 2310 ใน 12 seed: ก่อนมีผลกลางคืน 9, ค่า .5/.25 เหลือ 4, ค่าที่ใช้ .35/.25 ได้ 10. ลองให้ทัพที่แพ้ถอยเร็วขึ้นตอนกลางคืนแล้วผลกระทบแรงเกิน (4 ถึง 7 จาก 12) และทัพถอยที่ไม่ฟื้นขวัญทำให้ศึกค้าง 5 ปี จึงไม่ใส่
- ยังไม่ทำ: จัดลำดับคิวก่อสร้าง (เกมสร้างพร้อมกันทุกงาน)
- ทดสอบ: persona.test.js (อยู่ใน npm test), เบราว์เซอร์ /tmp/pw t101 สร้างตัวละคร, t102 เมนู, t103 เซฟเก่า

## กลางคืนนอกสนามรบ และโลกที่เก็บไว้ (27 ธ.ค. กลางดึก ตามร่างที่ผู้ใช้อนุมัติ "ที่เหลือผ่านหมด")
- หลัก: ตัวเลขเดิมคือค่าเฉลี่ยทั้งวันอยู่แล้ว แคว้นที่ไม่มีของกลางคืนจึงเล่นได้เท่าเดิม กติกายังคิดวันละครั้งตอน 06:00. ค่าอยู่บรรทัดแรกของ RULES ใน sim.js (night*, radar*, shiftFuel)
- เดินทัพ: ภาพทัพเดินเฉพาะ 06:00-18:00 แล้วตั้งค่าย ⛺ (app.js `walk`/`stackPos`). ทัพที่เป็นยานเกราะล้วนวิ่งต่อกลางคืน เร็ว `nightRoad` เท่า (`motor`). ทัพที่ถอยเดินทั้งคืนในภาพ
- ข้อในร่าง "ถูกตามตีเดินต่อได้แต่ขวัญลด" ลองแล้วเอาออก: กรุงแตก 2310 เหลือ 10 ใน 24 โลก จาก 18 ใน 24 (ทัพกรุงและพม่าที่ถอยแล้วไม่ฟื้น ศึกจึงไม่จบแบบเดิม) อย่าใส่กลับโดยไม่เล่นซ้ำอย่างน้อย 24 โลก
- โจร: ปล้นค่ายกลางคืน 2 ใน 3 ครั้ง ชาวค่ายนับครึ่ง ป้อมนับสองเท่า (hero.js `campDen().dark`). คาราวาน: `banditOdds` เสี่ยงน้อยลงเมื่อทางผ่านเมืองมีป้อม ครึ่งหนึ่งมีป้อม = เท่าเดิม
- เรือ: เรือเร็วและเรือซุ่มแรง +10% เรือใหญ่ -10% เว้นแต่ฝ่ายใดมีเรดาร์ (เทค 7) ซึ่งยังทำให้กองเรือหากันเจอไกลขึ้น 1.5 เท่า
- กะกลางคืนของโรงงาน (`co.shift`): เปิดปิดเองรายเดือน เมื่อมีศึก เทค 6+ อาวุธขาด และเชื้อเพลิงเหลือ. แผงโซลาร์ไม่เปลี่ยน เพราะชาร์จเป็นรายเดือนอยู่แล้ว. ถนนที่มีไฟยังไม่ทำ (เกมยังไม่มีระบบถนน)
- โลกที่เก็บไว้ (app.js `keepWorld`/`backTo`/`openWorlds`): เริ่มโลกใหม่จะเก็บโลกเดิมพร้อมแชทและความจำก่อนเสมอ เก็บไม่สำเร็จก็ไม่เริ่ม. ที่เก็บ: localStorage `ironfort.sim.v3.worlds` และ db `sim/world-<wid>` ไม่เกิน 5 โลก. `sim.wid` คือรหัสโลก (เซฟเก่าไม่มี = 'first'). เซฟคลาวด์ที่เป็นคนละโลก: โลกที่เล่นล่าสุดชนะ และเก็บโลกในเครื่องไว้ก่อน
- ทดสอบ: sim.test.js หัวข้อ "the night outside battle", เบราว์เซอร์ t104 (สลับโลก สองเครื่อง) t105 (ภาพกลางคืน)

## คู่หูและของใหญ่ในหมวดของที่พกมา (28 ธ.ค. ผู้ใช้สั่งตัดขั้น AI ออก)
- หน้าสร้างตัวละครขั้นสูงเหลือ 6 ขั้น. คู่หู (persona.js ITEMS `cat: 'pal'`) เลือกได้หนึ่ง เป็น `h.ai` ในเรื่องแทนไอริส ตั้งชื่อเองได้ นิสัยผูกกับชนิด. ไม่เลือกคู่หู = ไอริสเดิม ระบบตั้งค่าย/คำแนะนำจึงไม่พัง
- เลือกได้รวม 4 ช่องเท่าเดิม ของใหญ่กิน 2 ช่อง (`w`). `drain` กินแบตต่อเดือน แบตหมดผลหยุด (perks), `gen` ปั่นแบต
- `unit`/`ship` = ของที่ออกศึกได้จริง: hero.js `unload` ส่งเข้ากองทัพเมื่อมีค่าย และเข้ากองเรือเมื่อมีท่า ครั้งเดียว พร้อมอาวุธสองชุดและเชื้อเพลิง `fuelKit` วัน. หน่วยอยู่ใน sim.js `FUTURE` เกณฑ์เพิ่มไม่ได้ `might` = แรงและความทนเป็นกี่เท่า เฉพาะตอนมีเชื้อเพลิง (`armour`)
- วัดแล้ว 12 ศึกต่อช่อง: หุ่น 300 หรือรถถัง 200 ชนะปืนคาบศิลา 3,000 ได้ 12/12 แพ้ 5,000 ทุกศึก หมดเชื้อเพลิงแล้วหุ่นเจอ 500 ชนะ 7/12
- ทดสอบ: persona.test.js, hero.test.js, เบราว์เซอร์ t106 t107

## AI ไม่มีค่าความไว้ใจ และของที่พกมาออกรบจริง (28 ธ.ค. ผู้ใช้สั่ง)
- เอา `h.ai.trust` ออกทั้งหมด (เซฟเก่ามีค่าค้างอยู่ ไม่ถูกอ่าน) คู่หูช่วยและบอกโอกาสเสมอ. ทางโหดร้าย (`harsh`) ลดความสงบของเมือง `KIT.harsh` แทน. นิสัยโหดเหี้ยมเสียเป็นค่าเกณฑ์ทหาร +15% เจ้าเล่ห์เสียเป็นภาษี −8%
- persona.js `fight: [ล้มต่อวันรบ, แบตต่อวันรบ]` (suit, swarm): sim.js `battles` เรียก `airborne(st.hero)` บวกยอดตายฝั่งที่รบกับทัพผู้เล่น หักแบต จด `h.kills` `h.sky`. trek.js `sortie` = สั่งบินถล่มทัพที่รบกันหรือปราบซ่อง ไกลไม่เกิน `TREK.fly` แรงและแบต `SORTIE` วันรบ. ปุ่มอยู่ในการ์ดทัพศัตรู การ์ดซ่อง และแผงค่าย (app.js `flyBtn`) ภาพ `drawFlight` และ warscene.js `suitArt` `air`
- ความเร็วเดินทาง (`walk`) เดิมไม่มีผลเพราะตัวเอกไม่เดินแล้ว ตอนนี้เป็นความเร็วเดินทัพของเรา (sim.js step ตั้ง `a.gait`)
- `gearBox` บอกผลของทุกชิ้น อยู่ในแผงตัวละครและแท็บราชการ. ทดสอบ: hero.test.js, เบราว์เซอร์ t108 `[wide]`

## เสียงลือ: ผู้คนกับของล้ำยุค (28 ธ.ค.)
ผู้ใช้สั่งให้คนในเกมมีปฏิกิริยาแรงกับของล้ำยุค และให้เป็นวัตถุดิบหลักของ AI เล่าเรื่อง ซึ่งส่งผลกลับเข้าเกม. ไฟล์ใหม่ `awe.js` (pure, ค่าตั้งต้นใน `AWE`) เก็บใน `h.awe` เซฟเก่าสร้างเองตอนมีคนเห็นครั้งแรก.
- ที่มา: `witness` เท่านั้น (คนในเมืองเห็นของครั้งแรก, บินถล่มทัพ, ปราบซ่อง, ศึกที่มีของล้ำยุค) แยกเป็นกลัว/ศรัทธาตาม `HOW`. เห็นซ้ำแล้วชิน (`know`). ข่าวเดินวันละ 40 กม. ไกลสุด 500 กม. จางตามระยะ (`aweDay`).
- ผลรายเดือน (`aweMonth`): ความสงบ ±, ศรัทธาพาคนจากเมืองข้าง ๆ ย้ายมา ความกลัวพาคนเราย้ายออก (จำนวนรวมไม่เปลี่ยน). เมืองเล็กขอเข้าร่วมง่ายขึ้น (`dread` ใน `joinPick`). ทัพข้าศึกที่เห็นครั้งแรกขวัญหายและบางส่วนทิ้งทัพ (`panic`, ครั้งเดียวต่อทัพ).
- เรื่อง: `tales` บอกว่าใครมีเหตุจะมาหา (w_panic, w_kneel, w_monk, w_king, w_farang, w_deserter), `talePrompt` ให้ AI เลือกคนมา แต่งฉายา ข่าวลือ ฉาก และ `lean` -2..2, `tell` ตัดคำตอบให้อยู่ในกติกาแล้วเปิดเรื่อง. ผลของทางเลือกก็ให้ AI เล่า (`heroNarrate`). ไม่มี AI ใช้บทสำรอง. `aweBrief` อยู่ใน prompt ทุกตัวที่เล่าเรื่อง.
- เรื่องใหม่มาไม่ถี่กว่า `STORY.gap` วัน ไม่มาระหว่างศึก และพวกเดิมไม่มาซ้ำจนกว่าจะมีคนเห็นอะไรใหม่.

## ตั้งเมืองได้ทุกที่บนบก (28 ธ.ค.)
ผู้ใช้สั่งให้ตั้งเมืองตรงไหนก็ได้บนบก. `townBlock` ห้ามแค่ทะเลและจุดที่ทับเมืองเดิม (`TOWN.gap` .1 องศา) ส่วนเมืองขึ้นกรุงศรียังต้องอยู่ในแดนกรุงศรี. แตะครั้งแรกบอกว่าเป็นแผ่นดินของใคร.
ตั้งในแดนฝ่ายอื่น (`abroad(st, h)` คืนรหัสเจ้าของที่): ความสัมพันธ์กับเขาลด 50 (ของเดิมใน `settle`), เขาส่งข้าหลวงมาถามเมื่อพ้นขั้นค่าย (sim.js `envoy`), กรุงศรีไม่ทวงส่วยจากแดนนั้น, เงื่อนไขอาณาจักรทางอิสระใช้การต้านทัพหรือการรับรองของเจ้าของที่แทนกรุงศรี. หน้าสร้างตัวละครยังวางค่ายเริ่มต้นในแดนของเมืองที่เลือก (`homeSpot`).

### ระยะที่เจ้าของที่เคือง (28 ธ.ค. ผู้ใช้สั่ง: กำหนดระยะไว้ในโค้ด ไม่โชว์ในเกม)
`IRK` ใน hero.js: ไม่เกิน 150 กม. จากเมืองหลวงเขา −50 · ไม่เกิน 60 กม. จากเมืองอื่นของเขา −25 · ไกลกว่านั้น −5 และตั้ง `co.remote` ให้เขาไม่ส่งคนมาถามจนกว่าเราจะเป็นเมือง ใช้กับทุกอาณาจักรรวมกรุงศรี (หมู่บ้านที่ไกลจากกรุงศรีไม่ถูกทวงส่วยจนเป็นเมือง) · ค่ายเริ่มเกมที่เกมวางให้เอง (`T.given`) โดนไม่เกิน −10 ห้ามโชว์ระยะหรือตัวเลขในหน้าจอ

## ชุดตัวละครแนวคลิป (28 ธ.ค. ผู้ใช้เลือกแบบ ก: หุ่นเดิม + ชุดใหม่)
- `dress.js` (ใหม่ ต้องส่งขึ้น artifact): `clothOf(owner, สี)` บอกว่าแคว้นไหนใส่ชุดไหน, `dressed()` วาดทุกท่าทั้งหน้าและหลัง. battle.js `man()` เรียกเมื่อ `SIDE[ฝ่าย].cut` มีค่า ท่าและอาวุธยังมาจาก `weaponOf` เดิม
- กรุงศรีกรมท่า พม่า (ava) เสื้อเขียวโพกผ้า (หอกแดง ปืนเขียว) แคว้นผู้เล่นและเพื่อนบ้าน (`KIN`) ทรงกรุงศรีสีประจำแคว้น. ธงยังเป็นสีแคว้นทุกฝ่าย. สีเสื้อใกล้กันเกินไป warscene.js `paint` เปลี่ยนอีกฝ่ายเป็นม่วงหรือแดง กรุงศรีกับพม่าคงสีไว้เสมอ
- ยศ: คนขี่ม้า = นายกอง, คนขี่ช้างและคนยืนข้างธงกองใหญ่สุด (warview.js `chief`, ภาพอย่างเดียว) = แม่ทัพ. ชาวบ้าน (art.js civ kind man) ใส่ผ้าขาวม้า
- ยังไม่ทำ: ชุดของจีน ฝรั่ง ญี่ปุ่น เวียดนาม มลายู และยุคไรเฟิลขึ้นไป (`plain` ใช้ชุดเดิม)
- วัดแล้วความลื่นเท่าเดิม (คอมจำลองจอมือถือ 46.8 เทียบ 47.2 ภาพ/วินาที)

## วัฒนธรรมและเทคประจำชาติ (28 ธ.ค. ผู้ใช้สั่ง: ครบทั้งชุดตามร่าง)
- `culture.js` (ไฟล์ใหม่ ต้องส่งขึ้น artifact): ข้อมูลล้วน 31 ชุด ผล (`fx`) คำอ่านบนจอมาจากตัวเลขเดียวกันเสมอ (`effects`) · sim.js อ่านผ่าน `bonus(co, k)` และ `meOf`
- แคว้นในโลกถือ `co.cul` เต็มค่า · เมืองผู้เล่นจำที่มาของคนใน `t.from` (townFolk ต้นเดือน) กลุ่มที่เกินครึ่งให้ครึ่งค่า · เรียนจากครูช่างของพันธมิตร (`TREE.nat_*`, `co.nat`) ได้เต็มค่า ใช้ได้ทีละเทค · คนที่อยู่กับของล้ำยุคกลายเป็นชาวเมืองใหม่เดือนละ 2%
- ยึดเมืองต่างวัฒนธรรม: ความสงบ −10 ครั้งเดียวต่อวัฒนธรรม แล้วเรื่อง `s_rite` ให้เลือกว่าจะรักษาธรรมเนียมเขาไหม · คณะทูต +5 เมื่อมีคนของชาตินั้นอย่างน้อยหนึ่งในสิบ
- เสียงลือ: `see` คูณความกลัวและศรัทธาตามคนของเมืองนั้น · AI ได้ธรรมเนียมของฝ่ายในฉากผ่าน `cultureBrief`
- วัดแล้ว: กรุงแตก 2310 ใน 28 จาก 48 โลก (เดิม 32 จาก 48)
- ponytail: การสอบขุนนางของเวียดนาม (เรียนเร็ว) มีผลเฉพาะตอนผู้เล่นใช้ เพราะแคว้นที่เกมเล่นไม่ได้ค้นวิชา

## อังกฤษ ฝรั่งเศส และการล่าอาณานิคม (29 ธ.ค. ผู้ใช้สั่ง: ใส่เลยให้ตรงประวัติศาสตร์ เพราะมีผลกับระบบล่าอาณานิคม)
- `culture.js`: ชุด `britain` `france` (ช่อง `c` = วิธีล่าอาณานิคม ขึ้นจอคณะทูตและให้ AI) · `COLONY` สาส์นแรก ของที่เก็บเมื่อชนะ และส่วย · `SPHERE` เขตของแต่ละชาติ
- `sim.js colonial`: ยังเริ่ม ค.ศ. 1820 ปีละไม่เกินหนึ่งครั้ง เหยื่อต้องเทคล้าหลัง 2 ขั้น. อังกฤษส่งสาส์น `treaty` ก่อน (ลงนาม = `co.treaty` ค้าขาย +20% ภาษี −10% เขาไม่มา · ไม่ลงนาม = `co.snub` ครั้งหน้ามาเป็น `threat`). ฝรั่งเศสส่ง `cession` ขอเมืองใกล้ฝั่งกับค่าปรับ 25% ของคลัง (มีเมืองเดียว = `threat`). ทัพขึ้นบกตอนปฏิเสธ
- `spoils` (เรียกจาก `ai`): ยึดเมืองหลวงได้หรือรบครบ `colonyHold` วัน จึงจบศึก อังกฤษเก็บเฉพาะเมืองชายฝั่ง ฝรั่งเศสเก็บทุกเมือง · เมืองหลวงแตก = `co.tutor` เจ้าเดิมครองต่อเป็นรัฐในอารักขา · แคว้น `colonyBig` เมืองขึ้นไปลงนามแทน · เกิน `colonyOut` (1954) คืนเอกราชและเมือง (`p.taken`). เป็นทางเดียวที่ AI ย้ายพรมแดนในโลกที่มีพงศาวดาร
- `node col.mjs` ที่ใช้จำลองไม่ได้เก็บใน repo: เดินโลก 1764 พร้อมพงศาวดารแล้วอ่าน st.log t=history
- ที่มา (Wikipedia อังกฤษ): Bowring Treaty · Pangkor Treaty of 1874 · First Anglo-Burmese War · French conquest of Vietnam · Political administration of French Indochina · 1893 Franco-Siamese crisis. ชื่อเทคและธรรมเนียมปี 1657 เขียนจากความรู้ทั่วไป
- ponytail: สัญญาได้ทีละชาติ ฉบับใหม่แทนฉบับเก่า · ผู้เล่นขั้นค่าย หมู่บ้าน เมือง ยังไม่โดน (เหมือนเดิม) ต้องเป็นอาณาจักร

## ชุดทุกชาติทุกยุค และยุทโธปกรณ์ทุกยุค (28 ธ.ค. ผู้ใช้เลือกแบบ 2: คงกลิ่นชาติ)
- ไฟล์ใหม่ `nations.js` (ชุด) `guns.js` (อาวุธประจำกาย) `gear.js` (ยานรบและปืนใหญ่ ปั้นจากก้อน 3 มิติ) ต้องส่งขึ้น artifact. สามไฟล์นี้โหลดวนกับ battle.js/dress.js ค่าระดับไฟล์ห้ามอ่านจากสองไฟล์นั้น
- สวิตช์ dress.js `LOOK`: 2 = คงกลิ่นชาติ (ใช้อยู่), 1 = ยุคไรเฟิลขึ้นไปทุกชาติทรงเดียวกัน, 0 = แบบก่อนหน้า
- `CUT` ใน dress.js บอกว่าแคว้นไหนทรงไหน (13 ทรง 116 แคว้น sprites.test.js ตรวจว่าไม่มีแคว้นตกหล่น). ยุคจาก `ageOf(tech)`: 5 ไรเฟิล, 7 รถถังรุ่นแรก, 9 ดิจิทัล, 10 อนาคต. เทคต่ำกว่า 5 ใช้ชุดดั้งเดิม
- จอศึก: warscene.js ใส่ `SIDE[ฝ่าย].tech/age/own`, warview.js `machine` วาดปืนใหญ่ ปืนกล รถถัง ปืนต่อสู้รถถัง ตามเทค. ชนิดใหม่ `atgun` `robot` ใน army.js เป็นหน้าตาอย่างเดียว ผลรบมาจาก sim.js เหมือนเดิม
- ของประจำชาติเป็นภาพอย่างเดียว ไม่มีค่ารบ: ปืนหลังช้าง (กรุงศรี) ปืนใหญ่เขียวทอง (พม่า) หน้าไม้ (ล้านนา) หอกพ่นไฟ (เวียดนาม) ปืนเลลา (มลายู) เกราะโซ่ (มากัสซาร์) โล่ลายเสือ (ชิง) ฮวาชา (โชซอน) โล่ไม้ (ญี่ปุ่น) ม้าธนู (ทุ่งหญ้า) ปืนครก (ฮอลันดา) จรวดไฟ (หมิงใต้)
- ยังไม่มีในเกมเพราะไม่มีหน่วยรองรับ: เฮลิคอปเตอร์ เครื่องบินรบ จรวดต่อสู้อากาศยาน แนวขวาก. คนขี่ช้างนำขบวนบนแผนที่ยังชุดเดิม

## กลางวันกลางคืนแบบ HOI4 (29 ธ.ค. ผู้ใช้เลือก เพราะเดิมเร็วจนไม่มีผลกับเกม) แทนหัวข้อเดิมที่ว่ากติกาคิดวันละครั้ง
- วันของกติกาแบ่งสองครึ่ง: `nightfall` (sim.js, app.js เรียกตอน 18:00) = ทัพเดินเท้าเดินครบทางของวันแล้วพัก และศึกครึ่งกลางคืน · `step` (06:00) = ขึ้นวันใหม่ ทัพที่เดินกลางคืน (ยานเกราะล้วน เรือ ทัพถอย: `byNight`) เดินอีกครึ่ง ศึกครึ่งกลางวัน และเรื่องอื่นทั้งหมด. เรียก step อย่างเดียวก็ได้ผลเดียวกัน (`st.noon` กันซ้ำ)
- `battles(..., dark)`: แต่ละครึ่งเสียหายครึ่งวัน. ศึกใหม่รอเช้า (`st.fray`) เว้นแต่ผู้บุกเทค 6 ขึ้นไป (`nightEyes`) เข้าตีคืนนั้นได้เลย. อาวุธสึก เชื้อเพลิง และประสบการณ์แม่ทัพนับเฉพาะครึ่งกลางวัน
- โจร (trek.js): กลางคืนเดินและไล่ไกลกว่ากลางวัน, `TREK.dark` = ได้เปรียบตอนปะทะกลางคืน เว้นมีโดรนหรือกล้องกลางคืน. `h.hour` = เรื่องเกิดชั่วโมงไหน นาฬิกาเดินไปถึงตรงนั้น
- เวลา: `WALK_SEC` 30 วินาทีต่อวันที่ 1×, `SPEEDS` 1 2 5 20 60 (60× เท่า 25× เดิม), จอศึก `WAR.day` 7 วินาทีต่อวัน. `easeOff` ลดเหลือ 2× หนึ่งครั้งต่อทัพข้าศึกที่เข้าแดนเราหรือประจันหน้าทัพเรา
- แถบบนไม่โชว์ปี แตะวันที่เพื่อดู. กติกา/ประวัติศาสตร์ยังใช้ปีเหมือนเดิม
- วัดแล้ว: กรุงแตก 2310 ใน 50 จาก 96 โลก (โค้ดก่อนหน้า 49 จาก 96)

## ก่อสร้างวางให้เอง (29 ธ.ค. ผู้ใช้สั่ง: ขี้เกียจวางเอง)
- แตะการ์ดในแท็บก่อสร้างครั้งเดียว สร้างเลยทุกเมืองรวมค่าย. ที่ตั้งมาจาก `settleTown` `a.blots` (เพิ่มเป็น 16 แปลง 4 แปลงแรกที่เดิม) เซฟเก่าที่เคยเลือกที่เอง (`t.spot`) อยู่ที่เดิม
- เมืองหนึ่งสร้างได้ทีละงาน (กติกาเดิมใน sim.js) จอเดิมเขียนผิดว่าทำพร้อมกันได้ แก้แล้ว
- อีโมจิไม้ หิน หมวกทหาร วัด กระท่อม เปลี่ยนเป็นตัวที่ Windows 10 มีรูป (เดิมขึ้นเป็นกล่องว่าง). อย่าใช้อีโมจิรุ่น 13 ขึ้นไป
- ภาพร่างหน้าเมืองแบบ CK3 สองแบบ: /mnt/project-files/krungsri-2200/build-sketch/ รอผู้ใช้เลือก

## หน้าก่อสร้างแบบ ก: หน้าเมืองกับช่องอาคาร (29 ธ.ค.)
- ผู้ใช้เลือกแบบ ก จากภาพ CK3: มีภาพเมืองด้านบน แตะช่องแล้วอัปในแผง กติกาเดิมทุกข้อ (เมืองละหนึ่งงาน ไม่จำกัดช่อง) ภาพร่าง: /mnt/project-files/krungsri-2200/build-sketch/แบบ-ก.png
- `openBuild` ใน app.js: `townView` ภาพเมือง, ช่อง `.slot` 4 ช่องต่อแถว, แผง `.bsel` ติดขอบล่างตอนเลื่อน ช่องที่เลือกจำไว้ใน `buildSel`
- `paintTown` วาดเมืองจริงของแผนที่ลงภาพของหน้า โดยยืม `ctx cam W H` แล้วคืน วาดใหม่เฉพาะเมื่ออาคาร จำนวนเรือน งานก่อสร้าง หรือขนาดจอเปลี่ยน
- `bldArt` ตัดขอบภาพอาคารให้พอดีช่อง (จำไว้ใน `artOf`) ใช้ภาพตามยุคจาก `kitOf().b`
- ผลของระดับมาจาก `BUILDINGS[].note` ใน sim.js: ตัวเลขหน้าคำว่า "ต่อระดับ" ถูกแปลงเป็น "เดิม ➜ ใหม่" โดย `effectTxt` อาคารใหม่ต้องมี `note` (มีข้อทดสอบ) เพดานที่ sim.js หยุดนับอยู่ที่ `TOP` ถ้าแก้เพดานใน PRICE หรือ health ต้องแก้ที่นี่ด้วย

## แตะเมืองของเรา = หน้าเมือง, แท็บก่อสร้าง = รายชื่อเมือง (29 ธ.ค.)
- ผู้ใช้สั่ง: แตะเมืองของเราบนแผนที่ให้เปิดหน้าก่อสร้างแบบ ก แทนการ์ดข้อความเดิม และแท็บก่อสร้างเป็นรายชื่อเมืองที่เราเป็นเจ้าของ
- `openTowns` = รายชื่อ, `openTown(id)` = หน้าเมือง (แทน `openBuild`), `townOpen` = เมืองที่เปิดอยู่ (null = รายชื่อ). `placeInfo` ส่งเมืองของเราไป `openTown` ส่วนเมืองคนอื่น กองเรือ และทัพยังใช้การ์ด `#info`
- คำสั่งอื่นของการ์ดเดิม (เกณฑ์ทหาร ต่อเรือ ตั้งกองเรือ ค้าขาย คาราวาน สำรวจแร่ ตั้งหมู่บ้าน ย้ายค่าย) อยู่ใต้ช่องอาคาร มาจาก `townActs` ซึ่งไม่มีปุ่มก่อสร้างแล้ว
- `pickMap` ปิดหน้าให้เองก่อนรอแตะแผนที่

## อาคารไม่ซ้อนกัน (29 ธ.ค.)
- ผู้ใช้สั่งแก้อาคารที่วางมั่ว: จุดที่เคยเลือกเอง (`t.spot`) ไม่ใช้วาดแล้ว (ยังอยู่ในเซฟ) ทุกอาคารใช้ที่ว่าง `a.blots` ของเมือง
- `settleTown` กันที่รอบอาคารตาม `BURG.room` ไม่ให้เรือนลงทับ ระดับสูงขึ้นวาดอาคารใหญ่ขึ้นหลังเดียว ไม่วาดซ้อนหลายหลัง นาอยู่พ้นลานเมืองเสมอ

## เมืองแผ่เป็นย่านแบบ Civilization (29 ธ.ค. ผู้ใช้อนุมัติภาพร่าง) แทน `settleTown`/`BURG`/`a.blots` เดิม
- `burg.js`: `site` ดูที่ดินรอบเมืองครั้งเดียว (ย่านหกเหลี่ยมที่แห้ง ที่ประจำของอาคาร 19 อย่างใน `PLACE` ริมน้ำของท่าเรือ), `lay` วางผังตามจำนวนเรือน กำแพง อาคาร ยุค ถนนโลก, `paint` วาด. หน่วย `U` องศา. อาคารหลังเดิมอยู่ย่านเดิมเสมอ บ้านเติมจากกลางเมืองออกไป
- `bldg.js`: ภาพอาคารทุกระดับ 3 ยุค ใช้ทั้งบนแผนที่และช่องในหน้าก่อสร้าง (ป้อมยังใช้รูป keep)
- `lookAge` (app.js): หน้าตาบ้านดูจากปีหรือเทคเจ้าของ อย่างไหนไปไกลกว่า: เทค 5 ตึกแถว, 7 ตึกสูง, 9 อนาคต. Claude เลือกเอง. หน้าตาอย่างเดียว ไม่แตะ sim
- `layTown` เก็บผังใน `a.lay`, `burgPic` เก็บภาพใน `a.pic` (วาดใหม่ภาพละเมืองต่อเฟรม เก็บ 14 เมือง), หน้าก่อสร้างใช้ `a.pane` แยก
- อยุธยายังเป็นเกาะเมืองเดิม (isle.js) แต่อาคารใช้ภาพใหม่. กำแพงของผู้เล่นเห็นเสมอเมื่อสร้างแล้ว
- ground.js ซูมใกล้ (lod 3 ขึ้นไป): ผืนนาแบ่งแปลงย่อย (`plots`), กอหญ้าและดอกไม้, lod 4 ขึ้นไปป่าเป็นต้นเล็กหลายต้นในรอยเดิม

## ลดกระตุกตอนเลื่อนและซูม (29 ธ.ค. ผู้ใช้สั่ง ห้ามลดคุณภาพภาพ)
- เดิมทุกครั้งที่เลื่อนพ้นขอบหรือแผ่นพื้นเสร็จ วาดภาพพื้นทั้งผืนใหม่ในเฟรมเดียว. ตอนนี้ `drawBase`: เลื่อน = ขยับภาพเดิมแล้วลงแถบที่โผล่, แผ่นใหม่ลงเฉพาะแผ่น (`fresh`), ซูม/โลกเปลี่ยน = ลงผืนสำรองทีละ `STRIPS` แถบแล้วสลับ
- เฟรมช้าสุด คอมจำลอง 1366x768 (เดิม > ใหม่): เลื่อน 80 > 27 มิลลิวินาที, ซูม 76 > 27. มือถือจำลองช้าลง 4 เท่า: เลื่อน 296 > 118, ซูม 186 > 72. ยังไม่ได้วัดบนเครื่องจริง

## เมืองแบบใหม่ตอนซูมออก (29 ธ.ค. ผู้ใช้สั่ง)
- `bakeTown` วาดภาพย่อด้วย `burg.js` ชุดเดียวกับตอนซูมใกล้ (`lay` แบบ `bare` = ไม่มีนาและหมู่ไม้). เล็กเกินไปจะลดจำนวนย่าน แต่กำแพง ยุค และรูปกลางเมืองเท่าเดิม
- `midR` = รัศมีบนจอ ค่อย ๆ เข้าหาขนาดจริงช่วงซูม 420 ถึง 1080 จึงไม่กระโดดตอนสลับเป็นเมืองจริง
- ภาพย่อที่ต้องวาดใหม่เข้าคิว `midQ` ทำเฟรมละไม่กี่เมือง (`bakeSome`) แล้วลงเฉพาะกรอบเมืองนั้น (`dirty`)

## เอาหน้าต่างโฮสต์ RP ออก (29 ธ.ค. ผู้ใช้สั่ง "เอาออกไว้เลย")
- โลกจำลองซ่อน `#dock` เสมอ. โค้ดแชท แชทเดิม และความจำของแต่ละโลกยังเก็บอยู่ ไม่ได้ลบ (โหมดเรื่องเดิม `!SIM` ยังใช้)
- คำสั่งที่เคยมีแต่ในแชทและได้ปุ่มแทน: ประกาศสงคราม แข็งเมือง เลิกพันธมิตร ปล่อยเมืองขึ้น ให้ผ่านแดน สงบศึกแบบเก็บเขตที่ยึดได้ (`warActs`, หน้าคณะทูตและการ์ดเมือง แตะสองครั้ง) และปิดประตูเมืองกันโรค (`townActs`)
- ยังไม่มีปุ่ม: โครงการคิดค้นหน่วยใหม่ (`project`), ตำราโรค เพาะเชื้อ ปล่อยเชื้อ (`lore` `strain` `plague`), เลือกเก็บบางเขตตอนสงบศึก (`provs`)

## เขตจังหวัด เจ้าเมือง และแนวรบ (ผสม CK3 กับ HOI4, 29 ธ.ค.)
ผู้ใช้เลือก "ทำทั้งลิสต์". กติกาทั้งหมดอยู่ใน `realm.js` (ไม่แตะจอ) เส้นเขตอยู่ใน `borders.js` หน้าจออยู่ใน `app.js`. **สองไฟล์ใหม่ต้องส่งขึ้น artifact ด้วย**
- เขต: `inProv(geo, a)` บอกว่าทัพอยู่เขตไหนจากตำแหน่งจริงระหว่างเดิน (ไม่ใช่เมืองปลายทาง). แตะพื้นแผนที่ = การ์ดเขต. เส้นประ = เขตจังหวัด เส้นหนาสองสี = พรมแดนแคว้น. เส้นสร้างเป็นแผ่น 2.5° ตามที่เห็น แล้วลงภาพเฉพาะแผ่นที่เพิ่งเสร็จ (`bake` คืนรายการแผ่น ห้ามกลับไปลงภาพทั้งจอ ซูมออกจะกระตุก).
- เจ้าเมือง: `lordOf` คิดจากเลขเมือง+รุ่น จึงไม่ต้องเก็บ เก็บใน `st.lords` เฉพาะคนที่ถูกเปลี่ยน. ใจต่อเรา (`court`) คุมส่วยและคนเกณฑ์ของเขตนั้น (`dues`). คนไม่พอใจรวมก๊ก ไม่เกินครึ่งของทั้งหมด แล้วยื่นคำขาด ปฏิเสธ = แยกเป็นแคว้นกบฏ.
- สงคราม: `casus` เหตุสงคราม ไม่มีเหตุ = เสียเกียรติ (`warShame`). สงบศึกเลือกเขตที่ยึดได้. เขตที่ยึดมี `p.res` การต่อต้าน ถึง 100 ลุกฮือ.
- แนวรบ: `a.front` + `co.fronts[ศัตรู].push`; สั่งเดินเองจะหลุดจากแนวรบ. ถนน/คลังเสบียงอยู่ที่ `p.road`/`p.depot`. แผนชาติ `PLAN` ทำทีละแผน.
- ตั้งใจให้ง่าย: ใจเจ้าเมืองของแคว้น AI ไม่มีผลกับส่วยของเขา และ AI ประกาศศึกตามประวัติศาสตร์โดยไม่ต้องมีเหตุ. โลกที่ไม่มีผู้เล่นจึงเหมือนเดิมทุกไบต์ (เทียบ 6 ปี).
- เทสต์: `node realm.test.js`. เทียบ 12 ปี 3 โลก อยุธยา: คลังเฉลี่ย 4,496 (ใหม่) กับ 4,464 (เดิม) จังหวัด 38 เท่ากัน.

## ชุดเจ้าเมืองและหน้าตาเมืองตามวัฒนธรรม (30 ธ.ค.)
ผู้ใช้สั่งให้ปรับชุดเจ้าเมืองทุกคนกับเมืองตามวัฒนธรรมของเขา ยกเว้นตัวละครกล้า (กล้ายังใช้ `create.js face`). ทุกอย่างอยู่ใน `folk.js` **ไฟล์ใหม่ ต้องส่งขึ้น artifact** เป็นภาพอย่างเดียว ไม่แตะกติกา.
- `bust(l, อายุ, ยุค)` รูปครึ่งตัว SVG: `DRESS[วัฒนธรรม].wear(p)` คืน b หลังหัว d ตัว t หมวก f หนวดเครา. ยศ 4 แต่งธรรมดา 5 ขึ้นไปเต็มยศ. หน้าคิดจาก seed+รุ่นของเจ้าเมือง สีหน้าจากนิสัย ผมหงอกจากอายุ. ยุค 1 (เทค 5 หรือ ค.ศ. 1870) เครื่องแบบ ยุค 2 อนาคต ชาติใน `KEEP` ยังใส่หมวกของตัวเอง.
- `TOWNS` บ้าน หลังคา สิ่งกลางเมือง (`MARK`) และทรงหมุดตอนซูมออก (`toon.js ROOF`). `townOf(เจ้าของเดิมของเมือง, วัฒนธรรมผู้ครอง)`: เมืองที่ถูกยึดยังหน้าตาเดิม. อินเดีย อาหรับ แอฟริกาใช้แบบเก่าของ burg.js.
- ชุดวาดจากความรู้ทั่วไป ยังไม่ตรวจแหล่งอ้างอิง บางชิ้นเป็นแบบหลังศตวรรษที่ 17.
- ไม่ซ้ำกัน (30 ธ.ค. ผู้ใช้ขอหน้าตาหลายแบบ): `lookOf(l)` ให้เลขของคนนี้จาก seed+รุ่น แล้ว `bust` ใช้เลือกหมวก (`ALT` แบบอื่นของชาติ), ชุด (`vest coat mantle armour`), สีผ้า `MORE`, ลายทอ `WEAVE`, ผม `CROP`, รูปหน้า `HEADS`, ตา คิ้ว จมูก เครา รอยแผล/ไฝ/แว่น, ของในมือตามนิสัย `HOLD`, ฉากหลัง `SCENE`. ชุดยุคอนาคต `next` ใช้เค้าชุดชาติเดิมย้อมเข้มมีเส้นแสง. `realm.test.js` กันหน้าซ้ำทั้งโลก (299 คนและทายาท). เพิ่มแบบใหม่ต่อท้ายตารางได้ แต่จำนวนที่เปลี่ยนทำให้หน้าคนเดิมเปลี่ยน.

## คนบนแผนที่ไม่ซ้ำกัน (30 ธ.ค.)
- ผู้ใช้สั่งต่อจากเจ้าเมือง: ทหารและชาวบ้านบนแผนที่ต้องหลากหลายด้วย ไฟล์ใหม่ `people.js` (ต้องส่งขึ้น artifact) ภาพอย่างเดียว ไม่แตะกติกาและเซฟ
- `MEN` = 12 คน (ผิว หน้า คิ้ว ตา หนวดเครา แผล ขนาดตัว ความเข้มผ้า ของติดตัว หมวกแบบอื่น) เลือกด้วย `s.v % 12` คนที่ 0 คือแบบเดิม นายกองและแม่ทัพใช้เฉพาะหน้า ทหารสีเสื้อยังเป็นสีฝ่าย (`vary` ชาติอื่น, `outfit` ใน dress.js กรุงศรีและพม่า)
- `FOLK` = ชุดชาวบ้านชาย/หญิง 12 ทรง ใช้ตัวอักษรเดียวกับ CUT ใน dress.js `wearOf(แบบเมือง, วัฒนธรรมหยาบ)` คืน '' = ไทย ลาว เขมร ล้านนา อาหม ใช้ชุดใน art.js `HOLD` = ของที่ถือ
- ที่ใช้: `column` ใน toon.js (`seed` ประจำกอง, `cu` ทรงชุดของถิ่น), คนเดินในเมือง drawBurg (ซูมใกล้เป็นคนเต็มตัว ไกลเป็นจุดสีเหมือนเดิม), เกาะเมืองอยุธยา isle.js
- จอศึก: `VAR` = 6 หน้าตาต่อหน่วยต่อฝ่าย `whoIs(i)` กระจายไม่ให้เป็นลาย แผ่นภาพสูงขึ้นราว 36% (วัดหน่วยห้าหกแบบต่อฝ่าย: 4096x3828 เดิม 2812) หน่วยรวมเกิน 12 แบบจึงใช้ 3 หน้าตา
- ชุดชาวบ้านวาดจากความรู้ทั่วไป ยังไม่ตรวจแหล่งอ้างอิง ยังไม่วัดบนมือถือจริง

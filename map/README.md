# แผนที่ท่านเรือเหล็ก 1771

ไม่มีขั้น build เปิดผ่าน http เท่านั้น (ES modules ใช้กับ file:// ไม่ได้):

    cd map && python3 -m http.server 8080   # แล้วเปิด http://localhost:8080
    node world.test.js                      # self-check: patch engine + ภูมิศาสตร์

- `world.js`: seed state ตอน 98 + โลกปี 1771 (~50 ฝ่าย, ~150 เมือง), patch engine, fog of war (pure, ใช้ใน node ได้)
- `land.js`: ชายฝั่งทั้งโลกจาก Natural Earth 1:50m (public domain) สร้างด้วย `node build-land.mjs <world-atlas>/land-50m.json > land.js` (`npm pack world-atlas@2.0.2`)
- `app.js`: Canvas2D renderer, กล้อง, HUD, แอนิเมชัน
- เวลาจริง: นาฬิกาเกม (หยุด/1×/2×/5×, 1 วัน = 1.5 วิที่ 1×) อยู่ฝั่งหน้าเว็บ; `task` คืองานที่ใช้เวลา ครบกำหนดแล้วหน้าเว็บออก patch ให้เอง (`clock` + `then` + event); คลังสะสมรายเดือนจาก `*PerMonth`; งาน `major` หยุดเวลาและรอให้ผู้เล่นกดฟังรายงาน; วันที่เซฟที่ `clock/main`
- อำนาจทหาร: `power(st, fid)` ใน world.js รวมกำลังรายยูนิต = จำนวน × น้ำหนัก × 1.3^(tech−2) — ยูนิตบกของเราใน `factions.fort.units` (นับคนจาก res), ฝ่ายอื่น `army.land/tech`, เรือตาม `SHIPS` [ฐาน, tech]; คูณ modifiers; modifier อัตโนมัติจากสถานะ + `modifier`/`removeModifier` op (มี `days` หมดอายุ); ปุ่ม ⚔ / ชิป ⚔ เปิดหน้าเทียบกำลัง; โฮสต์เห็น `power` ในสถานะโลกและตัดสินศึกตามอัตราส่วน
- ป้ายหน่วยแบบ EU: `armyStacks(st)` = กองทัพที่ตั้งด้วย op `army` + กองหลักอัตโนมัติที่เมืองหลวง (กำลังที่เหลือ) วาดเป็นโล่สีฝ่าย + กล่องกำลังพล + แถบขวัญ + ดาว (ตามเทค); เรือรวมเป็นป้าย ⚓ ต่อกลุ่ม; แตะป้ายเปิดรายละเอียด/สั่งการ
- UI: แถบสถานะบาง ๆ ด้านบน (เมนู ☰ แทนปุ่มคอลัมน์ขวา), แถบแชทกับโฮสต์ด้านล่าง (ยกขึ้นเหนือคีย์บอร์ดด้วย visualViewport), เครื่องมือชิดขวา; แท็บเล็ต/จอนอนย้ายทุกอย่างไปซ้าย
- รายละเอียดแผนที่: hillshade (คำนวณตอนสร้าง), ถนนระหว่างเมืองใกล้กัน, ชื่อทะเล, คลื่น/คนเดิน/แปลงนาเมื่อซูมใกล้
- 💬 โฮสต์ในแผนที่: หน้า artifact ถาม Claude (โมเดลเดียวกับในแอป Claude ผ่าน modelTier `inherit`, ไม่รองรับก็ใช้ `default`) ผ่าน capability `sample` ส่ง กติกา + ความจำเรื่อง (โฮสต์จดเพิ่มท้ายด้วยบล็อก `memory`, เรียบเรียงใหม่ด้วย `memory-full` เมื่อยาวเกิน) (`memory/main`) + สถานะโลก + แชทล่าสุด (`chat/*`) ทุกครั้ง
  และให้เครื่องมือ `searchStory` / `readEpisode` / `readArchive` ค้นแชททั้งหมด บันทึกเหตุการณ์ และแชทเดิมที่นำเข้า (`archive/*` ส่วนละ ~6000 ตัวอักษร) เอง
- `HOST_PROMPT.md`: (ถูก fetch โดยโฮสต์ในแผนที่ด้วย) คำสั่งให้โฮสต์ RP (Claude ในแชท) ปิดท้ายทุกตอนด้วย worldpatch ที่ถูกต้อง พร้อม id ทั้งหมด
- กด 📜 แล้ววางบล็อก ```` ```worldpatch ```` หรือวาง log แชททั้งก้อนก็ได้ ระบบจะดึงทุกบล็อกให้เอง
- op ที่เพิ่มจากสเปก: `addFleet`, `removeArrow`, `arrow.via` (จุดผ่าน), `meta.treaties` (ชิปสัญญา), `site.reach` (รัศมีอาณาเขต°), `site.buildings` + op `build`, `reveal`
- หมอก (fog of war): `state.explored` = วง [lon, lat, r°] เปิดเองเมื่อ ฝ่าย fort สร้าง/ได้เมือง, เรือ fort ได้ path ใหม่ (เปิดตามเส้นทาง), หรือมี event ที่เมืองนั้น
  เปิดเองด้วย `{ "op": "reveal", "at": "edo", "r": 4 }` หรือ `{ "op": "reveal", "lon": 80, "lat": 7, "r": 3 }`
- เซฟอัตโนมัติ: ใน artifact เก็บ patch ทีละตอนที่ฐานข้อมูล artifact (`patches/ep-000099`) ทุกเครื่องเห็นตรงกันแบบสด ส่วน localStorage เป็นแค่สำเนาไว้เปิดเร็วและใช้ตอนออฟไลน์
  เปิดนอก artifact (เช่น localhost) จะเซฟเฉพาะเครื่อง state คำนวณใหม่จาก seed + patch ทุกครั้ง

## เผยแพร่เป็น Artifact (เปิดจากมือถือ/iPad)

ลิงก์: https://claude.ai/artifact/QRy6S6skXyAQF6dDc3GuyU
หน้า artifact คือ index.html ที่ตัดโครงเอกสารออก (ตัวเผยแพร่ใส่โครงให้เอง) แล้วส่ง app.js, world.js, land.js, thumb.png (รูปการ์ดแกลเลอรี) ไปด้วย และประกาศ capability `{db:{}, sample:{}}` (ส่ง HOST_PROMPT.md ไปด้วย):

    sed -E '/^<!doctype html>|^<\/?html|^<\/?head>|^<\/?body>|<meta charset|<meta name="viewport"/d' index.html > ironfort.html

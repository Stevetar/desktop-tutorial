# แผนที่ท่านเรือเหล็ก 1771

ไม่มีขั้น build เปิดผ่าน http เท่านั้น (ES modules ใช้กับ file:// ไม่ได้):

    cd map && python3 -m http.server 8080   # แล้วเปิด http://localhost:8080
    node world.test.js                      # self-check: patch engine + ภูมิศาสตร์

- `world.js`: seed state ตอน 98, แนวชายฝั่ง, patch engine (pure, ใช้ใน node ได้)
- `app.js`: Canvas2D renderer, กล้อง, HUD, แอนิเมชัน
- กด 📜 แล้ววางบล็อก ```` ```worldpatch ```` หรือวาง log แชททั้งก้อนก็ได้ ระบบจะดึงทุกบล็อกให้เอง
- op ที่เพิ่มจากสเปก: `addFleet`, `removeArrow`, `arrow.via` (จุดผ่าน), `meta.treaties` (ชิปสัญญา)
- เซฟอัตโนมัติ: ใน artifact เก็บ patch ทีละตอนที่ฐานข้อมูล artifact (`patches/ep-000099`) ทุกเครื่องเห็นตรงกันแบบสด ส่วน localStorage เป็นแค่สำเนาไว้เปิดเร็วและใช้ตอนออฟไลน์
  เปิดนอก artifact (เช่น localhost) จะเซฟเฉพาะเครื่อง state คำนวณใหม่จาก seed + patch ทุกครั้ง

## เผยแพร่เป็น Artifact (เปิดจากมือถือ/iPad)

ลิงก์: https://claude.ai/artifact/QRy6S6skXyAQF6dDc3GuyU
หน้า artifact คือ index.html ที่ตัดโครงเอกสารออก (ตัวเผยแพร่ใส่โครงให้เอง) แล้วส่ง app.js กับ world.js ไปด้วย และประกาศ capability `{db:{}}`:

    sed -E '/^<!doctype html>|^<\/?html|^<\/?head>|^<\/?body>|<meta charset|<meta name="viewport"/d' index.html > ironfort.html

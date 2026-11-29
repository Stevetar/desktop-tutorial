# แผนที่ท่านเรือเหล็ก 1771

ไม่มีขั้น build เปิดผ่าน http เท่านั้น (ES modules ใช้กับ file:// ไม่ได้):

    cd map && python3 -m http.server 8080   # แล้วเปิด http://localhost:8080
    node world.test.js                      # self-check: patch engine + ภูมิศาสตร์

- `world.js`: seed state ตอน 98, แนวชายฝั่ง, patch engine (pure, ใช้ใน node ได้)
- `app.js`: Canvas2D renderer, กล้อง, HUD, แอนิเมชัน
- กด 📜 แล้ววางบล็อก ```` ```worldpatch ```` หรือวาง log แชททั้งก้อนก็ได้ ระบบจะดึงทุกบล็อกให้เอง
- op ที่เพิ่มจากสเปก: `addFleet`, `removeArrow`, `arrow.via` (จุดผ่าน), `meta.treaties` (ชิปสัญญา)
- ประวัติ patch เก็บใน localStorage ส่วน state คำนวณใหม่จาก seed + patch ทุกครั้ง

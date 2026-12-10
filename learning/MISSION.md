# Mission: Software Engineering Concepts Behind `todo-extension`

## Why
เข้าใจแนวคิดวิศวกรรมซอฟต์แวร์เบื้องหลังโค้ดจริงของ `todo-extension` (zero-dep test runner, Pure Core, Dependency Injection, Immutability, TDD) เพื่อให้สามารถอ่านและรีวิวโค้ดที่ AI เขียนได้อย่างมั่นใจ และพร้อมเขียนหรือแก้ไขโค้ดเองใน Task และ Slice ถัดไป

## Success looks like
- อธิบายได้ชัดเจนว่าทำไมต้องแยก `extension/core/` ออกจาก UI และแยก `harness.js` ออกจาก `runner.js`
- มองเห็นจุดเสี่ยงของ side-effect, mutation, และ circular import ระหว่างการทำ code review
- นำ pattern เหล่านี้ไปใช้ต่อใน Slice 002–004 (ทั้งงานเขียนเองและงานสั่ง AI)

## Constraints
- ปูพื้นจากระดับเริ่มต้น (Level 0 → 2+) ทีละแนวคิด ไม่เร่งรัด
- เอกสารและคำอธิบายใช้ภาษาไทยปนศัพท์เทคนิคภาษาอังกฤษ
- บทเรียนสั้น กระชับ อ้างอิงโค้ดจริงใน repo พร้อมแบบฝึกหัดทบทวน

## Out of scope
- การใช้งาน external JS test frameworks (เช่น Jest, Vitest)
- รายละเอียด GNOME Shell UI internals (`St`, `Clutter`, `PanelMenu`) ซึ่งจะยกไปบทเรียนถัดไป

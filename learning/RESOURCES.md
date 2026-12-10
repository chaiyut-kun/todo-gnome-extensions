# Software Engineering & GJS Resources

## Knowledge

- [GJS Guide — ES Modules](https://gjs.guide/guides/gjs/esmodules.html)
  เอกสารทางการของ GJS เรื่องการใช้ ES Modules (`import GLib from 'gi://GLib'`) แทน `imports.gi` แบบเก่า ใช้เมื่อต้องเขียนหรือรีวิวไฟล์ GJS ESM ใน GNOME 45–50+
- [MDN Web Docs — JavaScript Modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
  คู่มือมาตรฐาน ESM (Construction, Instantiation, Evaluation และปัญหา circular dependency) ใช้ทำความเข้าใจว่าทำไม circular import ถึงทำให้เกิด deadlock หรือ `undefined`
- [Martin Fowler — Test-Driven Development](https://martinfowler.com/bliki/test-driven-development.html)
  บทความต้นฉบับสรุปวงจร Red-Green-Refactor และข้อควรระวัง (เช่น การละเลยขั้น Refactor) ใช้เป็นหลักยึดตอนทำ TDD กับ Pure Core
- [Gary Bernhardt — "Boundaries" (Functional Core, Imperative Shell)](https://www.destroyallsoftware.com/talks/boundaries)
  ทอล์กต้นฉบับที่อธิบายการแยก Pure Core (คำนวณอย่างเดียว ไม่มี side effect) ออกจาก Imperative Shell (UI / I/O) เพื่อให้ทดสอบได้เร็วโดยไม่ต้อง mock

## Wisdom (Communities)

- [GNOME Discourse](https://discourse.gnome.org/)
  ชุมชนทางการสำหรับถาม-ตอบเรื่อง GNOME Shell extension, GJS ESM และ Wayland debugging

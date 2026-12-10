# Software Engineering & GJS Resources

## Knowledge

- [GJS Guide — ES Modules](https://gjs.guide/guides/gjs/esmodules.html)
  เอกสารทางการของ GJS เรื่องการใช้ ES Modules (`import GLib from 'gi://GLib'`) แทน `imports.gi` แบบเก่า ใช้เมื่อต้องเขียนหรือรีวิวไฟล์ GJS ESM ใน GNOME 45–50+
- [GJS Guide — Anatomy of an Extension](https://gjs.guide/extensions/overview/anatomy.html)
  เอกสารทางการของ GNOME Shell Extension อธิบายไฟล์ที่จำเป็น (`metadata.json`, `extension.js`), การจับคู่ `uuid` กับชื่อโฟลเดอร์, `shell-version`, และการใช้ `stylesheet.css` (St CSS & global scope)
- [MDN Web Docs — JavaScript Modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
  คู่มือมาตรฐาน ESM (Construction, Instantiation, Evaluation และปัญหา circular dependency) ใช้ทำความเข้าใจว่าทำไม circular import ถึงทำให้เกิด deadlock หรือ `undefined`
- [Martin Fowler — Test-Driven Development](https://martinfowler.com/bliki/test-driven-development.html)
  บทความต้นฉบับสรุปวงจร Red-Green-Refactor และข้อควรระวัง (เช่น การละเลยขั้น Refactor) ใช้เป็นหลักยึดตอนทำ TDD กับ Pure Core
- [Gary Bernhardt — "Boundaries" (Functional Core, Imperative Shell)](https://www.destroyallsoftware.com/talks/boundaries)
  ทอล์กต้นฉบับที่อธิบายการแยก Pure Core (คำนวณอย่างเดียว ไม่มี side effect) ออกจาก Imperative Shell (UI / I/O) เพื่อให้ทดสอบได้เร็วโดยไม่ต้อง mock
- [GLib Reference — `g_file_set_contents`](https://docs.gtk.org/glib/func.file_set_contents.html)
  เอกสารทางการของ GLib อธิบายการเขียนไฟล์แบบ atomic (เขียนลง temporary file ใน directory เดียวกันแล้ว rename ทับไฟล์จริง)
- [XDG Base Directory Specification](https://specifications.freedesktop.org/basedir-spec/latest/)
  มาตรฐานตำแหน่งเก็บข้อมูลผู้ใช้บน Linux (`XDG_DATA_HOME` / `GLib.get_user_data_dir()`)
- [MDN Web Docs — `TextDecoder`](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder)
  คู่มือการถอดรหัส UTF-8 พร้อม `{ fatal: true }` เพื่อตรวจจับไฟล์ที่ byte เสียหาย
- [GJS Guide — Creating an Extension](https://gjs.guide/extensions/development/creating.html)
  เอกสารทางการเรื่อง lifecycle `enable()` / `disable()` และ `PanelMenu.Button`
- [GJS Guide — GObject Subclassing](https://gjs.guide/guides/gobject/subclassing.html)
  คู่มือการลงทะเบียนคลาสด้วย `GObject.registerClass` ใน GJS ESM
- [GJS Guide — Extension Review Guidelines](https://gjs.guide/extensions/review-guidelines/review-guidelines.html)
  แนวทางตรวจรับ GNOME Shell extension (signal cleanup, resource disposal, no leaks)
- [GJS Guide — Debugging Extensions](https://gjs.guide/extensions/development/debugging.html)
  คู่มือการใช้ `journalctl` และ devkit/nested session สำหรับดีบัก GNOME Shell extension บน Wayland

## Wisdom (Communities)

- [GNOME Discourse](https://discourse.gnome.org/)
  ชุมชนทางการสำหรับถาม-ตอบเรื่อง GNOME Shell extension, GJS ESM และ Wayland debugging

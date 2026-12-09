# Simple To-Do GNOME Extension Constitution

## Core Principles

### I. Pure Core & UI Separation (NON-NEGOTIABLE)

โมดูล core (data model, status transition, storage serialization/parsing) MUST เป็น pure GJS ESM และ MUST NOT import `St`, `Clutter`, `Shell`, `Main`, หรือ UI module ใด ๆ ของ GNOME Shell
UI layer (`St`/`Clutter`/PanelMenu) MUST เป็น thin shell ที่เรียกใช้ core ผ่าน interface ที่ชัดเจนเท่านั้น
**Rationale:** ทำให้ core ทดสอบได้เร็วด้วย `gjs -m` โดยไม่ต้องเปิด GNOME Shell และเปิดทางให้ external tool (เช่น Rust CLI ใน slice 005) ใช้ contract เดียวกันได้

### II. Test-First for Core (NON-NEGOTIABLE)

ทุก task ในส่วน core MUST ทำตามวงจร TDD: เขียน test ที่ fail → รันให้เห็นว่า fail → implement ขั้นต่ำให้ผ่าน → refactor → commit
Core tests MUST รันได้ด้วย `gjs -m` โดยใช้ test runner ขนาดเล็กใน repo และ MUST NOT พึ่ง test framework ภายนอก
UI layer ที่ทดสอบด้วย `gjs -m` ไม่ได้ MUST ทดสอบมือใน `dbus-run-session gnome-shell --devkit --wayland` และบันทึกผลก่อนผ่าน Gate 3
**Rationale:** ป้องกัน regression ใน domain logic และช่วยให้ผู้พัฒนาฝึก TDD อย่างเป็นระบบ

### III. GJS-Only ESM & Zero External Dependencies

โค้ดทั้งหมดใน extension MUST เขียนด้วย GJS ESM สำหรับ GNOME 50+ เท่านั้น (`import St from 'gi://St'`, `export default class extends Extension` พร้อม `enable()` / `disable()`)
โค้ด MUST NOT ใช้ legacy GJS syntax (`imports.gi`, `init()`) และ MUST NOT เพิ่ม external runtime หรือ build dependencies (zero dependencies)
`disable()` MUST คืนทรัพยากรทั้งหมด (signals, timers, actors, panel indicator) อย่างสมบูรณ์เพื่อไม่ให้เกิด memory leak หรือ error ตอน lock screen / reload
**Rationale:** ตาม `docs/adr/0001-gjs-only-zero-deps.md` เพื่อให้ extension เบา ติดตั้งง่าย และสอดคล้องกับมาตรฐาน GNOME Shell 50+

### IV. Versioned Human-Readable Atomic Storage

ข้อมูล To-Do MUST บันทึกลง local file ในรูปแบบ JSON ที่มนุษย์อ่านได้และมี `version` field ชัดเจน เพื่อรองรับ schema migration และเป็น contract ร่วมกับ CLI / AI agent ใน slice 005
การเขียนไฟล์ MUST เป็นแบบ atomic (เขียนลง temporary file ใน directory เดียวกันแล้ว rename ทับไฟล์จริง) เพื่อป้องกันไฟล์เสียหายเมื่อระบบดับหรือ crash
การอ่านไฟล์ที่เสียหรือไม่รองรับ version MUST จัดการ error อย่างปลอดภัยโดยไม่ทำให้ GNOME Shell crash และ MUST NOT เขียนทับข้อมูลเดิมโดยไม่สำรอง
**Rationale:** ปกป้องข้อมูลผู้ใช้และรักษา data contract ให้พร้อมสำหรับ external tools

### V. Low-Spec Performance Budget & Simplicity (YAGNI)

Extension MUST ออกแบบให้ทำงานลื่นบนเครื่องสเปกต่ำ (Fedora 44 Workstation / GNOME Wayland): เปิด panel menu ภายใน `< 100ms`, MUST NOT ใช้ background polling loop, และ MUST NOT ทำงานหนักบน main loop ของ GNOME Shell
การออกแบบ MUST ยึดหลัก YAGNI — สร้างเฉพาะสิ่งที่ slice ปัจจุบันต้องการ ไม่เพิ่ม abstraction หรือฟีเจอร์นอก scope (เช่น image/file attachment)
**Rationale:** GNOME Shell extension รันใน process เดียวกับ compositor หากช้าหรือรั่วจะกระทบทั้ง desktop

## Technical Constraints & Environment

- Target platform: Fedora 44 Workstation, GNOME Shell 50+ (Wayland)
- Runtime: GJS (ESM), zero external dependencies (`docs/adr/0001-gjs-only-zero-deps.md`)
- Testing: Core tests ผ่าน `gjs -m`; UI verification ผ่าน `dbus-run-session gnome-shell --devkit --wayland`
- Language convention: เอกสารใช้ไทยปนอังกฤษ; โค้ด, identifier, commit message, และคำใน `GLOSSARY.md` ใช้ภาษาอังกฤษ

## Development Workflow & Quality Gates

- Vertical Slice Delivery: 1 slice = 1 spec (`specs/NNN-x/spec.md`) = 1 branch = 1 PR; 1 commit ต่อ 1 task
- Three Mandatory Approval Gates: ห้ามผ่าน Gate 1 (Spec), Gate 2 (Plan / `impl-plan.md`), และ Gate 3 (Code Review + PR) โดยไม่ได้รับการ approve จาก user
- Mentor Mode Ownership: ทุก task ใน `specs/NNN-x/impl-plan.md` MUST ติดป้าย `[ME]` (user เขียนเอง, agent guide เท่านั้น) หรือ `[AI]` (agent ทำได้); domain logic เป็น `[ME]` เป็นหลัก
- Verification Before Completion: ต้องรันคำสั่งทดสอบและตรวจสอบผลจริงก่อนอ้างว่างานเสร็จหรือพร้อม merge

## Governance

Constitution นี้มีผลเหนือกว่าแนวปฏิบัติอื่นในโปรเจกต์; ทุก spec, plan, `impl-plan.md`, และ PR review MUST ตรวจสอบความสอดคล้องกับ Constitution นี้
การแก้ไข (Amendment) MUST ระบุเหตุผล, อัปเดต `Version` ตาม Semantic Versioning (`MAJOR`: ลบหรือเปลี่ยนความหมายหลักการแบบย้อนกลับไม่ได้, `MINOR`: เพิ่มหลักการหรือขยายกฎอย่างมีนัยสำคัญ, `PATCH`: ปรับถ้อยคำ/ความชัดเจน), อัปเดต `Last Amended`, และได้รับ approve จาก user
ข้อยกเว้น (Exception) ต่อหลักการใด ๆ MUST บันทึกเหตุผลและทางเลือกที่พิจารณาแล้วใน `plan.md` (Complexity Tracking) หรือ ADR (`docs/adr/`) ก่อนเริ่ม implement
Runtime workflow guidance อ้างอิง `AGENTS.md` และ `docs/WORKFLOW.md`

**Version**: 1.0.0 | **Ratified**: 2026-12-10 | **Last Amended**: 2026-12-10

# AGENTS.md

อ่าน [docs/WORKFLOW.md](docs/WORKFLOW.md) และ [PROGRESS.md](PROGRESS.md) ก่อนเริ่มงานทุกครั้ง แล้วอ่าน [GLOSSARY.md](GLOSSARY.md) (ถ้ามี) และ [.specify/memory/constitution.md](.specify/memory/constitution.md); สำหรับงาน UI และ code review ให้อ่าน [CODING_STANDARDS.md](CODING_STANDARDS.md) ด้วย

## Rules
- จบขั้นตอนไหนให้อัปเดต [PROGRESS.md](PROGRESS.md) (Now, Slices, Log) ทันที; เมื่อจบแต่ละ slice ให้ย้าย log เก่าไป [docs/changelog.md](docs/changelog.md) เพื่อคุมขนาดไฟล์
- ภาษา: เอกสารไทยปนอังกฤษ; โค้ด, identifier, คำใน glossary, และ GitHub PR (title/body) เป็นอังกฤษ
- `impl-plan.md` เก็บที่ `specs/NNN-x/impl-plan.md` (override default `docs/superpowers/plans/`)
- ห้ามผ่าน gate (spec, plan, code review) โดยไม่ได้รับ approve จาก user
- Task ติดป้าย `[ME]` = user เขียนเอง: ห้าม implement ให้ ให้ guide/อธิบายแทน. `[AI]` = agent ทำได้
- user ยังไม่มีประสบการณ์ ให้อธิบาย concept ใหม่สั้น ๆ ก่อนลงมือ
- ก่อน guide งาน `[ME]` หรือเริ่ม plan ให้เช็กระดับความรู้และ record ใน `PROGRESS.md` / `learning/learning-records/` (ถ้ามี)

## Coding rules (ทุก agent รวม opencode)
- GNOME 50 ESM only, zero external dependencies, pure `extension/core/` (ห้าม import St/Clutter/Main) — ตรวจอัตโนมัติผ่าน `make check`
- UI visual/video proof & headless UI tests: ใช้ `make proof SCENARIO=<name>` (`scripts/ui-proof/` + `tests/ui/`, ดูคู่มือใน `gnome-devkit-test` skill)
- TDD กับ core: เขียน test ที่ fail → เห็นมัน fail → implement → pass → commit (1 commit ต่อ 1 task)
- งาน UI / keybindings / review patterns: ทำตาม [CODING_STANDARDS.md](CODING_STANDARDS.md)

# AGENTS.md

อ่าน [docs/WORKFLOW.md](docs/WORKFLOW.md) และ [PROGRESS.md](PROGRESS.md) ก่อนเริ่มงานทุกครั้ง แล้วอ่าน `GLOSSARY.md` (ถ้ามี) และ `.specify/memory/constitution.md`

## Rules
- จบขั้นตอนไหนให้อัปเดต PROGRESS.md (Now, Slices, Log) ทันที
- ภาษา: เอกสารไทยปนอังกฤษ; โค้ด, identifier, คำใน glossary, และ GitHub PR (title/body) เป็นอังกฤษ
- `impl-plan.md` เก็บที่ `specs/NNN-x/impl-plan.md` (override default `docs/superpowers/plans/`)
- ห้ามผ่าน gate (spec, plan, code review) โดยไม่ได้รับ approve จาก user
- Task ติดป้าย `[ME]` = user เขียนเอง: ห้าม implement ให้ ให้ guide/อธิบายแทน. `[AI]` = agent ทำได้
- user ยังไม่มีประสบการณ์ ให้อธิบาย concept ใหม่สั้น ๆ ก่อนลงมือ
- ก่อน guide งาน `[ME]` หรือเริ่ม plan ให้เช็กระดับความรู้และ record ใน `PROGRESS.md` / `learning/learning-records/` (ถ้ามี) เพื่อปรับระดับการอธิบายให้ตรงจุด

## Coding rules (ทุก agent รวม opencode)
- GNOME 50 ESM เท่านั้น: `import St from 'gi://St'`, `export default class extends Extension` พร้อม `enable()` / `disable()`. ห้ามใช้ `imports.gi` หรือ `init()` แบบเก่า
- Zero external dependencies
- Core (model, status transition, storage) ห้าม import St / Clutter / Main
- TDD กับ core: เขียน test ที่ fail → เห็นมัน fail → implement → pass → commit
- 1 commit ต่อ 1 task
- GNOME 50 UI APIs: use `orientation: Clutter.Orientation.VERTICAL` on `St.BoxLayout` (never `vertical: true`); use `set_child(actor)` on `St.ScrollView` (never `add_child`); wrap `St.Label` via `clutter_text.line_wrap = true`, `Pango.WrapMode.WORD_CHAR`, and `Pango.EllipsizeMode.NONE`; register GObject subclasses with `static { GObject.registerClass(this); }` and manage signals with `connectObject(..., this)` / `disconnectObject(this)` in `_onDestroy()`. Verify uncertain GNOME 50 APIs against `/usr/share/gnome-shell/extensions/` before writing UI code.
- GNOME 50 Global Keybindings & Shortcuts: register global shortcuts with a compiled GSettings schema (`extension/schemas/<id>.gschema.xml` + `"settings-schema"` in `extension/metadata.json`, gitignoring `extension/schemas/gschemas.compiled`) via `Main.wm.addKeybinding(key, this._settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP, cb)` in `enable()`, and clean up with `Main.wm.removeKeybinding(key)` + `this._settings = null` in `disable()`. When handling single-letter shortcuts with Caps Lock support (`KEY_x || KEY_X`), include `Clutter.ModifierType.SHIFT_MASK` in the disallowed modifier mask.

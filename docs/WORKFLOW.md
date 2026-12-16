# WORKFLOW

สร้าง GNOME Shell To-Do extension ตาม [PRD.md](../PRD.md) บน Fedora 44 / GNOME 50.6 และใช้โปรเจกต์นี้ฝึก
**spec-kit** (WHAT/WHY) + **superpowers** (HOW) + teaching skills

## Decisions

| # | Decision |
|---|---|
| D1 | GJS only (ESM, GNOME 50+, zero deps). Rust CLI / AI-agent access เลื่อนไป slice 005 |
| D2 | Hybrid flow: ข้าม `speckit-tasks` และ `speckit-implement` ใช้ superpowers แทน. ใช้ `brainstorming` ก่อน specify **เฉพาะเมื่อ PRD ไม่ละเอียดพอ** (output ส่งเข้า `speckit-specify`) |
| D3 | Vertical slice: 1 slice = 1 spec = 1 branch (sequential numbering) = 1 PR |
| D4 | Branch ต่อ slice. ยังไม่ใช้ git worktree — ใช้เมื่อทำหลาย slice หรือรันหลาย subagent พร้อมกัน (worktree = โฟลเดอร์แยกที่ checkout อีก branch โดยใช้ `.git` เดียวกัน) |
| D5 | Mentor mode: ทุก task ใน impl-plan ติดป้าย `[ME]` (คุณเขียนเอง) หรือ `[AI]`; domain logic เป็น `[ME]` เป็นหลัก. 3 gates ที่ต้อง approve: spec, plan, code review. Agent ต้อง guide เพราะยังไม่มีประสบการณ์ |
| D6 | Constitution input: pure core แยกจาก St/Clutter UI; TDD บังคับกับ core; data file เป็น JSON อ่านง่าย มี version เขียนแบบ atomic; perf budget สำหรับเครื่องสเปกต่ำ (เปิด menu <100ms, ไม่ polling); YAGNI |
| D7 | Test: core ด้วย `gjs -m` + runner เล็ก ๆ (`make check`); UI ทดสอบอัตโนมัติพร้อมภาพ/วิดีโอ proof ผ่าน `make proof` (`scripts/ui-proof/` + `tests/ui/`) และทดสอบมือใน `dbus-run-session gnome-shell --devkit --wayland` |
| D8 | รายละเอียด product (status set, priority, undo, กฎ sub-task) ให้ `/speckit-clarify` ถาม |
| D9 | PROTOTYPE.html เดิมไม่ยึดเป็น reference — จะทำ prototype ใหม่ให้เข้ากับ GNOME extension แล้วค่อยอัปเดต PROTOTYPE.html ภายหลัง. DESIGN-Documents.md ใช้เป็นตัวอย่าง format เท่านั้น |
| D10 | domain-modeling แบบประหยัด token: `GLOSSARY.md` เฉพาะคำที่ตกลงแล้ว, ADR เฉพาะการตัดสินใจที่ย้อนกลับยาก, `speckit-specify` อ่าน GLOSSARY |
| D11 | สื่อการสอนอยู่ที่ `learning/` (รัน `/teach` โดยชี้มาที่โฟลเดอร์นี้) |
| D12 | GitHub remote; ปิดแต่ละ slice ด้วย PR (`pr` skill เขียน body + `code-review`) |
| D13 | เอกสารไทยปนอังกฤษ; โค้ด, identifier, คำใน glossary เป็นอังกฤษ |
| D14 | รัน `/speckit-analyze` หลัง writing-plans โดยใช้ `impl-plan.md` แทน tasks.md; fallback `/speckit-converge` |
| D15 | Offload implement ไป **opencode** (model: DeepSeek V4.1 Flash Free, effort medium) เฉพาะ task `[AI]` ที่เป็น pure core และมี test กำหนดไว้แล้ว. งาน UI (St/Clutter, panel, drag) อยู่กับ main model (Antigravity). ถ้า opencode ทำไม่ผ่าน 2 รอบ → ดึงกลับ. Gate 3 review โดย Antigravity เสมอ. `impl-plan.md` ต้อง self-contained (ไม่พึ่ง skill) |
| D16 | Understand-Anything สำหรับการเรียนรู้ (ประหยัด token): ยังไม่รัน `understand` จนกว่าจะมีโค้ดจริง (จบ slice 001) หลังจากนั้นรันซ้ำแบบ incremental แค่ตอนจบ slice. ใช้ `understand-explain` หลัง task `[AI]`, `understand-diff` ก่อน Gate 3, `understand-chat` ถามเรื่อง codebase แทนการเปิดไฟล์ทีละไฟล์, `understand-domain` หลัง slice 003 เพื่อเทียบกับ GLOSSARY, `understand-dashboard` / `understand-onboard` ใช้ตามต้องการ (output ของ onboard ไปไว้ที่ `learning/`). เพิ่มโฟลเดอร์ output ของ graph ลง `.gitignore` ตอนรันครั้งแรก |

## Flow ต่อ 1 slice

ทำครั้งเดียวตอนเริ่ม: `/speckit-constitution`

```mermaid
flowchart TD
    P["PRD.md"] -->|"PRD บางเกินไป"| BS["brainstorming"]
    P --> SP["/speckit-specify"]
    BS --> SP
    SP --> CL["/speckit-clarify"] --> CK["/speckit-checklist"] --> G1{{"Gate 1: approve spec"}}
    G1 --> T1["/teach (concept ใหม่)"] --> PL["/speckit-plan"]
    PL --> WP["writing-plans: specs/NNN-x/impl-plan.md"] --> AN["/speckit-analyze"] --> G2{{"Gate 2: approve plan"}}
    G2 -->|"AI core"| OC["opencode (D15) หรือ subagent-driven-development"] --> EX["understand-explain"]
    G2 -->|"ME"| ME["คุณเขียนเอง (TDD)"] --> RV["requesting / receiving-code-review"]
    EX --> VER["verification-before-completion"]
    RV --> VER
    VER --> CV["/speckit-converge"] --> UD["understand-diff"] --> G3{{"Gate 3: code-review + PR"}}
    G3 --> FIN["finishing-a-development-branch"] --> RET["update GLOSSARY / ADR / learning + understand (incremental)"]
```

## Artifact map

| Step | ไฟล์ |
|---|---|
| constitution | `.specify/memory/constitution.md` |
| brainstorming | `docs/superpowers/specs/…-design.md` |
| specify / clarify / checklist | `specs/NNN-x/spec.md`, `specs/NNN-x/checklists/` |
| plan | `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` (ใน `specs/NNN-x/`) |
| writing-plans | `specs/NNN-x/impl-plan.md` |
| domain | `GLOSSARY.md`, `docs/adr/NNNN-*.md` |
| teaching | `learning/` |

## Learning checkpoints
- `/teach` ก่อนช่วงที่เจอ concept ใหม่ (เช่น extension lifecycle ก่อน plan slice 001, TDD ก่อน task แรก)
- `understand-explain` หลัง task `[AI]` ก่อน approve
- `requesting-code-review` / `receiving-code-review` หลัง task `[ME]`
- `understand-diff` ก่อน Gate 3 เพื่อเข้าใจว่าใน PR เปลี่ยนอะไรและมีความเสี่ยงตรงไหน
- `understand` (incremental) ตอนจบแต่ละ slice เริ่มตั้งแต่ slice 001 แล้วใช้ `understand-chat` / `understand-dashboard` สำหรับทบทวน
- `understand-domain` หลัง slice 003

## Slice roadmap
1. `001-panel-indicator-create-list`
2. `002-edit-delete-undo`
3. `003-status-move` (checkbox, คีย์ ↑/↓, drag)
4. `004-subtasks`
5. `005-agent-cli` (deferred)

## opencode handoff (D15)
หลัง Gate 2 รัน opencode ใน repo นี้ด้วย DeepSeek V4.1 Flash Free (effort medium) แล้วสั่ง:

> Execute task N of specs/NNN-x/impl-plan.md following AGENTS.md; TDD; commit per task.

จากนั้นกลับมาที่ Antigravity เพื่อ verification + review

## Tracking
`PROGRESS.md` คือที่บอกว่าตอนนี้ทำถึงไหน (slice/step) และเรียนรู้ไปถึงระดับไหน. Agent ต้องอ่านไฟล์นี้ตอนเริ่ม session และอัปเดต (ช่อง Now, ตาราง Slices, Log 1 บรรทัด) ทุกครั้งที่จบขั้นตอน. ถ้า level ใน Learning จะเปลี่ยน ให้ agent ถาม user ก่อนแล้วค่อยแก้ (หลังจาก /teach หรือ review). ถ้าจะเพิ่ม topic ใหม่ใส่ได้เลย

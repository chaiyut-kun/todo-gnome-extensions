# Engineering & Learning Playbook (spec-kit × superpowers)

เอกสารต้นแบบสำหรับ init โปรเจกต์ใหม่ด้วย workflow ที่ผสม **spec-kit** (WHAT/WHY), **superpowers** (HOW & Discipline), **domain-modeling**, **learning** และ **tracking**

---

## 1. Role Split (แบ่งหน้าที่ของแต่ละชุด skill)

| ชุดเครื่องมือ | หน้าที่หลัก | หมายเหตุ |
|---|---|---|
| **spec-kit** | *WHAT / WHY*: `constitution`, `specify`, `clarify`, `checklist`, `plan` (research, data-model, contracts, quickstart), `analyze`, `converge` | ข้าม `speckit-tasks` และ `speckit-implement` |
| **superpowers** | *HOW & Discipline*: `brainstorming` (เฉพาะเมื่อ PRD บาง), `writing-plans` → `specs/NNN-x/impl-plan.md`, `subagent-driven-development` (TDD), `requesting/receiving-code-review`, `verification-before-completion`, `finishing-a-development-branch` | ใช้ `git worktree` เฉพาะเมื่อทำหลาย slice หรือรันหลาย subagent พร้อมกัน |
| **domain-modeling** | `GLOSSARY.md` (เฉพาะคำที่ตกลงแล้ว) + `docs/adr/` (เฉพาะการตัดสินใจที่ย้อนกลับยาก) | เขียนเท่าที่จำเป็นเพื่อประหยัด token |
| **Learning** | `/teach` (เก็บใน `learning/`), `understand-explain`, `understand-diff`, `understand` (incremental จบ slice), `understand-chat`, `understand-domain` | — |
| **Model Offload** *(optional)* | ส่ง task `[AI]` ที่เป็น pure core และมี test กำหนดไว้แล้ว ไปให้ model ฟรี/ประหยัด (เช่น `opencode`) | งาน UI/API เฉพาะทางอยู่กับ main model; fail 2 รอบดึงกลับ; Gate 3 review โดย main model เสมอ |

---

## 2. Project Init Checklist (ทำครั้งเดียวตอนเปิดโปรเจกต์ใหม่)

1. `git init -b main` + สร้าง `.gitignore` + ผูก GitHub remote
2. สร้างไฟล์ตั้งต้น: `AGENTS.md`, `docs/WORKFLOW.md`, `PROGRESS.md`, `learning/.gitkeep`, `docs/adr/`
3. รัน `/speckit-constitution` กำหนดหลักการของโปรเจกต์ (stack, แยก pure core ออกจาก UI/IO, TDD scope, perf/constraints, YAGNI)
4. แตก PRD เป็น vertical slices (**1 slice = 1 spec = 1 branch = 1 PR**)
5. ตัดสินใจเรื่อง `git worktree` (ทำคนเดียวทีละ slice → ยังไม่ใช้; ทำพร้อมกันหลายงาน → ใช้)

---

## 3. Per-Slice Flow (ทีละขั้น พร้อม 3 Gates & Learning Checkpoints)

```mermaid
flowchart TD
    P["PRD / Idea"] -->|"PRD ยังบาง"| BS["brainstorming"]
    P --> SP["/speckit-specify"]
    BS --> SP
    SP --> CL["/speckit-clarify"] --> CK["/speckit-checklist"] --> G1{{"Gate 1: approve spec"}}
    G1 --> T1["/teach (concept ใหม่)"] --> PL["/speckit-plan"]
    PL --> WP["writing-plans: specs/NNN-x/impl-plan.md"] --> AN["/speckit-analyze"] --> G2{{"Gate 2: approve plan"}}
    G2 -->|"AI core"| OC["opencode / subagent-driven-dev"] --> EX["understand-explain"]
    G2 -->|"ME"| ME["คุณเขียนเอง (TDD)"] --> RV["requesting / receiving-code-review"]
    EX --> VER["verification-before-completion"]
    RV --> VER
    VER --> CV["/speckit-converge"] --> UD["understand-diff"] --> G3{{"Gate 3: code-review + PR"}}
    G3 --> FIN["finishing-a-development-branch"] --> RET["update GLOSSARY / ADR / learning + understand (incremental)"]
```

### สรุปขั้นตอนและ Learning Checkpoints

| Phase | Skill / Action | Output | Learning & Tracking |
|---|---|---|---|
| **1. Specify** | `/speckit-specify` → `/speckit-clarify` → `/speckit-checklist` | `specs/NNN-x/spec.md`, `checklists/` | **Gate 1**: user approve spec |
| **2. Plan** | `/teach` (ถ้าเจอเรื่องใหม่) → `/speckit-plan` → `writing-plans` → `/speckit-analyze` | `plan.md`, `data-model.md`, `contracts/`, `impl-plan.md` | **Gate 2**: user approve plan (ใช้ `impl-plan.md` แทน tasks.md; fallback `/speckit-converge`) |
| **3. Implement** | `[AI]` → `opencode` หรือ subagent; `[ME]` → คุณเขียนเอง (TDD) | Code + Tests (1 commit / task) | `[AI]` จบ → `understand-explain`; `[ME]` จบ → `requesting/receiving-code-review` |
| **4. Verify & PR** | `verification-before-completion` → `/speckit-converge` → `understand-diff` | Verified code + PR (`pr` skill) | **Gate 3**: code-review เทียบ spec ก่อน merge |
| **5. Close** | `finishing-a-development-branch` | Merged to `main` | อัปเดต `GLOSSARY.md`, ADR, `learning/`, รัน `understand` (incremental) |

> **Mentor mode:** งาน domain logic ให้ติดป้าย `[ME]` เป็นหลัก ส่วนงาน boilerplate/utility ติดป้าย `[AI]`

---

## 4. Tracking Protocol (`PROGRESS.md`)

`PROGRESS.md` คือจุดอ้างอิงกลางระหว่างคุณกับ Agent แบ่งเป็น 4 ส่วน:

1. **Now**: `Slice`, `Branch`, `Step`, `Task` (เช่น `3/7 [AI]`), `Blocked / รอ decision` — ทำให้ Agent ตัวใหม่ (หรือ `opencode`) หยิบงานต่อได้ทันที
2. **Project setup**: Checklist งานตั้งต้น (ทำครั้งเดียว)
3. **Slices**: ตารางสถานะต่อขั้น (`⬜ ยังไม่เริ่ม · 🟡 กำลังทำ · ✅ เสร็จ · ⏭️ ข้าม`)
4. **Learning & Log**: ตารางหัวข้อที่เรียนพร้อม **Level 0–4** (`0 ยังไม่รู้จัก · 1 เคยได้ยิน · 2 ทำได้เมื่อมีคน guide · 3 ทำเองได้ · 4 อธิบายให้คนอื่นได้`) และ Log สั้น ๆ รายวัน

**กฎการใช้งาน:**
- Agent ต้องอ่าน `PROGRESS.md` ตอนเริ่มทุก session และอัปเดต `Now`, `Slices`, `Log` ทันทีเมื่อจบขั้นตอน
- การเปลี่ยน **Learning Level** ให้ Agent ถาม user ก่อนเสมอ
- **ทริค:** เวลาเปิดแชตใหม่ ให้แนบ `@PROGRESS.md` ในข้อความแรกเพื่อประหยัดรอบอ่านไฟล์

---

## 5. Ready-to-Copy Templates

### Template: `AGENTS.md`

````markdown
# AGENTS.md

อ่าน [docs/WORKFLOW.md](docs/WORKFLOW.md) และ [PROGRESS.md](PROGRESS.md) ก่อนเริ่มงานทุกครั้ง แล้วอ่าน `GLOSSARY.md` (ถ้ามี) และ `.specify/memory/constitution.md`

## Rules
- จบขั้นตอนไหนให้อัปเดต PROGRESS.md (Now, Slices, Log) ทันที
- ภาษา: เอกสารไทยปนอังกฤษ; โค้ด, identifier, คำใน glossary เป็นอังกฤษ
- `impl-plan.md` เก็บที่ `specs/NNN-x/impl-plan.md` (override default `docs/superpowers/plans/`)
- ห้ามผ่าน gate (spec, plan, code review) โดยไม่ได้รับ approve จาก user
- Task ติดป้าย `[ME]` = user เขียนเอง: ห้าม implement ให้ ให้ guide/อธิบายแทน. `[AI]` = agent ทำได้
- user ยังไม่มีประสบการณ์ ให้อธิบาย concept ใหม่สั้น ๆ ก่อนลงมือ

## Coding rules (ทุก agent)
- <PROJECT_STACK_RULES>
- <CORE_BOUNDARY> (แยก pure core ออกจาก UI/IO)
- TDD กับ core: เขียน test ที่ fail → เห็นมัน fail → implement → pass → commit
- 1 commit ต่อ 1 task
````

### Template: `PROGRESS.md`

````markdown
# PROGRESS

> Agent: อ่านไฟล์นี้ตอนเริ่มทุก session และอัปเดตทุกครั้งที่จบขั้นตอนใน flow. เขียนสั้น ๆ

## Now
- **Slice:** — (ยังไม่เริ่ม)
- **Branch:** main
- **Step:** setup เสร็จ → ถัดไป: ตั้ง GitHub remote, `/speckit-constitution`
- **Task:** —
- **Blocked / รอ decision:** —

## Project setup
- [x] git init + docs/WORKFLOW.md + AGENTS.md
- [ ] GitHub remote + push
- [ ] `/speckit-constitution`

## Slices
สถานะต่อขั้น: ⬜ ยังไม่เริ่ม · 🟡 กำลังทำ · ✅ เสร็จ · ⏭️ ข้าม

| Slice | specify | clarify | checklist | Gate1 | plan | impl-plan | analyze | Gate2 | implement | converge | Gate3/PR | merged |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 001-<slice-name> | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ |

## Learning
ระดับ: 0 ยังไม่รู้จัก · 1 เคยได้ยิน · 2 ทำได้เมื่อมีคน guide · 3 ทำเองได้ · 4 อธิบายให้คนอื่นได้

| Topic | Level | Last touched | Record |
|---|---|---|---|
| spec-kit flow | 1 | YYYY-MM-DD | — |
| superpowers flow | 1 | YYYY-MM-DD | — |

## Log
- YYYY-MM-DD — Project workflow setup
````

### Template: `docs/adr/0001-<decision>.md`

````markdown
# 0001 — <Title>

## Context
<ปัญหาและบริบทที่ทำให้ต้องตัดสินใจ>

## Decision
<สิ่งที่เลือก>

## Consequences
- <ผลดี / ข้อจำกัด / สิ่งที่เลื่อนออกไป>
````

---

## 6. Token-Saving & Quality Guardrails

- **ยังไม่รัน `understand`** จนกว่าจะมีโค้ดจริง (จบ slice แรก) จากนั้นรันแบบ incremental แค่ตอนจบ slice
- **`GLOSSARY.md` และ ADR** เขียนเฉพาะคำที่ตกลงกันแล้ว และการตัดสินใจที่ย้อนกลับยาก
- **`impl-plan.md` ต้อง self-contained** (ระบุไฟล์, signature, test ครบ) โดยไม่พึ่ง skill เผื่อส่งต่อให้ `opencode` หรือ agent ตัวอื่นทำได้ทันที
- **ภาษา:** เอกสารไทยปนอังกฤษ; โค้ด, identifier และคำใน glossary เป็นอังกฤษ

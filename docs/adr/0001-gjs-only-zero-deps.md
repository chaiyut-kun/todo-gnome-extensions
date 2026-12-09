# 0001 — GJS only, zero dependencies

## Context
Extension ต้องแสดงบน top bar ของ GNOME Shell ซึ่งเขียนได้เฉพาะ GJS (JavaScript). GOAL.md อยากฝึก Rust และ PRD อยากให้ AI agent ใช้แอปได้

## Decision
เขียนด้วย GJS (ESM, GNOME 50+) ล้วน ไม่มี dependency ภายนอก. Rust CLI / agent access เลื่อนไปเป็น slice 005 โดยใช้ data file JSON ที่มี version เป็น contract

## Consequences
- เบา ติดตั้งง่าย เหมาะกับเครื่องสเปกต่ำ
- ยังไม่ได้ฝึก Rust จนกว่าจะถึง slice 005
- ข้อ "AI Agent can work with this app" ใน PRD ถูกเลื่อนออกไป

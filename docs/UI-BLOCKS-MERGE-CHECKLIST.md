# ก่อนขอรวม 5 บล็อกหน้าจอของทีมเข้า branch หลัก

branch `claude/team-ui-blocks` → branch หลัก `claude/brave-goodall-0qn0qg` · ข้อตัดสิน: [NOTES.md](NOTES.md) "บล็อกหน้าจอ 5 บล็อกของทีม" ·
ไฟล์ของบล็อก: `frontend/js|css/90..94-dg-*` ([frontend/CHANGES.md](../frontend/CHANGES.md) แถว 187)

ทุกข้อต้องเป็น ✅ ก่อนขอให้เจ้าของโปรเจกต์อนุมัติการรวม (ข้อสุดท้าย) · ✅ เสร็จ · ❌ ยังไม่ได้ / ผิด · ⏳ กำลังทำหรือรอผล
สถานะตรวจเมื่อ 2026-12-02 ที่ commit 8e9b94d (branch หลักตอนนั้น dcf33f2 ไม่มี commit ใหม่หลังจุดแยก) แก้สถานะในไฟล์นี้เมื่อเปลี่ยน

## สถานการณ์และเฉลย

| # | ต้องเป็นจริง | สถานะ | หลักฐาน |
|---|---|---|---|
| 1 | สถานการณ์ทุกไฟล์ใช้หน้าจอใหม่ (แท็บ `getByRole('tab')`, บรรทัดว่างบนกระดาษ ฯลฯ) และผ่านทั้ง `TARGET=legacy` และ `TARGET=new` | ⏳ | CI run 46825913067 (ci.yml ชั่วคราว 6 shard ไม่เทียบภาพ) ยังรันอยู่; S492–S494 ยังไม่ได้รัน (memory.md) |
| 2 | `flow.json` / `*-state.json` บันทึกใหม่จาก `TARGET=legacy` เท่านั้น (กติกา 3) แล้วเอาเข้า `tests/golden/` | ⏳ | commit 531c700: "goldens not yet re-recorded"; ยังไม่มีโฟลเดอร์เฉลยของ S492–S494 |
| 3 | `*-state.json` ทุกไฟล์ **ไม่เปลี่ยน** (`git diff --stat -- 'tests/golden/**/*-state.json'` ว่าง) ถ้าเปลี่ยนแม้ไฟล์เดียว = หยุดและรายงาน session แม่ | ⏳ | ตรวจได้เมื่อได้เฉลยจาก artifact ของ legacy shard |
| 4 | ภาพเฉลย (`*.png`) บันทึกใหม่ด้วย workflow "Record screenshot goldens (P4)" (`.github/workflows/record-screenshots.yml`) บน branch นี้ **หลังแจ้ง session แม่** แล้ว CI ผ่านกับภาพใหม่ | ❌ | ยังไม่ได้รัน P4 · ระวัง: ขั้น "Only screenshots changed" ยอมเฉพาะ ` M …png` ภาพของสถานการณ์ใหม่ (S492–S494, S484–S491) เป็นไฟล์ใหม่ `??` จะทำให้ขั้นนี้ล้ม |
| 5 | S901–S908 เปลี่ยนชื่อเป็น S484–S491 (ไม่มีคำว่า trial, ไม่มีหัว "TRIAL ONLY", ไม่อ้าง branch ทดลอง) และ S492–S494 มีคำอธิบายใน [SCENARIOS.md](SCENARIOS.md) | ❌ | ยังเป็น `S901-trial-…` ถึง `S908-trial-…`; SCENARIOS.md ไม่มี S492–S494 และหัวข้อบรรทัด 2057 ยังเขียนว่า "branch ทดลองเท่านั้น ไม่รวมเข้า branch หลัก" |
| 6 | ไม่มี test ที่ถูกข้าม ปิด หรือผ่อนเพื่อให้ผ่าน (กติกา 3) | ⏳ | S901–S908 ใช้ `test.skip(TARGET !== 'new')` เพราะระบบเดิมไม่มีหน้าจอนี้ ต้องคงเหตุผลนี้ไว้ในชื่อ/คำอธิบายใหม่ ไม่ใช่ข้ามเพราะล้ม |

## CI และเครื่องมือตรวจ

| # | ต้องเป็นจริง | สถานะ | หลักฐาน |
|---|---|---|---|
| 7 | `.github/workflows/ci.yml` กลับเป็น **เหมือน branch หลักทุกบรรทัด**: 4 shard, legacy + new, เทียบภาพ, ไม่มี `SKIP_SCREENS`, ไม่มี `--update-snapshots`, มีขั้น `ci-diff-report` (ตรวจ: `git fetch origin claude/brave-goodall-0qn0qg && git diff FETCH_HEAD -- .github/workflows/ci.yml` ว่าง) | ❌ | ตอนนี้ 6 shard, `SKIP_SCREENS: '1'`, legacy `--update-snapshots=all`, timeout 90, ไม่มีขั้น ci-diff-report, upload `tests/golden/**/*.json` |
| 8 | `npm run selfcheck` จับความผิดปกติได้ครบ 3 แบบ (job "Referees still catch breakage") | ⏳ | ยังไม่ได้รันในเครื่อง; รอผล job ใน CI ที่ใช้ ci.yml ของ branch หลัก |
| 9 | `node tools/split-legacy.mjs --check` ผ่าน | ✅ | "OK … except 67 file(s) listed in frontend/CHANGES.md" รวม 90–94-dg-* (ใหม่) |
| 10 | `node tools/build-client.mjs --check` ผ่าน | ✅ | "OK: frontend/js/00-server-storage.js matches its source" |
| 11 | `npm run typecheck` ผ่าน | ✅ | `tsc --noEmit` จบ 0 |
| 12 | กติกา 6: `docs/behaviors.csv` ในขอบเขตไม่มีแถวที่ยังไม่มี test สร้างใหม่ด้วย `npm run coverage` (ทั้งชุด, `TARGET=legacy`, ใส่บล็อกแล้ว) แล้ว commit `docs/behaviors.csv` + `docs/BEHAVIORS.md` | ⏳ | `tools/inventory.mjs` / `tests/support/coverage.mjs` อ่านเฉพาะ `legacy/DRIVEGO_TRIAL_v24.html`: โค้ดในไฟล์บล็อกไม่เป็นแถวและไม่ถูกนับ coverage (ตรวจโดยสถานการณ์ S484–S494 + เฉลย); รัน inventory ใหม่ (ไม่มี coverage, ไม่เขียนทับ) ต่างจากที่ commit 5 แถว: `save`, `go`, `setCat`, `applyPerms`, `sortRows` live_line → ว่าง "ถูกแทนที่ (หาต้นทางไม่ได้)" เพราะบล็อกครอบไว้ |

## ข้อความและเอกสาร

| # | ต้องเป็นจริง | สถานะ | หลักฐาน |
|---|---|---|---|
| 13 | ข้อความภาษาไทยใหม่ของบล็อกได้รับอนุมัติ (กติกา 7) | ✅ | NOTES.md "ข้อความใหม่ของบล็อกหน้าจอ (กติกา 7) — อนุมัติแล้ว 2026-12-02" |
| 14 | `frontend/CHANGES.md` แถว 187 เป็นของถาวร (ไม่มีคำว่าทดลอง/ชั่วคราว) | ✅ | แถว 187: "เจ้าของโปรเจกต์รับทั้งหมด 2026-12-02" |
| 15 | NOTES.md จดข้อตัดสินครบ (รับ 5 บล็อก, R9, ราคา 0 เตือน, เฉลยบันทึกใหม่จากระบบเดิมที่ใส่บล็อก) | ✅ | NOTES.md บรรทัด 2480–2519 · ยังอ้าง `docs/TRIAL-UI-BLOCKS-2026-12-01.md` ที่จะลบ (บรรทัด 2484) ให้แก้คำอ้างเมื่อลบไฟล์ |
| 16 | LAUNCH-CHECKLIST.md "สถานะล่าสุด" และรายการบล็อกขีดพร้อมวันที่ เมื่อรวมแล้ว | ⏳ | บรรทัด 8–10: "กำลังเตรียมรวม … รอ: ภาพเฉลยบันทึกใหม่ด้วย P4" |
| 17 | PLAN.md สถานะของงานบล็อก | ⏳ | บรรทัด 207–209: "เตรียมรวมบน branch `claude/team-ui-blocks`" |
| 18 | INCIDENTS.md รายการบล็อก: สาเหตุ ทำอะไร ขึ้น server เมื่อไร (ไม่อ้างเอกสารทดลองที่ลบ) | ⏳ | บรรทัด 17 ยังอ้าง docs/TRIAL-UI-BLOCKS-2026-12-01.md |
| 19 | memory.md: งานค้างของบล็อกเหลือเฉพาะที่ยังค้างจริง | ⏳ | บรรทัด 76–90 ยังเป็นแผนกำลังทำ |
| 20 | คู่มือการใช้งาน PDF (`tools/manual`) ภาพหน้าจอเปลี่ยนแล้ว: จดเป็นงานที่เหลือใน LAUNCH-CHECKLIST (ไม่ต้องทำก่อนรวม) | ⏳ | LAUNCH-CHECKLIST บรรทัด 10 "คู่มือ PDF ภาพเปลี่ยน ยังไม่ได้สร้างใหม่" มีอยู่แล้ว ต้องคงไว้หลังรวม |

## ของจากช่วงทดลองที่ต้องไม่เหลือ

ตรวจด้วย `grep -rn -i -E 'trial-ui|TRIAL ONLY|__trialAdapt|claude/zen-goodall' tests/ tools/ docs/ .github/ frontend/`
(ชื่อ fixture ของระบบเดิมเช่น `biz-trial` ไม่นับ) ต้องไม่เจออะไร ยกเว้นประวัติใน NOTES.md ที่เขียนเป็นอดีต

| # | ต้องเป็นจริง | สถานะ | หลักฐาน |
|---|---|---|---|
| 21 | ไม่มีหัว `TRIAL ONLY` / อ้าง `claude/zen-goodall-3gbggz` ในสถานการณ์ | ❌ | S901–S908 บรรทัด 1 ทุกไฟล์ (S901–S904 อ้าง branch ทดลองด้วย) |
| 22 | ไม่มี `docs/TRIAL-UI-BLOCKS-2026-12-01.md` และไม่มีที่อ้างถึง | ❌ | ไฟล์ยังอยู่ (อ้าง `tests/support/trial-ui.ts` ที่ลบแล้ว) · อ้างใน SCENARIOS.md 2057, INCIDENTS.md 17, memory.md 77, NOTES.md 2484 |
| 23 | ไม่มี `trial-ui` / `__trialAdapt` ในโค้ดของ test, เครื่องมือ, หน้าจอ และ workflow | ✅ | grep ไม่เจอใน tests/support, tools, frontend, .github (เจอเฉพาะใน docs/TRIAL-UI-BLOCKS ข้อ 22) |
| 24 | `SKIP_SCREENS` เหลือเฉพาะที่มีใน branch หลัก (`tests/support/test.ts`, `tests/support/legacy-golden.ts` สำหรับเครื่องที่ Chromium ไม่ตรงกับ CI) | ❌ | เกินที่ `.github/workflows/ci.yml` (ข้อ 7) |

## การรวม

| # | ต้องเป็นจริง | สถานะ | หลักฐาน |
|---|---|---|---|
| 25 | ข้อ 1–24 เป็น ✅ (ข้อ 20 เป็นงานที่จดไว้แล้ว) แล้วรายงาน session แม่พร้อม commit และผล CI | ⏳ | — |
| 26 | **รวมเข้า `claude/brave-goodall-0qn0qg` หลังเจ้าของโปรเจกต์อนุมัติเท่านั้น** แล้วขีด LAUNCH-CHECKLIST / PLAN / memory.md ในรอบเดียวกันและ push | ⏳ | ยังไม่ได้ขออนุมัติ |

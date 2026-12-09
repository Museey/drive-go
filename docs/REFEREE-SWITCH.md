# เปลี่ยนตัวตรวจ: จากระบบเดิมเป็นระบบใหม่ (2026-12-07)

ข้อตัดสินของเจ้าของโปรเจกต์ 2026-12-07 (NOTES.md "2026-12-07"): ระบบเดิม (`legacy/DRIVEGO_TRIAL_v24.html`) เลิกเป็นเฉลย
ระบบใหม่ (`frontend/` + `server/`) เป็นเป้าหมายเดียว เฉลยจะบันทึกจากระบบใหม่หลังเจ้าของโปรเจกต์อนุมัติ `legacy/` เก็บไว้อ้างอิง ไม่ลบ

เอกสารนี้บอกว่า **ทำอะไรไปแล้ว** (ตัว test, เครื่องมือ, CI) **อะไรยังไม่ได้ทำ** (ยังไม่มีเฉลยไฟล์ไหนถูกบันทึกใหม่ ยังไม่มีไฟล์สถานการณ์หรือเฉลยถูกลบ)
และ **ขั้นตอนบันทึกเฉลยใหม่ทั้งชุด** สำหรับผู้ประสานงาน รายการในข้อ 3 สร้างด้วย `node tools/referee-switch.mjs` (อ่านอย่างเดียว รันซ้ำได้เมื่อไฟล์เปลี่ยน)
เลขบรรทัดในเอกสารนี้เป็นของ commit ที่เพิ่มเอกสารนี้

> **สถานะ 2026-12-08 (เจ้าของโปรเจกต์อนุมัติให้บันทึกเฉลยใหม่จากระบบใหม่ NOTES.md 2026-12-08):**
> - **ขั้น ข เสร็จ:** สถานการณ์ที่รันอยู่ทุกไฟล์ใช้กรรมการ `golden` ของตัวเอง ไม่มีไฟล์ไหนอ่านเฉลยของสถานการณ์ที่ถูกแทนแล้ว
>   (`node tools/referee-switch.mjs --summary`: อ่านเฉลยของสถานการณ์ที่ถูกแทน 0 · มีโฟลเดอร์เฉลยของตัวเอง 165)
>   แต่ละไฟล์ที่แปลงเทียบกับเฉลยเดิมทีละจุด ทุกจุดที่ต่างเป็นการเปลี่ยนที่สถานการณ์ประกาศไว้แล้ว (ไม่มีจุดที่อธิบายไม่ได้)
>   `cost-blind.ts` เทียบต้นทุนกับ `<name>-costs.json` ของสถานการณ์เอง (ค่าเท่ากับต้นทุนในเฉลยของระบบเดิมทุกตัว)
> - **ขั้น ก เสร็จ (flow/state/txt):** เอาข้อ 4.1 (`approved-renames.mjs` ทั้งไฟล์, `uiName`), 4.2 (`dgAudit`) และ `screenshot-new-items.css` ออกแล้ว
>   บันทึกทั้งชุด `SKIP_SCREENS=1 npm run test:record -- tests/scenarios`: ไฟล์ที่เปลี่ยน 84 ไฟล์ทุกไฟล์มาจากสามข้อนี้เท่านั้น + ไฟล์ต้นทุนใหม่ 6 ไฟล์
>   รันปกติทั้งชุดหลังบันทึก 319/321 (S625 = บั๊กช่องค้นหา แก้แล้ว CHANGES.md 215 · S475 ล้มเป็นครั้งคราวตอนเข้าระบบ ดู INCIDENTS.md)
> - **ลบของขั้น ข เสร็จ 2026-12-08 (เจ้าของโปรเจกต์อนุมัติในแชต 2026-12-08, กติกา 3):** ไฟล์สถานการณ์ 173 ไฟล์ที่ไม่รัน (`tests/intentional-changes.json` "replaced")
>   และโฟลเดอร์เฉลย 122 โฟลเดอร์ที่ไม่มีสถานการณ์ไหนใช้ (572 ไฟล์: 336 json, 220 png, 16 txt) พร้อม `tests/support/legacy-golden.ts` (ไม่มีใคร import)
>   และบรรทัด `test.skip(process.env.TARGET !== 'new', …)` 9 บรรทัด (ไม่มีผลแล้ว) · ไม่ได้แตะเฉลยอื่น
>   "replaced" เปลี่ยนชื่อเป็น "retired" (เก็บข้อตัดสินและเหตุผลไว้เป็นบันทึก) `playwright.config.ts` ไม่มี `testIgnore` แล้ว ทุกไฟล์ใน `tests/scenarios` รัน
>   (ตรวจแค่ว่าแถว "added" ที่ยังไม่ถูกแทนมีไฟล์) · `node tools/referee-switch.mjs --summary` หลังลบ: ไฟล์สถานการณ์ 320 ไฟล์ รันทุกไฟล์ (ชื่อ test ชุดเดิม 320 ชื่อ)
>   มีโฟลเดอร์เฉลยของตัวเอง 166 · โฟลเดอร์เฉลย 166 ไม่มีโฟลเดอร์ที่ไม่มีเจ้าของหรือถูกสถานการณ์อื่นอ่าน · `docs/SCENARIOS.md` เอาหัวข้อของ 173 ไฟล์ออก
>   ข้อ 3, 4.4 แถวที่ 2 และ 4, ขั้น ข ข้อ 3–4 และภาคผนวกข้างล่างเป็นบันทึกของก่อนลบ
> - **ยังเหลือ:** ภาพหน้าจอทั้งชุด (workflow "Record screenshot goldens (P4)" บน CI) → CI เขียวทุก job รวม selfcheck

## 1. ทำไปแล้ว

| เรื่อง | ตอนนี้ |
|---|---|
| เป้าหมายของ test | ระบบใหม่อย่างเดียว `npm test` = build `server/` + PostgreSQL ชั่วคราว + อู่ของแต่ละ test · `TARGET` ไม่ต้องใส่ ใส่ค่าอื่นนอกจาก `new` แล้วหยุดทันที (`tests/support/config.mjs`) · ตัวขับระบบเดิมใน `tests/support/test.ts` ถูกเอาออก |
| การบันทึกเฉลย | ไม่เกิดขึ้นเองระหว่างรันปกติ (`updateSnapshots: 'none'` เฉลยที่ยังไม่มี = test ล้ม) · บันทึกได้ทางเดียว: `npm run test:record -- <ไฟล์…>` (ตั้ง `RECORD=1` + `--update-snapshots=all` ต้องระบุไฟล์ หรือ `tests/scenarios` ถ้าตั้งใจบันทึกทั้งชุด) · `--update-snapshots` โดยไม่มี `RECORD=1` ถูกปฏิเสธ (`playwright.config.ts`) |
| ภาพหน้าจอ | workflow "Record screenshot goldens (P4)" บันทึกจากระบบใหม่บน CI ระบุไฟล์ได้ (ช่อง `files`) รับเฉพาะ `tests/golden/**/*.png` ที่เปลี่ยน **หรือเพิ่มใหม่** (เดิมไม่รับไฟล์ใหม่ ดูคำถามข้อ 6.1) แล้วรันชุดเดิมผ่าน 2 รอบก่อน commit |
| CI (`ci.yml`) | เอาชุดของระบบเดิมออก เหลือ: checks (typecheck, unit, db, `split-legacy --check`, `build-client --check`), สถานการณ์กับระบบใหม่ 4 ชุดพร้อมภาพ, selfcheck, image |
| `npm run selfcheck` | พิสูจน์กรรมการ 3 ตัวกับระบบใหม่ด้วย S11 (S01 ถูกแทนแล้ว ไม่รัน): รันปกติต้องผ่านก่อน แล้วทำหน้าจอของระบบใหม่พัง 3 แบบ (`tests/support/sabotage.mjs`) แต่ละแบบต้องล้มที่เฉลยของกรรมการตัวนั้นและไม่ล้มที่เฉลยตัวอื่น · `SKIP_SCREENS=1`: ไม่ตรวจกรรมการภาพ บอกว่า "ไม่ได้ตรวจ" และจบด้วย 2 |
| `npm run coverage`, `tools/which-ran.mjs` | วัดจากการรันกับระบบใหม่: `tests/support/coverage.mjs` แปลงบรรทัดของ `frontend/js/NN.js` กลับเป็นบรรทัดของไฟล์ระบบเดิมที่ `docs/behaviors.csv` ใช้ (โค้ดที่เพิ่มใหม่ใน `frontend/` ไม่มีใน behaviors.csv จึงไม่ถูกนับ) |
| `tools/explore.mjs` | เปิดระบบใหม่และอู่ของตัวเอง (เดิมเปิดไฟล์ระบบเดิม) |
| `tools/split-legacy.mjs --check`, `frontend/CHANGES.md` | ยังทำงานและยังอยู่ใน CI แต่เป็น**บันทึก**ว่า `frontend/` ต่างจากระบบเดิมตรงไหน ไม่ใช่ตัวตัดสินพฤติกรรม |
| ยังใช้ไฟล์ระบบเดิม | `tools/make-fixture.mjs` (`npm run fixture`: ข้อมูลตั้งต้นใน `tests/fixtures/` สร้างจากระบบเดิม ระบบใหม่ไม่สร้างข้อมูลทดลองเอง ตามข้อตัดสิน A1 จึงใช้ไฟล์ที่ commit ไว้ต่อ), `tools/inventory.mjs` (รายการฟังก์ชันของระบบเดิมและส่วน runtime), `tools/vendor-fonts.mjs`, `tools/serve.mjs` (ใช้โดยสองตัวแรก) |

ชื่อ `legacyApp`, `LEGACY_ORIGIN`, `LEGACY_PORT`, `legacy-app.mjs` ยังเป็นชื่อเดิม (`legacy-golden.ts` ลบแล้ว 2026-12-08) (สถานการณ์หลายไฟล์ import อยู่ และ agent อื่นกำลังแก้สถานการณ์พร้อมกัน) เปลี่ยนชื่อได้ภายหลังในรอบเดียว

## 2. ภาพรวมของเฉลยตอนนี้

- เฉลยทุกไฟล์ใน `tests/golden/` ยังเป็นชุดที่บันทึกจากระบบเดิม (178 โฟลเดอร์: 473 json, 299 png, 21 txt)
- สถานการณ์ที่รันอยู่ 296 ไฟล์ แบ่งเป็น
  - **56 ไฟล์มีโฟลเดอร์เฉลยของตัวเอง** (137 json, 79 png, 5 txt) ใช้กรรมการ `golden` ตรง ๆ → บันทึกใหม่จากระบบใหม่ได้ด้วย `test:record` และ workflow ภาพ
  - **110 ไฟล์อ่านเฉลยของสถานการณ์ที่ถูกแทน** ผ่าน `tests/support/legacy-golden.ts` (`legacyGolden`, `legacySteps`, `sameScreen`, `legacyStateChange`) และ `cost-blind.ts`
    เทียบด้วย `expect` ธรรมดา ไม่ใช่ snapshot → `test:record` **ไม่เขียนเฉลยให้** โฟลเดอร์ที่ถูกอ่านมี 108 โฟลเดอร์ (336 json, 220 png, 16 txt รวมกับ 14 โฟลเดอร์ในข้อ ข)
  - ที่เหลือตรวจด้วยเงื่อนไขที่เขียนไว้ในสถานการณ์เอง ไม่มีเฉลย
- ผลคือ: เฉลยที่ "บันทึกจากระบบใหม่ได้ทันที" มีแค่ 56 โฟลเดอร์ ส่วนอีก 108 โฟลเดอร์จะยังเป็นเฉลยจากระบบเดิมจนกว่าสถานการณ์ที่มาแทนจะถูกเปลี่ยนให้มีเฉลยของตัวเอง (ข้อ 5 ขั้น ข)

## 3. รายการ (จาก `node tools/referee-switch.mjs`)

รายการเต็มอยู่ท้ายเอกสาร (ภาคผนวก): (ก) ไฟล์สถานการณ์ 173 ไฟล์ที่ไม่รันแล้ว, (ข) โฟลเดอร์เฉลย 14 โฟลเดอร์ที่ไม่มีสถานการณ์ไหนใช้,
โฟลเดอร์ 108 โฟลเดอร์ที่ยังถูกอ่าน และสถานการณ์ 56 ไฟล์ที่มีเฉลยของตัวเอง **ในงานนี้ไม่ได้ลบไฟล์สถานการณ์หรือเฉลยใด ๆ**

- (ก) ลบไฟล์สถานการณ์ได้เมื่อ: ไม่มีสถานการณ์ที่รันอยู่ `import` อะไรจากมัน (ตอนนี้ไม่มี) และโฟลเดอร์เฉลยของมันไม่ถูกอ่านแล้ว
  พร้อมเอาแถวออกจาก `tests/intentional-changes.json` (`playwright.config.ts` ล้มถ้าแถวชี้ไฟล์ที่ไม่มี) และจาก `docs/SCENARIOS.md`
- (ข) 14 โฟลเดอร์ลบได้เลยเมื่อเจ้าของโปรเจกต์อนุมัติ (กติกา 3 ห้ามลบเฉลยเอง): ไม่มีไฟล์ไหนอ่าน
  12 โฟลเดอร์เป็นของสถานการณ์ที่ถูกแทนด้วย S440/S100/S104 ซึ่งตรวจด้วยเงื่อนไขของตัวเอง · S91 ถูกอ่านโดย S113 เท่านั้น ซึ่ง S113 ก็ไม่รันแล้ว

## 4. สิ่งที่ "ผ่อน" ไว้ใน tests/support และต้องทำอะไรเมื่อบันทึกเฉลยใหม่

ทั้งหมดนี้มีไว้เพราะเฉลยมาจากระบบเดิมซึ่งไม่มีสิ่งที่ระบบใหม่เพิ่ม เมื่อเฉลยมาจากระบบใหม่แล้วไม่ควรเหลือ
**ข้อจำกัดสำคัญ:** ข้อ 4.1 และ 4.2 ถูกใช้โดยสถานการณ์ 110 ไฟล์ที่ยังเทียบกับเฉลยของระบบเดิม (ข้อ 2) ด้วย: ใน 108 โฟลเดอร์นั้น `flow.json` 30 ไฟล์มีชื่อ
"07 สต๊อกอะไหล่", 2 ไฟล์มี "6 · อื่น ๆ", 19 ไฟล์เปิดเมนู 10 จึงลบทิ้งทั้งหมดได้หลังขั้น ข ของข้อ 5 เท่านั้น ระหว่างนั้นทำตาม "ช่วงเปลี่ยนผ่าน" ของแต่ละข้อ

### 4.1 ชื่อที่เปลี่ยนและแท็บที่เพิ่ม (`RENAMED`, `ADDED_TABS` ใน `signature()`)

- ที่อยู่: `tests/support/approved-renames.mjs` บรรทัด 1–13 (ตาราง) และ 18–35 (`uiName`, `renamedOnTarget`) ·
  `tests/support/legacy-app.mjs` บรรทัด 7 (import), 137–138 (คำอธิบาย), 139 (รับค่าเข้าในหน้า), 157–159 (แปลงชื่อใหม่กลับเป็นชื่อในเฉลย และตัดแท็บที่เพิ่ม), 180 (ส่งตาราง)
- เมื่อเฉลยมาจากระบบใหม่: ลบบรรทัด 157–159 (เหลือ `.map(el => text(…))` บรรทัด 156 แล้วปิดวงเล็บ) เปลี่ยนบรรทัด 139 เป็น `page.evaluate(() => {` บรรทัด 180 เป็น `});` ลบบรรทัด 7 และ 137–138
  แล้วลบ `RENAMED`, `ADDED_TABS`, `uiName`, `renamedOnTarget` ใน approved-renames.mjs
- ก่อนลบ `uiName`: แทนการเรียก 21 จุดใน 20 สถานการณ์ด้วยชื่อที่หน้าจอแสดงจริง (`uiName('สต๊อกอะไหล่')` → `'รายการสินค้าคงคลัง'`, `uiName(/^07 สต๊อกอะไหล่/)` → `/^07 รายการสินค้าคงคลัง/`):
  S34 S51 S64 S67 S85 S280 S302 S304 S306 S321 S323 S345 S346 S348 S407 S461 S462 S486 S494 (2 จุด) S495
- ช่วงเปลี่ยนผ่าน (ถ้าบันทึก 56 โฟลเดอร์ก่อนขั้น ข): ให้ `signature()` คืนชื่อจริง แล้วย้ายการแปลงชื่อไปไว้ที่ฝั่งอ่านเฉลยของระบบเดิมใน `tests/support/legacy-golden.ts`
  (`legacySteps`: แปลงข้อความ `flow.json` ที่อ่านมา ชื่อเดิม → ชื่อใหม่ แบบเดียวกับ `numbers`/`swap` ที่บรรทัด 23 และเติมแท็บที่เพิ่ม) เพื่อให้การผ่อนเหลือเฉพาะจุดที่ยังอ่านเฉลยของระบบเดิม
- ผลที่วัดได้กับ 56 โฟลเดอร์ (ดูข้อ 5): `flow.json` 21 ไฟล์เปลี่ยน: 140 บรรทัด `"07 สต๊อกอะไหล่ 0 ›"` → `"07 รายการสินค้าคงคลัง 0 ›"` และ 5 ขั้นที่หน้าเป็น `"10 ตั้งค่าองค์กร"` ได้แท็บ `"ตั้งค่าองค์กร"` เพิ่ม

### 4.2 ข้อมูลที่ไม่เทียบ (`UNCOMPARED_DB_KEYS = ['dgAudit']` ใน `state-diff.mjs`)

- ที่อยู่: `tests/support/state-diff.mjs` บรรทัด 1 (import) และ 113–115 (ลบ `DB.dgAudit` ก่อนเทียบ ใน `hideSecrets`) · `tests/support/approved-renames.mjs` บรรทัด 14–16
- เมื่อเฉลยมาจากระบบใหม่: ลบทั้งสามที่ กรรมการข้อมูลจะเทียบ `DB.dgAudit` ด้วย
- ผลที่วัดได้กับ 56 โฟลเดอร์: `*-state.json` 8 ไฟล์ได้ `DB.dgAudit` เพิ่ม (การพิมพ์ 6 ไฟล์: S270 print-tax-invoice, S271 print-gr, S274 print-on-phone, S280 print-claim, S324 print-quote, S73 print-warning;
  การลบ 2 ไฟล์: S72 delete-late-record, S73 delete-warning) ค่าที่บันทึกมีเวลา (นาฬิกาของ test ล็อกไว้) และชื่อผู้ใช้ ไม่มีรหัสสุ่ม
- ช่วงเปลี่ยนผ่าน: `legacyGolden.stateChange` / `counts` / `cost-blind.ts` เทียบกับ `*-state.json` ของระบบเดิมซึ่งไม่มี `dgAudit`
  ให้การตัด `dgAudit` ย้ายไปอยู่ใน `legacy-golden.ts` (ตัดออกจากผลของ `stateDiff` ก่อนเทียบ) แทนที่จะอยู่ใน `hideSecrets` ที่ทุกสถานการณ์ใช้

### 4.3 การรอหลัง HQ เข้าระบบ (`login()` ใน `legacy-app.mjs`)

- ที่อยู่: `tests/support/legacy-app.mjs` บรรทัด 72–80 · ในงานนี้เอาเงื่อนไข `TARGET === 'new'` ออกแล้ว (บรรทัด 77) เพราะมีเป้าหมายเดียว
- **ข้อนี้ไม่ได้ผ่อนการเทียบ และการบันทึกเฉลยใหม่ไม่ทำให้ลบได้เอง:** หลัง HQ เข้าระบบ โปรแกรมคัดลอกทะเบียนของ HQ ไปสาขาด้วยตัวตั้งเวลา (ตรวจทุก 4 วินาที `frontend/js/94-dg-ux.js`)
  เขียน `DB.dgHqStock` และ `FR.hqLive` ถ้าไม่รอ สองค่านี้จะโผล่ในขั้นไหนของสถานการณ์ก็ได้ตามจังหวะเครื่อง เฉลยที่บันทึกจากระบบใหม่โดยไม่รอจะไม่นิ่ง
- จะลบบรรทัด 72–80 ได้เมื่อโปรแกรมทำการคัดลอกครั้งแรกให้เสร็จเป็นส่วนหนึ่งของการเข้าระบบ (แก้ที่ `frontend/` ไม่ใช่ที่ test) แล้วพิสูจน์ด้วยการรัน S102 S279 S580 S549 ซ้ำอย่างน้อย 5 รอบโดยไม่มีบรรทัดเหล่านี้

### 4.4 ที่พบเพิ่ม (ไม่อยู่ในสามข้อที่ถาม)

| ที่ | คืออะไร | เมื่อเฉลยมาจากระบบใหม่ |
|---|---|---|
| `tests/support/screenshot-new-items.css` (ทั้งไฟล์ 3 กฎ) + `legacy-app.mjs` บรรทัด 9–11, 183–187 + `test.ts` บรรทัด 174–176 (`stylePath`) | ซ่อนของที่ระบบใหม่เพิ่ม (แท็บ "บัญชีแยกประเภท" "ยอดยกมา" ของเมนู 08, ช่องค้นหาคลังความรู้ `#pxLearnQ`) ออกจาก**ทุกภาพ** | ลบไฟล์และ `stylePath` แล้วบันทึกภาพใหม่ด้วย workflow (ภาพที่เห็นเมนู 08 หรือคลังความรู้จะเปลี่ยน จำนวนดูจากขั้น gather ของ workflow) · `sameScreen` ยังต้องซ่อนของเหล่านี้จนกว่าจะจบขั้น ข |
| `tests/support/legacy-golden.ts` ทั้งไฟล์ (`mask`, `hide`, `numbers`, `more`, `skip`) ใช้ใน 110 สถานการณ์ (58 ไฟล์ใช้ `mask`/`hide`) | ส่วนที่ตั้งใจเปลี่ยนถูกปิดทับ/ข้าม แล้วตรวจด้วยเงื่อนไขในสถานการณ์ | หายไปเองเมื่อสถานการณ์นั้นมีเฉลยของตัวเอง (ขั้น ข) · **ลบไฟล์แล้ว 2026-12-08** |
| `tests/support/browser.mjs` บรรทัด 11–19 (`UI_BLOCKS`, `TEST_COPY_HIDDEN`), 35–55 (ใส่บล็อกหน้าจอและซ่อนแถบสำเนาทดสอบในไฟล์ระบบเดิม), `restoreDataset` | ใช้เฉพาะเมื่อเปิดไฟล์ระบบเดิม ตอนนี้เหลือ `tools/make-fixture.mjs` กับ `tools/inventory.mjs` | ไม่กระทบ test · ลบได้ถ้าเลิกสร้าง fixture จากระบบเดิม |
| `test.skip(process.env.TARGET !== 'new', …)` ใน S484–S491 S493 S524–S528 และเงื่อนไข `TARGET` ใน S532 บรรทัด 35 | เคยข้ามเมื่อรันกับระบบเดิม ตอนนี้ไม่มีผล (`TARGET` เป็น `new` เสมอ) | ลบบรรทัดได้ (ไม่ได้แก้ในงานนี้เพราะ agent อื่นแก้สถานการณ์อยู่) · **ลบแล้ว 2026-12-08** (S486 S487 S489 S493 S524–S528; S484 S485 S488 S490 S491 ลบทั้งไฟล์) |

## 5. ขั้นตอนบันทึกเฉลยใหม่ทั้งชุด (ทำท้ายสุด โดยผู้ประสานงาน)

เงื่อนไขก่อนเริ่ม: งานแก้บั๊กทุก branch รวมเข้าแล้ว · CI ของ commit นั้นเขียวทุก job กับเฉลยชุดปัจจุบัน (ถ้ามีสถานการณ์ล้ม ต้องรู้ว่าล้มเพราะการเปลี่ยนที่อนุมัติข้อไหน
ก่อนบันทึก ไม่เช่นนั้นบั๊กจะถูกบันทึกเป็นเฉลย) · ข้อตัดสินที่อนุญาตให้บันทึกจดใน NOTES.md แล้ว (กติกา 3) · ไม่มีใครรัน Playwright ชุดอื่นใน checkout เดียวกัน

### ขั้น ก: 56 โฟลเดอร์ที่มีเฉลยของตัวเอง

```bash
export CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome   # เฉพาะเครื่องที่ Chromium ไม่ใช่ของ CI
# 1. เอาสิ่งที่ผ่อนออกตามข้อ 4.1 และ 4.2 (รวม "ช่วงเปลี่ยนผ่าน" ถ้ายังไม่ทำขั้น ข) แล้ว commit แยก
# 2. บันทึก flow/state/ข้อความ จากระบบใหม่ (ไม่แตะภาพ)
SKIP_SCREENS=1 npm run test:record -- tests/scenarios --output=<โฟลเดอร์ของตัวเอง>
git status --short tests/golden        # ต้องมีแต่ " M …json" ใน 56 โฟลเดอร์ ไม่มี "??" ไม่มี .png และไม่มีโฟลเดอร์ของสถานการณ์ที่ถูกแทน
git diff --stat tests/golden | tail -1
# 3. พิสูจน์ว่าบันทึกซ้ำได้ผลเดิม: จดลายนิ้วมือ บันทึกอีกรอบ แล้วเทียบ
git diff tests/golden | sha256sum
NO_BUILD=1 SKIP_SCREENS=1 npm run test:record -- tests/scenarios --output=<โฟลเดอร์ของตัวเอง>
git diff tests/golden | sha256sum      # ต้องเท่ากับครั้งแรก
# 4. รันปกติทั้งชุด (ไม่บันทึก) ต้องผ่าน
NO_BUILD=1 SKIP_SCREENS=1 npm test -- --output=<โฟลเดอร์ของตัวเอง>
npm run typecheck && node tools/split-legacy.mjs --check
# 5. อ่าน diff ทุกไฟล์ (ขนาดที่คาดอยู่ข้างล่าง) commit แล้ว push
```

6. บน GitHub: Actions → "Record screenshot goldens (P4)" → Run workflow บน branch นั้น ช่อง `files` เว้นว่าง (ทั้งชุด) หรือใส่เฉพาะไฟล์
   workflow จะล้มและไม่เก็บอะไรถ้ามีอย่างอื่นนอกจาก `.png` เปลี่ยน (แปลว่า flow/state ยังไม่ตรง ต้องกลับไปขั้น 2) ถ้าผ่านครบ 2 รอบ มัน commit ภาพเอง
7. CI ของ commit ภาพต้องเขียวทุก job รวม selfcheck (กรรมการภาพพิสูจน์ได้ที่นี่ที่เดียว)
8. ขีดรายการใน LAUNCH-CHECKLIST.md จดใน NOTES.md ว่าบันทึกเมื่อไร จาก commit ไหน

**ขนาดของ diff ที่คาด (ขั้น ก)** วัดจริงเมื่อ 2026-12-07 บน commit 3d19b22 + งานนี้: ปิด 4.1 (ใน `signature()`) และ 4.2 ชั่วคราว แล้วบันทึก 56 สถานการณ์ลงโฟลเดอร์สำรองนอก repo
(`tests/golden/` ไม่ถูกแตะ) ด้วย `SKIP_SCREENS=1` ผ่าน 56/56:

- **29 ไฟล์ใน 27 โฟลเดอร์เปลี่ยน จาก 142 ไฟล์ json/txt**: `flow.json` 21 ไฟล์ + `*-state.json` 8 ไฟล์ รวม 251 บรรทัดต่อฝั่ง ทั้งหมดมาจากข้อ 4.1 และ 4.2 เท่านั้น (รายละเอียดในข้อ 4)
- อีก 113 ไฟล์ระบบใหม่ให้ผลตรงกับเฉลยปัจจุบันทุกไบต์ → ถ้า**ไม่**เอาสิ่งที่ผ่อนออก การบันทึกขั้น ก ต้องได้ diff ว่าง (ใช้เป็นการตรวจก่อนเริ่มได้: รันขั้น 2 ก่อนขั้น 1 ต้องไม่มีไฟล์เปลี่ยน)
- ถ้า diff จริงมีไฟล์อื่นนอกจากนี้ แปลว่าการแก้บั๊กที่รวมเข้ามาเปลี่ยนพฤติกรรม: ต้องจับคู่กับข้อตัดสินใน NOTES.md ทีละไฟล์ก่อน commit
- ภาพ: 79 ภาพของ 56 โฟลเดอร์ **ไม่ได้วัด** (เครื่องนี้เทียบภาพไม่ได้) ถ้าคง `screenshot-new-items.css` ไว้และ CI เขียวอยู่ก่อนแล้ว ควรเป็น 0 ภาพ
  ถ้าเอาไฟล์นั้นออก (ข้อ 4.4) ภาพที่เห็นแท็บของเมนู 08 หรือคลังความรู้จะเปลี่ยน · การเปลี่ยนชื่อเมนู 07 อยู่ในภาพปัจจุบันแล้ว (ภาพบันทึกจากระบบเดิมที่ใส่บล็อกหน้าจอ) หรือไม่ ให้ดูจากผลของ workflow

### ขั้น ข: 110 สถานการณ์ที่ยังเทียบกับเฉลยของระบบเดิม (108 โฟลเดอร์)

`test:record` ทำแทนไม่ได้ เพราะสถานการณ์เหล่านี้ไม่ได้ใช้ snapshot ต้องแก้ทีละสถานการณ์ (งานของเจ้าของสถานการณ์ ไม่ใช่งานบันทึกอย่างเดียว):

1. ในสถานการณ์ที่มาแทน เปลี่ยน `legacyGolden('<สถานการณ์เดิม>', …)` เป็นกรรมการ `golden` ของ fixture (`step` / `screen` / `stateChange` / `counts` ชื่อเดียวกัน)
   เอา `mask` `hide` `numbers` `more` `skip()` `done()` ออก เงื่อนไข `expect` ที่ตรวจส่วนที่เปลี่ยนคงไว้ได้
2. `npm run test:record -- tests/scenarios/<ไฟล์ที่มาแทน>` → ได้โฟลเดอร์เฉลยใหม่ชื่อเดียวกับไฟล์ (json เป็นไฟล์ใหม่ `??`) แล้วบันทึกภาพด้วย workflow (ใส่ชื่อไฟล์ในช่อง `files`)
3. เมื่อโฟลเดอร์ของสถานการณ์เดิมไม่มีใครอ่านแล้ว (`node tools/referee-switch.mjs` จะย้ายมันไปอยู่รายการ ข): ขออนุมัติลบโฟลเดอร์นั้น ไฟล์สถานการณ์เดิม แถวใน `tests/intentional-changes.json` และหัวข้อใน `docs/SCENARIOS.md` · **ทำแล้ว 2026-12-08** (แถวย้ายไปเป็น "retired" ไม่ได้ลบ)
4. เมื่อไม่มีสถานการณ์ไหนใช้ `legacy-golden.ts` แล้ว: ลบไฟล์นั้น, `cost-blind.ts` ส่วนที่อ่านเฉลยเดิม, สิ่งที่ผ่อนในข้อ 4.1 4.2 4.4 ที่ย้ายมาไว้ช่วงเปลี่ยนผ่าน และ `tests/intentional-changes.json` (พร้อมโค้ดที่อ่านมันใน `playwright.config.ts`) · **ทำแล้ว 2026-12-08** (`cost-blind.ts` ไม่อ่านเฉลยเดิมตั้งแต่ขั้น ข, 4.1 4.2 เอาออกในขั้น ก; `tests/intentional-changes.json` คงไว้เป็นบันทึก โค้ดใน `playwright.config.ts` ตรวจแค่แถว "added")

ขนาดที่คาด (ขั้น ข): โฟลเดอร์เฉลยใหม่สูงสุด 110 โฟลเดอร์ โฟลเดอร์เดิมที่ลบได้ 108 + 14 = 122 โฟลเดอร์ (336 json, 220 png, 16 txt) ไฟล์สถานการณ์ที่ลบได้ 173 ไฟล์
ทำเป็นชุดย่อยได้ (เช่น ทีละหมวด) แต่ละชุดจบด้วย CI เขียว

## 6. คำถามที่ยังเปิด

1. **workflow บันทึกภาพรับไฟล์ `.png` ใหม่แล้ว** (เดิมรับเฉพาะภาพที่มีอยู่และเปลี่ยน): จำเป็นเพราะภาพของสถานการณ์ใหม่บันทึกได้ที่ CI ที่เดียว และไม่มีระบบเดิมให้บันทึกในเครื่องก่อนแล้ว
   ยังรับเฉพาะ `tests/golden/**/*.png` และยังต้องผ่าน 2 รอบก่อน commit · ถ้าไม่ต้องการ ให้เปลี่ยน `( M|\?\?)` กลับเป็น ` M` สามที่ใน `.github/workflows/record-screenshots.yml`
2. **ขั้น ข จะทำหรือไม่ และเมื่อไร**: ถ้าไม่ทำ เฉลย 108 โฟลเดอร์ยังเป็นของระบบเดิมต่อไป (ตรวจได้ตามปกติ แต่ขัดกับ "เฉลยมาจากระบบใหม่" และสิ่งที่ผ่อนในข้อ 4 ลบไม่หมด)
3. **`docs/behaviors.csv` และกติกา 6** · **วัดใหม่และเพิ่มโค้ดของระบบใหม่แล้ว 2026-12-09** (งานข้อ 4 ที่เจ้าของโปรเจกต์สั่ง 2026-12-09, NOTES.md)
   - **วัดจากชุดปัจจุบัน**: `SKIP_SCREENS=1 COVERAGE=1 npx playwright test` ทั้ง 320 ไฟล์ (323 test) บนระบบใหม่ แล้ว `npm run inventory`
     (S525 S568 S570 S620 S625 เกินเวลาตอนเครื่องมีงานอื่นรันอยู่ รันซ้ำแล้วผ่าน 4 ไฟล์ · S625 เกินเวลาทั้งสองรอบที่จุดเลือกลูกค้าขณะป๊อปอัพ `#mAsk` เปิดอยู่ coverage ของ S625 จึงไม่ครบ)
   - **รูปแบบ**: แถวของระบบเดิม (F / H / L) เหมือนเดิมทุกคอลัมน์ ยกเว้น tested_by และ unreachable · โค้ดที่ระบบใหม่เพิ่มเป็นแถว **NF / NH / NL** ต่อท้าย
     (`tools/frontend-inventory.mjs`: ทุกฟังก์ชันที่มีชื่อ ตัวรับเหตุการณ์ และ on…= ในไฟล์ `56-…` ถึง `94-…` บวกฟังก์ชัน/ตัวรับในไฟล์ที่แยกจากระบบเดิมซึ่งระบบเดิมไม่มี)
     คอลัมน์ใหม่ `frontend` = `<ไฟล์>:<บรรทัด>` ใน `frontend/` · เลข id ของแถว N… เลื่อนเมื่อโค้ดเปลี่ยน ให้อ้างด้วย `frontend` + ชื่อ
     · coverage บันทึกตำแหน่งที่ฟังก์ชันของทุกไฟล์ใน `frontend/js` เริ่ม (`executedFrontendOffsets`) แถว N… ได้ tested_by จากตำแหน่งนั้น และ `which-ran` รับชื่อของระบบใหม่ (`js/62-assets.js#assetSell`)
     · ไม่นับ `server/` (ตรวจด้วย `npm run test:unit` / `test:db`) และ `js/00-server-storage.js` (สร้างจาก `server/client/`)
     · แก้การแปลงบรรทัดกลับเป็นของระบบเดิม: ฟังก์ชันที่บรรทัดแรกถูกแก้ (เช่น `esc` ที่แก้ XSS) ไม่เคยถูกนับ ตอนนี้แปลงด้วยชื่อ
     · `tools/unreachable.json` มีหัวข้อ `_new` สำหรับโค้ดของระบบใหม่ (`<ไฟล์>#<ชื่อ>` หรือ `<ไฟล์>:<จาก>-<ถึง>`)
     · รายการเต็มของแถวที่ยังไม่มี test แยกตามส่วน: **[UNTESTED.md](UNTESTED.md)** (สร้างอัตโนมัติ)
   - **ตัวเลข** (ก่อน = รอบ 2026-12-02 ซึ่งรันชุดเดิมกับระบบเดิม)

     | | แถว | มี test ก่อน → ตอนนี้ | กดจากหน้าจอไม่ถึง ก่อน → ตอนนี้ | **ยังไม่มี test** |
     |---|---|---|---|---|
     | ระบบเดิม F / H / L | 916 / 639 / 522 = 2,077 | 1,920 → 1,766 | 157 → 187 | **124** (36 / 58 / 30) |
     | ระบบใหม่ NF / NH+NL | 1,575 / 224 = 1,799 | – → 1,543 (86%) | – → 16 | **240** (184 / 56) |

     แถวของระบบเดิม 156 แถวเสีย test ทั้งหมดไปกับสถานการณ์ที่ลบหรือสถานการณ์ที่ใช้ได้เฉพาะระบบเดิม (S367 S420–S424 ใช้ฟอร์มขายแบบเก่า, S91 S92 S55 S120 S63 S65 S366 …):
     32 แถวตรวจแล้วว่าระบบใหม่แทนทั้งตัว (ข้างล่าง) อีก 124 แถวคือที่ยังไม่มี test ของระบบเดิมทั้งหมด
   - **เพิ่มใน `tools/unreachable.json` (ตรวจในระบบใหม่ที่ทำงานจริง Biz ProX Franchise ด้วย `tools/explore.mjs`: ชื่อนั้นชี้ไปที่โค้ดของระบบใหม่ที่ไม่เรียกตัวเดิม และ 323 test ไม่เคยเรียกตัวเดิม)**:
     ฟังก์ชันเงินเดือนเดิม `payrollMonthly ssoOf ssoSummaryOf ssoSummary payrollRun renderPayroll printPayroll payrollRows` (แทนด้วย 60-payroll.js) ·
     สินทรัพย์ `assetDep saveAsset renderAssets renderBuyAssets` (62-assets.js) · `trialBalance` (75-trial-ledger.js) · `payExp` (58-payment-voucher.js) ·
     ProX ออนไลน์ `renderPxBookNet pxNetBill pxNetPay dcRequest` (64-prox-online.js) · `extendLic` และปุ่ม "+1 ปี" บรรทัด 6526 (65-licence.js ซ่อนปุ่ม แทนด้วยฟังก์ชันว่าง เหมือน 6527 ที่มีอยู่) ·
     ตัวเก็บข้อมูล IndexedDB บรรทัด 7676–7687 (STORAGE_MODE = host) · ตัวรับ `#payMonth` บรรทัด 16517 (60 ตั้งใหม่ทับ) ·
     `_new`: ตัวครอบ `trialBalance` 8 ตัวใน 57 59 60 62 69 70 72 74 (75 ไม่เรียกตัวก่อนหน้า), `ssoSummary`/`owed`/`taxOwed` ของ 60 (เรียกจากงบทดลองเดิมเท่านั้น), `extendLic` ของ 65
   - **ช่องว่างที่เหลือ แยกตามหมวด** (รายละเอียดแต่ละแถว: UNTESTED.md)

     | หมวด | แถว | ข้อสรุป |
     |---|---|---|
     | ฟอร์มใบเสร็จ / ใบแจ้งหนี้ / หน้าต่างรับชำระแบบเก่า (`#mReceiptEdit` `#mInvoiceEdit` แถบเครื่องมือ 17.js, `saveReceipt` `saveInvoiceDoc` `printReceipt` …) | 72 | **น่าจะเป็นโค้ดที่ไม่ใช้แล้ว ยังไม่ได้เพิ่ม**: ระบบใหม่ล็อกระบบขายแบบใหม่เปิดไว้ (CHANGES 145–146) เปิดใบเสร็จเดิมแล้วได้หน้าต่างการขาย (`#mSale`) และหน้า 04 / หน้าแรก / 03 / 07 ไม่มีปุ่มที่เปิดฟอร์มเก่าให้เห็น แต่ `newReceipt()` ยังเปิด `#mReceiptEdit` และปุ่มที่เรียกมันยังอยู่ในหน้า (ซ่อน) ต้องตรวจทุกทางเปิด (แผ่น `rMore`, 15.js รับชำระจากใบตัดสต็อกเมื่อระบบขายใหม่ไม่พร้อม) ก่อนเพิ่มทั้งหมวด |
     | ปิดใบวางบิล (`settleBilling`, ปุ่ม "ปิดใบวางบิล", ช่องเปิดใบวางบิล) | 3 | กดได้ (ใบวางบิลที่ชำระครบ) **ต้องมีสถานการณ์** (เดิม S423) |
     | คลังกลาง HQ ตารางเดิม (`frHqStockEdit/Del/Seed/Add` ช่องจำนวน ขั้นต่ำ ขั้นสูง ✕ นำเข้าจากทะเบียนสาขา + เพิ่มสินค้า) | 10 | ตาราง `frRenderHqStock` ยังวาดอยู่ (59, 94 ครอบ) **ต้องมีสถานการณ์ Franchise** (เดิม S91 S92) |
     | หน้าต่างบิลจากหน้าแรก (`#mBill`: ตรวจสอบเอกสาร บันทึกรับชำระ บันทึกชำระเงินผู้ขาย) และปุ่ม "ชำระเงิน" ของรายงานเจ้าหนี้ | 7 | กดได้ **ต้องมีสถานการณ์** (เดิม S366) |
     | ปุ่มบนหัวหน้าเดิม: พิมพ์แบบฟอร์มเปล่า (6 ปุ่ม) ปุ่มรีเฟรชทะเบียน (8 ปุ่ม) "ดูทั้งหมด" | 15 | **น่าจะถูกแทน**: บล็อก 90/93 ย้ายคำสั่งเหล่านี้ไปเป็นแท็บย่อย (`openForms('quote')`, `openForms('intake')`) ไม่เห็นในหน้า 03 04 07 หน้าแรก ต้องตรวจทีละหน้า แล้วเพิ่มใน unreachable.json หรือเขียนสถานการณ์ |
     | ชั้นคลาวด์จำลอง / วันใช้งานเดิม (`dgbDaysLeft` `dgbLicActive` ทำงานเฉพาะเมื่อไม่มีวันใช้งานจาก server, `dgbSimExpire` ถูกแทนด้วยฟังก์ชันว่าง, `dgbDemoOwner`, ปุ่มเข้าดูในนามเจ้าของ) | 6 | **โค้ดที่ไม่ใช้แล้ว / ตรวจทางอ้อม** (65-licence.js, CHANGES 8) ตรวจว่าแผงที่มีปุ่ม "เดโม: จำลองครบ 15 วัน" ไม่แสดง แล้วเพิ่ม |
     | ระบบเดิมจุดเดี่ยว: หน้า 2 ของรายงานภาษีซื้อ (`taxBuyGoPage`), เปิดเอกสารจาก "ดูทั้งหมด" (`dlOpenDoc`), รายงาน 11.5 (เลือกปี / ใช้ตัวกรอง), ปุ่มค้นหาหัวทะเบียน (39.js, 42.js), นำเข้าไฟล์ (12212), ช่องลูกค้าใบเสนอราคา (10332), ป๊อปอัพถาม 15.js, `cN` | 11 | ส่วนใหญ่กดได้ **ต้องมีสถานการณ์** (`cN` อยู่ในช่องเปิดเอกสารที่ซ่อนตาม `_lines` 10641 = น่าจะไม่ใช้แล้ว) |
     | ระบบใหม่ 67-live.js: ตารางของหน้าต่าง/หน้าที่ต้องรู้ว่าเครื่องอื่นบันทึกเอกสารเดียวกัน (`DOCS.<หน้าต่าง>.keys/reopen`, `STOCK.*`, `REDRAW.*`, `PANE.*`) | 74 | **ตรวจทางอ้อม**: กลไกเดียวกันมีสถานการณ์แล้ว (S499 ฯลฯ ผ่านบางหน้าต่าง) แต่ละแถวเป็นข้อมูลของหน้าต่างหนึ่ง จะเพิ่มสถานการณ์เฉพาะหน้าต่างที่บันทึกเงิน (ค่าใช้จ่าย สินทรัพย์ เงินลงทุน ใบวางบิล) ก็ได้ |
     | ระบบใหม่ บล็อกหน้าจอของทีม 90–94 (HISTORY เปิดเอกสารจากประวัติ 17 ชนิด, PXCAT คลังกลาง ProX 13, รอบ 11 คำแนะนำลูกค้า/ทะเบียนรถ 20, เมนูตรวจสอบ/ถังขยะ/พิมพ์ 17, CUST ช่องเบอร์โทร 9, GRID แป้นพิมพ์/วาง/หน้า 11, PAPER 9, SUBTABS 13 …) | 137 | กดได้ **ต้องมีสถานการณ์** (บล็อกเพิ่ม 2026-12-01 ถึง 12-06 สถานการณ์ S6xx ครอบเฉพาะทางหลัก) |
     | ระบบใหม่ ไฟล์ 56–81: ปุ่ม "ไม่" ของการ์ดยืนยัน (`onNo` / `onYes` ใน 59 60 69 70 72), ตัวช่วยเล็ก (56 `same`/`pick`, 57 `S.adjDel` `VOIDREQ` ช่องในหน้าต่างใบลดหนี้, 63 `nameOf`, 64 `noSale` `pay.close`, 65 `get` และตัวรับ error, 68 `payerAddr`, 71 `dflt`), ปุ่มออกจากระบบของการ์ดตั้งรหัสใหม่ (81) | 23 | กดได้ **ต้องมีสถานการณ์** (ส่วนใหญ่เป็นทางยกเลิก ทำเพิ่มในสถานการณ์เดิมได้) · `dgbSimExpire` ของ 65 ตามหมวดคลาวด์จำลอง |
     | ระบบใหม่ ส่วนที่เพิ่มในไฟล์ที่แยกจากระบบเดิม (03: โหลดรูป / ไฟล์ 1575 1577, `#rVat` ของฟอร์มใบเสร็จเก่า, `#curUser` ที่ซ่อน; 04: เลือกสาขาในหน้าแรก HQ; 06: ปุ่มสลับบัญชี) | 6 | `#rVat` ตามหมวดฟอร์มเก่า, `#curUser` และสลับบัญชี น่าจะไม่ใช้แล้ว (`_lines` 13860, CHANGES 8) ที่เหลือ **ต้องมีสถานการณ์** |

     คอลัมน์ saves ของแถว N… อ่านจากชื่อฟังก์ชันที่เรียก (กว้างกว่าของระบบเดิม เพราะตัวช่วยทั่วไปหลายตัวนับว่าบันทึก) BEHAVIORS.md จึงนับแยก ไม่รวมกับตัวเลข "ยังต้องมีสถานการณ์" ของระบบเดิม
4. **fixture** (`tests/fixtures/*.json`) สร้างจากระบบเดิม (`npm run fixture`) และยังใช้ต่อ: ถ้าวันหนึ่งต้องสร้างใหม่ ต้องตัดสินว่าสร้างจากอะไร
5. `docs/SCENARIOS.md` แก้เฉพาะหัวเอกสาร คำอธิบายรายสถานการณ์ยังเขียนว่า "เทียบกับเฉลยของ Sxx" ตามที่เป็นจริงตอนนี้ จะเขียนใหม่เมื่อจบขั้น ข

## ภาคผนวก: รายการจาก `node tools/referee-switch.mjs` (2026-12-07)

> บันทึกของก่อนลบ: ไฟล์และโฟลเดอร์ในรายการ (ก) และ (ข) ลบแล้ว 2026-12-08 (สถานะต้นเอกสาร) ตัวเครื่องมือตอนนี้รายงานแค่จำนวนและสิ่งที่ผิดที่

<!-- node tools/referee-switch.mjs -->
| | จำนวน |
|---|---|
| ไฟล์สถานการณ์ทั้งหมด (tests/scenarios) | 469 |
| รันกับระบบใหม่ | 296 |
| · มีโฟลเดอร์เฉลยของตัวเอง (บันทึกใหม่ได้ด้วย test:record) | 56 |
| · อ่านเฉลยของสถานการณ์ที่ถูกแทน (tests/support/legacy-golden.ts, cost-blind.ts) | 110 |
| (ก) ไม่รันแล้ว (ถูกแทน, tests/intentional-changes.json "replaced") | 173 |
| · มีโฟลเดอร์เฉลย และยังถูกสถานการณ์ที่รันอยู่อ่าน | 108 |
| · (ข) มีโฟลเดอร์เฉลย แต่ไม่มีสถานการณ์ไหนใช้ | 14 |
| · ไม่มีโฟลเดอร์เฉลย | 51 |
| สถานการณ์ "added" (ไม่มีคู่ในระบบเดิม) | 124 |
| โฟลเดอร์เฉลยทั้งหมด (tests/golden) | 178 |
| โฟลเดอร์เฉลยที่ไม่มีไฟล์สถานการณ์ชื่อเดียวกัน | 0 |

### (ก) ไฟล์สถานการณ์ที่ไม่รันแล้ว (173)

| สถานการณ์ | ถูกแทนด้วย | โฟลเดอร์เฉลยของมัน |
|---|---|---|
| `S00-login.spec.ts` | S103 | ยังถูกอ่านโดย S103 |
| `S01-pay-stock-cut-cash.spec.ts` | S151 | ยังถูกอ่านโดย S151 |
| `S02-enter-as-owner-without-password.spec.ts` | S104 | **ไม่มีใครใช้** (ข) |
| `S03-owner-changes-password.spec.ts` | S105 | ยังถูกอ่านโดย S105 |
| `S04-change-employee-login-phone.spec.ts` | S180 | ยังถูกอ่านโดย S180 |
| `S05-suspend-and-reenable-employee-account.spec.ts` | S106 | ยังถูกอ่านโดย S106 |
| `S06-simulate-trial-expiry.spec.ts` | S230 | ยังถูกอ่านโดย S230 |
| `S14-issue-tax-invoice.spec.ts` | S135 | ยังถูกอ่านโดย S135 |
| `S17-direct-sale-stock-cut.spec.ts` | S517 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S567 S569 |
| `S20-partial-transfer-overdue-bill.spec.ts` | S152 | ยังถูกอ่านโดย S152 |
| `S21-pay-two-bills-split-cash-transfer.spec.ts` | S154 | ยังถูกอ่านโดย S154 |
| `S22-pay-with-withholding-tax.spec.ts` | S144 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S500 |
| `S25-settle-billing-note-with-withholding.spec.ts` | S145 | ยังถูกอ่านโดย S145 |
| `S26-pay-by-credit-card-surcharge.spec.ts` | S153 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S501 |
| `S30-buy-goods-credit-receive.spec.ts` | S157 | ยังถูกอ่านโดย S157 |
| `S31-pay-vendor-credit-gr.spec.ts` | S148 | ยังถูกอ่านโดย S148 |
| `S32-stock-count-adjust.spec.ts` | S257 | ยังถูกอ่านโดย S185 S257 |
| `S33-internal-issue.spec.ts` | S158 | ยังถูกอ่านโดย S158 S184 |
| `S35-new-stock-item.spec.ts` | S483 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S531 |
| `S36-issue-across-fifo-lots.spec.ts` | S159 | ยังถูกอ่านโดย S159 |
| `S37-transfer-between-branches.spec.ts` | S460 | ยังถูกอ่านโดย S186 S461 |
| `S40-run-payroll-social-security.spec.ts` | S165 | ยังถูกอ่านโดย S165 |
| `S41-cashier-account-limited-menus.spec.ts` | S176 | ยังถูกอ่านโดย S176 |
| `S42-add-customer-with-vehicle.spec.ts` | S521 | ยังถูกอ่านโดย S521 |
| `S43-record-other-expense-vat-wht.spec.ts` | S146 | ยังถูกอ่านโดย S146 |
| `S44-add-employee-tech-preset.spec.ts` | S139 | ยังถูกอ่านโดย S139 |
| `S45-record-owner-capital-investment.spec.ts` | S167 | ยังถูกอ่านโดย S167 |
| `S46-payroll-in-finance-health.spec.ts` | S166 | ยังถูกอ่านโดย S166 |
| `S47-mechanic-account-price-visibility.spec.ts` | S177 | ยังถูกอ่านโดย S177 |
| `S50-add-unit-category-from-item-form.spec.ts` | S556 | ยังถูกอ่านโดย S556 |
| `S52-stock-item-photo-upload-delete.spec.ts` | S190 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S557 |
| `S53-customer-star-grade.spec.ts` | S506 | ยังถูกอ่านโดย S506 |
| `S54-import-customers-and-stock-csv.spec.ts` | S522 | ยังถูกอ่านโดย S522 |
| `S55-shop-settings-logo-license.spec.ts` | S168 | ยังถูกอ่านโดย S168 |
| `S56-chart-of-accounts-add-edit-map.spec.ts` | S169 | ยังถูกอ่านโดย S169 |
| `S57-chart-of-accounts-delete-reset.spec.ts` | S170 | ยังถูกอ่านโดย S170 |
| `S58-delete-expense-asset-capital.spec.ts` | S171 | ยังถูกอ่านโดย S171 |
| `S59-delete-employee.spec.ts` | S140 | ยังถูกอ่านโดย S140 |
| `S61-quotation-from-customer-list.spec.ts` | S507 | ยังถูกอ่านโดย S507 |
| `S62-cancel-tax-invoice.spec.ts` | S136 | ยังถูกอ่านโดย S136 |
| `S63-pay-outstanding-utility-expense.spec.ts` | S147 | ยังถูกอ่านโดย S147 |
| `S65-register-fixed-assets.spec.ts` | S210 | ยังถูกอ่านโดย S210 |
| `S66-cancel-internal-issue.spec.ts` | S164 | ยังถูกอ่านโดย S164 |
| `S70-crm-appointments-from-receipts.spec.ts` | S533 | ยังถูกอ่านโดย S533 |
| `S71-crm-follow-up-undo-delete.spec.ts` | S534 | ยังถูกอ่านโดย S534 |
| `S74-backup-wipe-restore.spec.ts` | S100 | ยังถูกอ่านโดย S100 |
| `S75-export-file-load-sample-import.spec.ts` | S132 | ยังถูกอ่านโดย S132 |
| `S76-load-36-month-test-data.spec.ts` | S133 | ยังถูกอ่านโดย S133 |
| `S80-accept-book-queue-to-quotation.spec.ts` | S127 | ยังถูกอ่านโดย S127 |
| `S81-quotation-from-symptom-report.spec.ts` | S128 | ยังถูกอ่านโดย S128 |
| `S83-issue-coins-from-paid-receipts.spec.ts` | S155 | ยังถูกอ่านโดย S155 |
| `S86-knowledge-library-article-lifecycle.spec.ts` | S191 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S575 |
| `S88-reset-prox-demo-data.spec.ts` | S129 | ยังถูกอ่านโดย S129 |
| `S90-hq-overview-and-inspect-branch.spec.ts` | S112 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S547 |
| `S91-hq-central-stock.spec.ts` | S113 (ไม่รันแล้วเช่นกัน) | **ไม่มีใครใช้** (ข) |
| `S92-branch-request-hq-ship-receive.spec.ts` | S114 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S573 |
| `S93-hq-rejects-branch-request.spec.ts` | S115 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S574 |
| `S94-hq-adds-branch-and-accounts.spec.ts` | S116 | ยังถูกอ่านโดย S116 |
| `S95-hq-suspends-branch-and-limits-menus.spec.ts` | S117 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S548 |
| `S96-branch-head-issues-staff-login.spec.ts` | S110 | ยังถูกอ่านโดย S110 |
| `S97-what-each-franchise-role-sees.spec.ts` | S118 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S549 |
| `S98-hq-turns-franchise-mode-off-and-on.spec.ts` | S119 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S580 |
| `S99-branch-head-suspends-staff-login.spec.ts` | S111 | ยังถูกอ่านโดย S111 |
| `S101-sign-in-outcomes-biz.spec.ts` | S263 | ยังถูกอ่านโดย S263 |
| `S109-two-browsers-save-same-record.spec.ts` | S496 | ไม่มี |
| `S112-hq-overview-own-data.spec.ts` | S547 | ไม่มี |
| `S113-hq-central-stock-own-data.spec.ts` | S562 | ไม่มี |
| `S114-branch-request-hq-ship-receive-own-data.spec.ts` | S561 (ไม่รันแล้วเช่นกัน) | ไม่มี |
| `S115-hq-rejects-branch-request-own-data.spec.ts` | S574 | ไม่มี |
| `S117-hq-suspends-branch-own-data.spec.ts` | S548 | ไม่มี |
| `S118-what-each-franchise-role-sees-own-data.spec.ts` | S549 | ไม่มี |
| `S119-hq-turns-franchise-mode-off-and-on-own-data.spec.ts` | S550 (ไม่รันแล้วเช่นกัน) | ไม่มี |
| `S120-hq-extends-licence-branch-sees-it.spec.ts` | S231 | ยังถูกอ่านโดย S231 |
| `S123-prox-online-accept-chain-bookings.spec.ts` | S130 | ยังถูกอ่านโดย S130 |
| `S124-prox-online-bill-pay-coins-disconnect.spec.ts` | S200 | ยังถูกอ่านโดย S200 |
| `S125-prox-online-central-stock-request-receive.spec.ts` | S162 | ยังถูกอ่านโดย S162 |
| `S137-no-vat-needs-right-and-reason.spec.ts` | S518 (ไม่รันแล้วเช่นกัน) | ไม่มี |
| `S144-pay-with-withholding-recorded-everywhere.spec.ts` | S500 | ไม่มี |
| `S153-pay-by-card-surcharge-on-receipt.spec.ts` | S501 | ไม่มี |
| `S156-every-receiving-has-receipt-card-fee-daily-report.spec.ts` | S519 | ไม่มี |
| `S160-negative-stock-approvers-only.spec.ts` | S523 | ไม่มี |
| `S163-franchise-receives-at-hq-cost.spec.ts` | S563 | ไม่มี |
| `S175-employee-annual-certificate-50-tawi.spec.ts` | S545 | ไม่มี |
| `S179-sale-by-staff-without-cost.spec.ts` | S520 (ไม่รันแล้วเช่นกัน) | ไม่มี |
| `S190-stock-photo-kept-as-file-link.spec.ts` | S557 | ไม่มี |
| `S191-knowledge-article-file-kept-as-link.spec.ts` | S575 | ไม่มี |
| `S193-sale-payment-slip-and-wht-certificate-kept-as-files.spec.ts` | S502 | ไม่มี |
| `S195-file-space-full-slips-still-accepted.spec.ts` | S503 | ไม่มี |
| `S220-pdf-file-names-of-documents-and-reports.spec.ts` | S508 | ไม่มี |
| `S240-list-behind-follows-other-device-waits-for-open-window.spec.ts` | S497 | ไม่มี |
| `S242-save-without-pressing-bar-refused-reload.spec.ts` | S498 | ไม่มี |
| `S244-offline-cover-typed-text-kept-catches-up.spec.ts` | S499 | ไม่มี |
| `S250-shop-address-on-80mm-slips.spec.ts` | S509 | ไม่มี |
| `S255-card-fee-other-income-with-vat.spec.ts` | S504 | ไม่มี |
| `S269-billing-note-open-print-search-cancel.spec.ts` | S510 | ยังถูกอ่านโดย S510 |
| `S272-master-data-edit-delete-and-appointment.spec.ts` | S283 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S546 |
| `S275-stock-documents-save-print-reopen.spec.ts` | S276 | ยังถูกอ่านโดย S276 |
| `S277-home-shortcuts-register-filters-customer-grade.spec.ts` | S535 | ยังถูกอ่านโดย S535 |
| `S281-register-settings-code-prefix-column-widths-problem-list.spec.ts` | S536 | ยังถูกอ่านโดย S536 |
| `S283-edited-vendor-and-customer-keep-their-codes.spec.ts` | S546 | ไม่มี |
| `S286-attack-text-in-names-does-not-run.spec.ts` | S544 | ไม่มี |
| `S291-pay-vat-return-pp30.spec.ts` | S576 | ไม่มี |
| `S300-home-charts-periods-compare-pages.spec.ts` | S441 | ยังถูกอ่านโดย S441 |
| `S301-home-bell-sort-rows-forms-sidebar.spec.ts` | S453 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S552 |
| `S305-hq-refresh-dashboard-and-home.spec.ts` | S454 | ยังถูกอ่านโดย S454 |
| `S307-switch-working-branch-top-bar.spec.ts` | S460 | ยังถูกอ่านโดย S462 |
| `S308-local-backups-keep-last-five-days.spec.ts` | S100 | **ไม่มีใครใช้** (ข) |
| `S309-first-open-choose-package-new-browser.spec.ts` | S104 | **ไม่มีใครใช้** (ข) |
| `S320-stock-report-print-and-blank-count-form.spec.ts` | S555 | ยังถูกอ่านโดย S555 |
| `S322-expiry-tracking-lots-and-expiry-report.spec.ts` | S558 | ยังถูกอ่านโดย S558 |
| `S325-count-search-box-issue-line-remove-register-search.spec.ts` | S511 | ยังถูกอ่านโดย S511 |
| `S327-transfer-register-new-filter-search-open.spec.ts` | S460 | ยังถูกอ่านโดย S541 |
| `S340-goods-receipt-lines-find-tick-adjust-cost.spec.ts` | S560 | ยังถูกอ่านโดย S560 |
| `S342-goods-receipt-register-forms-search-and-expense-shortcuts.spec.ts` | S446 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S551 |
| `S343-vendor-categories-product-brand-and-card.spec.ts` | S512 | ยังถูกอ่านโดย S512 |
| `S347-customer-claims-register-filters-and-open.spec.ts` | S540 | ยังถูกอ่านโดย S540 |
| `S360-quotation-register-search-forms-export-ticks.spec.ts` | S513 | ยังถูกอ่านโดย S513 |
| `S361-quotation-edit-sections-presets-tier-totals.spec.ts` | S442 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S579 |
| `S362-quotation-on-phone-sections-rail-copy-close.spec.ts` | S532 | ยังถูกอ่านโดย S532 |
| `S363-receipt-registers-search-and-old-documents.spec.ts` | S514 | ยังถูกอ่านโดย S514 |
| `S364-tax-invoice-window-pick-filters-buyer-new-print.spec.ts` | S447 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S542 |
| `S365-billing-picks-cut-pick-filters-sale-adjust.spec.ts` | S553 | ยังถูกอ่านโดย S553 |
| `S366-sample-data-home-popups-cut-first-card-ap-pay.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S367-sample-data-old-receipt-form-lines-pay-from-quote.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S368-kit-sold-through-quote-cut-and-paid-with-slip.spec.ts` | S443 | ยังถูกอ่านโดย S443 |
| `S369-enter-keys-code-prefix-problem-list-goods-receipt-search.spec.ts` | S537 | ยังถูกอ่านโดย S537 |
| `S370-36-month-data-old-invoice-lines-type-pull-save-print.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S372-sample-data-tax-invoice-window-source-tiles.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S381-assets-capital-health-open-print.spec.ts` | S455 | ยังถูกอ่านโดย S455 |
| `S382-tax-report-pages-month-print.spec.ts` | S444 | ยังถูกอ่านโดย S444 |
| `S383-chart-trial-balance-csv-statements-print.spec.ts` | S456 | ยังถูกอ่านโดย S456 |
| `S385-buy-menu-utilities-payroll-office-other.spec.ts` | S445 | ยังถูกอ่านโดย S445 |
| `S388-sale-flow-page-after-wipe-print-excel-apply-revert.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S389-withholding-certificate-received-search-picture.spec.ts` | S448 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S505 |
| `S400-customer-file-stars-vehicles-grade-print.spec.ts` | S449 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S538 |
| `S401-print-all-blank-forms.spec.ts` | S554 | ยังถูกอ่านโดย S554 |
| `S402-employee-permission-presets-table-summary.spec.ts` | S450 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S515 |
| `S404-crm-follow-up-history-and-pick-filters.spec.ts` | S460 | ยังถูกอ่านโดย S516 |
| `S405-shop-settings-banks-logo-opacity.spec.ts` | S457 | ยังถูกอ่านโดย S457 |
| `S408-drop-product-picture-claim-pull-remove.spec.ts` | S451 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S559 |
| `S409-billing-note-branch-and-printed-date.spec.ts` | S460 | ยังถูกอ่านโดย S465 |
| `S411-sign-in-show-hide-password.spec.ts` | S458 | ยังถูกอ่านโดย S458 |
| `S420-sample-data-old-receipt-pay-boxes-pay-panel-print-options.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S421-sample-data-old-receipt-save-duplicate-cancel-tax-print.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S422-phone-old-receipt-rail-and-menu-sheet.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S423-sample-data-billing-note-closed-after-bills-paid.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S424-36-month-data-settle-old-invoice-receivables-search.spec.ts` | S440 | **ไม่มีใครใช้** (ข) |
| `S425-sale-pick-list-pages-after-importing-many-cuts.spec.ts` | S452 (ไม่รันแล้วเช่นกัน) | ยังถูกอ่านโดย S543 |
| `S442-quotation-edit-no-vat-asks-reason.spec.ts` | S579 | ไม่มี |
| `S446-expense-shortcut-paid-gets-payment-voucher.spec.ts` | S551 | ไม่มี |
| `S447-tax-invoice-window-dated-on-sale-keeps-amounts.spec.ts` | S542 | ไม่มี |
| `S448-withholding-certificate-pay-note-names-withholding.spec.ts` | S505 | ไม่มี |
| `S449-customer-file-edit-keeps-code.spec.ts` | S538 | ไม่มี |
| `S450-employee-permission-presets-tax-rights.spec.ts` | S515 | ไม่มี |
| `S451-drop-product-picture-kept-as-file-link.spec.ts` | S559 | ไม่มี |
| `S452-sale-pick-list-pages-after-import-asks-shop-name.spec.ts` | S543 | ไม่มี |
| `S453-home-bell-sort-stock-card-cost-column.spec.ts` | S552 | ไม่มี |
| `S463-prox-transfer-register-new-filter-search-open.spec.ts` | S541 | ยังถูกอ่านโดย S541 |
| `S464-prox-crm-follow-up-history-and-pick-filters.spec.ts` | S516 | ยังถูกอ่านโดย S516 |
| `S472-vendor-part-shop-employee-quote-checks.spec.ts` | S529 | ไม่มี |
| `S482-new-part-picture-in-form.spec.ts` | S530 | ไม่มี |
| `S483-new-stock-item-with-picture-button.spec.ts` | S531 | ไม่มี |
| `S484-sale-new-item-kept-in-stock-revise-cancel.spec.ts` | S524 | ไม่มี |
| `S485-quote-new-item-approve-cut.spec.ts` | S525 | ไม่มี |
| `S488-front-desk-new-item-from-sale.spec.ts` | S526 | ไม่มี |
| `S490-two-new-items-same-name.spec.ts` | S527 | ไม่มี |
| `S491-approver-cuts-quote-new-item-without-stock-edit.spec.ts` | S528 | ไม่มี |
| `S492-enter-moves-to-next-field.spec.ts` | S539 | ยังถูกอ่านโดย S539 |
| `S517-direct-sale-stock-cut-price-level-a.spec.ts` | S567 | ไม่มี |
| `S518-no-vat-needs-right-and-reason-price-level-a.spec.ts` | S568 | ไม่มี |
| `S520-sale-by-staff-without-cost-price-level-a.spec.ts` | S569 | ไม่มี |
| `S550-hq-turns-franchise-mode-off-and-on-own-data-menu-landmark.spec.ts` | S580 | ไม่มี |
| `S561-branch-request-hq-ship-receive-hq-register.spec.ts` | S573 | ไม่มี |

### (ข) โฟลเดอร์เฉลยที่ไม่มีสถานการณ์ไหนใช้ (14)

| โฟลเดอร์ใน tests/golden | ไฟล์ |
|---|---|
| `S02-enter-as-owner-without-password.spec.ts` | 2 json, 1 png |
| `S91-hq-central-stock.spec.ts` | 3 json, 2 png |
| `S308-local-backups-keep-last-five-days.spec.ts` | 1 json, 1 png |
| `S309-first-open-choose-package-new-browser.spec.ts` | 1 json, 1 png |
| `S366-sample-data-home-popups-cut-first-card-ap-pay.spec.ts` | 2 json, 1 png |
| `S367-sample-data-old-receipt-form-lines-pay-from-quote.spec.ts` | 4 json, 1 png |
| `S370-36-month-data-old-invoice-lines-type-pull-save-print.spec.ts` | 4 json, 1 png |
| `S372-sample-data-tax-invoice-window-source-tiles.spec.ts` | 1 json, 1 png |
| `S388-sale-flow-page-after-wipe-print-excel-apply-revert.spec.ts` | 4 json, 1 png |
| `S420-sample-data-old-receipt-pay-boxes-pay-panel-print-options.spec.ts` | 4 json, 2 png |
| `S421-sample-data-old-receipt-save-duplicate-cancel-tax-print.spec.ts` | 6 json, 1 png |
| `S422-phone-old-receipt-rail-and-menu-sheet.spec.ts` | 5 json, 1 png |
| `S423-sample-data-billing-note-closed-after-bills-paid.spec.ts` | 5 json, 1 png |
| `S424-36-month-data-settle-old-invoice-receivables-search.spec.ts` | 3 json, 1 png |

รวม 61 ไฟล์

### โฟลเดอร์เฉลยของสถานการณ์ที่ถูกแทน ซึ่งสถานการณ์ที่รันอยู่ยังอ่าน (108)

| โฟลเดอร์ใน tests/golden | ไฟล์ | อ่านโดย |
|---|---|---|
| `S00-login.spec.ts` | 2 json, 2 png | S103 |
| `S01-pay-stock-cut-cash.spec.ts` | 2 json, 3 png | S151 |
| `S03-owner-changes-password.spec.ts` | 3 json, 2 png | S105 |
| `S04-change-employee-login-phone.spec.ts` | 3 json, 2 png | S180 |
| `S05-suspend-and-reenable-employee-account.spec.ts` | 3 json, 2 png | S106 |
| `S06-simulate-trial-expiry.spec.ts` | 2 json, 2 png | S230 |
| `S14-issue-tax-invoice.spec.ts` | 2 json, 2 png | S135 |
| `S17-direct-sale-stock-cut.spec.ts` | 2 json, 2 png | S567 S569 |
| `S20-partial-transfer-overdue-bill.spec.ts` | 2 json, 2 png | S152 |
| `S21-pay-two-bills-split-cash-transfer.spec.ts` | 2 json, 2 png | S154 |
| `S22-pay-with-withholding-tax.spec.ts` | 2 json, 2 png | S500 |
| `S25-settle-billing-note-with-withholding.spec.ts` | 2 json, 2 png | S145 |
| `S26-pay-by-credit-card-surcharge.spec.ts` | 2 json, 2 png | S501 |
| `S30-buy-goods-credit-receive.spec.ts` | 2 json, 2 png | S157 |
| `S31-pay-vendor-credit-gr.spec.ts` | 2 json, 2 png | S148 |
| `S32-stock-count-adjust.spec.ts` | 2 json, 2 png | S185 S257 |
| `S33-internal-issue.spec.ts` | 2 json, 2 png | S158 S184 |
| `S35-new-stock-item.spec.ts` | 2 json, 2 png | S531 |
| `S36-issue-across-fifo-lots.spec.ts` | 2 json, 2 png | S159 |
| `S37-transfer-between-branches.spec.ts` | 2 json, 2 png | S186 S461 |
| `S40-run-payroll-social-security.spec.ts` | 2 json, 2 png | S165 |
| `S41-cashier-account-limited-menus.spec.ts` | 2 json, 2 png | S176 |
| `S42-add-customer-with-vehicle.spec.ts` | 2 json, 2 png | S521 |
| `S43-record-other-expense-vat-wht.spec.ts` | 2 json, 2 png | S146 |
| `S44-add-employee-tech-preset.spec.ts` | 2 json, 2 png | S139 |
| `S45-record-owner-capital-investment.spec.ts` | 2 json, 2 png | S167 |
| `S46-payroll-in-finance-health.spec.ts` | 2 json, 2 png | S166 |
| `S47-mechanic-account-price-visibility.spec.ts` | 2 json, 2 png | S177 |
| `S50-add-unit-category-from-item-form.spec.ts` | 3 json, 2 png | S556 |
| `S52-stock-item-photo-upload-delete.spec.ts` | 3 json, 4 png | S557 |
| `S53-customer-star-grade.spec.ts` | 2 json, 4 png | S506 |
| `S54-import-customers-and-stock-csv.spec.ts` | 3 json, 4 png | S522 |
| `S55-shop-settings-logo-license.spec.ts` | 5 json, 3 png | S168 |
| `S56-chart-of-accounts-add-edit-map.spec.ts` | 4 json, 2 png | S169 |
| `S57-chart-of-accounts-delete-reset.spec.ts` | 3 json, 2 png | S170 |
| `S58-delete-expense-asset-capital.spec.ts` | 4 json, 3 png | S171 |
| `S59-delete-employee.spec.ts` | 3 json, 2 png | S140 |
| `S61-quotation-from-customer-list.spec.ts` | 2 json, 3 png | S507 |
| `S62-cancel-tax-invoice.spec.ts` | 3 json, 4 png | S136 |
| `S63-pay-outstanding-utility-expense.spec.ts` | 3 json, 3 png | S147 |
| `S65-register-fixed-assets.spec.ts` | 2 json, 3 png | S210 |
| `S66-cancel-internal-issue.spec.ts` | 2 json, 3 png | S164 |
| `S70-crm-appointments-from-receipts.spec.ts` | 2 json, 2 png | S533 |
| `S71-crm-follow-up-undo-delete.spec.ts` | 4 json, 2 png | S534 |
| `S74-backup-wipe-restore.spec.ts` | 4 json, 3 png | S100 |
| `S75-export-file-load-sample-import.spec.ts` | 3 json, 4 png | S132 |
| `S76-load-36-month-test-data.spec.ts` | 2 json, 1 png | S133 |
| `S80-accept-book-queue-to-quotation.spec.ts` | 3 json, 3 png | S127 |
| `S81-quotation-from-symptom-report.spec.ts` | 4 json, 3 png | S128 |
| `S83-issue-coins-from-paid-receipts.spec.ts` | 4 json, 2 png | S155 |
| `S86-knowledge-library-article-lifecycle.spec.ts` | 5 json, 2 png, 1 txt | S575 |
| `S88-reset-prox-demo-data.spec.ts` | 4 json, 3 png, 1 txt | S129 |
| `S90-hq-overview-and-inspect-branch.spec.ts` | 2 json, 5 png | S547 |
| `S92-branch-request-hq-ship-receive.spec.ts` | 4 json, 6 png | S573 |
| `S93-hq-rejects-branch-request.spec.ts` | 3 json, 5 png | S574 |
| `S94-hq-adds-branch-and-accounts.spec.ts` | 2 json, 2 png | S116 |
| `S95-hq-suspends-branch-and-limits-menus.spec.ts` | 3 json, 4 png | S548 |
| `S96-branch-head-issues-staff-login.spec.ts` | 3 json, 3 png | S110 |
| `S97-what-each-franchise-role-sees.spec.ts` | 2 json, 4 png | S549 |
| `S98-hq-turns-franchise-mode-off-and-on.spec.ts` | 3 json, 3 png | S580 |
| `S99-branch-head-suspends-staff-login.spec.ts` | 3 json, 1 png | S111 |
| `S101-sign-in-outcomes-biz.spec.ts` | 1 json | S263 |
| `S120-hq-extends-licence-branch-sees-it.spec.ts` | 2 json, 1 png | S231 |
| `S123-prox-online-accept-chain-bookings.spec.ts` | 4 json, 3 png | S130 |
| `S124-prox-online-bill-pay-coins-disconnect.spec.ts` | 2 json, 3 png | S200 |
| `S125-prox-online-central-stock-request-receive.spec.ts` | 3 json, 3 png | S162 |
| `S269-billing-note-open-print-search-cancel.spec.ts` | 3 json, 3 png | S510 |
| `S272-master-data-edit-delete-and-appointment.spec.ts` | 7 json | S546 |
| `S275-stock-documents-save-print-reopen.spec.ts` | 7 json | S276 |
| `S277-home-shortcuts-register-filters-customer-grade.spec.ts` | 2 json, 1 png | S535 |
| `S281-register-settings-code-prefix-column-widths-problem-list.spec.ts` | 5 json, 1 png | S536 |
| `S300-home-charts-periods-compare-pages.spec.ts` | 1 json, 1 png, 14 txt | S441 |
| `S301-home-bell-sort-rows-forms-sidebar.spec.ts` | 1 json, 1 png | S552 |
| `S305-hq-refresh-dashboard-and-home.spec.ts` | 1 json, 2 png | S454 |
| `S307-switch-working-branch-top-bar.spec.ts` | 3 json, 1 png | S462 |
| `S320-stock-report-print-and-blank-count-form.spec.ts` | 3 json, 1 png | S555 |
| `S322-expiry-tracking-lots-and-expiry-report.spec.ts` | 6 json, 1 png | S558 |
| `S325-count-search-box-issue-line-remove-register-search.spec.ts` | 2 json | S511 |
| `S327-transfer-register-new-filter-search-open.spec.ts` | 2 json | S541 |
| `S340-goods-receipt-lines-find-tick-adjust-cost.spec.ts` | 2 json, 2 png | S560 |
| `S342-goods-receipt-register-forms-search-and-expense-shortcuts.spec.ts` | 2 json | S551 |
| `S343-vendor-categories-product-brand-and-card.spec.ts` | 5 json, 1 png | S512 |
| `S347-customer-claims-register-filters-and-open.spec.ts` | 2 json | S540 |
| `S360-quotation-register-search-forms-export-ticks.spec.ts` | 1 json, 1 png | S513 |
| `S361-quotation-edit-sections-presets-tier-totals.spec.ts` | 2 json, 1 png | S579 |
| `S362-quotation-on-phone-sections-rail-copy-close.spec.ts` | 2 json, 1 png | S532 |
| `S363-receipt-registers-search-and-old-documents.spec.ts` | 1 json, 1 png | S514 |
| `S364-tax-invoice-window-pick-filters-buyer-new-print.spec.ts` | 3 json | S542 |
| `S365-billing-picks-cut-pick-filters-sale-adjust.spec.ts` | 2 json, 1 png | S553 |
| `S368-kit-sold-through-quote-cut-and-paid-with-slip.spec.ts` | 4 json, 1 png | S443 |
| `S369-enter-keys-code-prefix-problem-list-goods-receipt-search.spec.ts` | 3 json | S537 |
| `S381-assets-capital-health-open-print.spec.ts` | 4 json, 1 png | S455 |
| `S382-tax-report-pages-month-print.spec.ts` | 3 json, 1 png | S444 |
| `S383-chart-trial-balance-csv-statements-print.spec.ts` | 1 json, 1 png | S456 |
| `S385-buy-menu-utilities-payroll-office-other.spec.ts` | 4 json, 1 png | S445 |
| `S389-withholding-certificate-received-search-picture.spec.ts` | 4 json | S505 |
| `S400-customer-file-stars-vehicles-grade-print.spec.ts` | 3 json, 2 png | S538 |
| `S401-print-all-blank-forms.spec.ts` | 2 json, 1 png | S554 |
| `S402-employee-permission-presets-table-summary.spec.ts` | 2 json, 1 png | S515 |
| `S404-crm-follow-up-history-and-pick-filters.spec.ts` | 4 json, 2 png | S516 |
| `S405-shop-settings-banks-logo-opacity.spec.ts` | 3 json, 1 png | S457 |
| `S408-drop-product-picture-claim-pull-remove.spec.ts` | 3 json | S559 |
| `S409-billing-note-branch-and-printed-date.spec.ts` | 2 json, 1 png | S465 |
| `S411-sign-in-show-hide-password.spec.ts` | 1 json, 1 png | S458 |
| `S425-sale-pick-list-pages-after-importing-many-cuts.spec.ts` | 2 json, 1 png | S543 |
| `S463-prox-transfer-register-new-filter-search-open.spec.ts` | 2 json | S541 |
| `S464-prox-crm-follow-up-history-and-pick-filters.spec.ts` | 4 json, 2 png | S516 |
| `S492-enter-moves-to-next-field.spec.ts` | 2 json | S539 |

### สถานการณ์ที่รันอยู่และมีโฟลเดอร์เฉลยของตัวเอง (56)

S10 S11 S12 S13 S15 S16 S23 S24 S34 S51 S60 S64 S67 S72 S73 S77 S82 S84 S85 S87 S89 S102 S270 S271 S273 S274 S278 S279 S280 S282 S302 S303 S304 S306 S321 S323 S324 S326 S328 S341 S345 S346 S348 S371 S380 S384 S386 S387 S403 S406 S407 S410 S461 S462 S465 S495

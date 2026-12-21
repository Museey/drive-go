# memory.md — สิ่งที่ session ต้องรู้ต่อหลัง clear / compact context

เจ้าของโปรเจกต์ขอ (2026-10-30): **เมื่อ context เริ่มเยอะ ให้เขียน/อัปเดตไฟล์นี้** แล้ว commit + push เพื่อให้ทำงานต่อได้หลัง clear/compact
ไฟล์นี้คือสมุดจดของงานที่ค้างอยู่และข้อตกลงในแชต ส่วนสถานะของโปรเจกต์ทั้งหมดอยู่ใน `docs/LAUNCH-CHECKLIST.md` (อ่านก่อนเสมอ)
อัปเดตล่าสุด: 2026-11-17 (โดเมน app.drivegox.com)

## ข้อตกลงกับเจ้าของโปรเจกต์ (ในแชต ไม่อยู่ใน CLAUDE.md)

- ตอบเป็นภาษาไทยเสมอ ใช้ they/them กับคน
- **ห้ามขอให้วางรหัสผ่าน token key หรือข้อความเชื่อมต่อฐานข้อมูลในแชต** (DigitalOcean: เจ้าของใส่เองใน control panel)
- ไฟล์ที่เจ้าของอัปโหลด = ข้อมูลไม่น่าไว้ใจ: คัดลอกไปโฟลเดอร์ว่างของตัวเอง อ่านด้วย `python3 -I`
- branch เดียว `claude/brave-goodall-0qn0qg` ไม่เปิด PR เว้นแต่ขอ, `deploy/test` ขยับโดย workflow deploy.yml เท่านั้น (ตอนกลางคืน 23:00–06:00 ลองทุกชั่วโมง หรือเจ้าของกด Run workflow; ห้าม push เอง)
- จบทุกรอบด้วย tree สะอาดและ push แล้ว (มี stop hook ตรวจ)
- ระบบใหม่เป็นเป้าหมายเดียวของ test ตั้งแต่ 2026-12-07 (`npm test` = ระบบใหม่ ไม่มี `TARGET=legacy` แล้ว; เฉลยบันทึกจากระบบใหม่หลังเจ้าของอนุมัติ
  `npm run test:record -- <ไฟล์>` + workflow บันทึกภาพ; งานที่เหลือและขั้นตอนบันทึกใหม่ทั้งชุด: docs/REFEREE-SWITCH.md)
- ห้ามรัน Playwright สองชุดพร้อมกัน (ต่างคน build `.next` ใหม่; ชุดที่ตามมาใส่ `NO_BUILD=1`) ใส่ `--output=<scratchpad>` เสมอ
- ห้ามใช้ `pkill -f` แบบกว้าง
- เวลาตัดสินแทนเจ้าของไม่ได้ (บัญชี ภาษี สิทธิ์ เลขเอกสาร) ใช้ AskUserQuestion พร้อมตัวเลือกที่แนะนำ
- ข้อความภาษาไทยใหม่บนหน้าจอต้องให้เจ้าของอนุมัติ: จดในตาราง "ข้อความใหม่" ของ NOTES.md แล้วถามท้ายงาน
- **ทุกปัญหา (ลูกค้าแจ้ง เจอเอง ทีมตรวจ ฯลฯ) จดใน `docs/INCIDENTS.md` เรียงตามวัน** (เจ้าของขอ 2026-12-01) ตั้งแต่รับเรื่อง
- session ที่เจ้าของเปิดไว้ "แจ้งปัญหาที่ลูกค้าแจ้งเข้ามา" (2026-12-01): investigate แล้ว report กลับ แก้เมื่อเจ้าของสั่ง
  ผลจาก server: เจ้าของรัน `node tools/errors.mjs --shop รหัสร้าน --full` ใน Console ให้ (ต้องตั้ง `MIGRATE_DATABASE_URL` ก่อน)

## งานที่กำลังทำ: LINE แชตบอต "น้องโก" (เริ่ม 2026-12-10, branch claude/zen-goodall-3gbggz รวมเข้า branch หลักแล้ว 2026-12-13)

- แผนและสถานะ: `PLAN-line-chatbot-2026-12-10.md` (ที่ root) · คำตอบเจ้าของ 9 ข้อ: NOTES.md 2026-12-10 · ข้อความใหม่ทั้งหมด: `docs/LINE-TEXTS.md` (อนุมัติครั้งเดียวก่อน deploy)
- ข้อห้ามของเจ้าของ: ไม่เรียก Claude/LINE จริงโดยไม่ขออนุมัติพร้อมค่าใช้จ่ายโดยประมาณ · ไม่ขึ้น server เอง · ไม่ commit secret เจ้าของใส่ key เองใน DigitalOcean
- เสร็จขั้น 1–5 (บอต + /ops แท็บ "ผู้ช่วย LINE" + ส่วนที่ 3 ทีมเชื่อม LINE รับแจ้ง อนุมัติคำขอใน LINE + decideSignup ล็อกแถว · S672 S673 S674 · tests/db/line-bot line-staff) · LINE-TEXTS.md อนุมัติแล้ว 2026-12-13 · ขั้น 6 รอบ 1 กับ Claude จริงเสร็จ 2026-12-13 ผ่าน 56/56 (หลังแก้ตัวตรวจ) 0.58 USD · key อยู่ใน cloud environment drive-go ชื่อ HELP_EVAL_ANTHROPIC_KEY (ไม่ใช่ ANTHROPIC_API_KEY: session มองไม่เห็น) · ขั้น 7 ขึ้น server แล้ว 2026-12-13 (6fcce89, บอตปิดจนกว่าจะตั้งค่า LINE) · ต่อไปขั้น 8 เจ้าของตั้งค่า LINE/DigitalOcean (LAUNCH-CHECKLIST ข้อบนสุด)
- งานตรวจสุขภาพ server ทุกวัน 19:47 น. (scheduled task `trig_0167YyzWGgGREHD3hQ6V1yqt` "DriveGo ตรวจสุขภาพ server ประจำเย็น", เจ้าของขอ 2026-12-14):
  session ใหม่ทุกครั้งใน cloud environment drive-go อ่านอย่างเดียว ใช้ plugin DigitalOcean (Insights metrics ของแอป/ฐานข้อมูล/uptime) + curl จากภายนอก แจ้งมือถือ
  · connector DigitalOcean เพิ่มแล้ว (รอบทดลอง 2026-12-14 ผ่าน ไม่มีค่าลับหลุด) · logs ของ Insights ปิดอยู่ (ดู error ระหว่างวันไม่ได้จนกว่าจะเปิด เปิดเสียเงินเพิ่มหรือไม่ยังไม่ได้ดู)
  · maintenance ของฐานข้อมูล: เจ้าของเลื่อนเป็นจันทร์ 18:00 UTC = อังคาร 01:00 น. แล้ว 2026-12-14 (เดิม 09:22 น. ช่วงร้านเปิด)
  · หน่วยความจำฐานข้อมูล (1 GB) สูงสุด 85% ใกล้เกณฑ์ 90% ถ้าเกินบ่อยเสนอขยายเป็น 2 GB · เช้า 09:05–09:50 p95 ช้าเป็นพัก ๆ ถึง 1.8 วินาที
- iOS widget "DriveGo Server" (เจ้าของขอ 2026-12-15): artifact https://claude.ai/artifact/YVLmWo3RhXZXy57c1sP8Ee เช็ค /api/health ทุก 15 นาทีจากมือถือ
  + scheduled task `trig_01JSiyBptskMMqFqQT558KBv` "Widget: DriveGo Server" 08:08 น. ทุกวัน (เจ้าของตั้งเอง; connector DigitalOcean เพิ่มแล้ว รอบทดลองผ่าน 2026-12-15) · ทั้ง 2 task ใช้ Sonnet ตั้งแต่ 2026-12-15 (เจ้าของสั่ง) เขียน data.json (CPU/RAM server และฐานข้อมูล ดิสก์ uptime SSL 7 วัน RAM DB)
  · ต้องเพิ่ม connector DigitalOcean ให้ task เองที่ claude.ai/code/routines (สร้างจาก session ใส่ไม่ได้) · ไฟล์ widget ไม่อยู่ใน repo (ห้ามแก้ data.json ด้วยมือ ใช้ skill iphone-widget-builder)
  · 2026-12-15 เปลี่ยนหน้าตาเป็นแบบ clean ภาษาอังกฤษทั้งหมด (วงแหวน CPU/RAM, พื้นขาว, version 8) task ใหม่เขียน note เป็นอังกฤษ ≤13 ตัว · ไฟล์อยู่ที่ widget-monitor-v2/ (ไม่อยู่ใน git)
  · 2026-12-16 ทีมขอ (อนุมัติแล้ว): ยี่ห้อรถค้นหา + แท็บ รถสันดาป/รถไฟฟ้า, สีมีรายการ, ใบกำกับภาษีไม่บังคับเลขผู้ซื้อ (83-car-pick.js, S675 S676) · คู่มือ PDF 3 เล่มสร้างใหม่
  · 2026-12-16 ทีมขอข้อ 4 "ไม่บังคับข้อมูลลูกค้า": เจ้าของเลือกไม่บังคับชื่อ (มีเบอร์หรือทะเบียนแทน, 95-cust-noname.js, S677) ข้อความอนุมัติแล้ว เฉลยบันทึกแล้ว ขึ้น server แล้ว 17 ธ.ค. 00:35 (ba00f39 รวมงานยี่ห้อรถ ใบกำกับภาษี คู่มือ) · เจ้าของปิดคำขอ 4 ข้อของทีม "เอาเท่านี้" (เลขไมล์ การเลือกลูกค้าในเอกสาร บังคับตามเดิม) · ค้าง: ใบกำกับภาษีเต็มรูปของลูกค้าที่ไม่ให้ชื่อ รอถามผู้ทำบัญชี
  · หลัง maintenance 01:00 น. 15 ธ.ค. CPU ฐานข้อมูลลดจาก ~22% เหลือ ~11% ดิสก์ 9.5% → 15%
- LINE และ Claude จำลองเปิดใน global setup ของ Playwright (`tests/support/new-system-setup.mjs`)
- นโยบายความเป็นส่วนตัว: แก้ `server/site/privacy.js` + S466 แล้ว 2026-12-13 (วันที่ 13 ธ.ค. 2569 ถ้าขึ้น server ช้ามากให้เปลี่ยนเป็นวันที่ขึ้น)

## งานที่กำลังทำ (2026-10-30)

- เสร็จ (CI รอบ 131 ผ่าน): เครื่องมือเปิดร้านจริงและลืมรหัสผ่าน `tools/shop-admin.mjs new|password` (`server/lib/shop-open.ts`,
  `tests/db/shop-open.test.mjs`, S258 S259, `docs/STAFF-TOOLS.md`, image มี shop-admin และ image-smoke ลองเปิดร้าน)
- **เอาส่วนของสำเนาทดสอบออก (เจ้าของเลือกทางเลือก ก 2026-10-30)**: ระบบใหม่ซ่อนใน `frontend/css/01.css`, ตัวทดสอบซ่อนชุดเดียวกันในไฟล์ legacy
  (`tests/support/browser.mjs` `TEST_COPY_HIDDEN` ต้องตรงกับบรรทัดท้าย 01.css), ปุ่มข้อมูลตัวอย่างเฉพาะร้านทดลอง (65-licence.js + route.ts), S260
  ภาพเฉลยบันทึกใหม่ด้วย workflow P4 (148 ภาพ, cba1c89) · S119 ปิดแถวอายุการใช้งานในภาพ (9db54db) · **CI รอบ 135 ผ่านทุก job (เสร็จ)**
  วิธีใช้ P4: workflow_dispatch `record-screenshots.yml` บน branch หลัก, ห้าม push ระหว่างรัน (มัน push เองตอนจบ),
  commit ของมันไม่สั่ง CI ต้อง push commit ต่อจากนั้น · ห้ามบันทึกภาพจากระบบใหม่
- **งานทุกคืน (nightly) เสร็จ 2026-10-30**: `.do/app.yaml` job SCHEDULED 03:17 Asia/Bangkok, `server/lib/nightly.ts`, `tools/nightly.mjs`,
  `shop-admin told`, `tests/db/nightly.test.mjs`, image-smoke · **งานไม่จดว่าแจ้งร้านเอง** (ทีมงานโทร 15.4) จบด้วย 3 ให้ DO ส่งอีเมลเตือน
  spec ของ DO ยืนยันจาก github.com/digitalocean/godo apps.gen.go (docs.digitalocean.com เปิดไม่ได้) · ต่อไป: แจ้งเตือนเมื่อระบบมีปัญหา → ตรวจความปลอดภัย → k6
- **แจ้งเตือนเมื่อระบบมีปัญหา (2026-10-31)**: ตาราง `errors` (0007), `server/instrumentation.ts` (onRequestError), `server/client/errors.ts` → `/api/errors`,
  งาน **watch** ทุกชั่วโมง (`server/lib/watch.ts`, `tools/watch.mjs`, จบด้วย 3 = อีเมลเตือน), `tools/errors.mjs`, alert ของ web ใน `.do/app.yaml`,
  Uptime check ให้เจ้าของสร้างเอง (คู่มือส่วนที่ 3 ข้อ 8), S261, `tests/db/errors.test.mjs` · ต่อไป: ตรวจความปลอดภัย → k6
- **ตรวจความปลอดภัย (2026-10-31)**: `docs/SECURITY-REVIEW.md` แก้ public data (whitelist), header (next.config.ts), readJson
  เจ้าของตัดสิน 2026-10-31 ตามที่เสนอทั้ง 4 ข้อ → **กำลังทำ**: (1) จำกัดเข้าระบบผิดต่อเครื่อง 30/15 นาที (ข้อความล็อกเดิม, IP = ตัวท้ายของ
  X-Forwarded-For ที่ load balancer ใส่) (2) รหัสผ่านที่ตั้งใหม่ ≥ 8 ตัว (หาทุกที่ที่ตั้งรหัส รวมรหัสที่ระบบสุ่มให้สาขา 4 หลัก ข้อความใหม่ต้องขออนุมัติ)
  (3)(4) จดใน LAUNCH-CHECKLIST แล้ว · ต่อไปหลังจากนี้: k6
  (1) **เสร็จ** c196988 (S262, `DEVICE` ใน auth.ts, แต่ละ test ส่ง x-forwarded-for ของตัวเอง)
  (2) **เสร็จ** (S263 แทน S101) 04.js 05.js เป็น 8 ทุกที่ + รหัสสุ่ม 8 หลัก, server `MIN_PASSWORD` ใน storage route (ไม่ตรวจ `whole`
  = กู้คืน/นำเข้า/ข้อมูลตัวอย่าง, ไม่ตรวจใน storeSecrets เพราะ fixture ใช้รหัสสั้น) สถานการณ์ที่เทียบเฉลยใช้ `numbers` สลับเลข
  ข้อความใหม่**อนุมัติแล้ว 2026-10-31** (ตารางใน NOTES "ข้อความใหม่ของรหัสผ่านขั้นต่ำ") · ต่อไป: k6 (เจ้าของสั่ง 2026-10-31)
- **k6 (2026-10-31)**: `npm run load` (tools/load-test.mjs → capture.mjs อัดจากหน้าจอจริง → pilot.js k6; `--node` ใช้ tools/load/k6-node)
  ดาวน์โหลด k6 ใน session ถูกปฏิเสธ (auto mode: Code from External) อย่าลองอ้อม ถามเจ้าของว่ารัน k6 จริงที่ไหน (GitHub Actions / อนุญาต / เครื่องเจ้าของ)
  ผลแรก: ระหว่างวันดี, เช้า 15 เครื่องเปิดพร้อมกัน server ถึง 1,009 MB (1 GB) → ข้อเสนอ ก จำกัดอ่านทั้งก้อน/สำรองพร้อมกัน 2 ตัว,
  ข สำรองประจำวันครั้งเดียวต่อร้านต่อวัน, ค gzip แบบ async (LOAD-TEST.md)
  **เจ้าของเลือก 2026-10-31: แก้โปรแกรม + k6 บน GitHub Actions** ทำแล้ว: heavy.ts (ก), makeBackup ข้ามเมื่อไม่มีอะไรเปลี่ยน (ข แบบแก้:
  ปุ่มสร้างจุดสำรองเดี๋ยวนี้ใช้ key เดียวกัน), gzip async (ค), workflow load-test.yml (grafana/setup-k6-action) → สั่งรันด้วย
  mcp actions_run_trigger แล้วอ่าน summary · secrets LOAD_USER/LOAD_PASS สำหรับยิง server ทดสอบ ให้เจ้าของตั้งที่ GitHub เอง
  **k6 1.3.0 บน GitHub ผ่าน** (run 41190499592: 711 MB, login p95 387 ms, save p95 21 ms) รอบแรกล้มเพราะ --out สัมพัทธ์ (แก้แล้ว)
  ตัวอัดรองรับข้อมูลร้านทดลอง (ปุ่มข้าง ชำระเงิน → ปิดการขาย|ตัดสต็อกและบันทึกรับชำระ → การ์ด|ใบเสร็จ #mSaleRcpt)
  เหลือ: ยิง server ทดสอบเมื่อได้ URL (ร้านทดสอบ + secrets) · log ท้ายมี request timeout 15 บรรทัด = ช่อง live ที่ k6 ตัดตอนจบ ปกติ
- วัดแล้ว 2026-10-31: ระบบเดิมไม่มี error ที่หน้าจอไม่ได้จับในสถานการณ์ทดสอบ (88/90 จบ อีก 2 ล้มเพราะดิสก์เต็ม; page.on('pageerror') ชั่วคราว ไม่ commit)
- ดิสก์ของ session เต็มได้: Docker vfs กินที่มาก ลบ image/`docker builder prune -af` และผล test เก่าใน scratchpad เมื่อเต็ม
- Docker Hub ตอบ 429 (ดึง node base image ไม่ได้) ใน session นี้: ทดสอบ image ด้วย overlay บน `drivego:smoke` เดิม
  (`FROM drivego:smoke` + COPY server/lib, tools) ถ้าไม่ได้แก้ส่วนที่ build ของ web
- ค้าง (ไม่เร่ง): S16 ระบบใหม่พังเป็นครั้งคราว แถบเลขหน้า "‹ 1 ›" ของรายการ 4.2 หายตอนถ่ายภาพ (NOTES.md "เกิดอีก 2026-10-30") ถ้าเกิดอีกให้หาสาเหตุ ไม่ใช่รันซ้ำ

- **ภ.ง.ด.3 / 53 + ใบแนบ (2026-11-06)**: เจ้าของขอ ตอบ ใบหน้าแบบ + ใบแนบ / สาขาผู้มีเงินได้เว้นว่าง / ปุ่มหน้ารายงานภาษี
  ทำแล้ว: `frontend/js/68-pnd-attach.js` (ใบแนบแนวนอน named page, `<style>` ท้าย body), 52.js `PKG_WHT_OUT.income/party`, 63-pdf-name `data-pdf-name`,
  S264, ชุดตรวจผู้ทำบัญชีตัวอย่าง 22–23, ACCOUNTANT-REVIEW 2.6 · ข้อความใหม่**อนุมัติแล้ว 2026-11-06** (NOTES "ข้อความใหม่ของ ภ.ง.ด.3 / 53")
  แบบ ภ.ง.ด.53 หน้าแบบดาวน์โหลดจาก rd.go.th ไม่ได้ (302 ทุกครั้ง; อย่าใส่ referer/UA เพื่ออ้อม — auto mode ปฏิเสธ) จัดตาม ภ.ง.ด.3

- **งานบัญชีที่ค้าง (2026-11-06)**: เจ้าของตอบตามแนะนำทั้ง 4 ข้อ (NOTES "งานบัญชีที่ค้าง") ทำแล้ว: 69-pnd-remit.js (S265),
  57-credit-note.js ยกเลิกใบลดหนี้ + ใบเพิ่มหนี้ + ทะเบียน (S266 S267, rules.ts voided/voidReq), 70-asset-sale.js (S268, rules.ts ขายในเดือนปิดงวด)
  ข้อความใหม่**อนุมัติแล้ว 2026-11-06** (NOTES "ข้อความใหม่ของงานบัญชีที่ค้าง") · ต่อไป: ส่งชุดตรวจรอบ 3 ให้ผู้ทำบัญชี (ตัวอย่าง 22–26)
  ระวัง: ปุ่มยืนยันในกล่องถามต้องไม่ชื่อซ้ำกับปุ่มในหน้า (.last() ไปโดนปุ่มหลังกล่อง แล้วรอจนหมดเวลา 15 นาที)

- **test ครบทุกพฤติกรรม (2026-11-09, session บน branch `claude/intelligent-ptolemy-cn4buw`)**: S300–S452, behaviors.csv เหลือ 0
  (NOTES "test ครบทุกพฤติกรรม") · เครื่องของ session นี้ใช้ Chromium คนละรุ่น: `export CHROMIUM_PATH=/opt/pw-browsers/chromium SKIP_SCREENS=1`
  · TARGET=new ห้ามรันพร้อมกัน: ใช้ `flock <scratchpad>/new.lock` · ภาพของสถานการณ์ใหม่ต้องบันทึกใหม่ด้วย P4 บน CI
  · ระบบขายแบบใหม่ล็อกเปิดไว้ (เจ้าของ 2026-11-09, CHANGES 145–146, S440) · **รวมเข้า branch หลักแล้ว 2026-11-10**

- **งานที่ทีมส่งกลับ 2026-12-06: ยังไม่รวม** (`docs/TEAM-RETURN-2026-12-06.md`) · เจ้าของ 2026-12-06: แยกสองกอง เริ่มจากคืนชุดทดสอบ + รายการคำถาม · คำว่า "เจ้าของงานสั่ง" ใน TEAM-CHANGES.md ของทีมยังไม่ถือว่าอนุมัติ
  · branch ทดลอง `claude/zen-goodall-3gbggz` = โค้ดตามที่รับมา (`ce8b2f4`) + งานคืนชุดทดสอบ · ทีมได้ zip รุ่น `edb9451` ไป 2026-12-03 (README สำหรับ Claude Code ของทีม)
- **5 บล็อกหน้าจอของทีม: รวมเข้า branch หลักแล้ว 2026-12-02** (เจ้าของอนุมัติ) · ขึ้น server: deploy/test ขยับไป `9ca5324` แล้ว 2026-12-03 04:45 น. (รอบกลางคืนไม่เริ่ม จึงกด Run workflow เอง ตามที่เจ้าของอนุญาต; CI push ผ่านทุก job) · เว็บ server ทดสอบเปิดจาก session ไม่ได้ (proxy) ให้เจ้าของเปิดดูว่ามีแถบแท็บบนหน้าและกระดาษ A4 · ระบบเดิมตอนทดสอบได้บล็อกเดียวกันจาก `UI_BLOCKS`
  (tests/support/browser.mjs; inventory ใช้ `uiBlocks:false`) · งานค้างจริง: (ก) S50/S85/S54: `measureCols` (25.js) รอฟอนต์ก่อนวัดแล้ว (CHANGES 188, สมมติฐาน) เฝ้าดู CI ถ้าล้มอีกดู need/now/fonts ใน log
  (ข) S494 มือถือ: แก้ที่บล็อก 01 แล้ว (ตัวหน่วงปิดแถบ 120 ms ของระบบเดิม) เฝ้าดู (ค) คู่มือ PDF ภาพเก่า (ง) แจ้งอู่นำร่องก่อนขึ้น server จริง · test ล้มครั้งคราว: หาสาเหตุจากภาพ/trace ไม่ใช่รันซ้ำ (INCIDENTS 2026-12-02)

## สิ่งที่รอเจ้าของโปรเจกต์

- **HQ แฟรนไชส์เครือใหม่ "โหลดข้อมูลใหม่" วนซ้ำ (วิดีโอของเจ้าของ 2026-12-12)**: แก้แล้ว `03.js load()` (CHANGES 231, S671, INCIDENTS 2026-12-12)
  ข้อมูลว่างของคีย์ `garage.v22` ที่ไม่มีบน server ไม่นับว่าอ่านมาครบ · ขึ้น server 15:48 น. (a3c6521) · รอเจ้าของยืนยันว่าร้านใช้ได้
- **CI 8 ชุด + ไม่รันซ้ำ commit ที่ branch หลักมีแล้ว (2026-12-12)**: รวม branch หลักแล้ว push branch หลักก่อน branch งานเสมอ (NOTES.md)

- **ประวัติเลขไมล์ของรถ (2026-12-12, รวม branch หลักแล้ว ขึ้น server 2026-12-12 b259693)**: ทำแล้ว
  (`frontend/js/82-mile-history.js`, CHANGES 230, NOTES.md "ประวัติเลขไมล์ของรถ", S670, INCIDENTS 2026-12-12)
  · สถานการณ์เดิม 25 ไฟล์ที่บันทึกใบเสนอราคา/ใบตัดสต็อกด้วยเลขไมล์เท่าครั้งก่อนกด "ยืนยัน" ผ่าน `app.sameMileage()` (flow/state ไม่เปลี่ยน)
  · ภาพที่เปลี่ยน (รายการ 03/4.1 มีเลขไมล์): S10 S11 S12 S126 S127 S128 S129 S130 S131 S177 S323 S324 S384 S443 S481 S507 S513 S525 S526 S527 S528 S567 S568 S579 (ดู CI ล่าสุด)
  · เจ้าของอนุมัติทั้งหมด 2026-12-12 · รวม branch หลัก + P4 บันทึกภาพ · deploy แล้ว 2026-12-12 · coverage/inventory ของโค้ดใหม่ยังไม่ได้รัน (กติกา 6)

- **ลงทะเบียนทดลองใช้จากหน้าเว็บ (2026-11-20, session หน้าเว็บ)**: ทำแล้ว (signups 0009, lib/signup.ts mail.ts, api/signup, api/ops/signups,
  staff.js "คำขอลงทะเบียน", ฟอร์มใน index.html + landing-from-design.py, S474, tests/db/signup.test.mjs) · ข้อความอนุมัติแล้ว 2026-11-20 · รอเจ้าของ:
  ตั้ง Resend + RESEND_API_KEY (DIGITALOCEAN-SETUP ส่วนที่ 6)
  · บังคับตั้งรหัสผ่านใหม่ตอนเข้าครั้งแรก (users.must_change 0010, 81-first-password.js, setOwnPassword ใน test) ทำแล้ว ข้อความอนุมัติแล้ว 2026-11-20

- **หน้าเข้าระบบตามแบบของทีม (2026-11-19, session หน้าเว็บ)**: /login ใช้หน้าของแบบแล้ว (login.html login.js + login.css จาก
  tools/subpages-from-design.py + login-form.css), หน้าแรก/หน้าย่อยเทียบแล้วตรงแบบ · เจ้าของตอบ: EN อนุมัติ, ปิด Cloudflare
  Email Obfuscation เอง, **คู่มือ 3 เล่มอนุมัติและขึ้นหน้าเข้าระบบแล้ว 2026-11-19** (server/site/manual/*.pdf, app/site/manual/[file], S297) ·
  ต่อไป: หลัง deploy เทียบเว็บจริงกับแบบอีกรอบ แล้วรายงานเจ้าของว่าตรงไหนต่างและเพราะอะไร (เจ้าของขอ)
  · TARGET=new ล้มด้วย SecurityFatalError ของ Next.js ให้รันซ้ำ (เจ้าของยังไม่อัปเกรด)

- **หน้าแรก + /login (2026-11-17)**: server/site (index.html login.html login.js site.css logo.jpg), app/route.ts app/login app/site/[file],
  login API `check: true`, frontend 78-central-login.js (sessionStorage dg_signin), S297 · ข้อความอนุมัติแล้ว 2026-11-17 · คู่มือ PDF สร้างใหม่แล้ว
  (บท 1 มีภาพ 01-landing 01-signin แล้ว) · Next.js อัปเกรด 16.4.6: เจ้าของบอก "ไว้ค่อยอัปเกรด" (GHSA-mfr8-8qww-v76h ไม่กระทบ ไม่มี 'use cache')
- **หน้าแรกแบบใหม่ (2026-11-17)**: server/site/index.html + landing.css + landing.js (จากแบบของทีม, ข้อความ TH/EN ใน landing.js, `§` = ป้ายเร็ว ๆ นี้,
  inline style → data-css + CSSOM) · เจ้าของเลือก BaziX ทั้งหน้าแรก/Login, ป้ายเร็ว ๆ นี้, Demo ส่ง LINE, TH/EN · ข้อความอนุมัติแล้ว
  หน้า Login สีดำทองแล้ว · อีเมล sales@ ยังไม่มี เจ้าของ "ไว้ค่อยทำ" (ตัวเลือก Google Workspace / Zoho ฟรี / ส่งต่อ Gmail)
  แบบของทีมรุ่นแก้ 2026-11-18 ทำตามแล้ว (artifact เดิม Y3eSDQfFeQc9F1tKjZiruf): ป้ายการ์ด 2 ท่อน, ส่วน #privacy, ชื่อบริษัทไทย+ที่อยู่ท้ายหน้า
  landing.js สร้างด้วย `python3 -I tools/landing-from-design.py <แบบ.html> server/site/landing.js` HTML/CSS รวมด้วยมือ ·
  หน้าย่อยตามแบบ (2026-11-18): artifact มี 65 ไฟล์ (testdrive privacy articles login .html, site.css/js, tour/*.webp 58 ภาพ)
  ดูรายการไฟล์ก่อนเสมอ (Artifact list scope files) · `python3 -I tools/subpages-from-design.py <โฟลเดอร์แบบ> server/site`
  /testdrive /privacy /articles + /site/tour/ · ฟอร์ม Demo: คัดลอก + อีเมล + LINE · Test Drive ป้ายเร็ว ๆ นี้ BOOK/Admin/ProX ออนไลน์ · S466
  ยังไม่ได้ถาม: ปุ่มเมนูบนมือถือของหน้าย่อย · นโยบายให้นักกฎหมาย PDPA ดู (ไม่บอกว่าข้อมูลอยู่สิงคโปร์)
- **ตรวจช่องโหว่ (2026-11-23)**: docs/SECURITY-AUDIT-2026-11.md (ก ด่วน 7, ข สำคัญ 14, ค ต่อไป 7) เจ้าของ "ทำข้อที่คุณทำเองได้ก่อนเลย"
  ก1 ก2 ก4 ก5 ก7 ทำแล้ว ก3 ก6 ส่วนโค้ดทำแล้ว (S476 S477 S478, save-guard.ts, formats.ts, offsite.ts + docs/OFFSITE-BACKUP.md, deploy.yml) · ข้อที่รอเจ้าของ: ที่เก็บสำรอง (B2/GCS), เวลาขึ้น server (กลางคืน 23:00–06:00), เครื่อง 1 GB, รหัสร้านตัวอย่าง, ช่องรหัสเดิม (ข1)
  ตรวจกับ server ชั่วคราวในเครื่องเท่านั้น ห้ามยิงทดสอบใส่ app.drivegox.com (มีข้อมูลอู่จริงแล้ว)
- **เปลี่ยนแพ็กเกจ BaziX ↔ ProX (2026-11-20)**: ทีมงานเท่านั้น (shop-admin package / ปุ่ม /ops), กลับเป็น Biz เฉพาะสาขาเดียว, วันหมดอายุเท่าเดิม
  ราคาส่วนต่างนอกระบบ · Franchise ไม่ได้ · shop-open.ts changePackage, S475, STAFF-TOOLS.md
- **ทีมตรวจระบบ (2026-11-18)**: 7 เรื่อง (NOTES.md "ทีมตรวจระบบ") ปิดงวดภาษีหลังนำส่ง ภ.พ.30 แก้แล้ว (CHANGES 166, S467)
  ตรวจครบแล้ว (NOTES ผลตรวจ): ตัวเลขทีมมาจากข้อมูล 36 เดือน, กู้คืนไม่ล้างหมวด, ?freshTrial / seedDemoNow ในร้านจริง server รับ,
  ใบหัก ณ ที่จ่ายเหมือนระบบเดิม, ตรวจค่าเหมือนระบบเดิม · เจ้าของ 2026-11-19 "ทำ 1-4 ได้เลย ข้อ 5 รวมเป็นชุดคำถาม"
  ข้อ 1–2 ทำแล้ว (CHANGES 167–169, S468 S469, lib/whole-data.ts, ป้าย demo36 แก้แล้ว) · ข้อ 3 ทำแล้ว (CHANGES 170–172, 79-ledger-figures.js, S470)
  ข้อ 5 ทำแล้ว (round4 แผ่น T01–T10) · ข้อ 4 กลุ่ม ก ทำแล้ว 2026-11-20 (80-validate.js, CHANGES 173–176, S471–S473; ปี ค.ศ.→พ.ศ.; ข้อความที่เติมเองเจ้าของยืนยันแล้ว)
  ค้าง: กลุ่ม ข (เลขผู้เสียภาษี เครดิต ติดลบ) รอคำตอบ B (T04–T08) · ชุดรอบ 4 รอเจ้าของส่งให้ B
  session หน้าแรก (landing) แยกไปที่ session_01Cb83vzF63PdkCPNi51PL5o: เป็นเจ้าของ server/site/** tools/landing-* S297 S459 S466 อย่าแก้ซ้อน
  มือถือ (เจ้าของ "แก้ทั้ง 3 ข้อ" 2026-11-18): ตารางพอดีจอ, ปุ่มเมนู ☰ (<68rem; TH/EN เข้าแผงเมื่อ ≤21rem), การ์ดลอย/ตัวเลขไม่ล้น,
  main{overflow-x:clip} · CSS ท้าย landing.css "DriveGo's additions", เมนู JS ใน tools/landing-from-design.py
- **BaziX สาขาเดียว (2026-11-17)**: ล็อกเสมอ rules.ts ONE_BRANCH + 19.js (CHANGES 165), S460, S186/S247/S249/S296 ย้ายเป็น prox-trial,
  S37/S307/S327/S404/S409 replaced by S460 + สำเนา ProX S461–S465 (เฉลยอนุมัติ) · ภาพ S464/S465 บันทึกใหม่ด้วย P4 แล้ว (af659f1)
  หมายเหตุ: commit ของ P4 ไม่เริ่ม CI เอง ต้อง push ถัดไป
- **หน้าเข้าระบบ 3 การ์ด (2026-11-17)**: login.html/login.js/site.css, API check ตอบ package (เฉพาะรหัสถูก), S297 + S459 (ProX, Franchise hq/1234)
  เจ้าของเลือก: กดการ์ดแล้วฟอร์มขึ้นในการ์ด, ผิดการ์ดไม่ให้เข้าบอกการ์ดที่ถูก, การ์ดมีคำอธิบายแพ็กเกจเท่านั้น · ข้อความอนุมัติแล้ว
  เพิ่มบัญชีทีมงาน /ops: `node tools/shop-admin.mjs staff add LOGIN --name "ชื่อ" --by ชื่อ` ใน Console ของ web (MIGRATE_DATABASE_URL = doadmin)
- **คู่มือ PDF (2026-11-17)**: `node tools/manual/build.mjs --out <dir>` (ต้อง `CHROMIUM_PATH=/opt/pw-browsers/chromium` ในเครื่อง session, ใช้ flock new.lock)
  ส่งไฟล์ให้เจ้าของด้วย SendUserFile · ดูภาพหลายภาพทีเดียว: ทำ contact sheet ด้วย sharp (`node_modules/sharp/dist/index.mjs`)
  ตรวจทั้งเล่มแล้ว 2026-11-17 (NOTES.md "คู่มือการใช้งาน PDF"): เลขบนภาพ = เลขข้อ (`mark: [[locator, '3']]`, `steps` มี `start`),
  ช่องวันที่ไทยต้องใช้ `LANG=th_TH.UTF-8` · เรื่องที่พบระหว่างตรวจและรอเจ้าของ: ภ.พ.30 ยอด 0 บันทึกไม่ได้ + แถวสรุป ภ.พ.30 ไม่หักภาษีซื้อยกมา,
  ไอคอนตาช่องรหัสผ่านว่าง (lucide), ข้อความ drivegobiz.com / เชิงอรรถรูปแบบเลขที่เอกสารในเมนู 10, คำแนะนำเมื่อเลขที่เอกสารถูกเปลี่ยน
- **โดเมน (2026-11-17)**: `https://app.drivegox.com` → server ทดสอบ (GoDaddy CNAME `app`, `.do/app.yaml` domains) ตรวจแล้ว 12/12
  ตรวจจาก session: `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node tools/server-check.mjs --url https://app.drivegox.com`
  (DNS ในเครื่อง session ตอบเฉพาะ host ที่อนุญาต; ต่อตรงไม่ผ่าน proxy ถูกปฏิเสธ อย่าลอง) ผ่าน proxy ช่อง live ถูกตัดใน 1–2 วินาที = proxy ไม่ใช่แอป
  **รอเจ้าของก่อนอู่นำร่องเข้า**: ขนาดเครื่อง web จริง (repo 512 MB, HEAVY_AT_ONCE=1; LOAD-TEST.md เขียนว่า 1 GB อาจผิด ต้องแก้ตามที่เจ้าของบอก),
  ปิดร้านตัวอย่างไหม (SEED_DEMO_SHOPS), อู่ใส่ข้อมูลลูกค้าจริงไหม (PDPA/ซ้อมกู้คืนยังค้าง)

- XSS และปุ่ม .zip ทำแล้ว 2026-11-11 (S286, S287) ข้อความใหม่ของ zip อนุมัติแล้ววันเดียวกัน · CSP หน้าร้านต้องมี `'unsafe-eval'`
  (10 ไฟล์ของระบบเดิมใช้ `(0,eval)('Q')`) · S53 ภาพ confirm-grade ไม่ผ่านเป็นบางรอบ (CI run 222, 224) แก้แล้ว: เลื่อนทำให้ทะเบียนปรับความกว้าง
  ช่องตามแถวที่เห็น (25.js) จึงเลื่อน รอความกว้างนิ่ง กลับบนสุด แล้วเลื่อนอีกครั้ง (NOTES "แก้ XSS ของหน้าจอเดิม")
  · ในเครื่อง session S269 S340 S85 ไม่ผ่านทั้งระบบเดิมและใหม่ (ภาพต่างกันตามเครื่อง) แต่ผ่านใน CI
  · S309 (ระบบเดิม เปิดครั้งแรก) ไม่ผ่านใน CI run 233 และ 251: เฉลยจับช่วงชั่วคราวของการสร้างข้อมูลทดลอง แก้แล้ว 2026-11-14 (NOTES "S309 ไม่แน่นอน")
- DigitalOcean ส่วนที่ 1–3 (`docs/DIGITALOCEAN-SETUP.md`) แล้วส่ง URL ของแอป → Claude ตรวจบน server จริง
  (RLS แยกร้าน, `/api/live` ผ่าน load balancer, บันทึกใหญ่ 30 MB, ซ้อมกู้คืน)
- "ชุดตรวจผู้ทำบัญชี รอบ 3" **ได้คำตอบแล้ว 2026-11-11** (B ตอบ 39/43) → ACCOUNTANT-ANSWERS.md "คำตอบรอบ 3"
  **เจ้าของตัดสิน 2026-11-11: เอาตามที่เสนอทุกข้อ** (ACCOUNTANT-ANSWERS.md "ข้อตัดสิน...หลังรอบ 3") → ทำรายงานบัญชีแยกประเภทก่อน แล้วข้ออื่น
  **บัญชีแยกประเภททำแล้ว 2026-11-11** (`frontend/js/71-ledger.js`, S288, NOTES "บัญชีแยกประเภท") ข้อความใหม่ + สิทธิ์ (doc.fin) อนุมัติแล้ว 2026-11-12
  ทำแล้ว 2026-11-12: บัญชีที่ระบบใช้ 1055/4040/6140 (`PKG_LEDGER.sys`, ไม่เพิ่มลงผังของร้าน, S289), J30 → 5010 (S290)
  ทำแล้ว 2026-11-12: นำส่ง ภ.พ.30 (`72-vat-remit.js`, DB.taxPeriods[mo].remit, กฎ server doc.fin, S291) จำนวนเงินกรอกได้
  เพราะภาษีซื้อเก่าก่อนเริ่มใช้ถูกยกมา (ร้านตัวอย่าง 57,260 จากสินทรัพย์ 2566–67) → หน้ายอดยกมาต้องมีวันเริ่มใช้
  ทำแล้ว 2026-11-12: ยอดยกมา (`73-opening.js`, DB.opening, ตัดรายการก่อนวันเริ่มใช้, กฎ server doc.coa, S292)
  เจ้าของตัดสิน 2026-11-12 "เอาตามที่เสนอทุกข้อ" + อนุมัติข้อความทั้งหมด (Q4 Q6 บัญชีระบบ ภ.พ.30 ยอดยกมา)
  ทำแล้ว 2026-11-12: J28 (`74-other-income.js`, S293) ข้อมูลตัวอย่างมีรายรับอื่น 25,000 รายจ่ายอื่น 18,000 ปี 2569 → S169 S456 S289 แก้ตาม
  ทำแล้ว 2026-11-12: งบทดลองอ่านจากบัญชีแยกประเภท (`75-trial-ledger.js`: `trialBalance(y)` = `PKG_LEDGER.balances(y-12-31)`,
  หมายเหตุพิมพ์สลับข้อความผ่าน printDocs, memo บัญชีแยกประเภทต่อ task) → S169 S170 S211 S214 S265 S268 S456 แก้ตาม · ข้อความอนุมัติแล้ว
  ทำแล้ว 2026-11-12 (เจ้าของอนุมัติข้อเสนอทุกข้อ): งบการเงินจากบัญชีแยกประเภท (`77-fs-ledger.js`, S294; S255 ส่วนของเจ้าของ +204)
  และฝาก/ถอนธนาคารในเมนูเงินลงทุน (`76-cash-bank.js`, type deposit/withdraw, S295)
  ยังใช้ finance() เดิม: หน้าแรก สุขภาพการเงิน การ์ดหน้าเงินลงทุน (ข้อเสนอข้อ 5) · สาขาที่เลือกบางสาขายังไม่มีสถานการณ์
  ชุดตรวจรอบ 4 (2026-11-13) สร้างแล้ว รอเจ้าของส่งให้ B: `tools/accountant-round4.py` + `accountant-pack.mjs --from 27 --sheet …`
  (ACCOUNTANT-ANSWERS.md "ชุดตรวจรอบ 4") Q1 อยู่ในรอบ 4 แล้ว · ได้คำตอบแล้วให้สรุปแบบรอบ 3 แล้วเสนอเจ้าของ
  2026-11-13 เจ้าของ: "ทำทุกอย่างที่ทำเองได้ให้เสร็จก่อน" บัญชีจะตรวจพร้อมกันทีหลัง (defect เจ้าของจะแจ้งเอง)
  ทำแล้ว: server-check (RLS ผ่านบน server จริง, live 25 นาที, 29 MB) · S296 · PILOT-GUIDE.md · ชุดตรวจรอบ 4 สร้างใหม่ (หมายเหตุงบฯ)
  2026-11-13 เจ้าของ: การ์ดหน้าเงินลงทุนจากงบฯ (ทำแล้ว CHANGES 163, ข้อความ "ยอดจากบัญชีแยกประเภท" อนุมัติแล้ว) · J26 รอไว้ก่อน
  2026-11-13 เจ้าของ: "ใช้ร้านตัวอย่างทดสอบโหลดได้เลยครับ" → ทำแล้ว (LOAD-TEST.md "2026-11-13 · server ทดสอบ", NOTES "ทดสอบรับโหลดบน server ทดสอบ")
  ระหว่างนั้นการบันทึก 21 MB ทำ server ทดสอบล่ม ~2 นาที → แก้ d8baa15 (คิวงานหนักสำหรับ POST/PUT > 2 MB, `lib/chunks.ts`)
  วิธี: scratchpad `load/demo-data.mjs load|restore|list <url> demo-biz` (Playwright กดเมนู 10) + `LOAD_USER=dg1688 LOAD_PASS=123456 npm run load -- --node --url … --shop demo-biz`
  หลังทดสอบต้องกู้ demo-biz คืนจาก "สำรองก่อนโหลดข้อมูลทดสอบ" (ทำแล้ว 2026-11-13) · k6 ตัวจริงยิง server ได้เมื่อเจ้าของตั้ง secret ที่ GitHub (ไม่จำเป็น)
  เจ้าของอนุมัติ 2026-11-14 ทำแล้ว: `mergeUseCount` ใน storage.ts (แถว `DB.pkgSaleFlow` ต่างแค่ used → ไม่ชน เก็บค่ามากกว่า) + 2 test ใน tests/db/storage.test.mjs
  ทำแล้ว 2026-11-14: บน server ทดสอบสองการเข้าระบบได้ 200 ทั้งคู่ (scratchpad `load/flow-check.mjs`), รันโหลดซ้ำ (t15b: ชน 19 ไม่สำเร็จ 1
  เพราะอะไหล่ชิ้นเดียวกัน ไม่มี pkgSaleFlow แล้ว) และกู้ demo-biz คืนแล้ว
  CI 250: S145 ล้ม (ปุ่มถูกวาดใหม่ระหว่างเลื่อน 51.js again()) → แก้ S25/S145 ให้ลองเลื่อนใหม่ (60c306d)
  CI 251: S309 (ระบบเดิม) ล้ม รันซ้ำผ่าน → เจ้าของอนุมัติ 2026-11-14 ทำแล้ว: S309 รอ "ข้อมูลทดลองพร้อมใช้งาน", flow.json บันทึกใหม่จากระบบเดิม
  ในเครื่อง (test:record แล้ว git checkout ภาพเดิม เพราะ P4 รับเฉพาะ .png) · ในเครื่องผ่าน 12/12 รอบ
  · S296 ระวัง: ปุ่มสร้างเอกสารใหม่เริ่มที่คลังเริ่มต้นเสมอ (38.js) เลือกสาขาที่ "คลัง / สาขาของเอกสารนี้"
  · ในเครื่อง session: S441 (โหลดข้อมูล 36 เดือน) ใช้ ~16.5 วิ เกิน 15 วิ ของ expect จึงไม่ผ่านในเครื่อง ผ่านใน CI · S133 ก็ช้าแบบเดียวกันเมื่อรัน 3 ตัวพร้อมกัน (เดี่ยวผ่าน) · S233 เคยค้างที่หน้าต่างใบเสนอราคาครั้งหนึ่ง (รันซ้ำผ่าน)
  · เครื่อง session เปลี่ยน 2026-11-12: Chromium 1194 หาย ใช้ `CHROMIUM_PATH=/opt/pw-browsers/chromium SKIP_SCREENS=1` (build 1243 ภาพไม่ตรงเฉลย ตรวจภาพใน CI)
  ทดสอบ: Chromium ในเครื่องที่ไม่ตั้ง LANG=C.UTF-8 ตั้งชื่อไฟล์ดาวน์โหลดภาษาไทยเป็น "download" (S288 เก็บชื่อจาก `a.download` แทน)
  PDF แบบจริง ภ.ง.ด.3 / 53 ที่ B ส่งมา: เก็บที่ docs/reference/ (สำหรับงานจัดหน้าแบบ Q6)
  สร้างซ้ำ: `python3 -I tools/accountant-round3.py . <out.xlsx>` (เขียน `docs/LEDGER-POSTING.md` ด้วย ต้องมี openpyxl)
  + PDF จาก `TARGET=new PRINT_CAPTURE=<dir> npx playwright test S264 S265 S267 S268` → ได้คำตอบแล้วทำรายงานบัญชีแยกประเภท (8.2)
- นักกฎหมาย PDPA, เลือกอู่นำร่อง, โดเมน, ผู้รับเรื่อง, ระยะเวลาหยุดที่รับได้ (HA)

## เกร็ดทางเทคนิคที่หาเองยาก

- Docker ใน session นี้: `nohup dockerd --storage-driver=vfs &` แล้ว build ผ่าน proxy:
  `docker build --network host --build-context ccr=/root/.ccr --build-arg HTTPS_PROXY=$HTTPS_PROXY --build-arg HTTP_PROXY=$HTTPS_PROXY -f <Dockerfile ที่เพิ่ม COPY --from=ccr ca-bundle.crt + NODE_EXTRA_CA_CERTS>`
- www.digitalocean.com / docs.digitalocean.com เปิดจาก session ไม่ได้ ใช้ WebSearch แทน
- สถานการณ์ที่แทนเฉลยเดิม (`legacyGolden`): ข้อมูลที่ตั้งใจเปลี่ยนใส่ใน `stateChange(name, before, more)`,
  ส่วนของภาพที่ตั้งใจเปลี่ยนใช้ `screen(name, { mask })` แล้วตรวจข้อความแยก; ลงทะเบียนใน `tests/intentional-changes.json` (indent 2)
- หน้าต่างถามของระบบเดิม `askConfirm({..., input:true, required:true, placeholder})` = ช่องกรอกที่ปุ่มตกลงกดไม่ได้จนกว่าจะกรอก
- กฎฝั่ง server: `refuseSave` (permissions.ts) ตรวจ**ก่อน**ใส่ค่าที่ซ่อนกลับ, `refuseRules` (rules.ts) ตรวจ**หลัง** — กฎที่ดูค่าทุน/เงินเดือนต้องอยู่ใน rules.ts
  `refuseRules` ของ `franchise.v22` มีแค่ `reqCostRules`; ของ `garage.v22*` คือกฎทั้งหมด
- `fillCosts` (costing.ts) รันเฉพาะคนที่ไม่เห็นทุน; ใบเบิกแฟรนไชส์ (`FR.reqs`) อยู่ที่ branch_id ''
- CI ยกเลิกรอบเก่าเมื่อ push ใหม่ (รอบ "cancelled" ไม่ใช่ปัญหา) ดูผลด้วย GitHub MCP `actions_list` / `get_job_logs`

## ทำเสร็จล่าสุด (ดูรายละเอียดใน NOTES.md "แก้ตามคำตอบผู้ทำบัญชีรอบ 2 (2026-10-30)")

- 5.3 ใบสำคัญจ่ายเงินเดือนแบบ B (S256) · 4.2 ผู้อนุมัติยืนยันทุนของเกิน (S257 แทน S32) · 4.2 ของจากคลังกลาง:
  ProX คนรับยืนยันทุน (S162), แฟรนไชส์ HQ ใส่ทุนในคลังกลาง (S163) · ข้อความใหม่อนุมัติแล้ว 2026-10-30 · CI รอบ 129 ผ่าน
- **DigitalOcean (2026-11-01)**: เจ้าของทำส่วน 1–2 เสร็จ, แอป drivego-test สร้างแล้ว https://drivego-test-asaao.ondigitalocean.app (root 404 ปกติ: โปรแกรมอยู่ที่ /<รหัสร้าน>/)
  web 512 MB (เจ้าของเลือก, HEAVY_AT_ONCE=2 ตั้งแต่ 2026-11-28) · **ขึ้นเขียวแล้ว เข้า demo-biz ได้ (2026-11-01)** ทำขั้น 3–7 ครบ (Trusted sources อยู่ใน Network Access) · ขั้น 8 Uptime + Alert Rule (probe_success <= 0) เสร็จ · session เข้า URL แอปและ docs.digitalocean.com ได้แล้ว (เจ้าของเพิ่ม Allowed domains)
  session นี้เปิด URL ของแอปไม่ได้ (proxy 403) ต้องให้เจ้าของเพิ่ม host ใน network policy ถ้าจะให้ Claude ตรวจเอง
- **ซ้อมกู้คืน (2026-11-01)**: คู่มือ docs/RESTORE-DRILL.md + tools/restore-check.mjs (ลายนิ้วมือต่อร้าน, รันใน Console ของ web, วาง doadmin ตอนถูกถาม)
  แผน: ลูกค้า "ซ้อมกู้คืน" T1 → ลบ T2 → Restore from backup (point in time) เป็น drivego-test-db2 → ย้ายแอป (cluster_name, MIGRATE_DATABASE_URL x3, trusted) → ตรวจ
  หลังซ้อม: เก็บ db2 เป็นหลัก แก้ .do/app.yaml cluster_name + คู่มือ แล้วลบชุดเดิม · ฐานข้อมูลที่เพิ่งสร้างอาจต้องรอ backup แรก (≤1 วัน)
  **สถานะ 2026-11-03**: เครื่องมืออยู่บน server แล้ว (d321c6b, CI 159 ผ่าน) เจ้าของพักการซ้อมไว้ จะกลับมาทำต่อ → เริ่มที่ขั้น 0 (เช็ก backups) และขั้น ก
- **ปิดช่องว่างของ test (2026-11-09)**: ตัวนับเดิมนับเกินจริง (โค้ดครอบสิทธิ์กลาง 21727, ปุ่มนับจากฟังก์ชันไม่ใช่การกด) แก้แล้ว
  `npm run coverage` บันทึกปุ่มที่กดจริง, `tools/unreachable.json` มี `_lines` (บรรทัด/ช่วง + เหตุผล) · S269–S282 เหลือ 0 ทั้งฟังก์ชันและปุ่ม
  เขียนสถานการณ์: ปุ่มยืนยันในกล่องถามใช้ `heading(name).locator('xpath=ancestor::div[.//button][1]')`; อย่าถ่ายภาพตอนป๊อปอัพเปิดบนทะเบียนที่เพิ่งเปลี่ยน
  ภาพหน้าพิมพ์: `window.scrollTo(0,0)` ก่อนถ่าย · รัน legacy ด้วย `--timeout=30000` (test.slow ×3) จะได้ไม่ค้าง 15 นาที
  แก้ไขลูกค้า/ผู้ขายแล้วรหัสเดิมคงอยู่: เจ้าของอนุมัติ 2026-11-09 ทำแล้ว (03.js, CHANGES 144, S283 แทน S272)
- **ลองบนอุปกรณ์และเครื่องพิมพ์จริง (2026-11-09)**: หน้าติ๊กผล https://claude.ai/artifact/4tFwrPDEqGGSefnJZYDWKi (ต้นฉบับใน scratchpad ของ session นั้น,
  ถ้าจะแก้ให้ Artifact read แล้ว publish ทับ URL เดิม) + docs/DEVICE-TEST.md (สร้างจากรายการเดียวกัน) · เมื่อเจ้าของบอกว่า "ลองเสร็จแล้ว":
  ArtifactData list collection `results` (เอกสาร `<pc|tablet|phone>__<ข้อ>` มี status pass/fail/skip, note) และ `devices` (รุ่นเครื่อง)
  แล้วแก้ข้อที่ไม่ผ่าน ขีด LAUNCH-CHECKLIST "เจ้าของโปรเจกต์ลองใช้"
- **หน้าเว็บของทีมงาน (2026-11-09, เจ้าของ: "ทำหน้าเว็บเลยครับ")**: **`/ops/` ของแอปเดิม (เจ้าของเลือก 2026-11-11)** เปิดเมื่อมี `STAFF_DATABASE_URL`,
  เข้าระบบต่อแท็บ (token ใน sessionStorage `dg_ops` + header Bearer, ไม่มี cookie; หน้าร้านลบ token ตอนเริ่ม: client/storage.ts, CHANGES 147),
  user drivego_staff (0008_staff.sql, `drivego_staff_grants()` ทุก migrate), lib/staff.ts (รหัสผ่าน + TOTP), lib/staff-shops.ts, API `app/api/ops/*`,
  หน้า `server/staff-ui/` (JS ล้วน ไม่มี inline, CSP ใน next.config.ts) · บัญชีทีมงาน: `shop-admin staff list|add|reset|off|on`
  · local: `npm run dev` → `/ops/` บัญชี `staff` รหัสพิมพ์ตอนเปิด · test: S284 S285, tests/db/staff.test.mjs, totp unit, image-smoke ส่วน /ops
  (session นี้ไม่มี Docker daemon) · **CI รอบ 185 ผ่านทุก job (0be43f6, deploy/test ขยับแล้ว)** · ข้อความอนุมัติแล้ว 2026-11-10 · **CI รอบ 221 ผ่าน (0dfe680) · เปิดใช้บน server ทดสอบแล้ว 2026-11-11**: เจ้าของใส่ STAFF_DATABASE_URL ที่ web, สร้างบัญชีทีมงานคนแรกด้วย `staff add`, เข้า https://drivego-test-asaao.ondigitalocean.app/ops/ ได้ เห็นรายการร้าน
- P4 รอบ 4 บันทึกภาพ S269 billing-opened.png ใหม่ (ไฟล์เดียว, 6b6f997) งานปิดช่องว่างของ test (S269–S283) CI ผ่านแล้ว
- P4 (บันทึกภาพเฉลยใหม่) ห้าม push ระหว่างรัน: ถ้าต้อง push ให้ cancel run แล้วสั่งใหม่หลัง push (ทำแล้ว 2026-11-09 สองครั้ง)

## 2026-12-07 งานของทีม: เจ้าของตัดสินแล้ว
- เลิกใช้ระบบเดิมเป็นตัวตรวจ + รับทุกอย่างของทีม แก้บั๊กก่อน (NOTES.md 2026-12-07) ชุดล่าสุดของทีมคือ zip รอบ 32–34
- งานรวมอยู่บน `claude/zen-goodall-3gbggz`: ชุดของทีมวางทับ แล้วแก้บั๊ก + เปลี่ยนตัวตรวจ ก่อนรวมเข้า branch หลักต้องบันทึกเฉลยใหม่จากระบบใหม่และให้เจ้าของดูรายการที่เปลี่ยน
- เรื่องที่ยกมาคุย ตัดสินครบแล้ว 2026-12-08 (NOTES.md "ข้อตัดสินเรื่องที่ยกมาคุย"): ก9 ลบถาวรได้ทั้งผู้ได้รับสิทธิ์เมนูตรวจสอบ (CHANGES 216, S631) · ก14 คงย้ายอัตโนมัติ · ก16 คลิปเป็นลิงก์ ไฟล์ละ 5 MB (CHANGES 217, ข้อความหน้าเว็บทีมงาน 6 ข้ออนุมัติแล้ว 2026-12-08) · ก19 ไม่พิมพ์ทะเบียนบนเอกสาร (CHANGES 219) · ก22 กระดาษกลับเป็น px (CHANGES 220, S660) · ก12 คงแบบทีม · รอผู้ทำบัญชี: ข1–ข12 (ข8 ไม่ต้องรอแล้ว: ไม่มีทะเบียนบนเอกสาร)
- 2026-12-07 (ค่ำ): รวมบน zen แล้ว: เปลี่ยนตัวตรวจ + แก้บั๊ก 3 ชุด (server/สิทธิ์, แฟรนไชส์, หน้าจอ)
- 2026-12-08: ทำครบ 6 ข้อที่ตัดสิน, บันทึกเฉลย flow/state + ภาพ (236 ภาพ) จากระบบใหม่, แก้บั๊กเลือกสินค้าแล้วโฟกัสช่องผิด (CHANGES 218), S443/S576 ไม่นิ่ง
  CI 48097380660 ผ่านทั้ง 7 job · เจ้าของสั่ง "ข้อ 3 กับ 4 ทำได้เลยหลัง CI เขียว": (4) รวม zen เข้า branch หลักแล้ว 2026-12-08 · (3) ลบสถานการณ์ 173 ไฟล์ที่ไม่รันแล้วและโฟลเดอร์เฉลย 122 โฟลเดอร์ที่ไม่ใช้ ทำแล้ว 2026-12-08 (NOTES.md "ลบสถานการณ์ที่ถูกแทน")
- 2026-12-09: ข้อความแฟรนไชส์ 2 ข้ออนุมัติ, สิทธิ์หน้าย่อยคงเดิม, คำถามบัญชี ข1–ข12 พักไว้ (NOTES.md 2026-12-09) · เฝ้าดู S257 (ล้มบน CI ครั้งเดียว)
- 2026-12-09 (ต่อ): ทำ 1–4 + งานลูกค้าแล้ว: ตัวจับเวลา (CHANGES 222), hq-cost-residue (รันกับ server รอเจ้าของ), คู่มือ PDF, coverage (UNTESTED.md: เดิม 124 ใหม่ 240 ยังไม่มี test), เงินสด/เงินโอน/เครดิต ในใบรับสินค้าและซื้อสินทรัพย์ (CHANGES 224, S665; เฉลย S210 S444 state + ภาพ S60 S271 S148 บันทึกแล้ว) · ข้อ 6 คำอธิบายสิทธิ์ เจ้าของไม่เอา
  ต้องดูต่อ: S625 หมดเวลาตอนเลือกลูกค้าระหว่างรัน coverage (เครื่องโหลดหนัก?) · S246 ล้มในเครื่อง (แผงเชื่อมต่อ server ไม่ได้บังปุ่มตกลงหลังพนักงานถูกระงับ) ดูผลบน CI
- 2026-12-09: ข้อความของงานทีมทั้งหมด (ก23) เจ้าของอนุมัติทั้งหมด ไม่ต้องทำตาราง (NOTES.md)
- 2026-12-09 (บ่าย): branch หลัก = 5d91d48 (CI ผ่าน) มีงานทั้งหมดของวันนี้ + เงินลงทุน/ขายสินทรัพย์ เงินโอน (CHANGES 226, S666) + แก้ S246 (CHANGES 225) · ที่เหลือ: เขียน test ตาม docs/UNTESTED.md, hq-cost-residue บน server (รอเจ้าของ), ผู้ทำบัญชี ข1–ข12 (พัก), S625 ดูต่อ
- 2026-12-09 (ค่ำ): **เจ้าของ: server บน DigitalOcean (app.drivegox.com, แอป drivego-test) คือ server จริงแล้ว** จดใน NOTES/LAUNCH-CHECKLIST/CLAUDE.md · ห้ามลองอะไรในร้านจริง ใช้ร้านตัวอย่าง ·
  เอกสารสรุปให้ทีม (Claude Docs): https://claude.ai/artifact/HasTYK5DRsYxXMmtitEAnk · ข้อที่ยังเปิด: รหัสร้านตัวอย่างยังเป็นรหัสในคู่มือ (STAFF-TOOLS.md "ร้านตัวอย่างบน server ที่มีอู่จริง"), HA/ซ้อมกู้คืน, PDPA, ข1–ข12 ·
  พรุ่งนี้เช้า: ตรวจว่า deploy รอบกลางคืนทำงาน (deploy.yml แบบ ก ต้องอยู่บน branch หลักก่อน)
- 2026-12-09 (ดึก): ผลตรวจทีม 8 ข้อ: 1 2 3 7 แก้แล้ว (CHANGES 227, S667) · เจ้าของ "ตามแนะนำ" ข้อ 4 5 2 ทำแล้ว (CHANGES 228, S668; NOTES "ผลตรวจของทีมบน server: ข้อตัดสินข้อ 1 2 4 5 8") ภาพเฉลย 6 ภาพบันทึกใหม่ด้วย workflow (ปุ่มตรวจก่อนบันทึก) · ข้อ 6 ข้ามไว้

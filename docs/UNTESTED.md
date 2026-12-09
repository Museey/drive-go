# แถวใน behaviors.csv ที่ยังไม่มีสถานการณ์ไหนเรียก

ไฟล์นี้สร้างอัตโนมัติด้วย `npm run inventory` จาก coverage ล่าสุด (`npm run coverage`) ห้ามแก้ด้วยมือ
ไม่นับแถวที่กดจากหน้าจอไม่ถึง (`tools/unreachable.json`) ข้อสรุปของแต่ละหมวด (ต้องมีสถานการณ์ / โค้ดที่ไม่ได้ใช้ / ตรวจทางอ้อม)
อยู่ใน [REFEREE-SWITCH.md](REFEREE-SWITCH.md) หัวข้อ 6 ข้อ 3 · รายละเอียดของแต่ละแถว: [behaviors.csv](behaviors.csv)

| | แถว | กดจากหน้าจอไม่ถึง | ถูกเรียกระหว่าง test | **ยังไม่มี test** |
|---|---|---|---|---|
| ระบบเดิม · ฟังก์ชัน (F) | 916 | 64 | 816 | 36 |
| ระบบเดิม · ปุ่มและตัวรับ (H, L) | 1161 | 123 | 950 | 88 |
| ระบบใหม่ · ฟังก์ชัน (NF) | 1575 | 16 | 1375 | 184 |
| ระบบใหม่ · ปุ่มและตัวรับ (NH, NL) | 224 | 0 | 168 | 56 |

## แถวที่บันทึกข้อมูลแต่ยังไม่มี test (ขอบเขตที่กติกา 6 ใช้มาตั้งแต่ 2026-11-09)

| id | ชนิด | ชื่อ / ปุ่ม | ที่อยู่ | บันทึกข้อมูล |
|---|---|---|---|---|
| F0063 | function | `warnDupReceipt` | บรรทัด 8108 · หน้าแรก | ผ่านฟังก์ชันอื่น |
| F0322 | function | `saveInvoiceDoc` | บรรทัด 11120 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0324 | function | `printInvoiceDoc` | บรรทัด 11165 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0325 | function | `openInvoiceById` | บรรทัด 11173 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ผ่านฟังก์ชันอื่น |
| F0326 | function | `cancelCurrentReceipt` | บรรทัด 11183 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ผ่านฟังก์ชันอื่น |
| F0328 | function | `cancelReceiptDoc` | บรรทัด 11202 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0331 | function | `settleInvoiceDoc` | บรรทัด 11256 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0338 | function | `readyQuoteInline` | บรรทัด 11344 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0355 | function | `saveReceipt` | บรรทัด 11591 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0357 | function | `printReceipt` | บรรทัด 11644 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0358 | function | `printReceiptTax` | บรรทัด 11648 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ตรง |
| F0374 | function | `settleBilling` | บรรทัด 11842 · ใบวางบิล | ตรง |
| F0603 | function | `dlOpenDoc` | บรรทัด 16270 · ดูทั้งหมด · รายการเอกสารทุกประเภท | ผ่านฟังก์ชันอื่น |
| F0877 | function | `frHqStockEdit` | บรรทัด 20304 · FRANCHISE LAYER v17 — HQ / HB / SHB | ตรง |
| F0878 | function | `frHqStockDel` | บรรทัด 20305 · FRANCHISE LAYER v17 — HQ / HB / SHB | ตรง |
| F0879 | function | `frHqStockSeed` | บรรทัด 20306 · FRANCHISE LAYER v17 — HQ / HB / SHB | ตรง |
| F0880 | function | `frHqStockAdd` | บรรทัด 20317 · FRANCHISE LAYER v17 — HQ / HB / SHB | ตรง |
| F0902 | function | `dgbSimExpire` | บรรทัด 20662 · js/05.js · DGB — ชั้นคลาวด์จำลอง drivegobiz.com ══ | ตรง |
| F0905 | function | `dgbDemoOwner` | บรรทัด 20711 · js/05.js · DGB — ชั้นคลาวด์จำลอง drivegobiz.com ══ | ตรง |
| H0206 | onclick | บันทึก | บรรทัด 6071 · รายงานเอกสารรอการอนุมัติ (เปิดจากกระดิ่งบนแถบบน หร | ผ่านฟังก์ชันอื่น |
| H0221 | onclick | onclick saveReceipt() | บรรทัด 6198 · รายงานเอกสารรอการอนุมัติ (เปิดจากกระดิ่งบนแถบบน หร | ผ่านฟังก์ชันอื่น |
| H0225 | onclick | พิมพ์ใบเสร็จ / ใบแจ้งหนี้ | บรรทัด 6204 · รายงานเอกสารรอการอนุมัติ (เปิดจากกระดิ่งบนแถบบน หร | ผ่านฟังก์ชันอื่น |
| H0226 | onclick | พิมพ์ใบกำกับภาษี | บรรทัด 6205 · รายงานเอกสารรอการอนุมัติ (เปิดจากกระดิ่งบนแถบบน หร | ผ่านฟังก์ชันอื่น |
| H0238 | onclick | บันทึก | บรรทัด 6275 · รายงานเอกสารรอการอนุมัติ (เปิดจากกระดิ่งบนแถบบน หร | ผ่านฟังก์ชันอื่น |
| H0239 | onclick | พิมพ์ | บรรทัด 6276 · รายงานเอกสารรอการอนุมัติ (เปิดจากกระดิ่งบนแถบบน หร | ผ่านฟังก์ชันอื่น |
| H0395 | onclick | เปิดในหน้าใบเสร็จ | บรรทัด 8566 · หน้าแรก | ผ่านฟังก์ชันอื่น |
| H0445 | onclick | ปิดใบวางบิล | บรรทัด 11967 · ใบวางบิล | ผ่านฟังก์ชันอื่น |
| H0546 | onclick | ⇪ นำเข้ารายการจากทะเบียนสาขาที่เปิดอยู่ | บรรทัด 19312 ·  | ผ่านฟังก์ชันอื่น |
| H0547 | onclick | + เพิ่มสินค้า | บรรทัด 19313 ·  | ผ่านฟังก์ชันอื่น |
| H0593 | onchange | onchange frHqStockEdit(${i},'qty',this.value) | บรรทัด 20297 · FRANCHISE LAYER v17 — HQ / HB / SHB | ผ่านฟังก์ชันอื่น |
| H0594 | onchange | onchange frHqStockEdit(${i},'min',this.value) | บรรทัด 20298 · FRANCHISE LAYER v17 — HQ / HB / SHB | ผ่านฟังก์ชันอื่น |
| H0595 | onchange | onchange frHqStockEdit(${i},'max',this.value) | บรรทัด 20299 · FRANCHISE LAYER v17 — HQ / HB / SHB | ผ่านฟังก์ชันอื่น |
| H0596 | onclick | ✕ | บรรทัด 20300 · FRANCHISE LAYER v17 — HQ / HB / SHB | ผ่านฟังก์ชันอื่น |
| H0611 | onclick | onclick dgbSimExpire() | บรรทัด 20798 · js/05.js · DGB — ชั้นคลาวด์จำลอง drivegobiz.com ══ | ผ่านฟังก์ชันอื่น |
| L0076 | listener:change | $('#ivOpen') | บรรทัด 11281 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ผ่านฟังก์ชันอื่น |
| L0077 | listener:change | $('#rSrc') | บรรทัด 11368 · ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) ห | ผ่านฟังก์ชันอื่น |
| L0090 | listener:change | $('#bnOpen') | บรรทัด 11930 · ใบวางบิล | ผ่านฟังก์ชันอื่น |
| L0099 | listener:load | rd | บรรทัด 12212 · ตั้งค่า / ข้อมูล | ผ่านฟังก์ชันอื่น |
| L0267 | listener:click | bar | บรรทัด 23909 · js/17.js · Document toolbar (pilot: 04 receipt / 4 | ผ่านฟังก์ชันอื่น |
| L0269 | listener:click | side | บรรทัด 23948 · js/17.js · Document toolbar (pilot: 04 receipt / 4 | ผ่านฟังก์ชันอื่น |
| L0273 | listener:click | pay | บรรทัด 24119 · js/17.js · Document toolbar (pilot: 04 receipt / 4 | ผ่านฟังก์ชันอื่น |
| NL0008 | listener:input | RP | js/57-credit-note.js:481 | ผ่านฟังก์ชันอื่น |
| NL0009 | listener:change | RP | js/57-credit-note.js:482 | ผ่านฟังก์ชันอื่น |
| NL0018 | listener:change | td.firstChild | js/59-stock-fifo.js:301 | ผ่านฟังก์ชันอื่น |
| NF0473 | method | `DOCS.mGREdit.reopen` | js/67-live.js:55 | ผ่านฟังก์ชันอื่น |
| NF0475 | method | `DOCS.mBillingEdit.reopen` | js/67-live.js:56 | ผ่านฟังก์ชันอื่น |
| NF0477 | method | `DOCS.mClaimEdit.reopen` | js/67-live.js:57 | ผ่านฟังก์ชันอื่น |
| NF0479 | method | `DOCS.mIssueEdit.reopen` | js/67-live.js:58 | ผ่านฟังก์ชันอื่น |
| NF0481 | method | `DOCS.mCountEdit.reopen` | js/67-live.js:59 | ผ่านฟังก์ชันอื่น |
| NF0487 | method | `DOCS.mReceiptEdit.reopen` | js/67-live.js:62 | ผ่านฟังก์ชันอื่น |
| NF0489 | method | `DOCS.mInvoiceEdit.reopen` | js/67-live.js:63 | ผ่านฟังก์ชันอื่น |
| NF0497 | method | `DOCS.mCredit.reopen` | js/67-live.js:70 | ผ่านฟังก์ชันอื่น |
| NF0501 | method | `DOCS.mBnPay.reopen` | js/67-live.js:73 | ผ่านฟังก์ชันอื่น |
| NF0513 | method | `DOCS.mExp.reopen` | js/67-live.js:79 | ผ่านฟังก์ชันอื่น |
| NF0515 | method | `DOCS.mAsset.reopen` | js/67-live.js:80 | ผ่านฟังก์ชันอื่น |
| NF0517 | method | `DOCS.mCap.reopen` | js/67-live.js:81 | ผ่านฟังก์ชันอื่น |
| NF0542 | method | `REDRAW.receipt` | js/67-live.js:133 | ผ่านฟังก์ชันอื่น |
| NF0549 | method | `REDRAW.techroom` | js/67-live.js:134 | ผ่านฟังก์ชันอื่น |
| NL0035 | listener:click | b | js/67-live.js:106 | ผ่านฟังก์ชันอื่น |
| NL0038 | listener:drivego:rights | window | js/67-live.js:147 | ผ่านฟังก์ชันอื่น |
| NL0054 | listener:click | box.querySelector('#dgFirstPassOut') | js/81-first-password.js:74 | ผ่านฟังก์ชันอื่น |
| NF0852 | method | `buy` | js/90-dg-subtabs.js:95 | ผ่านฟังก์ชันอื่น |
| NL0058 | listener:click | pane | js/90-dg-subtabs.js:150 | ผ่านฟังก์ชันอื่น |
| NL0068 | listener:click | pane | js/90-dg-subtabs.js:261 | ผ่านฟังก์ชันอื่น |
| NL0091 | listener:change | inp | js/91-dg-paper.js:283 | ผ่านฟังก์ชันอื่น |
| NF1014 | method | `commit` | js/93-dg-grid.js:145 | ผ่านฟังก์ชันอื่น |
| NL0098 | listener:change | $('.inc') | js/93-dg-grid.js:80 | ผ่านฟังก์ชันอื่น |
| NL0099 | listener:change | $('.sz') | js/93-dg-grid.js:81 | ผ่านฟังก์ชันอื่น |
| NL0100 | listener:click | $('.pg') | js/93-dg-grid.js:82 | ผ่านฟังก์ชันอื่น |
| NF1044 | method | `go` | js/94-dg-ux.js:212 | ผ่านฟังก์ชันอื่น |
| NF1045 | method | `go` | js/94-dg-ux.js:215 | ผ่านฟังก์ชันอื่น |
| NF1113 | method | `window.DG_REG.reset` | js/94-dg-ux.js:757 | ผ่านฟังก์ชันอื่น |
| NF1214 | method | `OPEN.quote` | js/94-dg-ux.js:1264 | ผ่านฟังก์ชันอื่น |
| NF1215 | method | `OPEN.cut` | js/94-dg-ux.js:1265 | ผ่านฟังก์ชันอื่น |
| NF1217 | method | `OPEN.rc` | js/94-dg-ux.js:1267 | ผ่านฟังก์ชันอื่น |
| NF1218 | method | `OPEN.tax` | js/94-dg-ux.js:1268 | ผ่านฟังก์ชันอื่น |
| NF1219 | method | `OPEN.rcd` | js/94-dg-ux.js:1269 | ผ่านฟังก์ชันอื่น |
| NF1220 | method | `OPEN.invd` | js/94-dg-ux.js:1269 | ผ่านฟังก์ชันอื่น |
| NF1221 | method | `OPEN.bn` | js/94-dg-ux.js:1270 | ผ่านฟังก์ชันอื่น |
| NF1222 | method | `OPEN.gr` | js/94-dg-ux.js:1270 | ผ่านฟังก์ชันอื่น |
| NF1223 | method | `OPEN.exp` | js/94-dg-ux.js:1271 | ผ่านฟังก์ชันอื่น |
| NF1224 | method | `OPEN.asset` | js/94-dg-ux.js:1271 | ผ่านฟังก์ชันอื่น |
| NF1225 | method | `OPEN.claim` | js/94-dg-ux.js:1272 | ผ่านฟังก์ชันอื่น |
| NF1226 | method | `OPEN.cclaim` | js/94-dg-ux.js:1273 | ผ่านฟังก์ชันอื่น |
| NF1227 | method | `OPEN.issue` | js/94-dg-ux.js:1274 | ผ่านฟังก์ชันอื่น |
| NF1228 | method | `OPEN.count` | js/94-dg-ux.js:1274 | ผ่านฟังก์ชันอื่น |
| NF1229 | method | `OPEN.move` | js/94-dg-ux.js:1275 | ผ่านฟังก์ชันอื่น |
| NF1230 | method | `OPEN.warn` | js/94-dg-ux.js:1276 | ผ่านฟังก์ชันอื่น |
| NF1242 | method | `open` | js/94-dg-ux.js:1296 | ผ่านฟังก์ชันอื่น |
| NF1266 | method | `open` | js/94-dg-ux.js:1379 | ผ่านฟังก์ชันอื่น |
| NF1283 | function | `mount` | js/94-dg-ux.js:1485 | ผ่านฟังก์ชันอื่น |
| NF1286 | function | `load` | js/94-dg-ux.js:1517 | ผ่านฟังก์ชันอื่น |
| NF1288 | function | `add` | js/94-dg-ux.js:1542 | ตรง |
| NF1319 | function | `visits` | js/94-dg-ux.js:1680 | ผ่านฟังก์ชันอื่น |
| NF1323 | function | `visits1` | js/94-dg-ux.js:1686 | ผ่านฟังก์ชันอื่น |
| NF1327 | const function | `set` | js/94-dg-ux.js:1715 | ผ่านฟังก์ชันอื่น |
| NF1328 | method | `enter` | js/94-dg-ux.js:1716 | ผ่านฟังก์ชันอื่น |
| NF1474 | method | `OPEN.req` | js/94-dg-ux.js:2678 | ผ่านฟังก์ชันอื่น |
| NF1476 | method | `OPEN.tax` | js/94-dg-ux.js:2680 | ผ่านฟังก์ชันอื่น |
| NF1498 | function | `openPrint` | js/94-dg-ux.js:2799 | ผ่านฟังก์ชันอื่น |
| NL0113 | listener:click | box | js/94-dg-ux.js:253 | ผ่านฟังก์ชันอื่น |
| NL0115 | listener:click | btn | js/94-dg-ux.js:325 | ผ่านฟังก์ชันอื่น |
| NL0116 | listener:change | pop | js/94-dg-ux.js:326 | ผ่านฟังก์ชันอื่น |
| NL0117 | listener:click | pop | js/94-dg-ux.js:328 | ผ่านฟังก์ชันอื่น |
| NL0125 | listener:input | inp | js/94-dg-ux.js:879 | ผ่านฟังก์ชันอื่น |
| NL0128 | listener:click | inp | js/94-dg-ux.js:893 | ผ่านฟังก์ชันอื่น |
| NL0129 | listener:dblclick | inp | js/94-dg-ux.js:896 | ผ่านฟังก์ชันอื่น |
| NL0143 | listener:input | pane | js/94-dg-ux.js:1502 | ผ่านฟังก์ชันอื่น |
| NL0144 | listener:change | pane | js/94-dg-ux.js:1503 | ผ่านฟังก์ชันอื่น |
| NL0145 | listener:click | pane | js/94-dg-ux.js:1508 | ผ่านฟังก์ชันอื่น |
| NL0154 | listener:input | inp | js/94-dg-ux.js:1717 | ผ่านฟังก์ชันอื่น |
| NL0155 | listener:focus | inp | js/94-dg-ux.js:1718 | ผ่านฟังก์ชันอื่น |
| NL0156 | listener:click | pane | js/94-dg-ux.js:1719 | ผ่านฟังก์ชันอื่น |
| NL0174 | listener:input | box | js/94-dg-ux.js:2427 | ผ่านฟังก์ชันอื่น |
| NL0179 | listener:click | b | js/94-dg-ux.js:2750 | ผ่านฟังก์ชันอื่น |
| NL0181 | listener:click | ov | js/94-dg-ux.js:2811 | ผ่านฟังก์ชันอื่น |
| NL0186 | listener:change | $('dgPxLibCat') | js/94-dg-ux.js:2958 | ผ่านฟังก์ชันอื่น |
| NL0187 | listener:change | $('dgPxLibSize') | js/94-dg-ux.js:2959 | ผ่านฟังก์ชันอื่น |
| NL0188 | listener:load | img | js/03.js:1577 | ผ่านฟังก์ชันอื่น |
| NL0189 | listener:load | rd | js/03.js:1575 | ผ่านฟังก์ชันอื่น |
| NL0194 | listener:change | $('#rVat') | js/03.js:3937 | ผ่านฟังก์ชันอื่น |
| NL0197 | listener:change | $('#curUser') | js/03.js:6451 | ผ่านฟังก์ชันอื่น |
| NL0198 | listener:change | sel | js/04.js:717 | ผ่านฟังก์ชันอื่น |
| NL0200 | listener:click | switchAccount | js/06.js:183 | ผ่านฟังก์ชันอื่น |

## ระบบเดิม (ตามส่วนของไฟล์ระบบเดิม)

### ส่วนที่ 1 · บริหารลูกค้า · บรรทัด 4143 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0007 | onclick | พิมพ์แบบฟอร์มเปล่า | 4148 |  |

### P1 DRIVEGO PROX · ECOSYSTEM · บรรทัด 4414 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0052 | onclick | พิมพ์แบบฟอร์ม | 4549 |  |

### เคลมสินค้า · บรรทัด 4619 (3)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0059 | onclick | onclick renderClaimList() | 4649 |  |
| H0061 | onclick | onclick renderIssueList() | 4693 |  |
| H0063 | onclick | onclick renderCountList() | 4738 |  |

### PURCHASE · บรรทัด 4803 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0069 | onclick | พิมพ์ฟอร์มเปล่า | 4816 |  |
| H0070 | onclick | onclick renderGRList() | 4840 |  |

### ฟอร์มใบรับสินค้า (ป๊อปอัพ) · บรรทัด 4969 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0083 | onclick | พิมพ์ฟอร์มเปล่า | 4979 |  |

### VENDOR · บรรทัด 5057 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0097 | onclick | onclick renderVen() | 5068 |  |

### QUOTE · บรรทัด 5175 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0105 | onclick | พิมพ์ฟอร์มเปล่า | 5187 |  |

### RECEIPT · บรรทัด 5575 (5)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0163 | onclick | ดูทั้งหมด | 5587 |  |
| H0164 | onclick | พิมพ์ฟอร์มเปล่า | 5588 |  |
| H0173 | onclick | onclick pkgRenderInv() | 5771 |  |
| H0174 | onclick | onclick pkgRenderRcp() | 5803 |  |
| H0176 | onclick | onclick pkgRenderWhtOut() | 5869 |  |

### รายงานเอกสารรอการอนุมัติ (เปิดจากกระดิ่งบนแถบบน หรือกล่องเตือนหน้าแรก) · บรรทัด 6035 (26)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0204 | onclick | ✕ | 6065 |  |
| H0206 | onclick | บันทึก | 6071 | ผ่านฟังก์ชันอื่น |
| H0210 | onclick | ปิด | 6076 |  |
| H0212 | onchange | บัตรเครดิต | 6105 |  |
| H0213 | onchange | เช็ค | 6106 |  |
| H0214 | oninput | oninput autoPaidSync() | 6113 |  |
| H0215 | oninput | oninput autoPaidSync() | 6114 |  |
| H0216 | oninput | oninput autoPaidSync() | 6115 |  |
| H0217 | oninput | oninput autoPaidSync() | 6116 |  |
| H0218 | oninput | oninput calcReceipt() | 6135 |  |
| H0220 | onclick | + เพิ่มบรรทัดค่าแรง / ค่าบริการ | 6173 |  |
| H0221 | onclick | onclick saveReceipt() | 6198 | ผ่านฟังก์ชันอื่น |
| H0222 | onclick | onclick mSheetScroll('mReceiptEdit',0) | 6199 |  |
| H0223 | onclick | onclick mSheetScroll('mReceiptEdit',1) | 6200 |  |
| H0224 | onclick | onclick mSheet('rMore') | 6201 |  |
| H0225 | onclick | พิมพ์ใบเสร็จ / ใบแจ้งหนี้ | 6204 | ผ่านฟังก์ชันอื่น |
| H0226 | onclick | พิมพ์ใบกำกับภาษี | 6205 | ผ่านฟังก์ชันอื่น |
| H0227 | onclick | สร้างใบใหม่ | 6206 |  |
| H0228 | onclick | ปิดหน้าต่าง | 6207 |  |
| H0238 | onclick | บันทึก | 6275 | ผ่านฟังก์ชันอื่น |
| H0239 | onclick | พิมพ์ | 6276 | ผ่านฟังก์ชันอื่น |
| H0240 | onclick | ปิด | 6277 |  |
| H0241 | onchange | onchange onInvoiceCustOrTypeChange() | 6286 |  |
| H0242 | onchange | onchange onInvoiceCustOrTypeChange() | 6289 |  |
| H0243 | oninput | oninput renderInvoiceItems() | 6301 |  |
| H0244 | onclick | ดึงรายการทั้งหมด | 6302 |  |

### หน้าแรก · บรรทัด 8055 (7)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0063 | function | `warnDupReceipt` | 8108 | ผ่านฟังก์ชันอื่น |
| H0393 | onclick | ตรวจสอบเอกสาร | 8551 |  |
| H0395 | onclick | เปิดในหน้าใบเสร็จ | 8566 | ผ่านฟังก์ชันอื่น |
| H0396 | onclick | ตรวจสอบเอกสาร | 8567 |  |
| H0397 | onclick | บันทึกรับชำระ | 8568 |  |
| H0398 | onclick | ตรวจสอบเอกสาร | 8581 |  |
| H0399 | onclick | บันทึกชำระเงินผู้ขาย | 8582 |  |

### ตัดแถวตามจำนวนที่เลือก + ปุ่มแบ่งหน้า · บรรทัด 10146 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0052 | listener:change | $('#qCust') | 10332 |  |

### ช่อง "เปิดเอกสารที่บันทึกไว้" ทั้ง 9 จุด · บรรทัด 10450 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0251 | const function | `cN` | 10457 |  |

### ใบเสร็จรับเงิน / ใบกำกับภาษี · บรรทัด 10810 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0293 | function | `newReceipt` | 10819 |  |

### ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) หรือใบเสนอราคา (ที่ยังไม่ออกใบเสร็จ) · บรรทัด 11038 (33)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0316 | function | `onInvoiceCustOrTypeChange` | 11071 |  |
| F0317 | function | `pullInvoiceRefs` | 11077 |  |
| F0318 | function | `toggleInvoiceLine` | 11087 |  |
| F0321 | function | `collectInvoice` | 11116 |  |
| F0322 | function | `saveInvoiceDoc` | 11120 | ตรง |
| F0323 | function | `sheetInvoiceDoc` | 11134 |  |
| F0324 | function | `printInvoiceDoc` | 11165 | ตรง |
| F0325 | function | `openInvoiceById` | 11173 | ผ่านฟังก์ชันอื่น |
| F0326 | function | `cancelCurrentReceipt` | 11183 | ผ่านฟังก์ชันอื่น |
| F0328 | function | `cancelReceiptDoc` | 11202 | ตรง |
| F0331 | function | `settleInvoiceDoc` | 11256 | ตรง |
| F0335 | function | `closeReceiptForm` | 11308 |  |
| F0337 | function | `loadFromQuote` | 11331 |  |
| F0338 | function | `readyQuoteInline` | 11344 | ตรง |
| F0340 | function | `autoPaidSync` | 11388 |  |
| F0341 | function | `blankRLine` | 11398 |  |
| F0344 | function | `addRLine` | 11401 |  |
| F0345 | function | `delRLine` | 11403 |  |
| F0350 | function | `updateRAmounts` | 11505 |  |
| F0355 | function | `saveReceipt` | 11591 | ตรง |
| F0357 | function | `printReceipt` | 11644 | ตรง |
| F0358 | function | `printReceiptTax` | 11648 | ตรง |
| H0441 | onchange | `} | 11103 |  |
| H0442 | onclick | × | 11446 |  |
| L0076 | listener:change | $('#ivOpen') | 11281 | ผ่านฟังก์ชันอื่น |
| L0077 | listener:change | $('#rSrc') | 11368 | ผ่านฟังก์ชันอื่น |
| L0080 | listener:change | $('#'+id) | 11383 |  |
| L0081 | listener:change | $('#pCredit') | 11384 |  |
| L0083 | listener:change | el | 11448 |  |
| L0084 | listener:input | el | 11454 |  |
| L0085 | listener:input | el | 11455 |  |
| L0086 | listener:input | el | 11456 |  |
| L0087 | listener:input | el | 11457 |  |

### ใบวางบิล · บรรทัด 11696 (3)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0374 | function | `settleBilling` | 11842 | ตรง |
| H0445 | onclick | ปิดใบวางบิล | 11967 | ผ่านฟังก์ชันอื่น |
| L0090 | listener:change | $('#bnOpen') | 11930 | ผ่านฟังก์ชันอื่น |

### ตั้งค่า / ข้อมูล · บรรทัด 12015 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0099 | listener:load | rd | 12212 | ผ่านฟังก์ชันอื่น |

### บัญชี - การเงิน · บรรทัด 14265 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0463 | onclick | ชำระเงิน | 14544 |  |
| L0113 | listener:input | src | 14551 |  |

### รายงานภาษีขาย / ภาษีซื้อ — แบ่งหน้าครั้งละ 10 ฉบับ · บรรทัด 15151 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0523 | function | `taxBuyGoPage` | 15181 |  |

### ดูทั้งหมด · รายการเอกสารทุกประเภท · บรรทัด 16210 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0603 | function | `dlOpenDoc` | 16270 | ผ่านฟังก์ชันอื่น |

### (ไม่มีชื่อ) · บรรทัด 19274 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| H0546 | onclick | ⇪ นำเข้ารายการจากทะเบียนสาขาที่เปิดอยู่ | 19312 | ผ่านฟังก์ชันอื่น |
| H0547 | onclick | + เพิ่มสินค้า | 19313 | ผ่านฟังก์ชันอื่น |

### FRANCHISE LAYER v17 — HQ / HB / SHB · บรรทัด 19371 (8)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0877 | function | `frHqStockEdit` | 20304 | ตรง |
| F0878 | function | `frHqStockDel` | 20305 | ตรง |
| F0879 | function | `frHqStockSeed` | 20306 | ตรง |
| F0880 | function | `frHqStockAdd` | 20317 | ตรง |
| H0593 | onchange | onchange frHqStockEdit(${i},'qty',this.value) | 20297 | ผ่านฟังก์ชันอื่น |
| H0594 | onchange | onchange frHqStockEdit(${i},'min',this.value) | 20298 | ผ่านฟังก์ชันอื่น |
| H0595 | onchange | onchange frHqStockEdit(${i},'max',this.value) | 20299 | ผ่านฟังก์ชันอื่น |
| H0596 | onclick | ✕ | 20300 | ผ่านฟังก์ชันอื่น |

### js/05.js · DGB — ชั้นคลาวด์จำลอง drivegobiz.com ══  · บรรทัด 20485 (5)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| F0885 | function | `dgbDaysLeft` | 20496 |  |
| F0886 | function | `dgbLicActive` | 20499 |  |
| F0902 | function | `dgbSimExpire` | 20662 | ตรง |
| F0905 | function | `dgbDemoOwner` | 20711 | ตรง |
| H0611 | onclick | onclick dgbSimExpire() | 20798 | ผ่านฟังก์ชันอื่น |

### js/06.js · Presentation adapter only. Business operations remain in the original scripts.  · บรรทัด 20913 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0200 | listener:click | quick | 21094 |  |

### js/12.js · Kits in 03 quotes / 04 receipts / 4.4 retail, price-edit permission, and the linear quote  · บรรทัด 21595 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0239 | listener:input | el | 21660 |  |

### js/15.js · 4.4 ตัดสต็อกสินค้า (user 2026-10-03, WAREHOUSE-PLAN.md) — 4.4 ขายหน้าร้าน and 4.5 ตัดสต็อก · บรรทัด 21987 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0248 | listener:click | box | 22230 |  |
| L0249 | listener:keydown | document | 22231 |  |

### js/17.js · Document toolbar (pilot: 04 receipt / 4.4). Before the first save only window-level button · บรรทัด 23866 (9)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0266 | listener:change | bar | 23900 |  |
| L0267 | listener:click | bar | 23909 | ผ่านฟังก์ชันอื่น |
| L0269 | listener:click | side | 23948 | ผ่านฟังก์ชันอื่น |
| L0270 | listener:click | payOpenBtn | 23974 |  |
| L0271 | listener:input | pay | 24110 |  |
| L0272 | listener:change | pay | 24114 |  |
| L0273 | listener:click | pay | 24119 | ผ่านฟังก์ชันอื่น |
| L0274 | listener:keydown | pay | 24141 |  |
| L0275 | listener:change | document.getElementById('payMethods') | 24148 |  |

### js/39.js · หัวทะเบียนแบบใหม่ (user 2026-10-06, mockups/register-layout.html — chosen design, summary  · บรรทัด 27671 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0389 | listener:click | b | 27812 |  |

### js/42.js · Copy-only presentation layer. No record, permission or financial values are changed.  · บรรทัด 27943 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0394 | listener:click | custSearchButton | 27963 |  |

### js/53.js · ระบบขายแบบใหม่ · reports. Phase 1 = the page "11.5 ระบบขายแบบใหม่" only (SALE-FLOW-TECH.md · บรรทัด 31705 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| L0516 | listener:click | el | 31840 |  |
| L0517 | listener:change | el | 31842 |  |

## ระบบใหม่ (ตามไฟล์ใน frontend/)

### `js/56-tax-period.js` · DriveGo new system (task 3.3, decisions F2, T2–T5): closing a month's VAT — "ปิดงวดภาษี". (2 จาก 22)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0010 | const function | `same` | 26 |  |
| NF0011 | const function | `pick` | 27 |  |

### `js/57-credit-note.js` · DriveGo new system (task 3.3, decisions F2, T6–T10): sales credit notes — "ใบลดหนี้". (4 จาก 90)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0064 | assigned function | `S.adjDel` | 150 |  |
| NF0093 | const function | `VOIDREQ` | 430 |  |
| NL0008 | listener:input | RP | 481 | ผ่านฟังก์ชันอื่น |
| NL0009 | listener:change | RP | 482 | ผ่านฟังก์ชันอื่น |

### `js/59-stock-fifo.js` · DriveGo new system (task 3.6, decisions R9–R11 and F4, owner's answers 2026-10-25): stock and its FIFO cost. (4 จาก 65)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0176 | method | `onNo` | 193 |  |
| NF0188 | method | `onYes` | 280 |  |
| NF0189 | method | `onNo` | 283 |  |
| NL0018 | listener:change | td.firstChild | 301 | ผ่านฟังก์ชันอื่น |

### `js/60-payroll.js` · DriveGo new system (task 3.7, decisions R12, R13, F5, X2 and the owner's answers 2026-10-25): payroll and social securit (1 จาก 97)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0233 | method | `onNo` | 91 |  |

### `js/63-pdf-name.js` · DriveGo new system (task 3.14, decision F9 and the owner's answers 14.1–14.4 of 2026-10-26): the browser's print (1 จาก 19)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0396 | method | `window.PKG_PDF_NAME.nameOf` | 100 |  |

### `js/64-prox-online.js` · DriveGo new system (task 3.12, decisions R18 = ข, F8 = ก and the owner's answers 12.1–12.8 of 2026-10-26): ProX online (2 จาก 25)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0402 | function | `noSale` | 36 |  |
| NF0412 | assigned function | `pay.close` | 135 |  |

### `js/65-licence.js` · DriveGo new system (task 3.15, decision A2 and the owner's answers 15.1–15.9): the shop's licence is DriveGo's, (3 จาก 23)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0030 | listener:error | x | 20 |  |
| NF0434 | assigned function | `window.dgbSimExpire` | 56 |  |
| NF0439 | method | `window.PKG_LICENCE.get` | 78 |  |

### `js/67-live.js` · DriveGo new system (task 3.10, decision Q8, the owner's answers 10.1–10.7): the screens' side of seeing other (74 จาก 110)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0450 | method | `PANE.cust` | 32 |  |
| NF0451 | method | `PANE.receipt` | 32 |  |
| NF0457 | method | `PANE.techroom` | 33 |  |
| NF0466 | const function | `byNo` | 50 |  |
| NF0467 | const function | `title` | 51 |  |
| NF0470 | method | `DOCS.mSale.keys` | 54 |  |
| NF0471 | method | `DOCS.mSale.reopen` | 54 |  |
| NF0472 | method | `DOCS.mGREdit.keys` | 55 |  |
| NF0473 | method | `DOCS.mGREdit.reopen` | 55 | ผ่านฟังก์ชันอื่น |
| NF0474 | method | `DOCS.mBillingEdit.keys` | 56 |  |
| NF0475 | method | `DOCS.mBillingEdit.reopen` | 56 | ผ่านฟังก์ชันอื่น |
| NF0476 | method | `DOCS.mClaimEdit.keys` | 57 |  |
| NF0477 | method | `DOCS.mClaimEdit.reopen` | 57 | ผ่านฟังก์ชันอื่น |
| NF0478 | method | `DOCS.mIssueEdit.keys` | 58 |  |
| NF0479 | method | `DOCS.mIssueEdit.reopen` | 58 | ผ่านฟังก์ชันอื่น |
| NF0480 | method | `DOCS.mCountEdit.keys` | 59 |  |
| NF0481 | method | `DOCS.mCountEdit.reopen` | 59 | ผ่านฟังก์ชันอื่น |
| NF0482 | method | `DOCS.mCClaim.keys` | 60 |  |
| NF0483 | method | `DOCS.mCClaim.reopen` | 60 |  |
| NF0484 | method | `DOCS.mMove.keys` | 61 |  |
| NF0485 | method | `DOCS.mMove.reopen` | 61 |  |
| NF0486 | method | `DOCS.mReceiptEdit.keys` | 62 |  |
| NF0487 | method | `DOCS.mReceiptEdit.reopen` | 62 | ผ่านฟังก์ชันอื่น |
| NF0488 | method | `DOCS.mInvoiceEdit.keys` | 63 |  |
| NF0489 | method | `DOCS.mInvoiceEdit.reopen` | 63 | ผ่านฟังก์ชันอื่น |
| NF0490 | method | `DOCS.mSaleInv.keys` | 64 |  |
| NF0491 | method | `DOCS.mSaleRcpt.keys` | 66 |  |
| NF0492 | method | `DOCS.mSaleAdj.keys` | 68 |  |
| NF0493 | method | `DOCS.mSaleAdj.reopen` | 68 |  |
| NF0494 | method | `DOCS.mTaxDoc.keys` | 69 |  |
| NF0495 | method | `DOCS.mTaxDoc.reopen` | 69 |  |
| NF0496 | method | `DOCS.mCredit.keys` | 70 |  |
| NF0497 | method | `DOCS.mCredit.reopen` | 70 | ผ่านฟังก์ชันอื่น |
| NF0498 | method | `DOCS.mPartPay.keys` | 71 |  |
| NF0499 | method | `DOCS.mPartPay.reopen` | 72 |  |
| NF0500 | method | `DOCS.mBnPay.keys` | 73 |  |
| NF0501 | method | `DOCS.mBnPay.reopen` | 73 | ผ่านฟังก์ชันอื่น |
| NF0503 | method | `DOCS.mCust.reopen` | 74 |  |
| NF0504 | method | `DOCS.mVen.keys` | 75 |  |
| NF0505 | method | `DOCS.mVen.reopen` | 75 |  |
| NF0506 | method | `DOCS.mStock.keys` | 76 |  |
| NF0507 | method | `DOCS.mStock.reopen` | 76 |  |
| NF0508 | method | `DOCS.mImg.keys` | 77 |  |
| NF0509 | method | `DOCS.mImg.reopen` | 77 |  |
| NF0511 | method | `DOCS.mEmp.reopen` | 78 |  |
| NF0512 | method | `DOCS.mExp.keys` | 79 |  |
| NF0513 | method | `DOCS.mExp.reopen` | 79 | ผ่านฟังก์ชันอื่น |
| NF0514 | method | `DOCS.mAsset.keys` | 80 |  |
| NF0515 | method | `DOCS.mAsset.reopen` | 80 | ผ่านฟังก์ชันอื่น |
| NF0516 | method | `DOCS.mCap.keys` | 81 |  |
| NF0517 | method | `DOCS.mCap.reopen` | 81 | ผ่านฟังก์ชันอื่น |
| NF0518 | method | `DOCS.mHr.keys` | 82 |  |
| NF0519 | method | `DOCS.mHr.reopen` | 82 |  |
| NF0520 | method | `DOCS.mCrm.keys` | 83 |  |
| NF0521 | method | `DOCS.mCrm.reopen` | 83 |  |
| NF0522 | method | `DOCS.mCrmDone.keys` | 84 |  |
| NF0523 | method | `DOCS.mCrmDone.reopen` | 84 |  |
| NF0524 | method | `DOCS.mPartsKit.keys` | 85 |  |
| NF0525 | method | `DOCS.frDet.keys` | 86 |  |
| NF0526 | method | `DOCS.frDet.close` | 86 |  |
| NL0035 | listener:click | b | 106 | ผ่านฟังก์ชันอื่น |
| NF0532 | method | `STOCK.claim` | 130 |  |
| NF0533 | method | `STOCK.issue` | 130 |  |
| NF0534 | method | `STOCK.count` | 130 |  |
| NF0535 | method | `STOCK.kits` | 131 |  |
| NF0536 | method | `STOCK.move` | 131 |  |
| NF0537 | method | `STOCK.cclaim` | 131 |  |
| NF0539 | method | `REDRAW.crm` | 132 |  |
| NF0541 | method | `REDRAW.quote` | 132 |  |
| NF0542 | method | `REDRAW.receipt` | 133 | ผ่านฟังก์ชันอื่น |
| NF0543 | method | `REDRAW.vendor` | 133 |  |
| NF0544 | method | `REDRAW.buy` | 133 |  |
| NF0549 | method | `REDRAW.techroom` | 134 | ผ่านฟังก์ชันอื่น |
| NL0038 | listener:drivego:rights | window | 147 | ผ่านฟังก์ชันอื่น |

### `js/68-pnd-attach.js` · DriveGo new system (owner's request of 2026-11-06 — the return and its attachment, the payee's branch left blank, the (1 จาก 31)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0562 | const function | `payerAddr` | 126 |  |

### `js/69-pnd-remit.js` · DriveGo new system (owner's decision of 2026-11-06, NOTES.md "งานบัญชีที่ค้าง" 1): remitting ภ.ง.ด.3 / ภ.ง.ด.53, as (1 จาก 29)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0593 | method | `onNo` | 44 |  |

### `js/70-asset-sale.js` · DriveGo new system (owner's decision of 2026-11-06, NOTES.md "งานบัญชีที่ค้าง" 4): selling a fixed asset, and the (1 จาก 31)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0619 | method | `onNo` | 38 |  |

### `js/71-ledger.js` · DriveGo new system (accountant B, rounds 2–3, item 8.2; the owner's decisions of 2026-11-11, docs/ACCOUNTANT-ANSWERS.md; (1 จาก 58)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0645 | const function | `dflt` | 51 |  |

### `js/72-vat-remit.js` · DriveGo new system (accountant round 3, J29; the owner's decision 4 of 2026-11-11, docs/ACCOUNTANT-ANSWERS.md): paying (1 จาก 25)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0709 | method | `onNo` | 46 |  |

### `js/81-first-password.js` · DriveGo (เจ้าของโปรเจกต์ 2026-11-20, docs/NOTES.md "บังคับตั้งรหัสผ่านใหม่"): a password DriveGo's team issued (a shop o (1 จาก 9)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0054 | listener:click | box.querySelector('#dgFirstPassOut') | 74 | ผ่านฟังก์ชันอื่น |

### `js/90-dg-subtabs.js` · SUBTABS v1 — แท็บย่อยภายในหน้า (ทดลองที่ 07 สต๊อกอะไหล่ › ทะเบียนอะไหล่ และ 03 ใบเสนอราคา) · 2026-12-01 (13 จาก 85)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0849 | method | `form` | 95 |  |
| NF0850 | method | `csv` | 95 |  |
| NF0851 | method | `cat` | 95 |  |
| NF0852 | method | `buy` | 95 | ผ่านฟังก์ชันอื่น |
| NF0861 | const function | `E` | 123 |  |
| NF0862 | const function | `F` | 124 |  |
| NL0058 | listener:click | pane | 150 | ผ่านฟังก์ชันอื่น |
| NF0874 | function | `pick` | 187 |  |
| NF0875 | const function | `mark` | 190 |  |
| NL0064 | listener:mousedown | dd | 200 |  |
| NL0065 | listener:click | dd | 201 |  |
| NL0068 | listener:click | pane | 261 | ผ่านฟังก์ชันอื่น |
| NF0892 | const function | `tx` | 300 |  |

### `js/91-dg-paper.js` · PAPER v1 — กรอกรายการสินค้าแบบพิมพ์บนกระดาษ A4 (03 ใบเสนอราคา · 04 ใบตัดสต็อกขายสินค้า) · 2026-12-01 (9 จาก 89)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0906 | method | `CF.quote.no` | 25 |  |
| NF0911 | method | `CF.sale.no` | 28 |  |
| NF0916 | method | `CF.gr.no` | 33 |  |
| NF0924 | method | `CF.gr.line` | 36 |  |
| NL0085 | listener:focus | ta | 245 |  |
| NL0086 | listener:input | ta | 246 |  |
| NL0089 | listener:input | inp | 275 |  |
| NL0090 | listener:input | ci | 280 |  |
| NL0091 | listener:change | inp | 283 | ผ่านฟังก์ชันอื่น |

### `js/93-dg-grid.js` · GRID v1 — แก้ไขข้อมูลหลายรายการแบบตาราง Excel แล้วบันทึกครั้งเดียว · 2026-12-01 (11 จาก 57)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF0976 | const function | `same` | 15 |  |
| NL0095 | listener:keydown | tb | 65 |  |
| NL0096 | listener:paste | tb | 70 |  |
| NL0098 | listener:change | $('.inc') | 80 | ผ่านฟังก์ชันอื่น |
| NL0099 | listener:change | $('.sz') | 81 | ผ่านฟังก์ชันอื่น |
| NL0100 | listener:click | $('.pg') | 82 | ผ่านฟังก์ชันอื่น |
| NF1002 | method | `act` | 131 |  |
| NF1007 | method | `text` | 136 |  |
| NF1013 | method | `validate` | 143 |  |
| NF1014 | method | `commit` | 145 | ผ่านฟังก์ชันอื่น |
| NF1015 | method | `after` | 146 |  |

### `js/94-dg-ux.js` · UX v1 — ช่องค้นหากรอบกระพริบ + กด Enter ไปช่องกรอกถัดไป · 2026-12-01 (104 จาก 609)

#### FLOW v1 — ขั้นตอนของเอกสารเรียงเป็นเส้นตรงบนแถบปุ่มติดจอด้านขวา · 2026-12-03 (ต้นแบบ รออนุ · บรรทัด 30 (4)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0106 | listener:change | co.firstChild | 63 |  |
| NL0107 | listener:click | bs | 69 |  |
| NL0108 | listener:click | ba | 70 |  |
| NL0109 | listener:click | bp | 71 |  |

#### ORIG v1 — ตัวอย่างเอกสารบนจอแสดงเฉพาะ "ต้นฉบับ" · สำเนาเป็นตัวเลือกตอนสั่งพิมพ์ · 2026-12- · บรรทัด 111 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1034 | method | `window.DGPrint.set` | 123 |  |

#### NEXT v1 — อนุมัติเสร็จแล้วชวนทำเอกสารถัดไปด้วยข้อมูลเดิม · 2026-12-03 (เจ้าของงานเลือก "ป๊ · บรรทัด 175 (3)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0112 | listener:click | card | 199 |  |
| NF1044 | method | `go` | 212 | ผ่านฟังก์ชันอื่น |
| NF1045 | method | `go` | 215 | ผ่านฟังก์ชันอื่น |

#### EXPCAT v1 — เมนู 06 แท็บที่ 6 ชื่อ "บันทึกรายจ่าย" + ผู้ใช้สร้างหมวดค่าใช้จ่ายเองได้ · 202 · บรรทัด 223 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0113 | listener:click | box | 253 | ผ่านฟังก์ชันอื่น |

#### LIST v1 — หน้ารายการสินค้า (07) อ่านง่ายขึ้น + กล่องติ๊กเลือกคอลัมน์ · 2026-12-04 (เจ้าของ · บรรทัด 272 (3)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0115 | listener:click | btn | 325 | ผ่านฟังก์ชันอื่น |
| NL0116 | listener:change | pop | 326 | ผ่านฟังก์ชันอื่น |
| NL0117 | listener:click | pop | 328 | ผ่านฟังก์ชันอื่น |

#### SHARE v1 — ส่งเอกสารให้ลูกค้าเป็นลิงก์ (LINE) · 2026-12-04 (เจ้าของงานเลือก "ลิงก์สุ่มเดาย · บรรทัด 336 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1062 | const function | `say` | 349 |  |

#### REG v1 — ตารางทะเบียนทุกหน้า: ความกว้างคอลัมน์ตามเนื้อหาจริง หน่วย rem · 2026-12-04 (เจ้าข · บรรทัด 423 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1113 | method | `window.DG_REG.reset` | 757 | ผ่านฟังก์ชันอื่น |

#### CUST v1 — 02 ข้อมูลลูกค้า: หน้ารายชื่อลูกค้า + ฟอร์มลูกค้า · 2026-12-04 (เจ้าของงานสั่ง) · บรรทัด 787 (9)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1117 | const function | `warn` | 812 |  |
| NF1127 | function | `caret` | 860 |  |
| NF1128 | function | `put` | 861 |  |
| NL0124 | listener:beforeinput | inp | 875 |  |
| NL0125 | listener:input | inp | 879 | ผ่านฟังก์ชันอื่น |
| NL0126 | listener:keydown | inp | 886 |  |
| NL0127 | listener:paste | inp | 891 |  |
| NL0128 | listener:click | inp | 893 | ผ่านฟังก์ชันอื่น |
| NL0129 | listener:dblclick | inp | 896 | ผ่านฟังก์ชันอื่น |

#### FIND v1 — การ์ดค้นหาของทุกทะเบียน แบบเดียวกันทั้งระบบ · 2026-12-04 รอบ 7 (เจ้าของงานสั่ง) · บรรทัด 950 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1137 | const function | `warn` | 966 |  |
| NF1141 | assigned function | `H.setup` | 992 |  |

#### CUSTTAB v2 — 02 ข้อมูลลูกค้า: แท็บทั้งหมดรวมเป็นแถบเดียวด้านบน · 2026-12-04 รอบ 7 (เจ้าของ · บรรทัด 997 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1142 | const function | `warn` | 1007 |  |

#### HISTORY v2 — แท็บ "ประวัติเอกสาร" = รายการเอกสารที่สร้างของเมนูนั้น · 2026-12-04 รอบ 10 (เ · บรรทัด 1181 (20)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1197 | method | `SEE.invd` | 1251 |  |
| NF1214 | method | `OPEN.quote` | 1264 | ผ่านฟังก์ชันอื่น |
| NF1215 | method | `OPEN.cut` | 1265 | ผ่านฟังก์ชันอื่น |
| NF1216 | method | `OPEN.inv` | 1266 |  |
| NF1217 | method | `OPEN.rc` | 1267 | ผ่านฟังก์ชันอื่น |
| NF1218 | method | `OPEN.tax` | 1268 | ผ่านฟังก์ชันอื่น |
| NF1219 | method | `OPEN.rcd` | 1269 | ผ่านฟังก์ชันอื่น |
| NF1220 | method | `OPEN.invd` | 1269 | ผ่านฟังก์ชันอื่น |
| NF1221 | method | `OPEN.bn` | 1270 | ผ่านฟังก์ชันอื่น |
| NF1222 | method | `OPEN.gr` | 1270 | ผ่านฟังก์ชันอื่น |
| NF1223 | method | `OPEN.exp` | 1271 | ผ่านฟังก์ชันอื่น |
| NF1224 | method | `OPEN.asset` | 1271 | ผ่านฟังก์ชันอื่น |
| NF1225 | method | `OPEN.claim` | 1272 | ผ่านฟังก์ชันอื่น |
| NF1226 | method | `OPEN.cclaim` | 1273 | ผ่านฟังก์ชันอื่น |
| NF1227 | method | `OPEN.issue` | 1274 | ผ่านฟังก์ชันอื่น |
| NF1228 | method | `OPEN.count` | 1274 | ผ่านฟังก์ชันอื่น |
| NF1229 | method | `OPEN.move` | 1275 | ผ่านฟังก์ชันอื่น |
| NF1230 | method | `OPEN.warn` | 1276 | ผ่านฟังก์ชันอื่น |
| NF1234 | method | `filter.test` | 1287 |  |
| NF1242 | method | `open` | 1296 | ผ่านฟังก์ชันอื่น |

#### SALESREP v1 — 03 › แท็บ "รายงานเอกสารระบบขาย" (ต่อจาก "รอออกเอกสารถัดไป") · 2026-12-04 รอบ · บรรทัด 1327 (3)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1255 | method | `filter.test` | 1367 |  |
| NF1266 | method | `open` | 1379 | ผ่านฟังก์ชันอื่น |
| NF1267 | method | `window.DG_SALESREP.draw` | 1389 |  |

#### PXCAT v1 — 07 › ★ คลังกลาง ProX จากตารางกลางบนเซิร์ฟเวอร์ · 2026-12-04 รอบ 10 (เจ้าของงานส · บรรทัด 1438 (13)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1272 | const function | `E` | 1452 |  |
| NF1275 | const function | `setSeen` | 1456 |  |
| NF1281 | const function | `inStock` | 1483 |  |
| NF1282 | const function | `isNew` | 1484 |  |
| NF1283 | function | `mount` | 1485 | ผ่านฟังก์ชันอื่น |
| NL0143 | listener:input | pane | 1502 | ผ่านฟังก์ชันอื่น |
| NL0144 | listener:change | pane | 1503 | ผ่านฟังก์ชันอื่น |
| NL0145 | listener:click | pane | 1508 | ผ่านฟังก์ชันอื่น |
| NF1284 | function | `tick` | 1514 |  |
| NF1285 | function | `btn` | 1515 |  |
| NF1286 | function | `load` | 1517 | ผ่านฟังก์ชันอื่น |
| NF1287 | function | `draw` | 1526 |  |
| NF1288 | function | `add` | 1542 | ตรง |

#### รอบ 11 (2026-12-04 · เจ้าของงานสั่ง) — SUG5 · CRMSUG · PLATEHIST · HOME5      ลบบล็อกนี้ = · บรรทัด 1572 (20)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1295 | const function | `cust` | 1585 |  |
| NF1296 | const function | `dth` | 1586 |  |
| NF1303 | const function | `mark` | 1611 |  |
| NL0147 | listener:mousedown | box | 1619 |  |
| NF1307 | const function | `vehicles` | 1637 |  |
| NF1314 | const function | `inBr0` | 1669 |  |
| NF1315 | const function | `parts` | 1670 |  |
| NF1318 | const function | `withDB` | 1679 |  |
| NF1319 | function | `visits` | 1680 | ผ่านฟังก์ชันอื่น |
| NF1323 | function | `visits1` | 1686 | ผ่านฟังก์ชันอื่น |
| NF1320 | const function | `hit` | 1690 |  |
| NF1321 | const function | `add` | 1691 |  |
| NF1322 | const function | `inBr` | 1692 |  |
| NF1325 | const function | `allVeh` | 1709 |  |
| NF1326 | const function | `plates` | 1710 |  |
| NF1327 | const function | `set` | 1715 | ผ่านฟังก์ชันอื่น |
| NF1328 | method | `enter` | 1716 | ผ่านฟังก์ชันอื่น |
| NL0154 | listener:input | inp | 1717 | ผ่านฟังก์ชันอื่น |
| NL0155 | listener:focus | inp | 1718 | ผ่านฟังก์ชันอื่น |
| NL0156 | listener:click | pane | 1719 | ผ่านฟังก์ชันอื่น |

#### SEARCHFIX v1 — รอบ 12 (2026-12-04 · เจ้าของงานสั่ง: "ค้นหาในใบวางบิลไม่แสดงผล · ตรวจทุกช่อ · บรรทัด 1747 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1343 | function | `go` | 1794 |  |

#### AUDITBIN v1 — รอบ 15 (2026-12-04 · เจ้าของงานสั่ง: นับการพิมพ์ + เหตุผลพิมพ์ซ้ำ · แท็บ "เม · บรรทัด 1904 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1373 | const function | `key` | 1956 |  |
| NL0163 | listener:keydown | document | 1957 |  |

#### 3) แท็บ เมนูตรวจสอบและถังขยะ · บรรทัด 2115 (17)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NF1392 | const function | `actName` | 2120 |  |
| NF1396 | function | `itemsHtml` | 2147 |  |
| NL0174 | listener:input | box | 2427 | ผ่านฟังก์ชันอื่น |
| NF1426 | method | `window.DG_HQWHERE.cache` | 2454 |  |
| NF1441 | const function | `key` | 2519 |  |
| NF1474 | method | `OPEN.req` | 2678 | ผ่านฟังก์ชันอื่น |
| NF1476 | method | `OPEN.tax` | 2680 | ผ่านฟังก์ชันอื่น |
| NF1480 | method | `filter.test` | 2692 |  |
| NF1488 | const function | `E` | 2730 |  |
| NL0179 | listener:click | b | 2750 | ผ่านฟังก์ชันอื่น |
| NF1496 | const function | `printable` | 2788 |  |
| NF1497 | function | `svg` | 2790 |  |
| NF1498 | function | `openPrint` | 2799 | ผ่านฟังก์ชันอื่น |
| NL0181 | listener:click | ov | 2811 | ผ่านฟังก์ชันอื่น |
| NL0182 | listener:keydown | ov | 2817 |  |
| NF1499 | function | `closePrint` | 2820 |  |
| NF1500 | function | `print` | 2821 |  |

#### PXLIB v1 — P2 ห้องข้อมูลเทคนิค › ProX Data: เอกสารและคลิปจาก DriveGo · 2026-12-06 รอบ 30 · บรรทัด 2876 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0186 | listener:change | $('dgPxLibCat') | 2958 | ผ่านฟังก์ชันอื่น |
| NL0187 | listener:change | $('dgPxLibSize') | 2959 | ผ่านฟังก์ชันอื่น |

### `js/03.js` (ส่วนที่ระบบเดิมไม่มี) (4 จาก 45)

#### ตั้งค่าหมวดอะไหล่ — เพิ่ม / ลบหมวดที่ใช้ร่วมกันทั้งระบบ · บรรทัด 1306 (2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0189 | listener:load | rd | 1575 | ผ่านฟังก์ชันอื่น |
| NL0188 | listener:load | img | 1577 | ผ่านฟังก์ชันอื่น |

#### ใบแจ้งหนี้ — ดึงจากใบกำกับภาษี (ใบเสร็จค้างชำระ) หรือใบเสนอราคา (ที่ยังไม่ออกใบเสร็จ) · บรรทัด 3592 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0194 | listener:change | $('#rVat') | 3937 | ผ่านฟังก์ชันอื่น |

#### สถานะบัญชีพนักงาน — ลาออกแล้วให้ "ปิดบัญชี" ไม่ใช่ลบทิ้ง · บรรทัด 6421 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0197 | listener:change | $('#curUser') | 6451 | ผ่านฟังก์ชันอื่น |

### `js/04.js` (ส่วนที่ระบบเดิมไม่มี) (1 จาก 6)

#### /* ═══  v23 · หน้าแรก Mr.DriveGo สำหรับ HQ — ยอดขายรวมทุกสาขา  ═══════ · บรรทัด 371 (1)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0198 | listener:change | sel | 717 | ผ่านฟังก์ชันอื่น |

### `js/06.js` (ส่วนที่ระบบเดิมไม่มี) (1 จาก 2)

| id | ชนิด | ชื่อ / ปุ่ม | บรรทัด | บันทึกข้อมูล |
|---|---|---|---|---|
| NL0200 | listener:click | switchAccount | 183 | ผ่านฟังก์ชันอื่น |

# MealTrack: Dependency provenance และข้อจำกัด

ตรวจวันที่ 26 พฤศจิกายน 2026 (Asia/Bangkok)

## 1. Excel writer

ใช้ official browser bundle จาก npm `exceljs@4.4.0`
ไฟล์ `vendor/exceljs-4.4.0.min.js` ขนาด 947702 bytes
SHA-256:
`7e49da68588e250dbb8bba190d2caa8ab3787cc0284bda1d8b2f805c4df742c9`
เก็บ [MIT notice](../vendor/EXCELJS-LICENSE.txt) คู่กับ bundle
ตรวจแนวทาง API ตาม [official README][exceljs-readme]
และ [license][exceljs-license]

[exceljs-readme]: https://github.com/exceljs/exceljs/blob/v4.4.0/README.md
[exceljs-license]: https://github.com/exceljs/exceljs/blob/v4.4.0/LICENSE

โหลด lazy จาก static origin เดียวกับ app ไม่ใช้ CDN ของ ExcelJS ตอนส่งออก
ใช้เฉพาะสร้าง workbook ไม่รับ/upload/import workbook จากผู้ใช้
ตัวเลขเป็น numeric cells, ข้อความเป็น string cells
ไม่มีการสร้างสูตร/hyperlink จากข้อความผู้ใช้ ไม่มี macros หรือ externalLinks
สัญลักษณ์ =,+,-,@ ในชื่อไม่ถูกแปลงเป็น formula
ตัด XML control characters พร้อม diagnostics; ข้อความเกินขีดจำกัดเซลล์แจ้งแก้

## 2. ผล dependency audit

`npm audit` ที่ root ผ่านโดยพบ 0 vulnerabilities หลัง pin dev tooling
**ผลนี้ครอบคลุม package-lock ไม่ครอบคลุม bundle ใน vendor**
dev dependency คือ markdownlint-cli2 0.24.2
override KaTeX ของ micromark-extension-math เป็น 0.18.2 ตาม
[KaTeX advisory][katex-advisory] ไม่ได้ปิด audit หรือ lint rules

[katex-advisory]: https://github.com/advisories/GHSA-238p-pmpm-9mq7

ตรวจ dependency tree แยกของ ExcelJS 4.4.0 ด้วย npm audit ใน sandbox:
พบ 2 moderate entries ได้แก่ uuid และ ExcelJS ที่รับผลต่อจาก dependency
ไม่พบ high/critical ในผลตรวจครั้งนั้น; ไม่อ้างว่า vendor ปลอด advisory ทั้งหมด

[uuid advisory][uuid-advisory] ระบุปัญหา caller-provided buffer ใน v3/v5/v6
และแก้ใน uuid 11.1.1 ขึ้นไป ตรวจ source ของ ExcelJS 4.4.0 พบใช้ `uuid.v4()`
โดยไม่ส่ง buffer ใน conditional formatting xform
writer ของ app ไม่ใช้ conditional formatting หรือ import workbook
จึงประเมินจากเส้นทางที่เรียกจริงว่า affected API ไม่ถูกเรียกในงานส่งออกนี้
นี่เป็น reachability assessment ไม่ใช่การยืนยันว่า dependency ทุกส่วนไม่มีช่องโหว่
ยังคง official bundle ที่ทดสอบแล้ว ไม่แก้ไฟล์ minified หรืออ้างว่าได้ patch uuid

[uuid-advisory]: https://github.com/advisories/GHSA-w5hq-g745-h8pq

ก่อนอัปเดต library ให้ตรวจ advisory ใหม่, bundle hash/license
และรัน browser download/independent parser/Excel/iPad QA ซ้ำ

## 3. Test tooling และ runtime เดิม

Node ใช้ built-in test runner ไม่เพิ่ม production framework
Python dependencies pin ใน [requirements-dev](../requirements-dev.txt):
Playwright, openpyxl, pypdf และ PyMuPDF สำหรับ browser/workbook/PDF QA
ไม่แจกจ่ายเครื่องมือเหล่านี้เป็น runtime ของแอป

Tailwind Play CDN, Google Font Sarabun และ Font Awesome เป็น runtime เดิม
ไม่ได้เปลี่ยนเป็น build pipeline ใหม่ในงานนี้
QA ใช้ Tailwind 3.4.17 ที่ดาวน์โหลดเก็บใน test-results และ block fonts/icons
ต้องตรวจรูปแบบตัวอักษรจริงใน staging อีกครั้ง
ไม่รวม node_modules/test-results ใน Git หรือ static deployment

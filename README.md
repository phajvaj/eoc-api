# EOC System / API Logic
ด้านล่างคือการ **แปลง “หลักการสั่งการไม่ลงถึง อสม. เสมอ แต่รายงานขึ้นเขตได้”**
**Backend + Data Model + Workflow** (สอดคล้องกับ Bun + ElysiaJS + Drizzle ที่คุยก่อนหน้า)

---

# 1️⃣ หลักที่ต้องฝังในระบบ (System Principles)

ระบบต้องแยกให้ชัด 3 เรื่องนี้ตั้งแต่ระดับ Data Model

| แนวคิด ICS | สิ่งที่ระบบต้องมี        |
| ---------- | ------------------------ |
| การสั่งการ | **Command / Directive**  |
| การปฏิบัติ | **Task / Activation**    |
| การรายงาน  | **Report / Observation** |

❗ **Command ≠ Task ≠ Report**
และ **Command ไม่จำเป็นต้องสร้าง Task ทุกระดับ**

---

# 2️⃣ Data Model หลัก (หัวใจของ Logic)

## 🔹 2.1 Incident Command

```ts
incident_commands
- id
- incident_id
- issued_by_level   // เขต, สสจ.
- objective         // Incident Objective
- scope_level_min   // ระดับต่ำสุดที่ "อนุญาต" ให้ไปถึง
- scope_level_max   // ระดับสูงสุด
- created_at
```

📌 ตัวอย่าง

* PM2.5 → `scope_level_min = HOSPITAL`
* ระบาด → `scope_level_min = RPHST` หรือ `OSM`

---

## 🔹 2.2 Activation Policy (สำคัญมาก)

```ts
activation_policies
- id
- incident_type
- allowed_levels[]  // ระดับที่ "สามารถ Activate ได้"
- default_level     // ระดับเริ่มต้น
```

ตัวอย่าง

```json
PM2.5 → ["ZONE","PROVINCE","HOSPITAL","DISTRICT"]
Landslide → ["ZONE","PROVINCE","DISTRICT","RPHST","OSM"]
```

---

## 🔹 2.3 Task / Operation

```ts
tasks
- id
- incident_id
- command_id
- assigned_level    // ปลายทางคำสั่งจริง
- assigned_unit_id
- description
- status
```

📌 **ไม่มี Task = ไม่มีการสั่งการลงระดับนั้น**

---

## 🔹 2.4 Field Activation (แยกจาก Task)

```ts
field_activations
- id
- incident_id
- level             // RPHST / OSM
- activated         // true / false
- reason
```

👉 ใช้สำหรับ Activate / Deactivate อสม. แบบชัดเจน

---

## 🔹 2.5 Report (รายงาน)

```ts
reports
- id
- incident_id
- reporter_level
- reporter_unit_id
- data
- created_at
```

📌 **Report สามารถส่งขึ้นเขตได้เสมอ**
📌 **ไม่ผูกกับ Task เสมอไป**

---

# 3️⃣ Logic การสั่งการ (Command Logic)

## 🔷 Rule 1: เขตสั่งได้ แต่ไม่จำเป็นต้องลงถึงทุกระดับ

```ts
if (command.scope_level_min > targetLevel) {
  throw "ระดับนี้ไม่ถูก Activate สำหรับ Incident นี้"
}
```

---

## 🔷 Rule 2: Task จะถูกสร้างเฉพาะระดับที่จำเป็น

```ts
POST /commands/:id/tasks
body: {
  assigned_level: "DISTRICT"
}
```

✔ Task ถูกสร้างเฉพาะ DISTRICT
❌ ไม่มี Task = RPHST / OSM ไม่ถูกสั่ง

---

## 🔷 Rule 3: อสม. จะถูก Activate ก็ต่อเมื่อมี Field Activation

```ts
if (assigned_level === "OSM" && !fieldActivation.active) {
  throw "OSM ยังไม่ถูก Activate"
}
```

---

# 4️⃣ Logic การ Activate / Deactivate อสม.

## 🔹 Activate

```http
POST /field-activation
{
  "incidentId": "...",
  "level": "OSM",
  "reason": "Active case finding"
}
```

✔ หลังจากนี้จึงสร้าง Task ระดับ อสม. ได้

---

## 🔹 Deactivate

```http
POST /field-activation/deactivate
{
  "incidentId": "...",
  "level": "OSM"
}
```

✔ Task ใหม่ระดับ อสม. ถูก Block ทันที
✔ Report เดิมยังดูย้อนหลังได้

---

# 5️⃣ Logic การรายงาน (Reporting Logic)

## 🔷 หลักสำคัญ

> **Report ไม่ต้องรอคำสั่งเสมอไป**

```ts
POST /reports
```

### Visibility Logic

```ts
visible_to_levels = [
  reporter_level,
  parent_levels(reporter_level),
  "ZONE"
]
```

✔ เขตเห็นเสมอ
✔ สสจ./รพ./สสอ. รับทราบ
❌ ไม่กลายเป็นคำสั่งอัตโนมัติ

---

# 6️⃣ ตัวอย่าง Scenario จริง (System Walkthrough)

## 🟦 PM2.5

* Incident.scope = HOSPITAL+
* Command ออกโดย เขต
* Task → รพ. / สสอ.
* ❌ ไม่มี Field Activation
* ❌ อสม. ไม่ถูก Activate
* Report → จาก รพ. ขึ้นเขต

---

## 🟧 ดินสไลด์

* Incident.scope = RPHST+
* Activate RPHST
* Task → รพ.สต.
* Activate OSM เฉพาะหมู่บ้าน
* Report → อสม. → เขต

---

## 🟥 โรคระบาด

* Incident.scope = OSM
* Activate OSM เต็มพื้นที่
* Task → ทุกระดับ
* Report หนาแน่นระดับ Field

---

# 7️⃣ Dashboard Logic (ผู้บริหารชอบมาก)

### แสดงแบบ Real-time

* Incident นี้ **Activate ถึงระดับไหน**
* ตอนนี้มี Task ที่ระดับใด
* อสม. ถูก Activate หรือไม่
* มี Report จาก Field หรือไม่

📊 Badge ตัวอย่าง

* 🟢 Active: Hospital
* 🟡 Active: RPHST
* 🔴 Active: OSM

---

# 8️⃣ สรุปสั้นแบบผู้เชี่ยวชาญ

* ✅ Command มี Scope
* ✅ Task สร้างเท่าที่จำเป็น
* ✅ OSM ต้อง Activate ก่อนเสมอ
* ✅ Report ขึ้นเขตได้ทุกกรณี
* ❌ ไม่สั่งทุกระดับโดยอัตโนมัติ

> **ระบบที่ดี = บังคับให้ “ไม่สั่งเกินจำเป็น”**

---

แผนการต่อไป:

* 🧠 Decision Engine (rule-based / config-driven)
* 🧾 API Spec เต็มชุด (ElysiaJS)
* 🗄 Drizzle Schema จริงครบทุก table
* 🖥 UI Flow สำหรับ Command vs Activation vs Report

---

# 🚀 API Quickstart (Bun + Elysia)

1. ติดตั้ง dependency (ครั้งแรกเท่านั้น)

```bash
bun install
```

2. รัน API (พอร์ต 3000)

```bash
bun run src/index.ts
```

หลังรันเสร็จ:

* หน้า landing `/` ให้ลิงก์สำคัญและบอกวิธี auth
* API ทั้งหมดอยู่ใต้ `/api/v1`
* Swagger/OpenAPI: `/api/v1/docs`

### เตรียมฐานข้อมูล Postgres

1) ตั้งค่า `.env`

```
DATABASE_URL=postgresql://user:password@localhost:5432/eoc_db
JWT_SECRET=your_jwt_secret_key
```

ถ้าต้องการกำหนด schema: เพิ่ม `?options=--search_path%3dmyschema` ต่อท้าย URL

2) สร้างตารางทั้งหมด (ใช้ psql)

```bash
psql "$DATABASE_URL" -f sql/init.sql
```

3) (ทางเลือก) seed rule engine

```bash
bun run seed:rules
```

4) (ถ้าจะใช้ DB สำหรับ auth) seed ผู้ใช้ admin ลง Postgres

```bash
bun run seed:users
```

ค่าดีฟอลต์: username `admin`, password `admin123` (role SUPER_ADMIN, level ZONE)

3. (ถ้ามีฐานข้อมูล Postgres) seed rule engine

```bash
bun run seed:rules
```

ฐานข้อมูลเป็น in-memory สำหรับ PoC (ข้อมูลจะหายเมื่อรีสตาร์ท)
Base URL: `http://localhost:3000/api/v1`
Auth: `POST /api/v1/auth/login` แล้วส่ง `Authorization: Bearer <token>` ในทุกคำขอ (มี user seed: `zone_admin/password`, `province_admin/password`, `medical_ic/password`, `medical_officer/password`, `hospital_user/password`, `rphst/password`, `osm/password`).
OpenAPI/Swagger UI: `http://localhost:3000/api/v1/docs`

## Endpoints หลัก

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/auth/login` | รับ token สำหรับทุก role |
| GET | `/api/v1/health` | Ping & timestamp |
| POST | `/api/v1/incidents` | สร้าง Incident (ZONE/PROVINCE admin) |
| POST | `/api/v1/incidents/:id/activate` | Activate EOC ระดับจังหวัด |
| GET | `/api/v1/incidents/:id` | ดู incident เดียว |
| POST | `/api/v1/commands` | ออก Incident Command (ZONE_ADMIN, MEDICAL_IC) |
| GET | `/api/v1/commands/:incidentId` | ดูคำสั่งทั้งหมดของ incident |
| POST | `/api/v1/tasks` | สร้าง Task ตาม Rule 1–3 (ZONE/PROVINCE admin) |
| GET | `/api/v1/tasks?incidentId=` | ดู Task เฉพาะระดับตนและล่าง |
| POST | `/api/v1/field-activations` | Activate RPHST/OSM |
| POST | `/api/v1/field-activations/deactivate` | Deactivate RPHST/OSM |
| GET | `/api/v1/field-activations` | ดูสถานะ activation |
| POST | `/api/v1/reports` | ส่งรายงาน (auto visible chain) |
| GET | `/api/v1/reports?incidentId=` | ดูรายงานตาม visibility ของ user |
| POST | `/api/v1/casualties` | บันทึกผู้บาดเจ็บ | 
| POST | `/api/v1/triage` | ทำ triage (MEDICAL_OFFICER+) |
| POST | `/api/v1/referrals` | ส่งต่อผู้ป่วย (MEDICAL_OFFICER+) |
| POST | `/api/v1/medical-sitreps` | ส่ง medical sitrep (MEDICAL_OFFICER+) |
| GET | `/api/v1/medical-sitreps/:incidentId` | อ่าน sitrep ทั้งหมด |
| POST | `/api/v1/aar/medical` | After Action Review (PROVINCE_ADMIN+) |

## ตัวอย่างเรียกใช้งาน

```bash
# 0) Login เพื่อเอา token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"zone_admin","password":"password"}'

# 1) สร้าง Incident (PM2.5 → scope ต่ำสุด = HOSPITAL)
curl -X POST http://localhost:3000/api/v1/incidents \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"title":"PM2.5","incidentType":"PM25","provinceCode":"10"}'

# 2) ออก Command
curl -X POST http://localhost:3000/api/v1/commands \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"incidentId":"<INCIDENT_ID>","objective":"ลด PM2.5","scopeLevelMin":"HOSPITAL","scopeLevelMax":"ZONE"}'
 
# 3) (ถ้าต้องการ) Activate OSM ก่อนส่ง Task ลง อสม.
curl -X POST http://localhost:3000/api/v1/field-activations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"incidentId":"<INCIDENT_ID>","level":"OSM","reason":"Active case finding"}'

# 4) สร้าง Task ระดับ DISTRICT
curl -X POST http://localhost:3000/api/v1/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"incidentId":"<INCIDENT_ID>","commandId":"<COMMAND_ID>","assignedLevel":"DISTRICT","description":"เตรียมแผนตอบโต้"}'

# 5) ส่ง Report จาก รพ.สต.
curl -X POST http://localhost:3000/api/v1/reports \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN_RPHST>" \
  -d '{"incidentId":"<INCIDENT_ID>","data":{"cases":3}}'

# 6) ดู Dashboard
curl http://localhost:3000/api/v1/reports?incidentId=<INCIDENT_ID> -H "Authorization: Bearer <TOKEN>"
```

> หมายเหตุ: Task ที่ส่งลง OSM/RPHST จะถูกบล็อกถ้ายังไม่ Activate ตาม Rule 3
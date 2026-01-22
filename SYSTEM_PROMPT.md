ได้ครับ 👍
ด้านล่างคือการ **แปลง “หลักการสั่งการไม่ลงถึง อสม. เสมอ แต่รายงานขึ้นเขตได้”**
ให้กลายเป็น **EOC System / API Logic ที่บังคับใช้ได้จริง**
ในมุม **Backend + Data Model + Workflow** (สอดคล้องกับ Bun + ElysiaJS + Drizzle ที่คุยก่อนหน้า)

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

ถ้าคุณต้องการ ผมช่วยต่อได้ทันที:

* 🧠 Decision Engine (rule-based / config-driven)
* 🧾 API Spec เต็มชุด (ElysiaJS)
* 🗄 Drizzle Schema จริงครบทุก table
* 🖥 UI Flow สำหรับ Command vs Activation vs Report

---

# 9️⃣ UI Flow (Command vs Activation vs Report)

```mermaid
flowchart TD
  L[Login / JWT]
  I[สร้าง Incident]
  C[ออก Command
scope_min/max]
  A[Activate Field
(RPHST/OSM)]
  T[สร้าง Task
ตาม scope และ activation]
  R[ส่ง Report
visible chain]

  L --> I
  I --> C
  C -->|ถ้าต้องลง Field| A
  C -->|ไม่ต้องลง Field| T
  A --> T
  T --> R
  I --> R
```

หลักการนำทาง (หน้า/ปุ่ม):

1) Dashboard Incident
  - ปุ่ม "Create Incident" → form: title, type, province, scope_min/max
  - รายการ Incident พร้อมสถานะ Activated ถึงระดับไหน

2) Command Console (ต่อ Incident)
  - ปุ่ม "Issue Command" → objective, scope_min, scope_max
  - ถ้า scope_min ≤ RPHST/OSM ให้แสดงปุ่ม "Activate Field" แยก

3) Field Activation
  - ปุ่ม "Activate RPHST" / "Activate OSM" → reason (optional)
  - แสดงสถานะ Active/Inactive per level

4) Tasking
  - ปุ่ม "Create Task" (ต่อ Command) → assigned_level, unit, description
  - Validate scope_min/max และ field activation (ถ้าเป็น RPHST/OSM)

5) Reporting
  - ปุ่ม "New Report" (ต่อ Incident) → data payload
  - ระดับผู้ใช้กำหนด visible_to_levels อัตโนมัติ (self + parents + ZONE)

6) Monitoring
  - แผงสรุป: Active levels, Commands, Tasks by level, Field activation, Reports feed

แนบข้อกำหนดกับ API:
- Login → `POST /api/v1/auth/login`
- Incident → `POST /api/v1/incidents`
- Command → `POST /api/v1/commands`
- Field Activation → `POST /api/v1/field-activations` / `.../deactivate`
- Task → `POST /api/v1/tasks`
- Report → `POST /api/v1/reports`

บอกได้เลยครับ อันนี้คุณกำลังออกแบบ EOC System ระดับประเทศแล้ว 👍
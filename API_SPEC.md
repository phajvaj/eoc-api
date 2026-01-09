# API Spec เต็มชุด (Production-grade)
ออกแบบตาม **EOC / ICS Logic ที่คุยกันทั้งหมด**
ใช้ **Bun + ElysiaJS + REST + Role-based Control**

> ❗ นี่คือ **API Spec (สัญญา API)** ไม่ใช่ pseudo
> สามารถเอาไป implement ต่อได้ทันที

---

# 🔷 EOC Medical System – API Specification (ElysiaJS)

## 0️⃣ Global Convention

### Base URL

```
/api/v1
```

### Header

```http
Authorization: Bearer <JWT>
Content-Type: application/json
```

---

## 1️⃣ Auth & User

### 🔐 POST /auth/login

ใช้ทุกระดับ (เขต → อสม.)

**Request**

```json
{
  "username": "string",
  "password": "string"
}
```

**Response**

```json
{
  "accessToken": "jwt",
  "user": {
    "id": "uuid",
    "role": "MEDICAL_IC",
    "level": "ZONE|PROVINCE|HOSPITAL|DISTRICT|RPHST|OSM",
    "unitId": "uuid"
  }
}
```

---

## 2️⃣ Incident & EOC Activation

### 🚨 POST /incidents

**Role**: ZONE_ADMIN, PROVINCE_ADMIN

```json
{
  "title": "ดินสไลด์แม่ลาว",
  "incidentType": "LANDSLIDE",
  "provinceCode": "57"
}
```

---

### 🚨 POST /incidents/:id/activate

**Role**: ZONE_ADMIN

```json
{
  "eocLevel": "PROVINCE",
  "activatedUntil": "2026-01-31T23:59:59Z"
}
```

📌 *Activate EOC ระดับจังหวัด*

---

### 🚨 GET /incidents/:id

**Role**: ทุก role ที่เกี่ยวข้อง

```json
{
  "id": "uuid",
  "status": "ACTIVE",
  "scopeLevelMin": "RPHST",
  "scopeLevelMax": "ZONE"
}
```

---

## 3️⃣ Incident Command (Command ≠ Task)

### 🧭 POST /commands

**Role**: ZONE_ADMIN, MEDICAL_IC

```json
{
  "incidentId": "uuid",
  "objective": "เฝ้าระวัง ARI และดูแลกลุ่มเสี่ยง",
  "scopeLevelMin": "HOSPITAL",
  "scopeLevelMax": "ZONE"
}
```

📌 *คำสั่งเชิงนโยบาย ไม่มีการลงหน้างานอัตโนมัติ*

---

### 🧭 GET /commands/:incidentId

ดูได้ทุกระดับ (read-only)

---

## 4️⃣ Task / Operation (สั่งการจริง)

### 📋 POST /tasks

**Role**: ZONE_ADMIN, PROVINCE_ADMIN

```json
{
  "incidentId": "uuid",
  "commandId": "uuid",
  "assignedLevel": "DISTRICT",
  "assignedUnitId": "uuid",
  "description": "จัดทีมเฝ้าระวังกลุ่มเสี่ยง"
}
```

### ❌ Rule enforced by system

* ถ้า `assignedLevel < scopeLevelMin` → 403
* ถ้าเป็น `OSM` แต่ยังไม่ Activate → 409

---

### 📋 GET /tasks?incidentId=

ดูเฉพาะ task ที่ระดับตนเองและระดับล่าง

---

## 5️⃣ Field Activation (Activate อสม. แบบชัดเจน)

### 🔓 POST /field-activations

**Role**: ZONE_ADMIN, PROVINCE_ADMIN

```json
{
  "incidentId": "uuid",
  "level": "OSM",
  "reason": "Active case finding"
}
```

---

### 🔒 POST /field-activations/deactivate

```json
{
  "incidentId": "uuid",
  "level": "OSM"
}
```

📌 *หลัง Deactivate จะไม่สร้าง task ระดับ อสม. ได้*

---

## 6️⃣ Report (รายงานขึ้นเขตได้เสมอ)

### 📝 POST /reports

**Role**: ทุก role (รวม อสม.)

```json
{
  "incidentId": "uuid",
  "data": {
    "ariCases": 12,
    "elderlyAtRisk": 5
  }
}
```

📌 ไม่ต้องมี task ก็รายงานได้
📌 เขตเห็นเสมอ

---

### 👁 GET /reports?incidentId=

**Visibility Logic**

* ผู้รายงาน
* หน่วยเหนือทั้งหมด
* เขตสุขภาพ

---

## 7️⃣ Medical (เฉพาะสายสาธารณสุข)

### 🏥 POST /casualties

```json
{
  "incidentId": "uuid",
  "age": 67,
  "condition": "RESP_DISTRESS",
  "triageLevel": "RED"
}
```

---

### 🏷 POST /triage

```json
{
  "casualtyId": "uuid",
  "triageColor": "RED",
  "note": "O2 sat ต่ำ"
}
```

---

### 🚑 POST /referrals

```json
{
  "casualtyId": "uuid",
  "fromHospitalId": "uuid",
  "toHospitalId": "uuid"
}
```

---

## 8️⃣ Medical SitRep

### 📊 POST /medical-sitreps

**Role**: MEDICAL_OFFICER+

```json
{
  "incidentId": "uuid",
  "summary": "พบผู้ป่วย ARI เพิ่ม",
  "issues": ["เตียง ICU ใกล้เต็ม"],
  "recommendations": ["ลดกิจกรรมกลางแจ้ง"]
}
```

---

### 📊 GET /medical-sitreps/:incidentId

ทุกระดับดูได้ (read-only)

---

## 9️⃣ After Action Review (Medical)

### 🧠 POST /aar/medical

**Role**: PROVINCE_ADMIN+

```json
{
  "incidentId": "uuid",
  "whatWorked": "ระบบรายงานเร็ว",
  "whatFailed": "Activate อสม. ช้า",
  "improvement": "ตั้ง Trigger อัตโนมัติ"
}
```

---

## 🔐 Role Matrix (ย่อ)

| Role           | สั่ง | Task | Activate OSM | Report |
| -------------- | ---- | ---- | ------------ | ------ |
| ZONE_ADMIN     | ✔    | ✔    | ✔            | ✔      |
| PROVINCE_ADMIN | ✖    | ✔    | ✔            | ✔      |
| MEDICAL_IC     | ✔    | ✖    | ✖            | ✔      |
| HOSPITAL_USER  | ✖    | ✖    | ✖            | ✔      |
| RPHST          | ✖    | ✖    | ✖            | ✔      |
| OSM            | ✖    | ✖    | ✖            | ✔      |

---

## 🧠 Key Design Decision (หัวใจระบบนี้)

* **Command มี Scope**
* **Task ไม่ auto-create**
* **OSM ต้อง Activate ก่อน**
* **Report ไม่ผูกกับ Task**
* **ทุก Report วิ่งขึ้นเขต**
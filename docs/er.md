# EOC Database ER Diagram

ใช้ Mermaid แสดงความสัมพันธ์ของตารางตาม schema ปัจจุบัน

```mermaid
erDiagram
  USERS {
    uuid id PK
    varchar username
    text password_hash
    role role
    level level
    uuid unit_id
    bool is_active
    timestamptz created_at
    timestamptz updated_at
  }

  INCIDENTS {
    uuid id PK
    text title
    varchar incident_type
    varchar province_code
    incident_status status
    level scope_level_min
    level scope_level_max
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }

  EOC_ACTIVATIONS {
    uuid id PK
    uuid incident_id FK
    level level
    timestamptz activated_at
    timestamptz deactivated_at
    uuid created_by FK
  }

  INCIDENT_COMMANDS {
    uuid id PK
    uuid incident_id FK
    level issued_by_level
    text objective
    level scope_level_min
    level scope_level_max
    uuid created_by FK
    timestamptz created_at
  }

  TASKS {
    uuid id PK
    uuid incident_id FK
    uuid command_id FK
    level assigned_level
    uuid assigned_unit_id
    text description
    task_status status
    timestamptz created_at
    timestamptz updated_at
  }

  FIELD_ACTIVATIONS {
    uuid id PK
    uuid incident_id FK
    level level
    bool activated
    text reason
    timestamptz activated_at
    timestamptz deactivated_at
  }

  REPORTS {
    uuid id PK
    uuid incident_id FK
    level reporter_level
    uuid reporter_unit_id
    jsonb data
    timestamptz created_at
  }

  HOSPITALS {
    uuid id PK
    text name
    level level
    varchar province_code
    timestamptz created_at
  }

  CASUALTIES {
    uuid id PK
    uuid incident_id FK
    integer age
    text condition
    triage_level triage_level
    timestamptz created_at
  }

  TRIAGE_RECORDS {
    uuid id PK
    uuid casualty_id FK
    triage_level triage_level
    text note
    timestamptz created_at
  }

  REFERRALS {
    uuid id PK
    uuid casualty_id FK
    uuid from_hospital_id FK
    uuid to_hospital_id FK
    timestamptz created_at
  }

  MEDICAL_SITREPS {
    uuid id PK
    uuid incident_id FK
    text summary
    jsonb issues
    jsonb recommendations
    uuid created_by FK
    timestamptz created_at
  }

  AAR_MEDICAL {
    uuid id PK
    uuid incident_id FK
    text what_worked
    text what_failed
    text improvement
    uuid created_by FK
    timestamptz created_at
  }

  RULE_SETS {
    uuid id PK
    varchar incident_type
    text name
    bool is_active
    timestamptz created_at
    timestamptz updated_at
  }

  RULES {
    uuid id PK
    uuid rule_set_id FK
    varchar action
    varchar priority
    timestamptz created_at
  }

  RULE_CONDITIONS {
    uuid id PK
    uuid rule_id FK
    varchar field
    varchar operator
    jsonb value
  }

  RULE_EFFECTS {
    uuid id PK
    uuid rule_id FK
    varchar effect_type
    jsonb effect_value
  }

  USERS ||--o{ INCIDENTS : "created_by"
  USERS ||--o{ EOC_ACTIVATIONS : "created_by"
  USERS ||--o{ INCIDENT_COMMANDS : "created_by"
  USERS ||--o{ MEDICAL_SITREPS : "created_by"
  USERS ||--o{ AAR_MEDICAL : "created_by"

  INCIDENTS ||--o{ EOC_ACTIVATIONS : incident_id
  INCIDENTS ||--o{ INCIDENT_COMMANDS : incident_id
  INCIDENTS ||--o{ TASKS : incident_id
  INCIDENTS ||--o{ FIELD_ACTIVATIONS : incident_id
  INCIDENTS ||--o{ REPORTS : incident_id
  INCIDENTS ||--o{ CASUALTIES : incident_id
  INCIDENTS ||--o{ MEDICAL_SITREPS : incident_id
  INCIDENTS ||--o{ AAR_MEDICAL : incident_id

  INCIDENT_COMMANDS ||--o{ TASKS : command_id

  CASUALTIES ||--o{ TRIAGE_RECORDS : casualty_id
  CASUALTIES ||--o{ REFERRALS : casualty_id

  HOSPITALS ||--o{ REFERRALS : from_hospital_id
  HOSPITALS ||--o{ REFERRALS : to_hospital_id

  RULE_SETS ||--o{ RULES : rule_set_id
  RULES ||--o{ RULE_CONDITIONS : rule_id
  RULES ||--o{ RULE_EFFECTS : rule_id
```

เปิดดูได้จาก VS Code Mermaid preview หรือเว็บ mermaid.live เพื่อนำไปแปลงเป็น SVG/PNG.

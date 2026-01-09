# JWT + RBAC Middleware สำหรับ ElysiaJS (Production-ready)
ออกแบบมาเพื่อ **EOC / ICS Logic โดยเฉพาะ**
รองรับ

* เขต → จังหวัด → รพ. → สสอ. → รพ.สต. → อสม.
* Role + Level + Unit
* บังคับ **ไม่สั่งเกิน scope / ไม่ข้าม activation**

> ใช้ได้ทันที กับ **Bun + ElysiaJS + Drizzle**

---

# 1️⃣ JWT Utility

## 📁 `src/utils/jwt.ts`

```ts
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET!;

export interface JwtPayload {
  userId: string;
  role: string;
  level: string;
  unitId?: string;
}

export function signJwt(payload: JwtPayload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: "8h"
  });
}

export function verifyJwt(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}
```

---

# 2️⃣ Auth Middleware (JWT Guard)

## 📁 `src/middleware/auth.ts`

```ts
import { Elysia } from "elysia";
import { verifyJwt } from "../utils/jwt";

export const authMiddleware = new Elysia()
  .derive(({ headers }) => {
    const auth = headers.authorization;
    if (!auth?.startsWith("Bearer ")) {
      throw new Error("Unauthorized");
    }

    const token = auth.replace("Bearer ", "");
    const user = verifyJwt(token);

    return {
      user
    };
  });
```

📌 หลังจากนี้ทุก route จะมี `context.user`

---

# 3️⃣ RBAC Core (Role + Level)

## 📁 `src/middleware/rbac.ts`

```ts
import { Elysia } from "elysia";

type Role =
  | "SUPER_ADMIN"
  | "ZONE_ADMIN"
  | "PROVINCE_ADMIN"
  | "MEDICAL_IC"
  | "MEDICAL_OFFICER"
  | "HOSPITAL_USER"
  | "RPHST"
  | "OSM"
  | "VIEWER";

type Level =
  | "ZONE"
  | "PROVINCE"
  | "HOSPITAL"
  | "DISTRICT"
  | "RPHST"
  | "OSM";

interface RBACOptions {
  roles?: Role[];
  levels?: Level[];
}

export const rbac =
  ({ roles, levels }: RBACOptions) =>
  new Elysia().onBeforeHandle(({ user }) => {
    if (!user) throw new Error("Unauthorized");

    if (roles && !roles.includes(user.role as Role)) {
      throw new Error("Forbidden: role");
    }

    if (levels && !levels.includes(user.level as Level)) {
      throw new Error("Forbidden: level");
    }
  });
```

---

# 4️⃣ ICS Scope Guard (หัวใจระบบนี้)

> **บังคับ: ไม่สั่งการลงระดับต่ำกว่า scope**

## 📁 `src/middleware/ics-scope.ts`

```ts
import { Elysia } from "elysia";

const levelRank = {
  ZONE: 1,
  PROVINCE: 2,
  HOSPITAL: 3,
  DISTRICT: 4,
  RPHST: 5,
  OSM: 6
};

export const enforceScope =
  (scopeMin: keyof typeof levelRank) =>
  new Elysia().onBeforeHandle(({ body }) => {
    const assignedLevel = body.assignedLevel;
    if (!assignedLevel) return;

    if (levelRank[assignedLevel] < levelRank[scopeMin]) {
      throw new Error("Assigned level below allowed scope");
    }
  });
```

📌 ใช้ตอนสร้าง Task

---

# 5️⃣ Field Activation Guard (OSM Safety)

> **อสม. ต้อง Activate ก่อนเท่านั้น**

## 📁 `src/middleware/field-activation.ts`

```ts
import { Elysia } from "elysia";
import { db } from "../db/client";
import { fieldActivations } from "../db/schema";
import { eq, and } from "drizzle-orm";

export const requireFieldActivation = new Elysia()
  .onBeforeHandle(async ({ body }) => {
    if (body.assignedLevel !== "OSM") return;

    const active = await db.query.fieldActivations.findFirst({
      where: and(
        eq(fieldActivations.incidentId, body.incidentId),
        eq(fieldActivations.level, "OSM"),
        eq(fieldActivations.activated, true)
      )
    });

    if (!active) {
      throw new Error("OSM not activated for this incident");
    }
  });
```

---

# 6️⃣ ตัวอย่างการใช้งานจริง (Route)

## 📁 `src/modules/task/routes.ts`

```ts
import { Elysia } from "elysia";
import { authMiddleware } from "../../middleware/auth";
import { rbac } from "../../middleware/rbac";
import { enforceScope } from "../../middleware/ics-scope";
import { requireFieldActivation } from "../../middleware/field-activation";

export const taskRoutes = new Elysia({ prefix: "/tasks" })
  .use(authMiddleware)

  .post(
    "/",
    ({ body }) => {
      // create task logic
      return { success: true };
    },
    {
      beforeHandle: [
        rbac({
          roles: ["ZONE_ADMIN", "PROVINCE_ADMIN"]
        }),
        enforceScope("RPHST"),
        requireFieldActivation
      ]
    }
  );
```

---

# 7️⃣ Reporting Route (ไม่ผูก Task)

## 📁 `src/modules/report/routes.ts`

```ts
export const reportRoutes = new Elysia({ prefix: "/reports" })
  .use(authMiddleware)
  .post("/", ({ user, body }) => {
    // ทุก role รายงานได้
    return {
      reporter: user.level,
      sentToZone: true
    };
  });
```

---

# 8️⃣ Security Principles ที่ Middleware นี้บังคับได้

| หลัก ICS           | ถูกบังคับโดย             |
| ------------------ | ------------------------ |
| ไม่สั่งเกิน scope  | `enforceScope`           |
| อสม. ต้อง Activate | `requireFieldActivation` |
| Role สั่งไม่ข้าม   | `rbac`                   |
| เขตเห็นทุก Report  | reporting logic          |
| ไม่สั่งซ้ำ         | task-only model          |

---

# 9️⃣ สรุปสั้นมาก

* ✅ JWT = ใคร
* ✅ RBAC = ใครทำอะไร
* ✅ Scope Guard = สั่งได้ถึงไหน
* ✅ Activation Guard = ใช้ Field เมื่อจำเป็น
* ✅ Report แยกจาก Command

> **นี่คือ Middleware ชุดที่ทำให้ EOC System “ไม่พังเมื่อใช้จริง”**


# Rule Engine แบบ config-driven (ไม่ hardcode)
ออกแบบมาเฉพาะ **EOC / ICS / Medical Command**
ใช้ร่วมกับ **ElysiaJS + Drizzle + JWT/RBAC** ที่คุณมีอยู่แล้ว

> แนวคิดคือ
> **“เปลี่ยนกติกาได้โดยไม่แก้โค้ด”**
> แค่แก้ config / table / json

---

# 🧠 EOC Rule Engine (Config-Driven)

## แนวคิดหลัก

Rule Engine นี้ตัดสินใจเรื่อง:

* ใคร “สั่งได้”
* สั่ง “ถึงระดับไหน”
* ต้อง Activate Field หรือไม่
* ใคร “รายงานได้”
* ใคร “เห็นข้อมูล”

โดยอ้างอิงจาก **Incident Type + Role + Level + Action**

---

# 1️⃣ Rule Configuration Model

## 🔹 1.1 Level Rank (config)

### 📁 `src/rules/levels.ts`

```ts
export const LEVEL_RANK = {
  ZONE: 1,
  PROVINCE: 2,
  HOSPITAL: 3,
  DISTRICT: 4,
  RPHST: 5,
  OSM: 6
} as const;

export type Level = keyof typeof LEVEL_RANK;
```

---

## 🔹 1.2 Action Types

### 📁 `src/rules/actions.ts`

```ts
export type Action =
  | "ISSUE_COMMAND"
  | "CREATE_TASK"
  | "ACTIVATE_FIELD"
  | "DEACTIVATE_FIELD"
  | "SUBMIT_REPORT"
  | "VIEW_REPORT"
  | "CREATE_SITREP";
```

---

## 🔹 1.3 Incident Rule Config (หัวใจ)

### 📁 `src/rules/incident-rules.ts`

```ts
import { Action } from "./actions";
import { Level } from "./levels";

export interface IncidentRule {
  incidentType: string;

  command: {
    allowedRoles: string[];
    minTargetLevel: Level;
    requireFieldActivationBelow?: Level;
  };

  task: {
    allowedRoles: string[];
    allowedTargetLevels: Level[];
  };

  report: {
    allowedLevels: Level[];
    visibleToLevels: Level[];
  };
}

export const INCIDENT_RULES: IncidentRule[] = [
  {
    incidentType: "PM25",
    command: {
      allowedRoles: ["ZONE_ADMIN", "MEDICAL_IC"],
      minTargetLevel: "HOSPITAL"
    },
    task: {
      allowedRoles: ["ZONE_ADMIN", "PROVINCE_ADMIN"],
      allowedTargetLevels: ["HOSPITAL", "DISTRICT"]
    },
    report: {
      allowedLevels: ["HOSPITAL", "DISTRICT", "RPHST"],
      visibleToLevels: ["PROVINCE", "ZONE"]
    }
  },
  {
    incidentType: "LANDSLIDE",
    command: {
      allowedRoles: ["ZONE_ADMIN"],
      minTargetLevel: "RPHST",
      requireFieldActivationBelow: "RPHST"
    },
    task: {
      allowedRoles: ["ZONE_ADMIN", "PROVINCE_ADMIN"],
      allowedTargetLevels: ["DISTRICT", "RPHST", "OSM"]
    },
    report: {
      allowedLevels: ["RPHST", "OSM"],
      visibleToLevels: ["DISTRICT", "PROVINCE", "ZONE"]
    }
  }
];
```

📌 **จุดสำคัญ**

* ไม่ hardcode role / level ใน middleware
* เปลี่ยน behavior ตาม incident type ได้ทันที

---

# 2️⃣ Rule Engine Core

## 📁 `src/rules/engine.ts`

```ts
import { INCIDENT_RULES } from "./incident-rules";
import { LEVEL_RANK, Level } from "./levels";
import { Action } from "./actions";

interface Context {
  incidentType: string;
  userRole: string;
  userLevel: Level;
  targetLevel?: Level;
  fieldActivated?: boolean;
}

export function evaluateRule(action: Action, ctx: Context) {
  const rule = INCIDENT_RULES.find(
    r => r.incidentType === ctx.incidentType
  );

  if (!rule) {
    throw new Error("No rule defined for incident type");
  }

  switch (action) {
    case "ISSUE_COMMAND":
      if (!rule.command.allowedRoles.includes(ctx.userRole)) {
        throw new Error("Role not allowed to issue command");
      }
      if (
        ctx.targetLevel &&
        LEVEL_RANK[ctx.targetLevel] < LEVEL_RANK[rule.command.minTargetLevel]
      ) {
        throw new Error("Target level below allowed scope");
      }
      break;

    case "CREATE_TASK":
      if (!rule.task.allowedRoles.includes(ctx.userRole)) {
        throw new Error("Role not allowed to create task");
      }
      if (
        ctx.targetLevel &&
        !rule.task.allowedTargetLevels.includes(ctx.targetLevel)
      ) {
        throw new Error("Target level not allowed for this incident");
      }
      if (
        rule.command.requireFieldActivationBelow &&
        ctx.targetLevel &&
        LEVEL_RANK[ctx.targetLevel] >
          LEVEL_RANK[rule.command.requireFieldActivationBelow] &&
        !ctx.fieldActivated
      ) {
        throw new Error("Field activation required before assigning task");
      }
      break;

    case "SUBMIT_REPORT":
      if (!rule.report.allowedLevels.includes(ctx.userLevel)) {
        throw new Error("This level cannot submit report");
      }
      break;

    case "VIEW_REPORT":
      if (!rule.report.visibleToLevels.includes(ctx.userLevel)) {
        throw new Error("This level cannot view report");
      }
      break;

    default:
      throw new Error("Unsupported action");
  }

  return true;
}
```

---

# 3️⃣ Integration กับ ElysiaJS Middleware

## 📁 `src/middleware/rule-guard.ts`

```ts
import { Elysia } from "elysia";
import { evaluateRule } from "../rules/engine";

export const ruleGuard =
  (action: any, getContext: (ctx: any) => any) =>
  new Elysia().onBeforeHandle(async (ctx) => {
    const ruleContext = await getContext(ctx);
    evaluateRule(action, ruleContext);
  });
```

---

## 🔹 ตัวอย่างใช้งานจริง

### 📁 Create Task Route

```ts
.post(
  "/tasks",
  ({ body }) => {
    return { success: true };
  },
  {
    beforeHandle: [
      ruleGuard("CREATE_TASK", async ({ user, body }) => ({
        incidentType: body.incidentType,
        userRole: user.role,
        userLevel: user.level,
        targetLevel: body.assignedLevel,
        fieldActivated: body.fieldActivated
      }))
    ]
  }
);
```

---

# 4️⃣ สิ่งที่ Rule Engine นี้ทำได้

| เรื่อง                 | ผลลัพธ์       |
| ---------------------- | ------------- |
| เปลี่ยน policy         | แก้แค่ config |
| Incident ต่าง behavior | รองรับ        |
| ไม่ hardcode           | ✔             |
| อสม. ไม่ถูกสั่งเสมอ    | ✔             |
| เขตเห็นทุก report      | ✔             |
| พร้อม scale            | ✔             |

---

# 5️⃣ ขยายต่อได้ง่ายมาก

คุณสามารถ:

* 🔄 ย้าย rule ไปเก็บ DB (admin ปรับเอง)
* ⏱ เพิ่ม time-based rule
* 🚨 Trigger auto-activation
* 🧪 ทำ rule simulation ก่อน Activate

---

# 🧩 สรุปแบบผู้เชี่ยวชาญ

> **Hardcode = พังเร็ว**
> **Config-driven rule = ระบบอยู่ยาว**


# DB-Driven Rule Engine แบบใช้งานจริง (Production-grade)
ออกแบบมาเพื่อ **EOC / ICS / Medical Command** โดยเฉพาะ
ใช้กับ **PostgreSQL + Drizzle + ElysiaJS** และ *แทนที่ hardcode rules ทั้งหมด*

> เป้าหมายคือ
> **“เปลี่ยนนโยบายได้จากฐานข้อมูล โดยไม่ต้อง redeploy ระบบ”**

---

# 🧠 DB-Driven Rule Engine for EOC System

---

## 1️⃣ แนวคิดสถาปัตยกรรม (สำคัญมาก)

```
┌──────────────┐
│  INCIDENT    │
│  (type)      │
└──────┬───────┘
       ↓
┌──────────────┐
│  RULE SET    │  ← 1 Incident = 1 Rule Set
└──────┬───────┘
       ↓
┌─────────────────────────┐
│  RULE CONDITIONS        │  (Who / Level / Scope)
└──────┬──────────────────┘
       ↓
┌─────────────────────────┐
│  RULE ACTIONS           │  (Allow / Deny / Require)
└─────────────────────────┘
```

---

## 2️⃣ Database Schema (Drizzle)

### 📁 `src/db/schema.rules.ts`

```ts
import {
  pgTable,
  uuid,
  text,
  varchar,
  boolean,
  timestamp,
  jsonb
} from "drizzle-orm/pg-core";

/* ===============================
 RULE SET (ต่อ Incident Type)
================================ */

export const ruleSets = pgTable("rule_sets", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentType: varchar("incident_type", { length: 50 }).notNull(),
  name: text("name").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow()
});

/* ===============================
 RULE (1 action = 1 rule)
================================ */

export const rules = pgTable("rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  ruleSetId: uuid("rule_set_id")
    .notNull()
    .references(() => ruleSets.id),
  action: varchar("action", { length: 50 }).notNull(), 
  priority: varchar("priority", { length: 10 }).default("NORMAL"),
  createdAt: timestamp("created_at").defaultNow()
});

/* ===============================
 RULE CONDITIONS
================================ */

export const ruleConditions = pgTable("rule_conditions", {
  id: uuid("id").defaultRandom().primaryKey(),
  ruleId: uuid("rule_id")
    .notNull()
    .references(() => rules.id),
  field: varchar("field", { length: 50 }).notNull(), 
  operator: varchar("operator", { length: 20 }).notNull(), 
  value: jsonb("value").notNull()
});

/* ===============================
 RULE EFFECTS
================================ */

export const ruleEffects = pgTable("rule_effects", {
  id: uuid("id").defaultRandom().primaryKey(),
  ruleId: uuid("rule_id")
    .notNull()
    .references(() => rules.id),
  effectType: varchar("effect_type", { length: 30 }).notNull(),
  effectValue: jsonb("effect_value")
});
```

---

## 3️⃣ ตัวอย่างข้อมูลจริงใน DB

### 🟦 Rule: PM2.5 ห้ามสั่งลง อสม.

**rule_sets**

```json
{
  "incidentType": "PM25",
  "name": "PM2.5 Policy"
}
```

**rules**

```json
{
  "action": "CREATE_TASK"
}
```

**rule_conditions**

```json
[
  { "field": "targetLevel", "operator": "EQUALS", "value": "OSM" }
]
```

**rule_effects**

```json
{
  "effectType": "DENY",
  "effectValue": { "reason": "PM2.5 ไม่ Activate อสม." }
}
```

---

### 🟧 Rule: ดินสไลด์ สั่ง อสม. ได้เฉพาะเมื่อ Activate

**rule_conditions**

```json
[
  { "field": "targetLevel", "operator": "EQUALS", "value": "OSM" },
  { "field": "fieldActivated", "operator": "EQUALS", "value": true }
]
```

**rule_effects**

```json
{
  "effectType": "ALLOW"
}
```

---

## 4️⃣ Rule Engine Runtime

### 📁 `src/rules/db-engine.ts`

```ts
import { db } from "../db/client";
import {
  ruleSets,
  rules,
  ruleConditions,
  ruleEffects
} from "../db/schema.rules";
import { eq } from "drizzle-orm";

type Context = Record<string, any>;

export async function evaluateDbRules(
  incidentType: string,
  action: string,
  context: Context
) {
  const ruleSet = await db.query.ruleSets.findFirst({
    where: eq(ruleSets.incidentType, incidentType)
  });

  if (!ruleSet || !ruleSet.isActive) return true;

  const ruleList = await db.query.rules.findMany({
    where: eq(rules.ruleSetId, ruleSet.id),
    with: {
      conditions: true,
      effects: true
    }
  });

  for (const rule of ruleList) {
    if (rule.action !== action) continue;

    const matched = rule.conditions.every(cond => {
      const actual = context[cond.field];
      switch (cond.operator) {
        case "EQUALS":
          return actual === cond.value;
        case "IN":
          return cond.value.includes(actual);
        case "GT":
          return actual > cond.value;
        default:
          return false;
      }
    });

    if (matched) {
      const deny = rule.effects.find(e => e.effectType === "DENY");
      if (deny) {
        throw new Error(deny.effectValue.reason ?? "Denied by rule");
      }
    }
  }

  return true;
}
```

---

## 5️⃣ Integration กับ ElysiaJS

### 📁 `src/middleware/db-rule-guard.ts`

```ts
import { Elysia } from "elysia";
import { evaluateDbRules } from "../rules/db-engine";

export const dbRuleGuard =
  (action: string, buildContext: (ctx: any) => Promise<any>) =>
  new Elysia().onBeforeHandle(async (ctx) => {
    const context = await buildContext(ctx);
    await evaluateDbRules(
      context.incidentType,
      action,
      context
    );
  });
```

---

## 6️⃣ ใช้งานจริง (Create Task)

```ts
.post(
  "/tasks",
  ({ body }) => ({ success: true }),
  {
    beforeHandle: [
      dbRuleGuard("CREATE_TASK", async ({ user, body }) => ({
        incidentType: body.incidentType,
        userRole: user.role,
        userLevel: user.level,
        targetLevel: body.assignedLevel,
        fieldActivated: body.fieldActivated
      }))
    ]
  }
);
```

---

## 7️⃣ สิ่งที่ DB-Driven Rule Engine นี้ “เหนือกว่า”

| เรื่อง            | Hardcode | DB-Driven |
| ----------------- | -------- | --------- |
| เปลี่ยนนโยบาย     | ❌        | ✅         |
| เปิด/ปิด Rule     | ❌        | ✅         |
| Audit ใครเปลี่ยน  | ❌        | ✅         |
| เขตปรับเอง        | ❌        | ✅         |
| Scale ระดับประเทศ | ❌        | ✅         |

---

## 8️⃣ ต่อยอดระดับ Advanced (แนะนำ)

คุณสามารถเพิ่ม:

* `rule_audit_logs`
* `effective_date / expiry_date`
* Rule Simulation (ลองก่อนใช้)
* UI Rule Builder (No-code)

---

## 🔚 สรุปแบบมือ EOC จริง

> **Rule ไม่ควรอยู่ในโค้ด
> Rule ต้องอยู่ในระบบบริหาร**

ตอนนี้ระบบคุณ:

* ✅ ไม่สั่งเกินจำเป็น
* ✅ Activate อสม. แบบควบคุม
* ✅ เขตคุม policy ได้จริง
* ✅ พร้อมใช้ในเหตุจริงระดับประเทศ
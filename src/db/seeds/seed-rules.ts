import { db, pool } from "../client";
import {
  ruleSets,
  rules,
  ruleConditions,
  ruleEffects
} from "../schema.rules";


/* ============================================
 Helper
============================================ */

async function createRule({
  ruleSetId,
  action,
  conditions,
  effects
}: {
  ruleSetId: string;
  action: string;
  conditions: any[];
  effects: any[];
}) {
  const [rule] = await db
    .insert(rules)
    .values({
      ruleSetId,
      action
    })
    .returning();

  for (const c of conditions) {
    await db.insert(ruleConditions).values({
      ruleId: rule.id,
      field: c.field,
      operator: c.operator,
      value: c.value
    });
  }

  for (const e of effects) {
    await db.insert(ruleEffects).values({
      ruleId: rule.id,
      effectType: e.type,
      effectValue: e.value
    });
  }
}

/* ============================================
 Seed Main
============================================ */

export async function seedRules() {
  /* ==============================
   PM2.5
  =============================== */

  const [pm25] = await db
    .insert(ruleSets)
    .values({
      incidentType: "PM25",
      name: "PM2.5 – Environmental Health Policy",
      isActive: true
    })
    .returning();

  // ❌ ห้ามสั่งลง อสม.
  await createRule({
    ruleSetId: pm25.id,
    action: "CREATE_TASK",
    conditions: [
      { field: "targetLevel", operator: "EQUALS", value: "OSM" }
    ],
    effects: [
      {
        type: "DENY",
        value: { reason: "PM2.5 ไม่ Activate อสม. ตามมาตรฐาน สธ." }
      }
    ]
  });

  // ✅ อนุญาตถึง รพ./สสอ.
  await createRule({
    ruleSetId: pm25.id,
    action: "CREATE_TASK",
    conditions: [
      {
        field: "targetLevel",
        operator: "IN",
        value: ["HOSPITAL", "DISTRICT"]
      }
    ],
    effects: [{ type: "ALLOW", value: {} }]
  });

  /* ==============================
   LANDSLIDE / FLOOD
  =============================== */

  const [landslide] = await db
    .insert(ruleSets)
    .values({
      incidentType: "LANDSLIDE",
      name: "Disaster – Landslide / Flood",
      isActive: true
    })
    .returning();

  // ✅ สั่ง อสม. ได้ เมื่อ Activate
  await createRule({
    ruleSetId: landslide.id,
    action: "CREATE_TASK",
    conditions: [
      { field: "targetLevel", operator: "EQUALS", value: "OSM" },
      { field: "fieldActivated", operator: "EQUALS", value: true }
    ],
    effects: [{ type: "ALLOW", value: {} }]
  });

  // ❌ ป้องกันการข้าม Activate
  await createRule({
    ruleSetId: landslide.id,
    action: "CREATE_TASK",
    conditions: [
      { field: "targetLevel", operator: "EQUALS", value: "OSM" },
      { field: "fieldActivated", operator: "EQUALS", value: false }
    ],
    effects: [
      {
        type: "DENY",
        value: { reason: "ต้อง Activate อสม. ก่อนสั่งการ" }
      }
    ]
  });

  /* ==============================
   OUTBREAK
  =============================== */

  const [outbreak] = await db
    .insert(ruleSets)
    .values({
      incidentType: "OUTBREAK",
      name: "Communicable Disease Outbreak",
      isActive: true
    })
    .returning();

  // ✅ สั่งลงได้ทุกระดับ
  await createRule({
    ruleSetId: outbreak.id,
    action: "CREATE_TASK",
    conditions: [
      {
        field: "targetLevel",
        operator: "IN",
        value: ["HOSPITAL", "DISTRICT", "RPHST", "OSM"]
      }
    ],
    effects: [{ type: "ALLOW", value: {} }]
  });

  // ✅ รายงานได้ทุกระดับ
  await createRule({
    ruleSetId: outbreak.id,
    action: "SUBMIT_REPORT",
    conditions: [
      {
        field: "userLevel",
        operator: "IN",
        value: ["HOSPITAL", "DISTRICT", "RPHST", "OSM"]
      }
    ],
    effects: [{ type: "ALLOW", value: {} }]
  });

  /* ==============================
   HOSPITAL SURGE
  =============================== */

  const [surge] = await db
    .insert(ruleSets)
    .values({
      incidentType: "HOSPITAL_SURGE",
      name: "Hospital Surge / ER Overload",
      isActive: true
    })
    .returning();

  // ❌ ห้ามใช้ อสม.
  await createRule({
    ruleSetId: surge.id,
    action: "CREATE_TASK",
    conditions: [
      { field: "targetLevel", operator: "EQUALS", value: "OSM" }
    ],
    effects: [
      {
        type: "DENY",
        value: { reason: "Hospital Surge ไม่ใช้กำลังชุมชน" }
      }
    ]
  });

  /* ==============================
   GLOBAL REPORTING
  =============================== */

  const [global] = await db
    .insert(ruleSets)
    .values({
      incidentType: "GLOBAL",
      name: "Global Reporting Policy",
      isActive: true
    })
    .returning();

  // ✅ ทุกระดับรายงานได้
  await createRule({
    ruleSetId: global.id,
    action: "SUBMIT_REPORT",
    conditions: [],
    effects: [{ type: "ALLOW", value: {} }]
  });

  // ✅ เขตเห็นทุก Report
  await createRule({
    ruleSetId: global.id,
    action: "VIEW_REPORT",
    conditions: [
      { field: "userLevel", operator: "EQUALS", value: "ZONE" }
    ],
    effects: [{ type: "ALLOW", value: {} }]
  });

  console.log("✅ Rule seed completed");
}

// Allow running directly with `bun run src/db/seeds/seed-rules.ts`
if (import.meta.main) {
  seedRules()
    .catch((err) => {
      console.error("❌ Rule seed failed", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}

import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  jsonb
} from "drizzle-orm/pg-core";

/* ======================================================
 RULE SET
 1 Incident Type = 1 Active Rule Set
====================================================== */

export const ruleSets = pgTable("rule_sets", {
  id: uuid("id").defaultRandom().primaryKey(),

  // PM25, LANDSLIDE, OUTBREAK, HOSPITAL_SURGE, GLOBAL
  incidentType: varchar("incident_type", { length: 50 }).notNull(),

  name: text("name").notNull(),

  isActive: boolean("is_active").default(true),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

/* ======================================================
 RULE
 1 Rule = 1 Action (CREATE_TASK, SUBMIT_REPORT, etc.)
====================================================== */

export const rules = pgTable("rules", {
  id: uuid("id").defaultRandom().primaryKey(),

  ruleSetId: uuid("rule_set_id")
    .notNull()
    .references(() => ruleSets.id, { onDelete: "cascade" }),

  // CREATE_TASK, SUBMIT_REPORT, VIEW_REPORT, ACTIVATE_FIELD
  action: varchar("action", { length: 50 }).notNull(),

  // ใช้จัดลำดับ rule (ถ้ามีหลาย rule)
  priority: varchar("priority", { length: 10 }).default("NORMAL"),

  createdAt: timestamp("created_at").defaultNow()
});

/* ======================================================
 RULE CONDITIONS
 เงื่อนไขที่ต้อง match ทั้งหมด (AND)
====================================================== */

export const ruleConditions = pgTable("rule_conditions", {
  id: uuid("id").defaultRandom().primaryKey(),

  ruleId: uuid("rule_id")
    .notNull()
    .references(() => rules.id, { onDelete: "cascade" }),

  // เช่น userRole, userLevel, targetLevel, fieldActivated
  field: varchar("field", { length: 50 }).notNull(),

  // EQUALS, IN, GT, LT
  operator: varchar("operator", { length: 20 }).notNull(),

  // ค่าเทียบ (string | boolean | array)
  value: jsonb("value").notNull()
});

/* ======================================================
 RULE EFFECTS
 ผลลัพธ์เมื่อ rule match
====================================================== */

export const ruleEffects = pgTable("rule_effects", {
  id: uuid("id").defaultRandom().primaryKey(),

  ruleId: uuid("rule_id")
    .notNull()
    .references(() => rules.id, { onDelete: "cascade" }),

  // ALLOW | DENY | REQUIRE
  effectType: varchar("effect_type", { length: 30 }).notNull(),

  // เช่น reason, requiredLevel
  effectValue: jsonb("effect_value")
});

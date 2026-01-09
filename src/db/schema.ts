import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean,
  jsonb,
  pgEnum,
  integer
} from "drizzle-orm/pg-core";

/* ======================================================
 ENUMS
====================================================== */

export const levelEnum = pgEnum("level", [
  "ZONE",
  "PROVINCE",
  "HOSPITAL",
  "DISTRICT",
  "RPHST",
  "OSM"
]);

export const roleEnum = pgEnum("role", [
  "SUPER_ADMIN",
  "ZONE_ADMIN",
  "PROVINCE_ADMIN",
  "MEDICAL_IC",
  "MEDICAL_OFFICER",
  "HOSPITAL_USER",
  "RPHST",
  "OSM",
  "VIEWER"
]);

export const incidentStatusEnum = pgEnum("incident_status", [
  "DRAFT",
  "ACTIVE",
  "CLOSED"
]);

export const taskStatusEnum = pgEnum("task_status", [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED"
]);

export const triageEnum = pgEnum("triage_level", [
  "RED",
  "YELLOW",
  "GREEN",
  "BLACK"
]);

/* ======================================================
 USERS & ROLES
====================================================== */

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: varchar("username", { length: 50 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  level: levelEnum("level").notNull(),
  unitId: uuid("unit_id"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

/* ======================================================
 INCIDENT & EOC
====================================================== */

export const incidents = pgTable("incidents", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  incidentType: varchar("incident_type", { length: 50 }).notNull(),
  provinceCode: varchar("province_code", { length: 10 }),
  status: incidentStatusEnum("status").default("DRAFT"),
  scopeLevelMin: levelEnum("scope_level_min").notNull(),
  scopeLevelMax: levelEnum("scope_level_max").notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const eocActivations = pgTable("eoc_activations", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  level: levelEnum("level").notNull(),
  activatedAt: timestamp("activated_at").defaultNow(),
  deactivatedAt: timestamp("deactivated_at"),
  createdBy: uuid("created_by").references(() => users.id)
});

/* ======================================================
 INCIDENT COMMAND (Command ≠ Task)
====================================================== */

export const incidentCommands = pgTable("incident_commands", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  issuedByLevel: levelEnum("issued_by_level").notNull(),
  objective: text("objective").notNull(),
  scopeLevelMin: levelEnum("scope_level_min").notNull(),
  scopeLevelMax: levelEnum("scope_level_max").notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow()
});

/* ======================================================
 TASK / OPERATION (การสั่งการจริง)
====================================================== */

export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  commandId: uuid("command_id")
    .notNull()
    .references(() => incidentCommands.id),
  assignedLevel: levelEnum("assigned_level").notNull(),
  assignedUnitId: uuid("assigned_unit_id"),
  description: text("description").notNull(),
  status: taskStatusEnum("status").default("PENDING"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

/* ======================================================
 FIELD ACTIVATION (Activate อสม. แยกชัด)
====================================================== */

export const fieldActivations = pgTable("field_activations", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  level: levelEnum("level").notNull(), // RPHST / OSM
  activated: boolean("activated").default(true),
  reason: text("reason"),
  activatedAt: timestamp("activated_at").defaultNow(),
  deactivatedAt: timestamp("deactivated_at")
});

/* ======================================================
 REPORTING (รายงานขึ้นเขตได้เสมอ)
====================================================== */

export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  reporterLevel: levelEnum("reporter_level").notNull(),
  reporterUnitId: uuid("reporter_unit_id"),
  data: jsonb("data").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});

/* ======================================================
 MEDICAL DOMAIN
====================================================== */

export const hospitals = pgTable("hospitals", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  level: levelEnum("level").notNull(),
  provinceCode: varchar("province_code", { length: 10 }),
  createdAt: timestamp("created_at").defaultNow()
});

export const casualties = pgTable("casualties", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  age: integer("age"),
  condition: text("condition"),
  triageLevel: triageEnum("triage_level"),
  createdAt: timestamp("created_at").defaultNow()
});

export const triageRecords = pgTable("triage_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  casualtyId: uuid("casualty_id")
    .notNull()
    .references(() => casualties.id),
  triageLevel: triageEnum("triage_level").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow()
});

export const referrals = pgTable("referrals", {
  id: uuid("id").defaultRandom().primaryKey(),
  casualtyId: uuid("casualty_id")
    .notNull()
    .references(() => casualties.id),
  fromHospitalId: uuid("from_hospital_id")
    .references(() => hospitals.id),
  toHospitalId: uuid("to_hospital_id")
    .references(() => hospitals.id),
  createdAt: timestamp("created_at").defaultNow()
});

/* ======================================================
 MEDICAL SITREP
====================================================== */

export const medicalSitreps = pgTable("medical_sitreps", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  summary: text("summary").notNull(),
  issues: jsonb("issues"),
  recommendations: jsonb("recommendations"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow()
});

/* ======================================================
 AFTER ACTION REVIEW (Medical)
====================================================== */

export const aarMedical = pgTable("aar_medical", {
  id: uuid("id").defaultRandom().primaryKey(),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => incidents.id),
  whatWorked: text("what_worked"),
  whatFailed: text("what_failed"),
  improvement: text("improvement"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow()
});

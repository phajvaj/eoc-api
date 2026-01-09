import { t } from "elysia";
import { randomUUID } from "crypto";

export const LEVELS = [
  "ZONE",
  "PROVINCE",
  "HOSPITAL",
  "DISTRICT",
  "RPHST",
  "OSM",
] as const;

export const ROLES = [
  "ZONE_ADMIN",
  "PROVINCE_ADMIN",
  "MEDICAL_IC",
  "MEDICAL_OFFICER",
  "HOSPITAL_USER",
  "RPHST",
  "OSM",
] as const;

export type Level = (typeof LEVELS)[number];
export type Role = (typeof ROLES)[number];

export type User = {
  id: string;
  username: string;
  password: string;
  role: Role;
  level: Level;
  unitId?: string;
};

export type Session = {
  token: string;
  userId: string;
  createdAt: string;
};

export type Incident = {
  id: string;
  title: string;
  incidentType: string;
  provinceCode: string;
  status: "ACTIVE" | "CLOSED";
  scopeLevelMin: Level;
  scopeLevelMax: Level;
  createdAt: string;
};

export type IncidentActivation = {
  id: string;
  incidentId: string;
  eocLevel: Level;
  activatedUntil?: string;
  createdAt: string;
};

export type IncidentCommand = {
  id: string;
  incidentId: string;
  objective: string;
  scopeLevelMin: Level;
  scopeLevelMax: Level;
  createdAt: string;
};

export type TaskStatus = "PENDING" | "IN_PROGRESS" | "DONE" | "CANCELLED";

export type Task = {
  id: string;
  incidentId: string;
  commandId: string;
  assignedLevel: Level;
  assignedUnitId?: string;
  description: string;
  status: TaskStatus;
  createdAt: string;
};

export type FieldActivation = {
  id: string;
  incidentId: string;
  level: Extract<Level, "RPHST" | "OSM">;
  activated: boolean;
  reason?: string;
  changedAt: string;
};

export type Report = {
  id: string;
  incidentId: string;
  reporterLevel: Level;
  reporterUnitId?: string;
  data: unknown;
  createdAt: string;
  visibleToLevels: Level[];
};

export type Casualty = {
  id: string;
  incidentId: string;
  age: number;
  condition: string;
  triageLevel?: string;
  createdAt: string;
};

export type TriageNote = {
  id: string;
  casualtyId: string;
  triageColor: string;
  note?: string;
  createdAt: string;
};

export type Referral = {
  id: string;
  casualtyId: string;
  fromHospitalId: string;
  toHospitalId: string;
  createdAt: string;
};

export type MedicalSitrep = {
  id: string;
  incidentId: string;
  summary: string;
  issues?: string[];
  recommendations?: string[];
  createdAt: string;
};

export type MedicalAAR = {
  id: string;
  incidentId: string;
  whatWorked: string;
  whatFailed: string;
  improvement: string;
  createdAt: string;
};

export const roleRank: Record<Role, number> = {
  ZONE_ADMIN: 5,
  PROVINCE_ADMIN: 4,
  MEDICAL_IC: 3,
  MEDICAL_OFFICER: 2,
  HOSPITAL_USER: 1,
  RPHST: 1,
  OSM: 0,
};

const LEVEL_LITERALS = LEVELS.map((l) => t.Literal(l));
const ROLE_LITERALS = ROLES.map((r) => t.Literal(r));

export const LEVEL_ENUM = t.Union(LEVEL_LITERALS);
export const ROLE_ENUM = t.Union(ROLE_LITERALS);

export const now = () => new Date().toISOString();
export const newId = () => randomUUID();

export const levelIndex = (level: Level) => LEVELS.indexOf(level);
export const parentLevels = (level: Level): Level[] =>
  LEVELS.filter((_, idx) => idx <= levelIndex(level));

export const ensureScopeOrder = (min: Level, max: Level) =>
  levelIndex(min) <= levelIndex(max);

export const latestFieldActivation = (
  fieldActivations: FieldActivation[],
  incidentId: string,
  level: FieldActivation["level"]
) =>
  [...fieldActivations]
    .filter((f) => f.incidentId === incidentId && f.level === level)
    .sort((a, b) => b.changedAt.localeCompare(a.changedAt))[0];

export const isFieldActive = (
  fieldActivations: FieldActivation[],
  incidentId: string,
  level: FieldActivation["level"]
) => latestFieldActivation(fieldActivations, incidentId, level)?.activated === true;

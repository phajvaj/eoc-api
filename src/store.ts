import {
  Casualty,
  FieldActivation,
  Incident,
  IncidentActivation,
  IncidentCommand,
  MedicalAAR,
  MedicalSitrep,
  Report,
  Role,
  Session,
  Task,
  TriageNote,
  Referral,
  User,
  newId,
  now,
} from "./domain";

const seedUsers: User[] = [
  {
    id: newId(),
    username: "zone_admin",
    password: "password",
    role: "ZONE_ADMIN",
    level: "ZONE",
  },
  {
    id: newId(),
    username: "province_admin",
    password: "password",
    role: "PROVINCE_ADMIN",
    level: "PROVINCE",
  },
  {
    id: newId(),
    username: "medical_ic",
    password: "password",
    role: "MEDICAL_IC",
    level: "ZONE",
  },
  {
    id: newId(),
    username: "medical_officer",
    password: "password",
    role: "MEDICAL_OFFICER",
    level: "HOSPITAL",
  },
  {
    id: newId(),
    username: "hospital_user",
    password: "password",
    role: "HOSPITAL_USER",
    level: "HOSPITAL",
  },
  {
    id: newId(),
    username: "rphst",
    password: "password",
    role: "RPHST",
    level: "RPHST",
  },
  {
    id: newId(),
    username: "osm",
    password: "password",
    role: "OSM",
    level: "OSM",
  },
];

export const store = {
  users: seedUsers,
  sessions: [] as Session[],
  incidents: [] as Incident[],
  incidentActivations: [] as IncidentActivation[],
  commands: [] as IncidentCommand[],
  tasks: [] as Task[],
  fieldActivations: [] as FieldActivation[],
  reports: [] as Report[],
  casualties: [] as Casualty[],
  triages: [] as TriageNote[],
  referrals: [] as Referral[],
  medicalSitreps: [] as MedicalSitrep[],
  medicalAARs: [] as MedicalAAR[],
};

export const resetStore = () => {
  store.sessions.splice(0);
  store.incidents.splice(0);
  store.incidentActivations.splice(0);
  store.commands.splice(0);
  store.tasks.splice(0);
  store.fieldActivations.splice(0);
  store.reports.splice(0);
  store.casualties.splice(0);
  store.triages.splice(0);
  store.referrals.splice(0);
  store.medicalSitreps.splice(0);
  store.medicalAARs.splice(0);
};

export const seedRole = (role: Role) => store.users.find((u) => u.role === role);

-- Schema initialization for EOC API
-- Requires: PostgreSQL, uuid-ossp extension

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Ensure target schema exists and set search_path so tables land there
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.schemata WHERE schema_name = 'eoc'
    ) THEN
        EXECUTE 'CREATE SCHEMA eoc';
    END IF;
END $$;

SET search_path TO eoc, public;

/* =============================
   ENUMS
============================= */
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'level') THEN
        CREATE TYPE level AS ENUM ('ZONE','PROVINCE','HOSPITAL','DISTRICT','RPHST','OSM');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'role') THEN
        CREATE TYPE role AS ENUM ('SUPER_ADMIN','ZONE_ADMIN','PROVINCE_ADMIN','MEDICAL_IC','MEDICAL_OFFICER','HOSPITAL_USER','RPHST','OSM','VIEWER');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'incident_status') THEN
        CREATE TYPE incident_status AS ENUM ('DRAFT','ACTIVE','CLOSED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_status') THEN
        CREATE TYPE task_status AS ENUM ('PENDING','IN_PROGRESS','COMPLETED','CANCELLED');
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'triage_level') THEN
        CREATE TYPE triage_level AS ENUM ('RED','YELLOW','GREEN','BLACK');
    END IF;
END$$;

/* =============================
   CORE TABLES
============================= */
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role role NOT NULL,
    level level NOT NULL,
    unit_id UUID,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    incident_type VARCHAR(50) NOT NULL,
    province_code VARCHAR(10),
    status incident_status DEFAULT 'DRAFT',
    scope_level_min level NOT NULL,
    scope_level_max level NOT NULL,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eoc_activations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    level level NOT NULL,
    activated_at TIMESTAMPTZ DEFAULT now(),
    deactivated_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS incident_commands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    issued_by_level level NOT NULL,
    objective TEXT NOT NULL,
    scope_level_min level NOT NULL,
    scope_level_max level NOT NULL,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    command_id UUID NOT NULL REFERENCES incident_commands(id),
    assigned_level level NOT NULL,
    assigned_unit_id UUID,
    description TEXT NOT NULL,
    status task_status DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS field_activations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    level level NOT NULL,
    activated BOOLEAN DEFAULT TRUE,
    reason TEXT,
    activated_at TIMESTAMPTZ DEFAULT now(),
    deactivated_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    reporter_level level NOT NULL,
    reporter_unit_id UUID,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

/* =============================
   MEDICAL TABLES
============================= */
CREATE TABLE IF NOT EXISTS hospitals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    level level NOT NULL,
    province_code VARCHAR(10),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS casualties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    age INTEGER,
    condition TEXT,
    triage_level triage_level,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS triage_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    casualty_id UUID NOT NULL REFERENCES casualties(id),
    triage_level triage_level NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS referrals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    casualty_id UUID NOT NULL REFERENCES casualties(id),
    from_hospital_id UUID REFERENCES hospitals(id),
    to_hospital_id UUID REFERENCES hospitals(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS medical_sitreps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    summary TEXT NOT NULL,
    issues JSONB,
    recommendations JSONB,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS aar_medical (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id),
    what_worked TEXT,
    what_failed TEXT,
    improvement TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

/* =============================
   RULE ENGINE TABLES
============================= */
CREATE TABLE IF NOT EXISTS rule_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_type VARCHAR(50) NOT NULL,
    name TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_set_id UUID NOT NULL REFERENCES rule_sets(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL,
    priority VARCHAR(10) DEFAULT 'NORMAL',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rule_conditions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_id UUID NOT NULL REFERENCES rules(id) ON DELETE CASCADE,
    field VARCHAR(50) NOT NULL,
    operator VARCHAR(20) NOT NULL,
    value JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS rule_effects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_id UUID NOT NULL REFERENCES rules(id) ON DELETE CASCADE,
    effect_type VARCHAR(30) NOT NULL,
    effect_value JSONB
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_incident_commands_incident ON incident_commands(incident_id);
CREATE INDEX IF NOT EXISTS idx_tasks_incident ON tasks(incident_id);
CREATE INDEX IF NOT EXISTS idx_field_activations_incident ON field_activations(incident_id);
CREATE INDEX IF NOT EXISTS idx_reports_incident ON reports(incident_id);
CREATE INDEX IF NOT EXISTS idx_casualties_incident ON casualties(incident_id);
CREATE INDEX IF NOT EXISTS idx_rule_conditions_rule ON rule_conditions(rule_id);
CREATE INDEX IF NOT EXISTS idx_rule_effects_rule ON rule_effects(rule_id);

-- Done

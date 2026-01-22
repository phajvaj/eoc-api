# Frontend (Next.js + shadcn/ui) Plan

## Tech stack
- Next.js (App Router, TypeScript), Tailwind CSS
- shadcn/ui for primitives (button, input, form, select, table, dialog, badge)
- SWR (or fetch) for lightweight data fetching
- Auth via JWT (Bearer) against `NEXT_PUBLIC_API_BASE`

## Env
- `.env.local`
  - `NEXT_PUBLIC_API_BASE=http://localhost:3000/api/v1`

## Pages / Routes
- `/login`: form username/password → POST `/auth/login`; store token; redirect `/incidents`
- `/incidents`: list (GET `/incidents`*), create incident (POST `/incidents`)
- `/incidents/[id]/commands`: list commands (GET `/commands/:incidentId`), create command (POST `/commands`)
- `/incidents/[id]/field-activations`: show status; activate/deactivate (POST `/field-activations`, `/field-activations/deactivate`)
- `/incidents/[id]/tasks`: list tasks (GET `/tasks?incidentId=`), create task (POST `/tasks`); validate scope & activation client-side
- `/incidents/[id]/reports`: submit report (POST `/reports`), list visible reports (GET `/reports?incidentId=`)

(* หาก backend ยังไม่มี list incidents endpoint ให้ใช้ mock ชั่วคราว)

## Components / libs
- `components/ui/*` from shadcn
- `components/forms/*` (login, incident, command, task, report)
- `lib/api.ts`: fetch helper (attaches Bearer from storage)
- `lib/auth.ts`: token storage helpers
- `app/(app)/layout.tsx`: shell (sidebar/topbar) + route protection

## UX flow
1) Login → save token → `/incidents`
2) เลือก Incident → Issue Command → (ถ้าต้อง) Activate Field → Create Task → Send Report

## Setup steps (ใหม่)
1) `bun create-next-app@latest eoc-app --ts --app --eslint --tailwind`
2) `bun add shadcn-ui@latest init` แล้ว add componentsที่ต้องใช้
3) ตั้ง `.env.local` ตามด้านบน
4) สร้างเพจ/คอมโพเนนต์ตามโครงด้านบน
5) `bun dev` ทดสอบ flow login → incident → command → task/report

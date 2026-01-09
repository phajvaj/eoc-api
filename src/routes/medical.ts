import { Elysia, t } from "elysia";
import { Casualty, MedicalSitrep, Referral, TriageNote, newId, now } from "../domain";
import { allowMinRole, requireUser } from "../services/auth";
import { store } from "../store";

export const medicalRoutes = new Elysia()
  .post(
    "/casualties",
    async ({ body, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };
      const casualty: Casualty = {
        id: newId(),
        incidentId: body.incidentId,
        age: body.age,
        condition: body.condition,
        triageLevel: body.triageLevel,
        createdAt: now(),
      };
      store.casualties.push(casualty);
      return casualty;
    },
    {
      body: t.Object({
        incidentId: t.String(),
        age: t.Number(),
        condition: t.String(),
        triageLevel: t.Optional(t.String()),
      }),
    }
  )
  .post(
    "/triage",
    async ({ body, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };
      if (!allowMinRole(user, "MEDICAL_OFFICER")) {
        set.status = 403;
        return { error: "forbidden" };
      }
      const casualty = store.casualties.find((c) => c.id === body.casualtyId);
      if (!casualty) {
        set.status = 404;
        return { error: "casualty not found" };
      }
      casualty.triageLevel = body.triageColor;
      const triage: TriageNote = {
        id: newId(),
        casualtyId: casualty.id,
        triageColor: body.triageColor,
        note: body.note,
        createdAt: now(),
      };
      store.triages.push(triage);
      return triage;
    },
    {
      body: t.Object({
        casualtyId: t.String(),
        triageColor: t.String(),
        note: t.Optional(t.String()),
      }),
    }
  )
  .post(
    "/referrals",
    async ({ body, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };
      if (!allowMinRole(user, "MEDICAL_OFFICER")) {
        set.status = 403;
        return { error: "forbidden" };
      }
      const casualty = store.casualties.find((c) => c.id === body.casualtyId);
      if (!casualty) {
        set.status = 404;
        return { error: "casualty not found" };
      }
      const referral: Referral = {
        id: newId(),
        casualtyId: casualty.id,
        fromHospitalId: body.fromHospitalId,
        toHospitalId: body.toHospitalId,
        createdAt: now(),
      };
      store.referrals.push(referral);
      return referral;
    },
    {
      body: t.Object({
        casualtyId: t.String(),
        fromHospitalId: t.String(),
        toHospitalId: t.String(),
      }),
    }
  )
  .post(
    "/medical-sitreps",
    async ({ body, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };
      if (!allowMinRole(user, "MEDICAL_OFFICER")) {
        set.status = 403;
        return { error: "forbidden" };
      }
      const sitrep: MedicalSitrep = {
        id: newId(),
        incidentId: body.incidentId,
        summary: body.summary,
        issues: body.issues,
        recommendations: body.recommendations,
        createdAt: now(),
      };
      store.medicalSitreps.push(sitrep);
      return sitrep;
    },
    {
      body: t.Object({
        incidentId: t.String(),
        summary: t.String(),
        issues: t.Optional(t.Array(t.String())),
        recommendations: t.Optional(t.Array(t.String())),
      }),
    }
  )
  .get(
    "/medical-sitreps/:incidentId",
    ({ params }) => store.medicalSitreps.filter((s) => s.incidentId === params.incidentId),
    { params: t.Object({ incidentId: t.String() }) }
  );

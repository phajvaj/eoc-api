import { Elysia, t } from "elysia";
import { MedicalAAR, newId, now } from "../domain";
import { allowMinRole, requireUser } from "../services/auth";
import { store } from "../store";

export const aarRoutes = new Elysia().post(
  "/aar/medical",
  async ({ body, request, set }) => {
    const user = await requireUser(request.headers.get("authorization"), set);
    if (!user) return { error: "unauthorized" };
    if (!allowMinRole(user, "PROVINCE_ADMIN")) {
      set.status = 403;
      return { error: "forbidden" };
    }

    const aar: MedicalAAR = {
      id: newId(),
      incidentId: body.incidentId,
      whatWorked: body.whatWorked,
      whatFailed: body.whatFailed,
      improvement: body.improvement,
      createdAt: now(),
    };
    store.medicalAARs.push(aar);
    return aar;
  },
  {
    body: t.Object({
      incidentId: t.String(),
      whatWorked: t.String(),
      whatFailed: t.String(),
      improvement: t.String(),
    }),
  }
);

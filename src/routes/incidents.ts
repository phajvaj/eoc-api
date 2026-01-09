import { Elysia, t } from "elysia";
import { LEVEL_ENUM, ensureScopeOrder, Incident, newId, now } from "../domain";
import { authMiddleware } from "../middleware/auth";
import { store } from "../store";

export const incidentRoutes = new Elysia()
  .use(authMiddleware)
  .post(
    "/incidents",
    (ctx) => {
      const { body, set } = ctx;
      const user = (ctx as any).user as { role: string } | undefined;
      if (!user || !["ZONE_ADMIN", "PROVINCE_ADMIN"].includes(user.role)) {
        set.status = 403;
        return { error: "forbidden" };
      }

      const scopeLevelMin = "HOSPITAL";
      const scopeLevelMax = "ZONE";
      if (!ensureScopeOrder(scopeLevelMin, scopeLevelMax)) {
        set.status = 400;
        return { error: "invalid scope order" };
      }

      const incident: Incident = {
        id: newId(),
        title: body.title,
        incidentType: body.incidentType,
        provinceCode: body.provinceCode,
        status: "ACTIVE",
        scopeLevelMin,
        scopeLevelMax,
        createdAt: now(),
      };

      store.incidents.push(incident);
      return incident;
    },
    {
      body: t.Object({
        title: t.String(),
        incidentType: t.String(),
        provinceCode: t.String(),
      }),
    }
  )
  .post(
    "/incidents/:id/activate",
    (ctx) => {
      const { params, body, set } = ctx;
      const user = (ctx as any).user as { role: string } | undefined;
      if (!user || user.role !== "ZONE_ADMIN") {
        set.status = 403;
        return { error: "forbidden" };
      }

      const incident = store.incidents.find((i) => i.id === params.id);
      if (!incident) {
        set.status = 404;
        return { error: "incident not found" };
      }

      const activation = {
        id: newId(),
        incidentId: incident.id,
        eocLevel: body.eocLevel,
        activatedUntil: body.activatedUntil,
        createdAt: now(),
      };
      store.incidentActivations.push(activation);
      return activation;
    },
    {
      body: t.Object({
        eocLevel: LEVEL_ENUM,
        activatedUntil: t.Optional(t.String()),
      }),
      params: t.Object({ id: t.String() }),
    }
  )
  .get(
    "/incidents/:id",
    (ctx) => {
      const { params, set } = ctx;
      const user = (ctx as any).user as { role: string } | undefined;
      if (!user) {
        set.status = 401;
        return { error: "unauthorized" };
      }
      const incident = store.incidents.find((i) => i.id === params.id);
      if (!incident) {
        set.status = 404;
        return { error: "incident not found" };
      }
      return incident;
    },
    { params: t.Object({ id: t.String() }) }
  );

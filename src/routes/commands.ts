import { Elysia, t } from "elysia";
import {
  LEVEL_ENUM,
  IncidentCommand,
  ensureScopeOrder,
  newId,
  now,
} from "../domain";
import { authMiddleware } from "../middleware/auth";
import { store } from "../store";

export const commandRoutes = new Elysia()
  .use(authMiddleware)
  .post(
    "/commands",
    (ctx) => {
      const { body, set } = ctx;
      const user = (ctx as any).user as { role: string } | undefined;
      if (!user || !["ZONE_ADMIN", "MEDICAL_IC"].includes(user.role)) {
        set.status = 403;
        return { error: "forbidden" };
      }

      const incident = store.incidents.find((i) => i.id === body.incidentId);
      if (!incident) {
        set.status = 404;
        return { error: "incident not found" };
      }

      if (!ensureScopeOrder(body.scopeLevelMin, body.scopeLevelMax)) {
        set.status = 400;
        return { error: "scopeLevelMax must be >= scopeLevelMin" };
      }

      const command: IncidentCommand = {
        id: newId(),
        incidentId: incident.id,
        objective: body.objective,
        scopeLevelMin: body.scopeLevelMin,
        scopeLevelMax: body.scopeLevelMax,
        createdAt: now(),
      };
      store.commands.push(command);
      return command;
    },
    {
      body: t.Object({
        incidentId: t.String(),
        objective: t.String(),
        scopeLevelMin: LEVEL_ENUM,
        scopeLevelMax: LEVEL_ENUM,
      }),
    }
  )
  .get(
    "/commands/:incidentId",
    (ctx) => {
      const { params, set } = ctx;
      const user = (ctx as any).user as { role: string } | undefined;
      if (!user) {
        set.status = 401;
        return { error: "unauthorized" };
      }
      return store.commands.filter((c) => c.incidentId === params.incidentId);
    },
    { params: t.Object({ incidentId: t.String() }) }
  );

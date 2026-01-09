import { Elysia, t } from "elysia";
import { FieldActivation, newId, now } from "../domain";
import { allowRoles, requireUser } from "../services/auth";
import { store } from "../store";

export const fieldActivationRoutes = new Elysia()
  .post(
    "/field-activations",
    async ({ body, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };
      if (!allowRoles(user, ["ZONE_ADMIN", "PROVINCE_ADMIN"])) {
        set.status = 403;
        return { error: "forbidden" };
      }

      const activation: FieldActivation = {
        id: newId(),
        incidentId: body.incidentId,
        level: body.level,
        activated: true,
        reason: body.reason,
        changedAt: now(),
      };
      store.fieldActivations.push(activation);
      return activation;
    },
    {
      body: t.Object({
        incidentId: t.String(),
        level: t.Union([t.Literal("RPHST"), t.Literal("OSM")]),
        reason: t.Optional(t.String()),
      }),
    }
  )
  .post(
    "/field-activations/deactivate",
    async ({ body, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };
      if (!allowRoles(user, ["ZONE_ADMIN", "PROVINCE_ADMIN"])) {
        set.status = 403;
        return { error: "forbidden" };
      }

      const activation: FieldActivation = {
        id: newId(),
        incidentId: body.incidentId,
        level: body.level,
        activated: false,
        reason: body.reason,
        changedAt: now(),
      };
      store.fieldActivations.push(activation);
      return activation;
    },
    {
      body: t.Object({
        incidentId: t.String(),
        level: t.Union([t.Literal("RPHST"), t.Literal("OSM")]),
        reason: t.Optional(t.String()),
      }),
    }
  )
  .get(
    "/field-activations",
    ({ query }) => {
      const { incidentId } = query as { incidentId?: string };
      if (incidentId)
        return store.fieldActivations.filter((fa) => fa.incidentId === incidentId);
      return store.fieldActivations;
    }
  );

import { Elysia, t } from "elysia";
import { Report, parentLevels, newId, now } from "../domain";
import { requireUser } from "../services/auth";
import { store } from "../store";

export const reportRoutes = new Elysia()
  .post(
    "/reports",
    async ({ body, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };

      const visibleToLevels = Array.from(
        new Set<Report["visibleToLevels"][number]>([
          user.level,
          ...parentLevels(user.level),
          "ZONE",
        ])
      );

      const report: Report = {
        id: newId(),
        incidentId: body.incidentId,
        reporterLevel: user.level,
        reporterUnitId: user.unitId,
        data: body.data,
        createdAt: now(),
        visibleToLevels,
      };
      store.reports.push(report);
      return report;
    },
    { body: t.Object({ incidentId: t.String(), data: t.Unknown() }) }
  )
  .get(
    "/reports",
    async ({ query, request, set }) => {
      const user = await requireUser(request.headers.get("authorization"), set);
      if (!user) return { error: "unauthorized" };
      const { incidentId } = query as { incidentId?: string };
      return store.reports.filter((r) => {
        if (incidentId && r.incidentId !== incidentId) return false;
        return r.visibleToLevels.includes(user.level);
      });
    }
  );

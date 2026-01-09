import { Elysia, t } from "elysia";
import {
  LEVEL_ENUM,
  Level,
  Role,
  Task,
  ensureScopeOrder,
  isFieldActive,
  levelIndex,
  newId,
  now,
} from "../domain";
import { authMiddleware } from "../middleware/auth";
import { allowRoles } from "../services/auth";
import { store } from "../store";

export const taskRoutes = new Elysia()
  .use(authMiddleware)
  .post(
    "/tasks",
    (ctx) => {
      const { body, set } = ctx;
  const user = (ctx as any).user as { role: Role } | undefined;
      if (!user) {
        set.status = 401;
        return { error: "unauthorized" };
      }
      if (!allowRoles(user as any, ["ZONE_ADMIN", "PROVINCE_ADMIN"])) {
        set.status = 403;
        return { error: "forbidden" };
      }

      const incident = store.incidents.find((i) => i.id === body.incidentId);
      if (!incident) {
        set.status = 404;
        return { error: "incident not found" };
      }

      const command = store.commands.find((c) => c.id === body.commandId);
      if (!command) {
        set.status = 404;
        return { error: "command not found" };
      }

      if (!ensureScopeOrder(body.assignedLevel, command.scopeLevelMin)) {
        set.status = 403;
        return { error: "assigned level below command scopeLevelMin" };
      }
      if (!ensureScopeOrder(command.scopeLevelMax, body.assignedLevel)) {
        set.status = 403;
        return { error: "assigned level above command scopeLevelMax" };
      }

      if (
        (body.assignedLevel === "OSM" || body.assignedLevel === "RPHST") &&
        !isFieldActive(store.fieldActivations, incident.id, body.assignedLevel)
      ) {
        set.status = 409;
        return { error: `${body.assignedLevel} not activated` };
      }

      const task: Task = {
        id: newId(),
        incidentId: incident.id,
        commandId: command.id,
        assignedLevel: body.assignedLevel,
        assignedUnitId: body.assignedUnitId,
        description: body.description,
        status: "PENDING",
        createdAt: now(),
      };
      store.tasks.push(task);
      return task;
    },
    {
      body: t.Object({
        incidentId: t.String(),
        commandId: t.String(),
        assignedLevel: LEVEL_ENUM,
        assignedUnitId: t.Optional(t.String()),
        description: t.String(),
      }),
    }
  )
  .get(
    "/tasks",
    (ctx) => {
      const { query, set } = ctx;
      const user = (ctx as any).user as { level: Level } | undefined;
      if (!user) {
        set.status = 401;
        return { error: "unauthorized" };
      }
      const { incidentId } = query as { incidentId?: string };
      const userLevelIndex = levelIndex(user.level);
      return store.tasks.filter((task) => {
        if (incidentId && task.incidentId !== incidentId) return false;
        return levelIndex(task.assignedLevel) >= userLevelIndex;
      });
    }
  );

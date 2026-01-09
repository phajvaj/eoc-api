import { Elysia } from "elysia";
import { openapi } from "@elysiajs/openapi";
import { jwt } from "@elysiajs/jwt";
import { aarRoutes } from "./routes/aar";
import { authRoutes } from "./routes/auth";
import { commandRoutes } from "./routes/commands";
import { fieldActivationRoutes } from "./routes/fieldActivations";
import { incidentRoutes } from "./routes/incidents";
import { medicalRoutes } from "./routes/medical";
import { reportRoutes } from "./routes/reports";
import { taskRoutes } from "./routes/tasks";
import { now } from "./domain";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

const app = new Elysia({ prefix: "/api/v1" })
  .use(
    jwt({
      name: "jwt",
      secret: JWT_SECRET,
      exp: "8h",
    })
  )
  .use(
    openapi({
      documentation: {
        info: {
          title: "EOC API",
          version: "1.0.0",
          description: "EOC / ICS logic – in-memory demo",
        },
      },
      path: "/docs",
    })
  )
  .get("/health", () => ({ status: "ok", time: now() }))
  .use(authRoutes)
  .use(incidentRoutes)
  .use(commandRoutes)
  .use(taskRoutes)
  .use(fieldActivationRoutes)
  .use(reportRoutes)
  .use(medicalRoutes)
  .use(aarRoutes)
  .listen(3000);

console.log(
  `🦊 Elysia API is running at ${app.server?.hostname}:${app.server?.port}`
);

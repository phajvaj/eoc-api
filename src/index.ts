import { Elysia } from "elysia";
import { openapi } from "@elysiajs/openapi";
import { jwt } from "@elysiajs/jwt";
import { cors } from "@elysiajs/cors";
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

// API app with prefix /api/v1
const api = new Elysia({ prefix: "/api/v1" })
  .use(
    cors({
      origin: [
        "http://localhost:3080",
        "http://127.0.0.1:3080",
        "http://172.16.1.187:3080",
      ],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    })
  )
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
          description:
            "EOC / ICS logic demo with JWT auth (Bearer), in-memory data store, and rule-friendly endpoints for incident, command, task, report, medical ops. Login via /api/v1/auth/login to get a token; all protected routes require Authorization: Bearer <token>.",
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
  .use(aarRoutes);

// Root app exposing landing info without prefix
const app = new Elysia()
  .get("/", () => ({
    name: "EOC API",
    description:
      "Incident Command System demo with JWT auth. Use /api/v1/auth/login to obtain a token and hit protected resources.",
    docs: {
      openapi: "/api/v1/docs",
      health: "/api/v1/health",
      auth: "/api/v1/auth/login",
    },
    auth: {
      type: "Bearer JWT",
      header: "Authorization: Bearer <token>",
    },
  }))
  .use(api)
  .listen(3000);

console.log(
  `🦊 Elysia API is running at ${app.server?.hostname}:${app.server?.port}`
);

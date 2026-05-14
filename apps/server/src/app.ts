import cors from "cors";
import express from "express";
import type { AppConfig } from "./config.js";
import { createSystem } from "./bootstrap.js";
import { createAuthRouter } from "./routes/auth.js";
import { createAuditLogsRouter } from "./routes/auditLogs.js";
import { createJobsRouter } from "./routes/jobs.js";
import { createRunsRouter } from "./routes/runs.js";
import { createUsersRouter } from "./routes/users.js";
import { createSummaryRouter } from "./routes/summary.js";

type SystemContext = Awaited<ReturnType<typeof createSystem>>;

export function createApp(config: AppConfig, system: SystemContext) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (_request, response) => {
    response.json({
      ok: true,
      storeDriver: config.storeDriver,
      shellExecutionEnabled: config.enableShellExecution,
      embeddedScheduler: config.runEmbeddedScheduler
    });
  });

  app.use("/api/auth", createAuthRouter(system.store, system.authService, system.auditService));
  app.use("/api/audit-logs", createAuditLogsRouter(system.store, system.authService, system.permissionService));
  app.use(
    "/api/jobs",
    createJobsRouter(
      system.store,
      system.queryService,
      system.permissionService,
      system.dependencyService,
      system.authService,
      system.auditService,
      system.scheduleService,
      system.dispatchService
    )
  );
  app.use(
    "/api/job-runs",
    createRunsRouter(
      system.store,
      system.authService,
      system.runService,
      system.permissionService,
      system.auditService
    )
  );
  app.use(
    "/api/users",
    createUsersRouter(
      system.store,
      system.authService,
      system.permissionService,
      system.passwordService,
      system.auditService
    )
  );
  app.use("/api/summary", createSummaryRouter(system.store, system.authService, system.schedulerService));

  return app;
}

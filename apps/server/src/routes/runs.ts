import { Router } from "express";
import type { DataStore } from "../domain/store.js";
import { AuthService } from "../services/authService.js";
import { AuditService } from "../services/auditService.js";
import { JobRunService } from "../services/jobRunService.js";
import { PermissionService } from "../services/permissionService.js";
import { getCurrentUser, getPagination, paginate } from "./utils.js";

export function createRunsRouter(
  store: DataStore,
  authService: AuthService,
  runService: JobRunService,
  permissionService: PermissionService,
  auditService: AuditService
) {
  const router = Router();

  router.get("/", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }
    const jobId = typeof request.query.jobId === "string" ? request.query.jobId : undefined;
    const status = typeof request.query.status === "string" ? request.query.status : "all";
    const search = typeof request.query.search === "string" ? request.query.search.trim().toLowerCase() : "";
    const runs = await store.listRuns(jobId);
    const filtered = runs.filter((run) => {
      const matchesStatus = status === "all" || run.status === status;
      const matchesSearch =
        !search ||
        run.jobId.toLowerCase().includes(search) ||
        run.outputSummary?.toLowerCase().includes(search) ||
        run.errorMessage?.toLowerCase().includes(search);
      return matchesStatus && matchesSearch;
    });
    const { page, pageSize } = getPagination(request);
    response.json(paginate(filtered, page, pageSize));
  });

  router.get("/:id/logs", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }
    const logs = await store.listRunLogs(request.params.id);
    response.json(logs);
  });

  router.post("/:id/cancel", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }

    const run = await store.getRunById(request.params.id);
    if (!run) {
      response.status(404).json({ message: "Run not found." });
      return;
    }
    const job = await store.getJobById(run.jobId);
    if (!job || !permissionService.canEditJob(user, job)) {
      response.status(403).json({ message: "No permission to cancel this run." });
      return;
    }

    const cancelled = await runService.cancelRun(run.id);
    if (!cancelled) {
      response.status(409).json({ message: "Run is not currently active." });
      return;
    }

    await auditService.log(
      user,
      "run.cancel",
      "run",
      run.id,
      `Cancelled run ${run.id} for job ${run.jobId}.`,
      {
        jobId: run.jobId
      }
    );

    response.json({ ok: true });
  });

  return router;
}

import { Router } from "express";
import type { Job } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { JobQueryService } from "../services/jobQueryService.js";
import { PermissionService } from "../services/permissionService.js";
import { DependencyService } from "../services/dependencyService.js";
import { AuthService } from "../services/authService.js";
import { AuditService } from "../services/auditService.js";
import { ScheduleService } from "../services/scheduleService.js";
import { JobDispatchService } from "../services/jobDispatchService.js";
import { getCurrentUser, getPagination, paginate } from "./utils.js";

function serializeJob(job: Job): Record<string, unknown> {
  return {
    id: job.id,
    name: job.name,
    description: job.description,
    groupId: job.groupId,
    schedule: job.schedule,
    definition: job.definition,
    ownerUserId: job.ownerUserId,
    status: job.status,
    isPaused: job.isPaused,
    nextRunAt: job.nextRunAt,
    dependencyJobIds: job.dependencyJobIds
  };
}

export function createJobsRouter(
  store: DataStore,
  queryService: JobQueryService,
  permissionService: PermissionService,
  _dependencyService: DependencyService,
  authService: AuthService,
  auditService: AuditService,
  scheduleService: ScheduleService,
  dispatchService: JobDispatchService
) {
  const router = Router();

  router.get("/", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }
    const jobs = await queryService.listVisibleJobs(user);
    const search = typeof request.query.search === "string" ? request.query.search.trim().toLowerCase() : "";
    const status = typeof request.query.status === "string" ? request.query.status : "all";
    const groupId = typeof request.query.groupId === "string" ? request.query.groupId : "";
    const paused = typeof request.query.paused === "string" ? request.query.paused : "all";
    const filtered = jobs.filter((job) => {
      const matchesSearch =
        !search ||
        job.name.toLowerCase().includes(search) ||
        job.description?.toLowerCase().includes(search) ||
        job.groupId?.toLowerCase().includes(search);
      const effectiveStatus = job.isPaused ? "paused" : job.status;
      const matchesStatus = status === "all" || effectiveStatus === status;
      const matchesGroup = !groupId || job.groupId === groupId;
      const matchesPaused =
        paused === "all" || (paused === "paused" ? job.isPaused : !job.isPaused);

      return matchesSearch && matchesStatus && matchesGroup && matchesPaused;
    });
    const { page, pageSize } = getPagination(request);
    response.json(paginate(filtered, page, pageSize));
  });

  router.get("/:id", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    const job = await store.getJobById(request.params.id);

    if (!user || !job || !permissionService.canViewJob(user, job)) {
      response.status(404).json({ message: "Job not found." });
      return;
    }

    response.json(job);
  });

  router.post("/", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user || !permissionService.canCreateJob(user)) {
      response.status(403).json({ message: "No permission to create jobs." });
      return;
    }

    const prepared = scheduleService.createJobInput({
      ...request.body,
      ownerUserId: user.id,
      dependencyJobIds: request.body.dependencyJobIds ?? []
    });
    const created = await store.createJob(prepared);
    await auditService.log(
      user,
      "job.create",
      "job",
      created.id,
      `Created job ${created.name}.`,
      {
        snapshot: serializeJob(created)
      }
    );
    response.status(201).json(created);
  });

  router.patch("/:id", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    const job = await store.getJobById(request.params.id);

    if (!user || !job || !permissionService.canEditJob(user, job)) {
      response.status(403).json({ message: "No permission to edit this job." });
      return;
    }

    const updated = await store.updateJob(job.id, scheduleService.updateJobInput(job, request.body));
    if (updated) {
      const diff = auditService.diff(serializeJob(job), serializeJob(updated));
      await auditService.log(
        user,
        "job.update",
        "job",
        updated.id,
        `Updated job ${updated.name}.`,
        {
          changes: diff
        }
      );
    }
    response.json(updated);
  });

  router.delete("/:id", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    const job = await store.getJobById(request.params.id);

    if (!user || !job || !permissionService.canDeleteJob(user)) {
      response.status(403).json({ message: "No permission to delete jobs." });
      return;
    }

    await store.deleteJob(job.id);
    await auditService.log(user, "job.delete", "job", job.id, `Deleted job ${job.name}.`, {
      deleted: serializeJob(job)
    });
    response.status(204).send();
  });

  router.post("/:id/trigger", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    const job = await store.getJobById(request.params.id);

    if (!user || !job || !permissionService.canEditJob(user, job)) {
      response.status(403).json({ message: "No permission to trigger this job." });
      return;
    }
    if (job.isPaused) {
      response.status(409).json({ message: "Resume the job before triggering it." });
      return;
    }

    const updated = await dispatchService.trigger(job, "manual");
    await auditService.log(user, "job.trigger", "job", job.id, `Triggered job ${job.name} manually.`, {
      statusAfter: updated?.status
    });

    response.json(updated);
  });

  router.post("/:id/pause", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    const job = await store.getJobById(request.params.id);

    if (!user || !job || !permissionService.canEditJob(user, job)) {
      response.status(403).json({ message: "No permission to pause this job." });
      return;
    }

    const updated = await store.updateJob(job.id, scheduleService.getPauseState(job));
    if (updated) {
      await auditService.log(user, "job.pause", "job", updated.id, `Paused job ${updated.name}.`, {
        changes: auditService.diff(serializeJob(job), serializeJob(updated))
      });
    }
    response.json(updated);
  });

  router.post("/:id/resume", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    const job = await store.getJobById(request.params.id);

    if (!user || !job || !permissionService.canEditJob(user, job)) {
      response.status(403).json({ message: "No permission to resume this job." });
      return;
    }

    const updated = await store.updateJob(job.id, scheduleService.getResumeState(job));
    if (updated) {
      await auditService.log(user, "job.resume", "job", updated.id, `Resumed job ${updated.name}.`, {
        changes: auditService.diff(serializeJob(job), serializeJob(updated))
      });
    }
    response.json(updated);
  });

  return router;
}

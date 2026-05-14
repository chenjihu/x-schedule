import type { Job } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { JobExecutor, type ExecutionResult } from "./jobExecutor.js";
import { ScheduleService } from "./scheduleService.js";

interface ActiveExecution {
  runId: string;
  jobId: string;
  controller: AbortController;
}

export class JobRunService {
  private readonly activeExecutions = new Map<string, ActiveExecution>();

  constructor(
    private readonly store: DataStore,
    private readonly executor: JobExecutor,
    private readonly scheduleService: ScheduleService
  ) {}

  async triggerJob(job: Job, trigger: "manual" | "schedule" | "dependency") {
    const existingRuns = await this.store.listRuns(job.id);
    if (existingRuns.some((run) => run.status === "running")) {
      return this.store.getJobById(job.id);
    }

    const run = await this.store.createRun({
      jobId: job.id,
      status: "running",
      trigger,
      startedAt: new Date().toISOString()
    });
    const controller = new AbortController();
    this.activeExecutions.set(run.id, {
      runId: run.id,
      jobId: job.id,
      controller
    });

    await this.store.updateJob(job.id, {
      status: "running",
      lastRunAt: run.startedAt
    });

    await this.store.appendRunLog({
      runId: run.id,
      createdAt: new Date().toISOString(),
      level: "info",
      message: `Run started by ${trigger}.`
    });

    let result: ExecutionResult;
    try {
      result = await this.executor.execute(job, {
        signal: controller.signal
      });
    } finally {
      this.activeExecutions.delete(run.id);
    }
    const finishedAt = new Date().toISOString();

    await this.store.updateRun(run.id, {
      status: result.status,
      outputSummary: result.summary,
      errorMessage: result.status === "failed" || result.status === "cancelled" ? result.summary : undefined,
      finishedAt
    });

    for (const message of result.details) {
      await this.store.appendRunLog({
        runId: run.id,
        createdAt: new Date().toISOString(),
        level: result.status === "failed" ? "error" : "info",
        message
      });
    }

    await this.store.updateJob(job.id, this.scheduleService.getPostRunState(job, new Date(finishedAt), result.status));

    return this.store.getJobById(job.id);
  }

  async cancelRun(runId: string): Promise<boolean> {
    const execution = this.activeExecutions.get(runId);
    if (!execution) {
      return false;
    }

    await this.store.appendRunLog({
      runId,
      createdAt: new Date().toISOString(),
      level: "warn",
      message: "Cancellation requested by operator."
    });
    execution.controller.abort();
    return true;
  }
}

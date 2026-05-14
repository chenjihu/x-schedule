import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import type { ExecutionResult, JobExecutor } from "./jobExecutor.js";
import { MemoryStore } from "../repositories/memory/memoryStore.js";
import { ScheduleService } from "./scheduleService.js";
import { JobRunService } from "./jobRunService.js";

test("JobRunService cancels active runs and persists cancellation state", async () => {
  const store = new MemoryStore();
  await store.initialize();
  const job = await store.getJobById("job-sync-orders");
  assert.ok(job);

  const executor: Pick<JobExecutor, "execute"> = {
    execute: async (_job, context): Promise<ExecutionResult> =>
      new Promise((resolve) => {
        const complete = () => {
          resolve({
            status: "cancelled",
            summary: "Execution cancelled by test.",
            details: ["Executor observed cancellation."]
          });
        };

        if (context.signal.aborted) {
          complete();
          return;
        }

        context.signal.addEventListener("abort", complete, { once: true });
      })
  };

  const service = new JobRunService(
    store,
    executor as JobExecutor,
    new ScheduleService()
  );

  const triggerPromise = service.triggerJob(job, "manual");

  let runId: string | undefined;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const runs = await store.listRuns(job.id);
    runId = runs.find((run) => run.status === "running")?.id;
    if (runId) {
      break;
    }
    await delay(10);
  }

  assert.ok(runId, "expected a running job run to be created");
  assert.equal(await service.cancelRun(runId), true);

  const updatedJob = await triggerPromise;
  const run = await store.getRunById(runId);
  const logs = await store.listRunLogs(runId);

  assert.equal(run?.status, "cancelled");
  assert.equal(run?.errorMessage, "Execution cancelled by test.");
  assert.equal(updatedJob?.status, "cancelled");
  assert.ok(logs.some((entry) => entry.message === "Cancellation requested by operator."));
  assert.ok(logs.some((entry) => entry.message === "Executor observed cancellation."));
});

test("JobRunService returns false when cancelling a non-existent run", async () => {
  const store = new MemoryStore();
  const executor: Pick<JobExecutor, "execute"> = {
    execute: async () => ({
      status: "success",
      summary: "ok",
      details: []
    })
  };

  const service = new JobRunService(
    store,
    executor as JobExecutor,
    new ScheduleService()
  );

  assert.equal(await service.cancelRun("missing-run"), false);
});

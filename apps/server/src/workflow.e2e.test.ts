import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import type { JobRun } from "@scheduler/shared";
import { JobExecutor, type ExecutionResult } from "./services/jobExecutor.js";
import { SchedulerService } from "./services/schedulerService.js";
import { createTestContext, invokeApp, login } from "./test/testSupport.js";

function createSuccessExecutor(): Pick<JobExecutor, "execute"> {
  return {
    execute: async (job): Promise<ExecutionResult> => ({
      status: "success",
      summary: `Executed ${job.id}`,
      details: [`Completed ${job.name}.`]
    })
  };
}

test("workflow: dependency job is auto-triggered after upstream manual success", async () => {
  const { app } = await createTestContext({
    executor: createSuccessExecutor()
  });
  const admin = await login(app, "admin", "admin123");

  const createJobResponse = await invokeApp(app, {
    method: "POST",
    url: "/api/jobs",
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    body: {
      name: "Sync Inventory Follow-up",
      description: "Run after ERP sync finishes successfully.",
      groupId: "integration",
      schedule: {
        kind: "dependency",
        dependencyJobIds: ["job-sync-orders"]
      },
      definition: {
        kind: "shell",
        script: "echo downstream",
        timeoutSeconds: 30,
        retryCount: 0
      },
      dependencyJobIds: ["job-sync-orders"]
    }
  });

  assert.equal(createJobResponse.statusCode, 201);
  const dependentJobId = (createJobResponse.json as { id: string }).id;

  const triggerResponse = await invokeApp(app, {
    method: "POST",
    url: "/api/jobs/job-sync-orders/trigger",
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });

  assert.equal(triggerResponse.statusCode, 200);
  assert.equal((triggerResponse.json as { status: string }).status, "success");

  const dependentJobResponse = await invokeApp(app, {
    method: "GET",
    url: `/api/jobs/${dependentJobId}`,
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });

  assert.equal(dependentJobResponse.statusCode, 200);
  assert.equal((dependentJobResponse.json as { status: string }).status, "success");

  const upstreamRunsResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/job-runs",
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    query: {
      jobId: "job-sync-orders"
    }
  });
  const dependentRunsResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/job-runs",
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    query: {
      jobId: dependentJobId
    }
  });

  const upstreamRuns = (upstreamRunsResponse.json as { items: JobRun[] }).items;
  const dependentRuns = (dependentRunsResponse.json as { items: JobRun[] }).items;

  assert.equal(upstreamRunsResponse.statusCode, 200);
  assert.equal(dependentRunsResponse.statusCode, 200);
  assert.equal(upstreamRuns.length, 1);
  assert.equal(dependentRuns.length, 1);
  assert.equal(upstreamRuns[0]?.trigger, "manual");
  assert.equal(dependentRuns[0]?.trigger, "dependency");

  const dependentLogsResponse = await invokeApp(app, {
    method: "GET",
    url: `/api/job-runs/${dependentRuns[0]?.id}/logs`,
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });

  assert.equal(dependentLogsResponse.statusCode, 200);
  assert.ok(
    (dependentLogsResponse.json as Array<{ message: string }>).some(
      (entry) => entry.message === "Run started by dependency."
    )
  );
  assert.ok(
    (dependentLogsResponse.json as Array<{ message: string }>).some(
      (entry) => entry.message.includes("Completed Sync Inventory Follow-up.")
    )
  );
});

test("workflow: scheduler tick executes due one-time job and exposes scheduler state", async () => {
  const { app, system } = await createTestContext({
    executor: createSuccessExecutor()
  });
  const admin = await login(app, "admin", "admin123");

  const createJobResponse = await invokeApp(app, {
    method: "POST",
    url: "/api/jobs",
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    body: {
      name: "Immediate One-time Sync",
      description: "Should be picked up by the scheduler on the next tick.",
      groupId: "ops",
      schedule: {
        kind: "one_time",
        runAt: "2020-01-01T00:00:00.000Z"
      },
      definition: {
        kind: "shell",
        script: "echo scheduled",
        timeoutSeconds: 30,
        retryCount: 0
      },
      dependencyJobIds: []
    }
  });

  assert.equal(createJobResponse.statusCode, 201);
  const scheduledJobId = (createJobResponse.json as { id: string }).id;

  await system.schedulerService.tick();

  const schedulerSummaryResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/summary/scheduler",
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });
  const scheduledJobResponse = await invokeApp(app, {
    method: "GET",
    url: `/api/jobs/${scheduledJobId}`,
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });
  const runsResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/job-runs",
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    query: {
      jobId: scheduledJobId
    }
  });

  assert.equal(schedulerSummaryResponse.statusCode, 200);
  assert.ok((schedulerSummaryResponse.json as { lastTickAt?: string }).lastTickAt);
  assert.ok(
    (schedulerSummaryResponse.json as { lastTriggeredJobIds: string[] }).lastTriggeredJobIds.includes(
      scheduledJobId
    )
  );

  assert.equal(scheduledJobResponse.statusCode, 200);
  assert.equal((scheduledJobResponse.json as { status: string }).status, "success");
  assert.equal((scheduledJobResponse.json as { nextRunAt?: string }).nextRunAt, undefined);
  assert.ok((scheduledJobResponse.json as { lastRunAt?: string }).lastRunAt);

  assert.equal(runsResponse.statusCode, 200);
  const runs = (runsResponse.json as { items: JobRun[] }).items;
  assert.equal(runs.length, 1);
  assert.equal(runs[0]?.trigger, "schedule");

  const logsResponse = await invokeApp(app, {
    method: "GET",
    url: `/api/job-runs/${runs[0]?.id}/logs`,
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });

  assert.equal(logsResponse.statusCode, 200);
  assert.ok(
    (logsResponse.json as Array<{ message: string }>).some(
      (entry) => entry.message === "Run started by schedule."
    )
  );
});

test("workflow: scheduler summary reflects standalone worker heartbeat", async () => {
  const { app, config, system } = await createTestContext({
    executor: createSuccessExecutor()
  });
  const admin = await login(app, "admin", "admin123");
  const workerScheduler = new SchedulerService(
    system.store,
    system.scheduleService,
    system.dispatchService,
    config.schedulerPollSeconds
  );

  workerScheduler.start();
  await workerScheduler.tick();
  await delay(10);

  const schedulerSummaryResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/summary/scheduler",
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });

  workerScheduler.stop();

  assert.equal(system.schedulerService.getStatus().running, false);
  assert.equal(schedulerSummaryResponse.statusCode, 200);
  assert.equal((schedulerSummaryResponse.json as { running: boolean }).running, true);
  assert.ok((schedulerSummaryResponse.json as { lastTickAt?: string }).lastTickAt);
});

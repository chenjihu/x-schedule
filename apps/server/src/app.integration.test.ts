import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import { JobExecutor, type ExecutionContext, type ExecutionResult } from "./services/jobExecutor.js";
import { createTestContext, invokeApp, login } from "./test/testSupport.js";

test("auth routes support login and bearer token identity lookup", async () => {
  const { app, system } = await createTestContext();

  const loginResponse = await login(app, "admin", "admin123");
  assert.equal(loginResponse.user.username, "admin");
  assert.ok(loginResponse.token);

  const meResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/auth/me",
    headers: {
      Authorization: `Bearer ${loginResponse.token}`
    }
  });

  assert.equal(meResponse.statusCode, 200);
  assert.equal((meResponse.json as { id: string }).id, "u-admin");

  const auditLogs = await system.store.listAuditLogs();
  assert.ok(auditLogs.some((entry) => entry.action === "auth.login" && entry.actorUsername === "admin"));
});

test("jobs routes apply scoped visibility and edit permissions", async () => {
  const { app } = await createTestContext();
  const auditor = await login(app, "auditor", "audit123");

  const jobsResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/jobs",
    headers: {
      Authorization: `Bearer ${auditor.token}`
    }
  });

  assert.equal(jobsResponse.statusCode, 200);
  assert.equal((jobsResponse.json as { total: number }).total, 2);
  assert.deepEqual(
    (jobsResponse.json as { items: Array<{ id: string }> }).items.map((job) => job.id).sort(),
    ["job-billing-webhook", "job-nightly-report"]
  );

  const forbiddenEdit = await invokeApp(app, {
    method: "PATCH",
    url: "/api/jobs/job-sync-orders",
    headers: {
      Authorization: `Bearer ${auditor.token}`
    },
    body: { description: "Should be forbidden" }
  });

  assert.equal(forbiddenEdit.statusCode, 403);
});

test("users routes allow admins to create users and audit logs stay protected", async () => {
  const { app } = await createTestContext();
  const admin = await login(app, "admin", "admin123");
  const ops = await login(app, "ops", "ops123");

  const createUserResponse = await invokeApp(app, {
    method: "POST",
    url: "/api/users",
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    body: {
      username: "qa",
      displayName: "QA User",
      email: "qa@example.com",
      password: "qa123",
      isActive: true,
      permissions: {
        canCreateJob: false,
        canDeleteJob: false,
        editScope: "selected",
        viewScope: "selected",
        editableJobIds: [],
        visibleJobIds: ["job-sync-orders"]
      }
    }
  });

  assert.equal(createUserResponse.statusCode, 201);
  assert.equal((createUserResponse.json as { username: string }).username, "qa");

  const usersResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/users",
    headers: {
      Authorization: `Bearer ${admin.token}`
    }
  });

  assert.equal(usersResponse.statusCode, 200);
  assert.equal((usersResponse.json as unknown[]).length, 4);
  assert.ok((usersResponse.json as Array<{ username: string }>).some((user) => user.username === "qa"));

  const forbiddenAudit = await invokeApp(app, {
    method: "GET",
    url: "/api/audit-logs",
    headers: {
      Authorization: `Bearer ${ops.token}`
    }
  });

  assert.equal(forbiddenAudit.statusCode, 403);

  const auditResponse = await invokeApp(app, {
    method: "GET",
    url: "/api/audit-logs",
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    query: {
      resourceType: "user",
      search: "qa"
    }
  });

  assert.equal(auditResponse.statusCode, 200);
  assert.ok(
    (auditResponse.json as { items: Array<{ action: string; resourceType: string; summary: string }> }).items.some(
      (entry: { action: string; resourceType: string; summary: string }) =>
        entry.action === "user.create" &&
        entry.resourceType === "user" &&
        entry.summary.includes("qa")
    )
  );
});

test("jobs routes let authorized users create and update jobs with audit trail", async () => {
  const { app, system } = await createTestContext();
  const ops = await login(app, "ops", "ops123");
  const admin = await login(app, "admin", "admin123");

  const createResponse = await invokeApp(app, {
    method: "POST",
    url: "/api/jobs",
    headers: {
      Authorization: `Bearer ${ops.token}`
    },
    body: {
      name: "Sync Inventory",
      description: "Push inventory updates downstream.",
      groupId: "integration",
      schedule: {
        kind: "dependency",
        dependencyJobIds: ["job-sync-orders"]
      },
      definition: {
        kind: "http",
        method: "POST",
        url: "https://example.internal/api/inventory/sync",
        headers: {
          "Content-Type": "application/json"
        },
        body: "{\"source\":\"erp\"}",
        timeoutSeconds: 30,
        retryCount: 1
      },
      dependencyJobIds: []
    }
  });

  assert.equal(createResponse.statusCode, 201);
  assert.equal((createResponse.json as { status: string }).status, "blocked");
  assert.deepEqual((createResponse.json as { dependencyJobIds: string[] }).dependencyJobIds, []);
  const createdJobId = (createResponse.json as { id: string }).id;

  const forbiddenUpdate = await invokeApp(app, {
    method: "PATCH",
    url: `/api/jobs/${createdJobId}`,
    headers: {
      Authorization: `Bearer ${ops.token}`
    },
    body: {
      description: "Ops should not edit newly created jobs without explicit scope."
    }
  });

  assert.equal(forbiddenUpdate.statusCode, 403);

  const updateResponse = await invokeApp(app, {
    method: "PATCH",
    url: `/api/jobs/${createdJobId}`,
    headers: {
      Authorization: `Bearer ${admin.token}`
    },
    body: {
      description: "Push inventory updates to the warehouse service.",
      dependencyJobIds: ["job-sync-orders"]
    }
  });

  assert.equal(updateResponse.statusCode, 200);
  assert.equal(
    (updateResponse.json as { description: string }).description,
    "Push inventory updates to the warehouse service."
  );

  const auditLogs = await system.store.listAuditLogs();
  const updateLog = auditLogs.find((entry) => entry.action === "job.update" && entry.resourceId === createdJobId);
  assert.ok(updateLog);
  assert.equal(updateLog?.resourceType, "job");
});

test("job run routes cancel active runs for authorized editors", async () => {
  const waitingExecutor: Pick<JobExecutor, "execute"> = {
    execute: async (_job, context: ExecutionContext): Promise<ExecutionResult> =>
      new Promise((resolve) => {
        const complete = () => {
          resolve({
            status: "cancelled",
            summary: "Cancelled from integration test.",
            details: ["Cancellation observed inside executor."]
          });
        };

        if (context.signal.aborted) {
          complete();
          return;
        }

        context.signal.addEventListener("abort", complete, { once: true });
      })
  };

  const { app, system } = await createTestContext({ executor: waitingExecutor });
  const ops = await login(app, "ops", "ops123");
  const job = await system.store.getJobById("job-sync-orders");
  assert.ok(job);

  const triggerPromise = system.runService.triggerJob(job, "manual");

  let runId: string | undefined;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const runs = await system.store.listRuns(job.id);
    runId = runs.find((run) => run.status === "running")?.id;
    if (runId) {
      break;
    }
    await delay(10);
  }

  assert.ok(runId, "expected an active run to exist before cancellation");

  const cancelResponse = await invokeApp(app, {
    method: "POST",
    url: `/api/job-runs/${runId}/cancel`,
    headers: {
      Authorization: `Bearer ${ops.token}`
    }
  });

  assert.equal(cancelResponse.statusCode, 200);
  assert.deepEqual(cancelResponse.json, { ok: true });

  const updatedJob = await triggerPromise;
  const run = await system.store.getRunById(runId);
  const auditLogs = await system.store.listAuditLogs();

  assert.equal(run?.status, "cancelled");
  assert.equal(updatedJob?.status, "cancelled");
  assert.ok(auditLogs.some((entry) => entry.action === "run.cancel" && entry.resourceId === runId));
});

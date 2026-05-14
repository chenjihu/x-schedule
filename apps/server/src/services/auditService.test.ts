import assert from "node:assert/strict";
import test from "node:test";
import type { AuditLogEntry, SchedulerStatus, User } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { AuditService } from "./auditService.js";

function createStoreSpy() {
  const entries: AuditLogEntry[] = [];

  const store: DataStore = {
    initialize: async () => undefined,
    listUsers: async () => [],
    getUserById: async () => undefined,
    getUserCredentialByUsername: async () => undefined,
    createUser: async () => {
      throw new Error("Not implemented");
    },
    updateUser: async () => undefined,
    listJobs: async () => [],
    getJobById: async () => undefined,
    createJob: async () => {
      throw new Error("Not implemented");
    },
    updateJob: async () => undefined,
    deleteJob: async () => false,
    listRuns: async () => [],
    getRunById: async () => undefined,
    createRun: async () => {
      throw new Error("Not implemented");
    },
    updateRun: async () => undefined,
    listRunLogs: async () => [],
    appendRunLog: async () => {
      throw new Error("Not implemented");
    },
    listAuditLogs: async () => entries,
    appendAuditLog: async (entry) => {
      const created = {
        id: `audit-${entries.length + 1}`,
        ...entry
      };
      entries.push(created);
      return created;
    },
    getDashboardSummary: async () => ({
      totalJobs: 0,
      runningJobs: 0,
      failedJobs: 0,
      blockedJobs: 0,
      totalUsers: 0
    }),
    getPermissionSummary: async () => ({
      totalUsers: 0,
      usersWithCreatePermission: 0,
      usersWithDeletePermission: 0,
      scopedEditors: 0,
      scopedViewers: 0
    }),
    getSchedulerStatus: async (): Promise<SchedulerStatus | undefined> => undefined,
    updateSchedulerStatus: async (status) => status
  };

  return { entries, store };
}

function createUser(): User {
  return {
    id: "u-admin",
    username: "admin",
    displayName: "Admin",
    email: "admin@example.com",
    isActive: true,
    permissions: {
      canCreateJob: true,
      canDeleteJob: true,
      editScope: "all",
      viewScope: "all",
      editableJobIds: [],
      visibleJobIds: []
    }
  };
}

test("AuditService diff only includes changed fields", () => {
  const service = new AuditService(createStoreSpy().store);

  const diff = service.diff(
    {
      name: "Nightly Report",
      schedule: { kind: "manual" },
      dependencyJobIds: ["job-a"]
    },
    {
      name: "Nightly Report",
      schedule: { kind: "dependency", dependencyJobIds: ["job-b"] },
      dependencyJobIds: ["job-b"]
    }
  );

  assert.deepEqual(diff, {
    schedule: {
      before: { kind: "manual" },
      after: { kind: "dependency", dependencyJobIds: ["job-b"] }
    },
    dependencyJobIds: {
      before: ["job-a"],
      after: ["job-b"]
    }
  });
});

test("AuditService normalizes system and user actors", async () => {
  const { entries, store } = createStoreSpy();
  const service = new AuditService(store);

  await service.log(undefined, "scheduler.tick", "scheduler", "main", "Scheduler ticked");
  await service.log(createUser(), "job.update", "job", "job-1", "Updated job");

  assert.equal(entries[0]?.actorUsername, "system");
  assert.equal(entries[0]?.actorUserId, undefined);
  assert.equal(entries[1]?.actorUsername, "admin");
  assert.equal(entries[1]?.actorUserId, "u-admin");
});

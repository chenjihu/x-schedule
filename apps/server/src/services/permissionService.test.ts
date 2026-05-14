import assert from "node:assert/strict";
import test from "node:test";
import type { Job, User } from "@scheduler/shared";
import { PermissionService } from "./permissionService.js";

const service = new PermissionService();

function createJob(id: string): Job {
  const now = "2026-05-14T00:00:00.000Z";
  return {
    id,
    name: `Job ${id}`,
    schedule: { kind: "manual" },
    definition: {
      kind: "shell",
      script: "echo test",
      timeoutSeconds: 30,
      retryCount: 0
    },
    ownerUserId: "u-1",
    status: "idle",
    isPaused: false,
    dependencyJobIds: [],
    createdAt: now,
    updatedAt: now
  };
}

function createUser(overrides: Partial<User["permissions"]> = {}): User {
  return {
    id: "u-1",
    username: "tester",
    displayName: "Tester",
    email: "tester@example.com",
    isActive: true,
    permissions: {
      canCreateJob: false,
      canDeleteJob: false,
      editScope: "selected",
      viewScope: "selected",
      editableJobIds: ["job-editable"],
      visibleJobIds: ["job-visible"],
      ...overrides
    }
  };
}

test("PermissionService allows full-scope users to view and edit any job", () => {
  const user = createUser({
    canCreateJob: true,
    canDeleteJob: true,
    editScope: "all",
    viewScope: "all",
    editableJobIds: [],
    visibleJobIds: []
  });
  const job = createJob("job-any");

  assert.equal(service.canViewJob(user, job), true);
  assert.equal(service.canEditJob(user, job), true);
  assert.equal(service.canCreateJob(user), true);
  assert.equal(service.canDeleteJob(user), true);
  assert.equal(service.canManageUsers(user), true);
});

test("PermissionService respects selected job scopes", () => {
  const user = createUser();
  const visibleJob = createJob("job-visible");
  const editableJob = createJob("job-editable");
  const hiddenJob = createJob("job-hidden");

  assert.equal(service.canViewJob(user, visibleJob), true);
  assert.equal(service.canViewJob(user, hiddenJob), false);
  assert.equal(service.canEditJob(user, editableJob), true);
  assert.equal(service.canEditJob(user, hiddenJob), false);
  assert.equal(service.canManageUsers(user), false);
});

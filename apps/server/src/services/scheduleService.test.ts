import assert from "node:assert/strict";
import test from "node:test";
import type { Job } from "@scheduler/shared";
import { ScheduleService } from "./scheduleService.js";

const service = new ScheduleService();

function createBaseJob(overrides: Partial<Job> = {}): Job {
  const now = "2026-05-14T00:00:00.000Z";
  return {
    id: "job-1",
    name: "Job 1",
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
    updatedAt: now,
    ...overrides
  };
}

test("ScheduleService creates one-time jobs in scheduled state", () => {
  const created = service.createJobInput({
    name: "One time",
    description: "Run once",
    groupId: "ops",
    ownerUserId: "u-1",
    schedule: {
      kind: "one_time",
      runAt: "2026-05-15T03:00:00.000Z"
    },
    definition: {
      kind: "shell",
      script: "echo once",
      timeoutSeconds: 60,
      retryCount: 1
    },
    dependencyJobIds: []
  });

  assert.equal(created.status, "scheduled");
  assert.equal(created.nextRunAt, "2026-05-15T03:00:00.000Z");
});

test("ScheduleService uses dependency schedule job ids when updating jobs", () => {
  const existing = createBaseJob({
    id: "job-upstream",
    schedule: { kind: "manual" },
    dependencyJobIds: ["legacy-job"]
  });

  const updated = service.updateJobInput(existing, {
    schedule: {
      kind: "dependency",
      dependencyJobIds: ["job-a", "job-b"]
    }
  });

  assert.deepEqual(updated.dependencyJobIds, ["job-a", "job-b"]);
  assert.equal(updated.status, "blocked");
  assert.equal(updated.nextRunAt, undefined);
});

test("ScheduleService derives recurring next run from a fixed timestamp", () => {
  const job = createBaseJob({
    schedule: {
      kind: "recurring",
      cronExpression: "*/15 * * * *",
      timezone: "UTC"
    },
    status: "running"
  });

  const state = service.getPostRunState(job, new Date("2026-05-14T10:07:00.000Z"), "success");

  assert.equal(state.status, "success");
  assert.equal(state.lastRunAt, "2026-05-14T10:07:00.000Z");
  assert.equal(state.nextRunAt, "2026-05-14T10:15:00.000Z");
});

test("ScheduleService resets stale manual scheduling markers", () => {
  const job = createBaseJob({
    status: "scheduled",
    nextRunAt: "2026-05-14T10:00:00.000Z"
  });

  assert.deepEqual(service.ensureScheduledJobState(job), {
    status: "idle",
    nextRunAt: undefined
  });
});

test("ScheduleService resumes recurring jobs with a fresh next run", () => {
  const job = createBaseJob({
    schedule: {
      kind: "recurring",
      cronExpression: "0 * * * *",
      timezone: "UTC"
    },
    status: "paused",
    isPaused: true,
    nextRunAt: undefined
  });

  const resumed = service.getResumeState(job, new Date("2026-05-14T10:20:00.000Z"));

  assert.equal(resumed.status, "scheduled");
  assert.equal(resumed.isPaused, false);
  assert.equal(resumed.nextRunAt, "2026-05-14T11:00:00.000Z");
});

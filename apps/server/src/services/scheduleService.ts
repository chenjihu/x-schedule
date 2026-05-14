import { CronExpressionParser } from "cron-parser";
import type { Job, JobStatus, JobSchedule } from "@scheduler/shared";
import type { CreateJobInput, UpdateJobInput } from "../domain/store.js";

function toIso(date: Date): string {
  return date.toISOString();
}

export class ScheduleService {
  createJobInput(input: Omit<CreateJobInput, "status" | "nextRunAt">): CreateJobInput {
    const { status, nextRunAt } = this.getInitialState(input.schedule);
    return {
      ...input,
      status,
      nextRunAt
    };
  }

  updateJobInput(existing: Job, input: UpdateJobInput): UpdateJobInput {
    const mergedSchedule = input.schedule ?? existing.schedule;
    const dependencies =
      mergedSchedule.kind === "dependency"
        ? mergedSchedule.dependencyJobIds
        : (input.dependencyJobIds ?? existing.dependencyJobIds);

    const { status, nextRunAt } = this.getInitialState(mergedSchedule, existing);
    return {
      ...input,
      dependencyJobIds: dependencies,
      status: input.status ?? status,
      nextRunAt: input.nextRunAt ?? nextRunAt
    };
  }

  getPostRunState(
    job: Job,
    finishedAt: Date,
    result: "success" | "failed" | "cancelled"
  ): Pick<Job, "status" | "nextRunAt" | "lastRunAt"> {
    if (job.schedule.kind === "recurring") {
      return {
        status: result,
        nextRunAt: this.computeNextRunAt(job.schedule, finishedAt),
        lastRunAt: toIso(finishedAt)
      };
    }

    if (job.schedule.kind === "one_time") {
      return {
        status: result,
        nextRunAt: undefined,
        lastRunAt: toIso(finishedAt)
      };
    }

    return {
      status: result,
      nextRunAt: undefined,
      lastRunAt: toIso(finishedAt)
    };
  }

  ensureScheduledJobState(job: Job, now = new Date()): Pick<Job, "status" | "nextRunAt"> | undefined {
    if (job.isPaused) {
      return job.status !== "paused" ? { status: "paused", nextRunAt: job.nextRunAt } : undefined;
    }

    if (job.schedule.kind === "manual") {
      return job.nextRunAt || job.status === "scheduled"
        ? { status: "idle", nextRunAt: undefined }
        : undefined;
    }

    if (job.schedule.kind === "dependency") {
      return job.nextRunAt
        ? { status: "blocked", nextRunAt: undefined }
        : undefined;
    }

    if (job.schedule.kind === "one_time") {
      if (!job.nextRunAt && !job.lastRunAt) {
        return {
          status: "scheduled",
          nextRunAt: job.schedule.runAt
        };
      }
      return undefined;
    }

    if (job.schedule.kind === "recurring" && !job.nextRunAt) {
      return {
        status: job.status === "running" ? "running" : "scheduled",
        nextRunAt: this.computeNextRunAt(job.schedule, now)
      };
    }

    return undefined;
  }

  isDue(job: Job, now = new Date()): boolean {
    if (job.isPaused || !job.nextRunAt || job.status === "running") {
      return false;
    }

    return new Date(job.nextRunAt).getTime() <= now.getTime();
  }

  private getInitialState(schedule: JobSchedule, existing?: Job): { status: JobStatus; nextRunAt?: string } {
    switch (schedule.kind) {
      case "manual":
        return { status: existing?.status === "running" ? "running" : "idle" };
      case "dependency":
        return { status: "blocked" };
      case "one_time":
        return { status: "scheduled", nextRunAt: schedule.runAt };
      case "recurring":
        return { status: "scheduled", nextRunAt: this.computeNextRunAt(schedule, new Date()) };
    }
  }

  private computeNextRunAt(schedule: Extract<JobSchedule, { kind: "recurring" }>, from: Date): string {
    const interval = CronExpressionParser.parse(schedule.cronExpression, {
      currentDate: from,
      tz: schedule.timezone
    });
    return interval.next().toDate().toISOString();
  }

  getPauseState(job: Job): Pick<Job, "status" | "isPaused"> {
    return {
      status: "paused",
      isPaused: true
    };
  }

  getResumeState(job: Job, now = new Date()): Pick<Job, "status" | "isPaused" | "nextRunAt"> {
    const { status, nextRunAt } = this.getInitialState(job.schedule, job);
    return {
      status,
      isPaused: false,
      nextRunAt: job.schedule.kind === "recurring" && !job.nextRunAt ? this.computeNextRunAt(job.schedule, now) : nextRunAt
    };
  }
}

import type { SchedulerStatus } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { JobDispatchService } from "./jobDispatchService.js";
import { ScheduleService } from "./scheduleService.js";

const SCHEDULER_HEARTBEAT_GRACE_SECONDS = 5;

export function normalizeSchedulerStatus(status: SchedulerStatus): SchedulerStatus {
  if (!status.running) {
    return status;
  }

  const freshnessReference = status.lastTickAt ?? status.updatedAt;
  if (!freshnessReference) {
    return status;
  }

  const heartbeatAgeMs = Date.now() - new Date(freshnessReference).getTime();
  const maxHeartbeatAgeMs = (Math.max(status.pollIntervalSeconds, 1) * 2 + SCHEDULER_HEARTBEAT_GRACE_SECONDS) * 1000;

  if (heartbeatAgeMs <= maxHeartbeatAgeMs) {
    return status;
  }

  return {
    ...status,
    running: false
  };
}

export class SchedulerService {
  private timer?: NodeJS.Timeout;
  private lastTickAt?: string;
  private lastTriggeredJobIds: string[] = [];

  constructor(
    private readonly store: DataStore,
    private readonly scheduleService: ScheduleService,
    private readonly dispatchService: JobDispatchService,
    private readonly pollIntervalSeconds: number
  ) {}

  start(): void {
    if (this.timer) {
      return;
    }

    this.timer = setInterval(() => {
      this.queueTick();
    }, this.pollIntervalSeconds * 1000);

    this.persistStatus();
    this.queueTick();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }

    this.persistStatus();
  }

  async tick(): Promise<void> {
    const now = new Date();
    const jobs = await this.store.listJobs();
    this.lastTriggeredJobIds = [];

    for (const job of jobs) {
      const normalized = this.scheduleService.ensureScheduledJobState(job, now);
      const currentJob = normalized ? await this.store.updateJob(job.id, normalized) ?? job : job;

      if (!this.scheduleService.isDue(currentJob, now)) {
        continue;
      }

      const updated = await this.dispatchService.trigger(currentJob, "schedule");
      if (updated) {
        this.lastTriggeredJobIds.push(updated.id);
      }
    }

    this.lastTickAt = now.toISOString();
    await this.store.updateSchedulerStatus(this.getStatus());
  }

  getStatus(): SchedulerStatus {
    return {
      running: Boolean(this.timer),
      pollIntervalSeconds: this.pollIntervalSeconds,
      lastTickAt: this.lastTickAt,
      lastTriggeredJobIds: this.lastTriggeredJobIds
    };
  }

  private queueTick(): void {
    void this.tick().catch((error) => {
      console.error("Scheduler tick failed.", error);
    });
  }

  private persistStatus(): void {
    void this.store.updateSchedulerStatus(this.getStatus()).catch((error) => {
      console.error("Failed to persist scheduler status.", error);
    });
  }
}

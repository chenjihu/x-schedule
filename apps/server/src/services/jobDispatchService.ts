import type { Job } from "@scheduler/shared";
import { DependencyService } from "./dependencyService.js";
import { JobRunService } from "./jobRunService.js";

export class JobDispatchService {
  constructor(
    private readonly runService: JobRunService,
    private readonly dependencyService: DependencyService
  ) {}

  async trigger(job: Job, trigger: "manual" | "schedule" | "dependency") {
    const updated = await this.runService.triggerJob(job, trigger);
    if (updated?.status === "success") {
      await this.dependencyService.tryTriggerDependents(job.id);
    }
    return updated;
  }
}

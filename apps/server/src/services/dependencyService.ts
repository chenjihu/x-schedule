import type { Job } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { JobRunService } from "./jobRunService.js";

export class DependencyService {
  constructor(
    private readonly store: DataStore,
    private readonly jobRunService: JobRunService
  ) {}

  async tryTriggerDependents(succeededJobId: string): Promise<Job[]> {
    const jobs = await this.store.listJobs();
    const dependencyJobs = jobs.filter(
      (job) => job.schedule.kind === "dependency" && job.dependencyJobIds.includes(succeededJobId)
    );

    const triggered: Job[] = [];

    for (const job of dependencyJobs) {
      const ready = await this.areDependenciesSuccessful(job);
      if (!ready) {
        continue;
      }

      const updatedJob = await this.jobRunService.triggerJob(job, "dependency");
      if (updatedJob) {
        triggered.push(updatedJob);
      }
    }

    return triggered;
  }

  private async areDependenciesSuccessful(job: Job): Promise<boolean> {
    const runs = await Promise.all(
      job.dependencyJobIds.map(async (dependencyJobId) => {
        const dependencyRuns = await this.store.listRuns(dependencyJobId);
        return dependencyRuns[0];
      })
    );

    return runs.every((run) => run?.status === "success");
  }
}

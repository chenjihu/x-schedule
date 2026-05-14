import type { Job, User } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { PermissionService } from "./permissionService.js";

export class JobQueryService {
  constructor(
    private readonly store: DataStore,
    private readonly permissionService: PermissionService
  ) {}

  async listVisibleJobs(user: User): Promise<Job[]> {
    const jobs = await this.store.listJobs();
    return jobs.filter((job) => this.permissionService.canViewJob(user, job));
  }
}

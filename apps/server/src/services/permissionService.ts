import type { Job, User } from "@scheduler/shared";

export class PermissionService {
  canViewJob(user: User, job: Job): boolean {
    if (user.permissions.viewScope === "all") {
      return true;
    }

    return user.permissions.visibleJobIds.includes(job.id);
  }

  canEditJob(user: User, job: Job): boolean {
    if (user.permissions.editScope === "all") {
      return true;
    }

    return user.permissions.editableJobIds.includes(job.id);
  }

  canCreateJob(user: User): boolean {
    return user.permissions.canCreateJob;
  }

  canDeleteJob(user: User): boolean {
    return user.permissions.canDeleteJob;
  }

  canManageUsers(user: User): boolean {
    return (
      user.permissions.canCreateJob &&
      user.permissions.canDeleteJob &&
      user.permissions.viewScope === "all" &&
      user.permissions.editScope === "all"
    );
  }
}

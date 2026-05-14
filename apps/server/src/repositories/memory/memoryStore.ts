import type {
  AuditLogEntry,
  CreateUserPayload,
  DashboardSummary,
  Job,
  JobRun,
  JobRunLogEntry,
  PermissionSummary,
  SchedulerStatus,
  User
} from "@scheduler/shared";
import type {
  CreateJobInput,
  CreateUserInput,
  DataStore,
  UpdateJobInput,
  UpdateUserInput,
  UserCredentialRecord
} from "../../domain/store.js";
import { seedAuditLogs, seedJobs, seedLogs, seedRuns, seedUserPasswordHashes, seedUsers } from "./seed.js";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export class MemoryStore implements DataStore {
  private users: User[] = clone(seedUsers);
  private passwordHashes = new Map(seedUserPasswordHashes);
  private jobs: Job[] = clone(seedJobs);
  private runs: JobRun[] = clone(seedRuns);
  private logs: JobRunLogEntry[] = clone(seedLogs);
  private auditLogs: AuditLogEntry[] = clone(seedAuditLogs);
  private schedulerStatus?: SchedulerStatus;

  async initialize(): Promise<void> {
    return;
  }

  async listUsers(): Promise<User[]> {
    return clone(this.users);
  }

  async getUserById(id: string): Promise<User | undefined> {
    return clone(this.users.find((user) => user.id === id));
  }

  async getUserCredentialByUsername(username: string): Promise<UserCredentialRecord | undefined> {
    const user = this.users.find((item) => item.username === username);
    const passwordHash = this.passwordHashes.get(username);
    if (!user || !passwordHash) {
      return undefined;
    }

    return {
      user: clone(user),
      passwordHash
    };
  }

  async createUser(input: CreateUserInput): Promise<User> {
    const user: User = this.mapCreateUserInputToUser(input);
    this.users.push(user);
    this.passwordHashes.set(user.username, input.passwordHash);
    return clone(user);
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<User | undefined> {
    const existing = this.users.find((user) => user.id === id);
    if (!existing) {
      return undefined;
    }

    const previousUsername = existing.username;
    Object.assign(existing, {
      username: input.username ?? existing.username,
      displayName: input.displayName ?? existing.displayName,
      email: input.email ?? existing.email,
      isActive: input.isActive ?? existing.isActive,
      permissions: input.permissions ?? existing.permissions
    });

    if (input.passwordHash) {
      this.passwordHashes.set(existing.username, input.passwordHash);
    }

    if (previousUsername !== existing.username) {
      const previousHash = this.passwordHashes.get(previousUsername);
      if (previousHash) {
        this.passwordHashes.delete(previousUsername);
        this.passwordHashes.set(existing.username, input.passwordHash ?? previousHash);
      }
    }

    return clone(existing);
  }

  async listJobs(): Promise<Job[]> {
    return clone(this.jobs);
  }

  async getJobById(id: string): Promise<Job | undefined> {
    return clone(this.jobs.find((job) => job.id === id));
  }

  async createJob(input: CreateJobInput): Promise<Job> {
    const now = new Date().toISOString();
    const job: Job = {
      ...input,
      id: createId("job"),
      status: input.status,
      isPaused: false,
      createdAt: now,
      updatedAt: now
    };

    this.jobs.unshift(job);
    return clone(job);
  }

  async updateJob(id: string, input: UpdateJobInput): Promise<Job | undefined> {
    const existing = this.jobs.find((job) => job.id === id);
    if (!existing) {
      return undefined;
    }

    Object.assign(existing, input, { updatedAt: new Date().toISOString() });
    return clone(existing);
  }

  async deleteJob(id: string): Promise<boolean> {
    const sizeBefore = this.jobs.length;
    this.jobs = this.jobs.filter((job) => job.id !== id);
    this.runs = this.runs.filter((run) => run.jobId !== id);
    this.users = this.users.map((user) => ({
      ...user,
      permissions: {
        ...user.permissions,
        editableJobIds: user.permissions.editableJobIds.filter((jobId) => jobId !== id),
        visibleJobIds: user.permissions.visibleJobIds.filter((jobId) => jobId !== id)
      }
    }));
    return this.jobs.length !== sizeBefore;
  }

  async listRuns(jobId?: string): Promise<JobRun[]> {
    const data = jobId ? this.runs.filter((run) => run.jobId === jobId) : this.runs;
    return clone(data).sort((left, right) => {
      const l = left.startedAt ?? "";
      const r = right.startedAt ?? "";
      return r.localeCompare(l);
    });
  }

  async getRunById(id: string): Promise<JobRun | undefined> {
    return clone(this.runs.find((run) => run.id === id));
  }

  async createRun(run: Omit<JobRun, "id">): Promise<JobRun> {
    const created: JobRun = {
      id: createId("run"),
      ...run
    };
    this.runs.unshift(created);
    return clone(created);
  }

  async updateRun(id: string, input: Partial<JobRun>): Promise<JobRun | undefined> {
    const existing = this.runs.find((run) => run.id === id);
    if (!existing) {
      return undefined;
    }

    Object.assign(existing, input);
    return clone(existing);
  }

  async listRunLogs(runId: string): Promise<JobRunLogEntry[]> {
    return clone(this.logs.filter((entry) => entry.runId === runId)).sort((left, right) =>
      left.createdAt.localeCompare(right.createdAt)
    );
  }

  async appendRunLog(entry: Omit<JobRunLogEntry, "id">): Promise<JobRunLogEntry> {
    const created: JobRunLogEntry = {
      id: createId("log"),
      ...entry
    };
    this.logs.push(created);
    return clone(created);
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    return clone(this.auditLogs).sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async appendAuditLog(entry: Omit<AuditLogEntry, "id">): Promise<AuditLogEntry> {
    const created: AuditLogEntry = {
      id: createId("audit"),
      ...entry
    };
    this.auditLogs.unshift(created);
    return clone(created);
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    const totalJobs = this.jobs.length;
    const runningJobs = this.jobs.filter((job) => job.status === "running").length;
    const failedJobs = this.jobs.filter((job) => job.status === "failed").length;
    const blockedJobs = this.jobs.filter((job) => job.status === "blocked").length;
    const totalUsers = this.users.length;
    return {
      totalJobs,
      runningJobs,
      failedJobs,
      blockedJobs,
      totalUsers
    };
  }

  async getPermissionSummary(): Promise<PermissionSummary> {
    const usersWithCreatePermission = this.users.filter((user) => user.permissions.canCreateJob).length;
    const usersWithDeletePermission = this.users.filter((user) => user.permissions.canDeleteJob).length;
    const scopedEditors = this.users.filter((user) => user.permissions.editScope === "selected").length;
    const scopedViewers = this.users.filter((user) => user.permissions.viewScope === "selected").length;
    return {
      totalUsers: this.users.length,
      usersWithCreatePermission,
      usersWithDeletePermission,
      scopedEditors,
      scopedViewers
    };
  }

  async getSchedulerStatus(): Promise<SchedulerStatus | undefined> {
    return this.schedulerStatus ? clone(this.schedulerStatus) : undefined;
  }

  async updateSchedulerStatus(status: SchedulerStatus): Promise<SchedulerStatus> {
    this.schedulerStatus = {
      ...clone(status),
      updatedAt: new Date().toISOString()
    };
    return clone(this.schedulerStatus);
  }

  private mapCreateUserInputToUser(input: CreateUserPayload & { id?: string }): User {
    return {
      id: input.id ?? createId("user"),
      username: input.username,
      displayName: input.displayName,
      email: input.email,
      isActive: input.isActive,
      permissions: input.permissions
    };
  }
}

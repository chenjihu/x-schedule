import type {
  AuditLogEntry,
  CreateUserPayload,
  CreateJobPayload,
  DashboardSummary,
  Job,
  JobRun,
  JobRunLogEntry,
  PermissionSummary,
  SchedulerStatus,
  UpdateJobPayload,
  UpdateUserPayload,
  User
} from "@scheduler/shared";

export interface UserCredentialRecord {
  user: User;
  passwordHash: string;
}

export interface CreateUserInput extends CreateUserPayload {
  passwordHash: string;
}

export interface CreateJobInput extends CreateJobPayload {
  ownerUserId: string;
  status: Job["status"];
  nextRunAt?: string;
  lastRunAt?: string;
}

export interface UpdateJobInput extends UpdateJobPayload, Partial<Pick<Job, "status" | "nextRunAt" | "lastRunAt" | "ownerUserId">> {}

export interface UpdateUserInput extends UpdateUserPayload {
  passwordHash?: string;
}

export interface DataStore {
  initialize(): Promise<void>;
  listUsers(): Promise<User[]>;
  getUserById(id: string): Promise<User | undefined>;
  getUserCredentialByUsername(username: string): Promise<UserCredentialRecord | undefined>;
  createUser(input: CreateUserInput): Promise<User>;
  updateUser(id: string, input: UpdateUserInput): Promise<User | undefined>;
  listJobs(): Promise<Job[]>;
  getJobById(id: string): Promise<Job | undefined>;
  createJob(input: CreateJobInput): Promise<Job>;
  updateJob(id: string, input: UpdateJobInput): Promise<Job | undefined>;
  deleteJob(id: string): Promise<boolean>;
  listRuns(jobId?: string): Promise<JobRun[]>;
  getRunById(id: string): Promise<JobRun | undefined>;
  createRun(run: Omit<JobRun, "id">): Promise<JobRun>;
  updateRun(id: string, input: Partial<JobRun>): Promise<JobRun | undefined>;
  listRunLogs(runId: string): Promise<JobRunLogEntry[]>;
  appendRunLog(entry: Omit<JobRunLogEntry, "id">): Promise<JobRunLogEntry>;
  listAuditLogs(): Promise<AuditLogEntry[]>;
  appendAuditLog(entry: Omit<AuditLogEntry, "id">): Promise<AuditLogEntry>;
  getDashboardSummary(): Promise<DashboardSummary>;
  getPermissionSummary(): Promise<PermissionSummary>;
  getSchedulerStatus(): Promise<SchedulerStatus | undefined>;
  updateSchedulerStatus(status: SchedulerStatus): Promise<SchedulerStatus>;
}

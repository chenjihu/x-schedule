export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export type JobPermissionScope = "all" | "selected";

export type ScheduleKind = "manual" | "one_time" | "recurring" | "dependency";

export type JobExecutionKind = "shell" | "http";

export type JobStatus =
  | "idle"
  | "scheduled"
  | "running"
  | "success"
  | "failed"
  | "blocked"
  | "paused"
  | "cancelled";

export type JobRunStatus = "queued" | "running" | "success" | "failed" | "cancelled";

export interface UserPermissionSet {
  canCreateJob: boolean;
  canDeleteJob: boolean;
  editScope: JobPermissionScope;
  viewScope: JobPermissionScope;
  editableJobIds: string[];
  visibleJobIds: string[];
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  isActive: boolean;
  permissions: UserPermissionSet;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface CreateUserPayload {
  username: string;
  displayName: string;
  email: string;
  password: string;
  isActive: boolean;
  permissions: UserPermissionSet;
}

export interface UpdateUserPayload {
  username?: string;
  displayName?: string;
  email?: string;
  password?: string;
  isActive?: boolean;
  permissions?: UserPermissionSet;
}

export interface JobGroup {
  id: string;
  name: string;
  description?: string;
}

export interface BaseSchedule {
  kind: ScheduleKind;
}

export interface ManualSchedule extends BaseSchedule {
  kind: "manual";
}

export interface OneTimeSchedule extends BaseSchedule {
  kind: "one_time";
  runAt: string;
}

export interface RecurringSchedule extends BaseSchedule {
  kind: "recurring";
  cronExpression: string;
  timezone: string;
}

export interface DependencySchedule extends BaseSchedule {
  kind: "dependency";
  dependencyJobIds: string[];
}

export type JobSchedule =
  | ManualSchedule
  | OneTimeSchedule
  | RecurringSchedule
  | DependencySchedule;

export interface ShellJobDefinition {
  kind: "shell";
  script: string;
  timeoutSeconds: number;
  retryCount: number;
}

export interface HttpJobDefinition {
  kind: "http";
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeoutSeconds: number;
  retryCount: number;
}

export type JobDefinition = ShellJobDefinition | HttpJobDefinition;

export interface Job {
  id: string;
  name: string;
  description?: string;
  groupId?: string;
  schedule: JobSchedule;
  definition: JobDefinition;
  ownerUserId: string;
  status: JobStatus;
  isPaused: boolean;
  lastRunAt?: string;
  nextRunAt?: string;
  dependencyJobIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobPayload {
  name: string;
  description?: string;
  groupId?: string;
  schedule: JobSchedule;
  definition: JobDefinition;
  dependencyJobIds: string[];
}

export interface UpdateJobPayload {
  name?: string;
  description?: string;
  groupId?: string;
  schedule?: JobSchedule;
  definition?: JobDefinition;
  dependencyJobIds?: string[];
}

export interface JobRun {
  id: string;
  jobId: string;
  startedAt?: string;
  finishedAt?: string;
  status: JobRunStatus;
  trigger: "manual" | "schedule" | "dependency";
  outputSummary?: string;
  errorMessage?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface JobListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: JobStatus | "all";
  groupId?: string;
  paused?: "all" | "paused" | "active";
}

export interface RunListQuery {
  page?: number;
  pageSize?: number;
  jobId?: string;
  status?: JobRunStatus | "all";
  search?: string;
}

export interface JobRunLogEntry {
  id: string;
  runId: string;
  createdAt: string;
  level: "info" | "warn" | "error";
  message: string;
}

export interface DashboardSummary {
  totalJobs: number;
  runningJobs: number;
  failedJobs: number;
  blockedJobs: number;
  totalUsers: number;
}

export interface PermissionSummary {
  totalUsers: number;
  usersWithCreatePermission: number;
  usersWithDeletePermission: number;
  scopedEditors: number;
  scopedViewers: number;
}

export interface SchedulerStatus {
  running: boolean;
  pollIntervalSeconds: number;
  lastTickAt?: string;
  lastTriggeredJobIds: string[];
  updatedAt?: string;
}

export type AuditResourceType = "job" | "user" | "run" | "auth" | "scheduler";

export interface AuditLogEntry {
  id: string;
  actorUserId?: string;
  actorUsername?: string;
  action: string;
  resourceType: AuditResourceType;
  resourceId: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

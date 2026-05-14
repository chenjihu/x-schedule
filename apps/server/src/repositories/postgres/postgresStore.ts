import { Pool } from "pg";
import type {
  AuditLogEntry,
  DashboardSummary,
  Job,
  JobDefinition,
  JobRun,
  JobRunLogEntry,
  JobSchedule,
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
import { PasswordService } from "../../services/passwordService.js";
import { seedJobs, seedUsers } from "../memory/seed.js";

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  email: string;
  is_active: boolean;
  password_hash?: string;
  can_create_job: boolean;
  can_delete_job: boolean;
  edit_scope: "all" | "selected";
  view_scope: "all" | "selected";
}

interface JobRow {
  id: string;
  name: string;
  description: string | null;
  group_id: string | null;
  owner_user_id: string;
  schedule_payload: JobSchedule;
  definition_payload: JobDefinition;
  status: Job["status"];
  is_paused: boolean;
  last_run_at: Date | null;
  next_run_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface RunRow {
  id: string;
  job_id: string;
  status: JobRun["status"];
  trigger_type: JobRun["trigger"];
  started_at: Date | null;
  finished_at: Date | null;
  output_summary: string | null;
  error_message: string | null;
}

interface RunLogRow {
  id: string;
  run_id: string;
  created_at: Date;
  level: JobRunLogEntry["level"];
  message: string;
}

interface AuditLogRow {
  id: string;
  actor_user_id: string | null;
  actor_username: string | null;
  action: string;
  resource_type: AuditLogEntry["resourceType"];
  resource_id: string;
  summary: string;
  metadata_json: Record<string, unknown> | null;
  created_at: Date;
}

interface SchedulerStatusRow {
  scheduler_id: string;
  running: boolean;
  poll_interval_seconds: number;
  last_tick_at: Date | null;
  last_triggered_job_ids: string[] | null;
  updated_at: Date;
}

function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function toIso(value?: Date | null): string | undefined {
  return value ? value.toISOString() : undefined;
}

export class PostgresStore implements DataStore {
  private readonly pool: Pool;
  private readonly passwordService = new PasswordService();

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString });
  }

  async initialize(): Promise<void> {
    const result = await this.pool.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM app_users`);
    if (Number(result.rows[0]?.count ?? 0) > 0) {
      return;
    }

    await this.seedDefaults();
  }

  async listUsers(): Promise<User[]> {
    const usersResult = await this.pool.query<UserRow>(
      `SELECT id, username, display_name, email, is_active, can_create_job, can_delete_job, edit_scope, view_scope
       FROM app_users
       ORDER BY username ASC`
    );
    const permissionsResult = await this.pool.query<{
      user_id: string;
      job_id: string;
      can_view: boolean;
      can_edit: boolean;
    }>(
      `SELECT user_id, job_id, can_view, can_edit
       FROM user_job_permissions`
    );

    return usersResult.rows.map((row) => {
      const scoped = permissionsResult.rows.filter((item) => item.user_id === row.id);
      return {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        email: row.email,
        isActive: row.is_active,
        permissions: {
          canCreateJob: row.can_create_job,
          canDeleteJob: row.can_delete_job,
          editScope: row.edit_scope,
          viewScope: row.view_scope,
          editableJobIds: scoped.filter((item) => item.can_edit).map((item) => item.job_id),
          visibleJobIds: scoped.filter((item) => item.can_view).map((item) => item.job_id)
        }
      };
    });
  }

  async getUserById(id: string): Promise<User | undefined> {
    const users = await this.listUsers();
    return users.find((user) => user.id === id);
  }

  async getUserCredentialByUsername(username: string): Promise<UserCredentialRecord | undefined> {
    const userResult = await this.pool.query<UserRow>(
      `SELECT id, username, display_name, email, is_active, password_hash, can_create_job, can_delete_job, edit_scope, view_scope
       FROM app_users
       WHERE username = $1`,
      [username]
    );
    const row = userResult.rows[0];
    if (!row?.password_hash) {
      return undefined;
    }

    const scoped = await this.pool.query<{
      job_id: string;
      can_view: boolean;
      can_edit: boolean;
    }>(
      `SELECT job_id, can_view, can_edit
       FROM user_job_permissions
       WHERE user_id = $1`,
      [row.id]
    );

    return {
      user: {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        email: row.email,
        isActive: row.is_active,
        permissions: {
          canCreateJob: row.can_create_job,
          canDeleteJob: row.can_delete_job,
          editScope: row.edit_scope,
          viewScope: row.view_scope,
          editableJobIds: scoped.rows.filter((item) => item.can_edit).map((item) => item.job_id),
          visibleJobIds: scoped.rows.filter((item) => item.can_view).map((item) => item.job_id)
        }
      },
      passwordHash: row.password_hash
    };
  }

  async createUser(input: CreateUserInput): Promise<User> {
    const id = createId("user");
    await this.pool.query(
      `INSERT INTO app_users
       (id, username, display_name, email, password_hash, is_active, can_create_job, can_delete_job, edit_scope, view_scope)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        input.username,
        input.displayName,
        input.email,
        input.passwordHash,
        input.isActive,
        input.permissions.canCreateJob,
        input.permissions.canDeleteJob,
        input.permissions.editScope,
        input.permissions.viewScope
      ]
    );
    await this.replaceUserJobPermissions(id, input.permissions);
    const created = await this.getUserById(id);
    if (!created) {
      throw new Error("Created user could not be loaded.");
    }
    return created;
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<User | undefined> {
    const currentUser = await this.getUserById(id);
    if (!currentUser) {
      return undefined;
    }

    const existing = await this.getUserCredentialByUsername(currentUser.username);

    const mergedPasswordHash = input.passwordHash ?? existing?.passwordHash ?? "";
    const mergedPermissions = input.permissions ?? currentUser.permissions;

    await this.pool.query(
      `UPDATE app_users
       SET username = $2,
           display_name = $3,
           email = $4,
           password_hash = $5,
           is_active = $6,
           can_create_job = $7,
           can_delete_job = $8,
           edit_scope = $9,
           view_scope = $10,
           updated_at = NOW()
       WHERE id = $1`,
      [
        id,
        input.username ?? currentUser.username,
        input.displayName ?? currentUser.displayName,
        input.email ?? currentUser.email,
        mergedPasswordHash,
        input.isActive ?? currentUser.isActive,
        mergedPermissions.canCreateJob,
        mergedPermissions.canDeleteJob,
        mergedPermissions.editScope,
        mergedPermissions.viewScope
      ]
    );

    await this.replaceUserJobPermissions(id, mergedPermissions);
    return this.getUserById(id);
  }

  async listJobs(): Promise<Job[]> {
    const jobsResult = await this.pool.query<JobRow>(
      `SELECT id, name, description, group_id, owner_user_id, schedule_payload, definition_payload, status,
              is_paused, last_run_at, next_run_at, created_at, updated_at
       FROM jobs
       ORDER BY updated_at DESC`
    );
    const dependencyResult = await this.pool.query<{ job_id: string; depends_on_job_id: string }>(
      `SELECT job_id, depends_on_job_id
       FROM job_dependencies`
    );

    return jobsResult.rows.map((row) => this.mapJob(row, dependencyResult.rows));
  }

  async getJobById(id: string): Promise<Job | undefined> {
    const jobResult = await this.pool.query<JobRow>(
      `SELECT id, name, description, group_id, owner_user_id, schedule_payload, definition_payload, status,
              is_paused, last_run_at, next_run_at, created_at, updated_at
       FROM jobs
       WHERE id = $1`,
      [id]
    );
    if (!jobResult.rows[0]) {
      return undefined;
    }

    const dependencyResult = await this.pool.query<{ job_id: string; depends_on_job_id: string }>(
      `SELECT job_id, depends_on_job_id
       FROM job_dependencies
       WHERE job_id = $1`,
      [id]
    );

    return this.mapJob(jobResult.rows[0], dependencyResult.rows);
  }

  async createJob(input: CreateJobInput): Promise<Job> {
    const id = createId("job");
    const now = new Date();

    await this.pool.query(
      `INSERT INTO jobs
       (id, name, description, group_id, owner_user_id, schedule_kind, schedule_payload, definition_kind,
        definition_payload, status, is_paused, last_run_at, next_run_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::jsonb, $10, $11, $12, $13, $14, $15)`,
      [
        id,
        input.name,
        input.description ?? null,
        input.groupId ?? null,
        input.ownerUserId,
        input.schedule.kind,
        JSON.stringify(input.schedule),
        input.definition.kind,
        JSON.stringify(input.definition),
        input.status,
        false,
        input.lastRunAt ? new Date(input.lastRunAt) : null,
        input.nextRunAt ? new Date(input.nextRunAt) : null,
        now,
        now
      ]
    );

    await this.replaceDependencies(id, input.dependencyJobIds);
    const created = await this.getJobById(id);
    if (!created) {
      throw new Error("Created job could not be loaded.");
    }
    return created;
  }

  async updateJob(id: string, input: UpdateJobInput): Promise<Job | undefined> {
    const existing = await this.getJobById(id);
    if (!existing) {
      return undefined;
    }

    const merged: Job = {
      ...existing,
      ...input,
      schedule: input.schedule ?? existing.schedule,
      definition: input.definition ?? existing.definition,
      dependencyJobIds: input.dependencyJobIds ?? existing.dependencyJobIds
    };

    await this.pool.query(
      `UPDATE jobs
       SET name = $2,
           description = $3,
           group_id = $4,
           owner_user_id = $5,
           schedule_kind = $6,
           schedule_payload = $7::jsonb,
           definition_kind = $8,
           definition_payload = $9::jsonb,
           status = $10,
           is_paused = $11,
           last_run_at = $12,
           next_run_at = $13,
           updated_at = $14
       WHERE id = $1`,
      [
        id,
        merged.name,
        merged.description ?? null,
        merged.groupId ?? null,
        merged.ownerUserId,
        merged.schedule.kind,
        JSON.stringify(merged.schedule),
        merged.definition.kind,
        JSON.stringify(merged.definition),
        merged.status,
        merged.isPaused,
        merged.lastRunAt ? new Date(merged.lastRunAt) : null,
        merged.nextRunAt ? new Date(merged.nextRunAt) : null,
        new Date()
      ]
    );

    await this.replaceDependencies(id, merged.dependencyJobIds);
    return this.getJobById(id);
  }

  async deleteJob(id: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM jobs WHERE id = $1`, [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async listRuns(jobId?: string): Promise<JobRun[]> {
    const result = jobId
      ? await this.pool.query<RunRow>(
          `SELECT id, job_id, status, trigger_type, started_at, finished_at, output_summary, error_message
           FROM job_runs
           WHERE job_id = $1
           ORDER BY started_at DESC NULLS LAST`,
          [jobId]
        )
      : await this.pool.query<RunRow>(
          `SELECT id, job_id, status, trigger_type, started_at, finished_at, output_summary, error_message
           FROM job_runs
           ORDER BY started_at DESC NULLS LAST`
        );

    return result.rows.map((row) => ({
      id: row.id,
      jobId: row.job_id,
      status: row.status,
      trigger: row.trigger_type,
      startedAt: toIso(row.started_at),
      finishedAt: toIso(row.finished_at),
      outputSummary: row.output_summary ?? undefined,
      errorMessage: row.error_message ?? undefined
    }));
  }

  async getRunById(id: string): Promise<JobRun | undefined> {
    const result = await this.pool.query<RunRow>(
      `SELECT id, job_id, status, trigger_type, started_at, finished_at, output_summary, error_message
       FROM job_runs
       WHERE id = $1`,
      [id]
    );
    const row = result.rows[0];
    if (!row) {
      return undefined;
    }

    return {
      id: row.id,
      jobId: row.job_id,
      status: row.status,
      trigger: row.trigger_type,
      startedAt: toIso(row.started_at),
      finishedAt: toIso(row.finished_at),
      outputSummary: row.output_summary ?? undefined,
      errorMessage: row.error_message ?? undefined
    };
  }

  async createRun(run: Omit<JobRun, "id">): Promise<JobRun> {
    const id = createId("run");
    await this.pool.query(
      `INSERT INTO job_runs
       (id, job_id, status, trigger_type, started_at, finished_at, output_summary, error_message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        run.jobId,
        run.status,
        run.trigger,
        run.startedAt ? new Date(run.startedAt) : null,
        run.finishedAt ? new Date(run.finishedAt) : null,
        run.outputSummary ?? null,
        run.errorMessage ?? null
      ]
    );
    return {
      id,
      ...run
    };
  }

  async updateRun(id: string, input: Partial<JobRun>): Promise<JobRun | undefined> {
    const runs = await this.listRuns();
    const existing = runs.find((run) => run.id === id);
    if (!existing) {
      return undefined;
    }

    const merged: JobRun = {
      ...existing,
      ...input
    };

    await this.pool.query(
      `UPDATE job_runs
       SET status = $2,
           trigger_type = $3,
           started_at = $4,
           finished_at = $5,
           output_summary = $6,
           error_message = $7
       WHERE id = $1`,
      [
        id,
        merged.status,
        merged.trigger,
        merged.startedAt ? new Date(merged.startedAt) : null,
        merged.finishedAt ? new Date(merged.finishedAt) : null,
        merged.outputSummary ?? null,
        merged.errorMessage ?? null
      ]
    );

    return merged;
  }

  async listRunLogs(runId: string): Promise<JobRunLogEntry[]> {
    const result = await this.pool.query<RunLogRow>(
      `SELECT id, run_id, created_at, level, message
       FROM job_run_logs
       WHERE run_id = $1
       ORDER BY created_at ASC`,
      [runId]
    );

    return result.rows.map((row) => ({
      id: row.id,
      runId: row.run_id,
      createdAt: row.created_at.toISOString(),
      level: row.level,
      message: row.message
    }));
  }

  async appendRunLog(entry: Omit<JobRunLogEntry, "id">): Promise<JobRunLogEntry> {
    const id = createId("log");
    await this.pool.query(
      `INSERT INTO job_run_logs
       (id, run_id, created_at, level, message)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, entry.runId, new Date(entry.createdAt), entry.level, entry.message]
    );

    return {
      id,
      ...entry
    };
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    const result = await this.pool.query<AuditLogRow>(
      `SELECT id, actor_user_id, actor_username, action, resource_type, resource_id, summary, metadata_json, created_at
       FROM audit_logs
       ORDER BY created_at DESC`
    );

    return result.rows.map((row) => ({
      id: row.id,
      actorUserId: row.actor_user_id ?? undefined,
      actorUsername: row.actor_username ?? undefined,
      action: row.action,
      resourceType: row.resource_type,
      resourceId: row.resource_id,
      summary: row.summary,
      metadata: row.metadata_json ?? undefined,
      createdAt: row.created_at.toISOString()
    }));
  }

  async appendAuditLog(entry: Omit<AuditLogEntry, "id">): Promise<AuditLogEntry> {
    const id = createId("audit");
    await this.pool.query(
      `INSERT INTO audit_logs
       (id, actor_user_id, actor_username, action, resource_type, resource_id, summary, metadata_json, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
      [
        id,
        entry.actorUserId ?? null,
        entry.actorUsername ?? null,
        entry.action,
        entry.resourceType,
        entry.resourceId,
        entry.summary,
        JSON.stringify(entry.metadata ?? {}),
        new Date(entry.createdAt)
      ]
    );

    return {
      id,
      ...entry
    };
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    const result = await this.pool.query<{
      total_jobs: string;
      running_jobs: string;
      failed_jobs: string;
      blocked_jobs: string;
    }>(
      `SELECT
         COUNT(*)::text AS total_jobs,
         COUNT(*) FILTER (WHERE status = 'running')::text AS running_jobs,
         COUNT(*) FILTER (WHERE status = 'failed')::text AS failed_jobs,
         COUNT(*) FILTER (WHERE status = 'blocked')::text AS blocked_jobs
       FROM jobs`
    );
    const userCountResult = await this.pool.query<{ total_users: string }>(
      `SELECT COUNT(*)::text AS total_users FROM app_users`
    );

    return {
      totalJobs: Number(result.rows[0]?.total_jobs ?? 0),
      runningJobs: Number(result.rows[0]?.running_jobs ?? 0),
      failedJobs: Number(result.rows[0]?.failed_jobs ?? 0),
      blockedJobs: Number(result.rows[0]?.blocked_jobs ?? 0),
      totalUsers: Number(userCountResult.rows[0]?.total_users ?? 0)
    };
  }

  async getPermissionSummary(): Promise<PermissionSummary> {
    const result = await this.pool.query<{
      total_users: string;
      users_with_create_permission: string;
      users_with_delete_permission: string;
      scoped_editors: string;
      scoped_viewers: string;
    }>(
      `SELECT
         COUNT(*)::text AS total_users,
         COUNT(*) FILTER (WHERE can_create_job = TRUE)::text AS users_with_create_permission,
         COUNT(*) FILTER (WHERE can_delete_job = TRUE)::text AS users_with_delete_permission,
         COUNT(*) FILTER (WHERE edit_scope = 'selected')::text AS scoped_editors,
         COUNT(*) FILTER (WHERE view_scope = 'selected')::text AS scoped_viewers
       FROM app_users`
    );

    return {
      totalUsers: Number(result.rows[0]?.total_users ?? 0),
      usersWithCreatePermission: Number(result.rows[0]?.users_with_create_permission ?? 0),
      usersWithDeletePermission: Number(result.rows[0]?.users_with_delete_permission ?? 0),
      scopedEditors: Number(result.rows[0]?.scoped_editors ?? 0),
      scopedViewers: Number(result.rows[0]?.scoped_viewers ?? 0)
    };
  }

  async getSchedulerStatus(): Promise<SchedulerStatus | undefined> {
    const result = await this.pool.query<SchedulerStatusRow>(
      `SELECT scheduler_id, running, poll_interval_seconds, last_tick_at, last_triggered_job_ids, updated_at
       FROM scheduler_status
       WHERE scheduler_id = 'main'`
    );
    const row = result.rows[0];
    if (!row) {
      return undefined;
    }

    return this.mapSchedulerStatus(row);
  }

  async updateSchedulerStatus(status: SchedulerStatus): Promise<SchedulerStatus> {
    const result = await this.pool.query<SchedulerStatusRow>(
      `INSERT INTO scheduler_status
       (scheduler_id, running, poll_interval_seconds, last_tick_at, last_triggered_job_ids, updated_at)
       VALUES ('main', $1, $2, $3, $4::jsonb, NOW())
       ON CONFLICT (scheduler_id)
       DO UPDATE SET
         running = EXCLUDED.running,
         poll_interval_seconds = EXCLUDED.poll_interval_seconds,
         last_tick_at = EXCLUDED.last_tick_at,
         last_triggered_job_ids = EXCLUDED.last_triggered_job_ids,
         updated_at = NOW()
       RETURNING scheduler_id, running, poll_interval_seconds, last_tick_at, last_triggered_job_ids, updated_at`,
      [
        status.running,
        status.pollIntervalSeconds,
        status.lastTickAt ? new Date(status.lastTickAt) : null,
        JSON.stringify(status.lastTriggeredJobIds)
      ]
    );

    return this.mapSchedulerStatus(result.rows[0]);
  }

  private mapJob(
    row: JobRow,
    dependencies: Array<{ job_id: string; depends_on_job_id: string }>
  ): Job {
    const dependencyJobIds = dependencies
      .filter((item) => item.job_id === row.id)
      .map((item) => item.depends_on_job_id);

    return {
      id: row.id,
      name: row.name,
      description: row.description ?? undefined,
      groupId: row.group_id ?? undefined,
      ownerUserId: row.owner_user_id,
      schedule: row.schedule_payload,
      definition: row.definition_payload,
      status: row.status,
      isPaused: row.is_paused,
      lastRunAt: toIso(row.last_run_at),
      nextRunAt: toIso(row.next_run_at),
      dependencyJobIds,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString()
    };
  }

  private mapSchedulerStatus(row: SchedulerStatusRow): SchedulerStatus {
    return {
      running: row.running,
      pollIntervalSeconds: row.poll_interval_seconds,
      lastTickAt: toIso(row.last_tick_at),
      lastTriggeredJobIds: row.last_triggered_job_ids ?? [],
      updatedAt: row.updated_at.toISOString()
    };
  }

  private async replaceDependencies(jobId: string, dependencyJobIds: string[]): Promise<void> {
    await this.pool.query(`DELETE FROM job_dependencies WHERE job_id = $1`, [jobId]);
    for (const dependencyJobId of dependencyJobIds) {
      await this.pool.query(
        `INSERT INTO job_dependencies (job_id, depends_on_job_id)
         VALUES ($1, $2)`,
        [jobId, dependencyJobId]
      );
    }
  }

  private async replaceUserJobPermissions(
    userId: string,
    permissions: User["permissions"]
  ): Promise<void> {
    await this.pool.query(`DELETE FROM user_job_permissions WHERE user_id = $1`, [userId]);

    const jobIds = new Set([...permissions.visibleJobIds, ...permissions.editableJobIds]);
    for (const jobId of jobIds) {
      await this.pool.query(
        `INSERT INTO user_job_permissions (user_id, job_id, can_view, can_edit)
         VALUES ($1, $2, $3, $4)`,
        [
          userId,
          jobId,
          permissions.visibleJobIds.includes(jobId),
          permissions.editableJobIds.includes(jobId)
        ]
      );
    }
  }

  private async seedDefaults(): Promise<void> {
    for (const user of seedUsers) {
      const password =
        user.username === "admin"
          ? "admin123"
          : user.username === "ops"
            ? "ops123"
            : "audit123";
      await this.createUser({
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        isActive: user.isActive,
        permissions: user.permissions,
        password: password,
        passwordHash: this.passwordService.hashPassword(password)
      });
    }

    for (const job of seedJobs) {
      await this.createJob({
        name: job.name,
        description: job.description,
        groupId: job.groupId,
        schedule: job.schedule,
        definition: job.definition,
        dependencyJobIds: job.dependencyJobIds,
        ownerUserId: job.ownerUserId,
        status: job.status,
        nextRunAt: job.nextRunAt,
        lastRunAt: job.lastRunAt
      });
    }
  }
}

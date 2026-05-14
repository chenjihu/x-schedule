import { useEffect, useMemo, useState } from "react";
import type {
  AuditLogEntry,
  DashboardSummary,
  Job,
  JobRun,
  JobRunLogEntry,
  LoginResponse,
  PaginatedResult,
  PermissionSummary,
  SchedulerStatus,
  UpdateJobPayload,
  UpdateUserPayload,
  User
} from "@scheduler/shared";
import { AuditLogTable } from "./components/AuditLogTable";
import { AuditLogDetail } from "./components/AuditLogDetail";
import { EmptyState } from "./components/EmptyState";
import { Icon, type IconName } from "./components/Icon";
import { JobDetail } from "./components/JobDetail";
import { JobEditor, createEmptyJobDraft, draftToJobPayload, jobToDraft, type JobFormState } from "./components/JobEditor";
import { JobTable } from "./components/JobTable";
import { LoginForm } from "./components/LoginForm";
import { PanelLoadingOverlay } from "./components/LoadingSkeleton";
import { RunList } from "./components/RunList";
import { RunLogViewer } from "./components/RunLogViewer";
import { StatCard } from "./components/StatCard";
import {
  UserEditor,
  createEmptyUserDraft,
  draftToUserPayload,
  userToDraft,
  type UserFormState
} from "./components/UserEditor";
import { UserPermissionTable } from "./components/UserPermissionTable";
import { mockJobs, mockPermissionSummary, mockRuns, mockSummary, mockUsers } from "./data/mock";
import { formatLongDateTime, formatStatusLabel } from "./lib/presentation";

const TOKEN_STORAGE_KEY = "scheduler-token";
const BRAND_LOGO_SRC = "/x-schedule-logo.png";

type JobQueryState = {
  page: number;
  pageSize: number;
  search: string;
  status: string;
  paused: string;
};

type RunQueryState = {
  page: number;
  pageSize: number;
  search: string;
  status: string;
};

type AuditQueryState = {
  page: number;
  pageSize: number;
  search: string;
  resourceType: string;
};

type AppView = "overview" | "jobs" | "runs" | "access" | "audit";
type JobWorkspaceMode = "inventory" | "editor";

interface ViewMeta {
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  icon: IconName;
}

const viewMeta: Record<AppView, ViewMeta> = {
  overview: {
    label: "Overview",
    eyebrow: "Command Center",
    title: "Operational control for schedules, dependencies, and execution health.",
    description: "Track fleet health, scheduling posture, and the jobs demanding operator attention.",
    icon: "overview"
  },
  jobs: {
    label: "Jobs",
    eyebrow: "Job Studio",
    title: "Design and govern automated jobs with a clearer production workflow.",
    description: "Separate the inventory, execution detail, and editing experience so operators can move faster.",
    icon: "jobs"
  },
  runs: {
    label: "Runs",
    eyebrow: "Run Center",
    title: "Inspect live execution, failures, and cancellation actions in one focused workspace.",
    description: "Use this view when you need to respond to incidents, review outcomes, or inspect run logs.",
    icon: "runs"
  },
  access: {
    label: "Access",
    eyebrow: "Administration",
    title: "Grant the right level of control without exposing the entire scheduler surface.",
    description: "Manage operator access, scope visibility, and editorial rights for business-critical jobs.",
    icon: "access"
  },
  audit: {
    label: "Audit",
    eyebrow: "Governance",
    title: "Review system history with a structured audit trail built for compliance and troubleshooting.",
    description: "Search by actor, resource, and change details to understand what happened and why.",
    icon: "audit"
  }
};

const jobEditorMeta: ViewMeta = {
  label: "Jobs",
  eyebrow: "Job Editor",
  title: "Create and update jobs in a dedicated authoring workspace.",
  description: "Keep editing separate from the job inventory so operators can focus on configuration without fighting page height.",
  icon: "jobs"
};

async function apiFetch<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {})
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Request failed: ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function toQueryString(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === "") {
      continue;
    }
    params.set(key, String(value));
  }
  const queryString = params.toString();
  return queryString ? `?${queryString}` : "";
}

function canManageUsers(user?: User): boolean {
  if (!user) {
    return false;
  }

  return (
    user.permissions.canCreateJob &&
    user.permissions.canDeleteJob &&
    user.permissions.editScope === "all" &&
    user.permissions.viewScope === "all"
  );
}

function canEditJob(user: User | undefined, job: Job | undefined): boolean {
  if (!user || !job) {
    return false;
  }

  if (user.permissions.editScope === "all") {
    return true;
  }

  return user.permissions.editableJobIds.includes(job.id);
}

function formatDateTime(value?: string): string {
  return formatLongDateTime(value);
}

function statusTone(status: Job["status"] | JobRun["status"]): string {
  if (status === "success") {
    return "healthy";
  }

  if (status === "running" || status === "scheduled") {
    return "live";
  }

  if (status === "blocked" || status === "paused") {
    return "attention";
  }

  return "critical";
}

function scheduleSummary(job: Job): string {
  switch (job.schedule.kind) {
    case "manual":
      return "Manual dispatch";
    case "one_time":
      return `One-time at ${formatDateTime(job.schedule.runAt)}`;
    case "recurring":
      return `${job.schedule.cronExpression} · ${job.schedule.timezone}`;
    case "dependency":
      return `Waits for ${job.schedule.dependencyJobIds.length} upstream job(s)`;
  }
}

function runtimeSummary(job: Job): string {
  if (job.definition.kind === "shell") {
    return `Shell script · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`;
  }

  return `${job.definition.method} request · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`;
}

function operatorNextStep(job: Job): string {
  if (job.isPaused) {
    return "Resume the job before the scheduler can dispatch it again.";
  }

  if (job.status === "blocked") {
    return "Check upstream dependencies and confirm the prerequisite jobs complete successfully.";
  }

  if (job.status === "failed") {
    return "Review the last failure and update the payload or runtime policy before the next trigger.";
  }

  if (job.status === "scheduled") {
    return "Monitor the next scheduled dispatch or trigger it manually if you need an immediate run.";
  }

  return "Keep the configuration under review and jump to Runs when you need execution telemetry.";
}

export default function App() {
  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_STORAGE_KEY) ?? "");
  const [authError, setAuthError] = useState<string>();
  const [currentUser, setCurrentUser] = useState<User>();
  const [summary, setSummary] = useState<DashboardSummary>(mockSummary);
  const [permissionSummary, setPermissionSummary] = useState<PermissionSummary>(mockPermissionSummary);
  const [schedulerStatus, setSchedulerStatus] = useState<SchedulerStatus>({
    running: false,
    pollIntervalSeconds: 15,
    lastTriggeredJobIds: []
  });
  const [jobs, setJobs] = useState<Job[]>(mockJobs);
  const [jobOptions, setJobOptions] = useState<Job[]>(mockJobs);
  const [jobTotal, setJobTotal] = useState(mockJobs.length);
  const [runs, setRuns] = useState<JobRun[]>(mockRuns);
  const [runTotal, setRunTotal] = useState(mockRuns.length);
  const [runLogs, setRunLogs] = useState<JobRunLogEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [users, setUsers] = useState<User[]>(mockUsers);
  const [selectedJobId, setSelectedJobId] = useState<string>();
  const [selectedRunId, setSelectedRunId] = useState<string>();
  const [selectedAuditLogId, setSelectedAuditLogId] = useState<string>();
  const [selectedUserId, setSelectedUserId] = useState<string>();
  const [jobDraft, setJobDraft] = useState<JobFormState>(createEmptyJobDraft());
  const [userDraft, setUserDraft] = useState<UserFormState>(createEmptyUserDraft());
  const [isCreatingJob, setIsCreatingJob] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [message, setMessage] = useState<string>();
  const [activeView, setActiveView] = useState<AppView>("overview");
  const [jobWorkspaceMode, setJobWorkspaceMode] = useState<JobWorkspaceMode>("inventory");
  const [jobQuery, setJobQuery] = useState<JobQueryState>({
    page: 1,
    pageSize: 8,
    search: "",
    status: "all",
    paused: "all"
  });
  const [runQuery, setRunQuery] = useState<RunQueryState>({
    page: 1,
    pageSize: 6,
    search: "",
    status: "all"
  });
  const [auditQuery, setAuditQuery] = useState<AuditQueryState>({
    page: 1,
    pageSize: 8,
    search: "",
    resourceType: ""
  });

  const selectedJob = useMemo(
    () => jobs.find((job) => job.id === selectedJobId) ?? jobOptions.find((job) => job.id === selectedJobId),
    [jobOptions, jobs, selectedJobId]
  );
  const selectedRun = useMemo(() => runs.find((run) => run.id === selectedRunId), [runs, selectedRunId]);
  const selectedAuditLog = useMemo(
    () => auditLogs.find((entry) => entry.id === selectedAuditLogId),
    [auditLogs, selectedAuditLogId]
  );
  const selectedUser = useMemo(() => users.find((user) => user.id === selectedUserId), [users, selectedUserId]);
  const userCanManageUsers = canManageUsers(currentUser);
  const canEditSelectedJob = isCreatingJob ? Boolean(currentUser?.permissions.canCreateJob) : canEditJob(currentUser, selectedJob);
  const watchlistJobs = useMemo(
    () => jobOptions.filter((job) => job.status === "failed" || job.status === "blocked" || job.isPaused).slice(0, 5),
    [jobOptions]
  );
  const liveRuns = useMemo(() => runs.filter((run) => run.status === "running").slice(0, 4), [runs]);
  const blockedJobsCount = useMemo(() => jobOptions.filter((job) => job.status === "blocked" || job.isPaused).length, [jobOptions]);
  const failedJobsCount = useMemo(() => jobOptions.filter((job) => job.status === "failed").length, [jobOptions]);
  const recurringJobsCount = useMemo(() => jobOptions.filter((job) => job.schedule.kind === "recurring").length, [jobOptions]);
  const runningVisibleRunsCount = useMemo(() => runs.filter((run) => run.status === "running").length, [runs]);
  const failedVisibleRunsCount = useMemo(() => runs.filter((run) => run.status === "failed").length, [runs]);
  const cancelledVisibleRunsCount = useMemo(() => runs.filter((run) => run.status === "cancelled").length, [runs]);
  const selectedJobRunCount = useMemo(() => runs.filter((run) => run.jobId === selectedJobId).length, [runs, selectedJobId]);
  const auditJobEntriesCount = useMemo(() => auditLogs.filter((entry) => entry.resourceType === "job").length, [auditLogs]);
  const auditUserEntriesCount = useMemo(() => auditLogs.filter((entry) => entry.resourceType === "user").length, [auditLogs]);
  const auditRunEntriesCount = useMemo(() => auditLogs.filter((entry) => entry.resourceType === "run").length, [auditLogs]);
  const visibleViews = useMemo(() => {
    const base: AppView[] = ["overview", "jobs", "runs"];
    if (userCanManageUsers) {
      base.push("access", "audit");
    }
    return base;
  }, [userCanManageUsers]);

  useEffect(() => {
    if (!visibleViews.includes(activeView)) {
      setActiveView("overview");
    }
  }, [activeView, visibleViews]);

  useEffect(() => {
    if (!token) {
      return;
    }

    void loadSession(token);
  }, [token]);

  useEffect(() => {
    if (selectedJob && !isCreatingJob && jobWorkspaceMode === "inventory") {
      setJobDraft(jobToDraft(selectedJob));
    }
  }, [selectedJob, isCreatingJob, jobWorkspaceMode]);

  useEffect(() => {
    if (selectedUser && !isCreatingUser) {
      setUserDraft(userToDraft(selectedUser));
    }
  }, [selectedUser, isCreatingUser]);

  useEffect(() => {
    if (!token || !currentUser) {
      return;
    }

    void loadOverview(token, currentUser);
  }, [token, currentUser]);

  useEffect(() => {
    if (!token || !currentUser || !canManageUsers(currentUser)) {
      setAuditLogs([]);
      setAuditTotal(0);
      setSelectedAuditLogId(undefined);
      return;
    }

    void loadAuditLogs(token);
  }, [token, currentUser, auditQuery.page, auditQuery.pageSize, auditQuery.search, auditQuery.resourceType]);

  useEffect(() => {
    if (!token || !currentUser) {
      return;
    }

    void loadJobs(token, currentUser);
  }, [token, currentUser, jobQuery.page, jobQuery.pageSize, jobQuery.search, jobQuery.status, jobQuery.paused]);

  useEffect(() => {
    if (!token || !currentUser) {
      return;
    }

    void loadRuns(token, currentUser);
  }, [token, currentUser, selectedJobId, runQuery.page, runQuery.pageSize, runQuery.search, runQuery.status]);

  useEffect(() => {
    if (!token || !selectedRunId) {
      setRunLogs([]);
      return;
    }

    void apiFetch<JobRunLogEntry[]>(`/api/job-runs/${selectedRunId}/logs`, token)
      .then(setRunLogs)
      .catch((error) => setMessage(error instanceof Error ? error.message : "Failed to load run logs."));
  }, [token, selectedRunId]);

  async function loadSession(activeToken: string) {
    try {
      const me = await apiFetch<User>("/api/auth/me", activeToken);
      setCurrentUser(me);
      setAuthError(undefined);
    } catch (error) {
      setToken("");
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setCurrentUser(undefined);
      setAuthError(error instanceof Error ? error.message : "Authentication failed.");
    }
  }

  async function loadOverview(activeToken: string, user: User) {
    const [dashboardData, permissionData, schedulerData, usersData] = await Promise.all([
      apiFetch<DashboardSummary>("/api/summary/dashboard", activeToken),
      apiFetch<PermissionSummary>("/api/summary/permissions", activeToken),
      apiFetch<SchedulerStatus>("/api/summary/scheduler", activeToken),
      canManageUsers(user) ? apiFetch<User[]>("/api/users", activeToken) : Promise.resolve<User[]>([])
    ]);

    setSummary(dashboardData);
    setPermissionSummary(permissionData);
    setSchedulerStatus(schedulerData);
    setUsers(usersData);
    setSelectedUserId((current) =>
      current && usersData.some((userItem) => userItem.id === current) ? current : usersData[0]?.id
    );
    await loadJobOptions(activeToken);
  }

  async function loadJobs(activeToken: string, user: User) {
    const query = toQueryString({
      page: jobQuery.page,
      pageSize: jobQuery.pageSize,
      search: jobQuery.search,
      status: jobQuery.status,
      paused: jobQuery.paused
    });
    const result = await apiFetch<PaginatedResult<Job>>(`/api/jobs${query}`, activeToken);
    setJobs(result.items);
    setJobTotal(result.total);
    setSelectedJobId((current) =>
      current && result.items.some((job) => job.id === current) ? current : result.items[0]?.id
    );

    if (!result.items.length && canManageUsers(user)) {
      setSelectedJobId(undefined);
    }
  }

  async function loadRuns(activeToken: string, _user: User) {
    const query = toQueryString({
      page: runQuery.page,
      pageSize: runQuery.pageSize,
      search: runQuery.search,
      status: runQuery.status,
      jobId: selectedJobId
    });
    const result = await apiFetch<PaginatedResult<JobRun>>(`/api/job-runs${query}`, activeToken);
    setRuns(result.items);
    setRunTotal(result.total);
    setSelectedRunId((current) =>
      current && result.items.some((run) => run.id === current) ? current : result.items[0]?.id
    );
  }

  async function loadJobOptions(activeToken: string) {
    const result = await apiFetch<PaginatedResult<Job>>(
      `/api/jobs${toQueryString({ page: 1, pageSize: 100, status: "all", paused: "all" })}`,
      activeToken
    );
    setJobOptions(result.items);
  }

  async function loadAuditLogs(activeToken: string) {
    const result = await apiFetch<PaginatedResult<AuditLogEntry>>(
      `/api/audit-logs${toQueryString({
        page: auditQuery.page,
        pageSize: auditQuery.pageSize,
        search: auditQuery.search,
        resourceType: auditQuery.resourceType
      })}`,
      activeToken
    );
    setAuditLogs(result.items);
    setAuditTotal(result.total);
    setSelectedAuditLogId((current) =>
      current && result.items.some((entry) => entry.id === current) ? current : result.items[0]?.id
    );
  }

  async function handleLogin(username: string, password: string) {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ username, password })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(body || "Login failed.");
    }

    const data = (await response.json()) as LoginResponse;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setCurrentUser(data.user);
  }

  async function runAction(task: () => Promise<void>) {
    try {
      await task();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Operation failed.");
    }
  }

  async function refreshAll() {
    if (!token || !currentUser) {
      return;
    }

    setIsRefreshing(true);
    try {
      await Promise.all([loadOverview(token, currentUser), loadJobs(token, currentUser), loadRuns(token, currentUser)]);
      if (canManageUsers(currentUser)) {
        await loadAuditLogs(token);
      }
    } finally {
      setIsRefreshing(false);
    }
  }

  function openCreateJob() {
    setActiveView("jobs");
    setJobWorkspaceMode("editor");
    setIsCreatingJob(true);
    setSelectedJobId(undefined);
    setJobDraft(createEmptyJobDraft());
  }

  function openEditSelectedJob() {
    if (!selectedJob) {
      return;
    }

    setActiveView("jobs");
    setJobWorkspaceMode("editor");
    setIsCreatingJob(false);
    setSelectedJobId(selectedJob.id);
    setJobDraft(jobToDraft(selectedJob));
  }

  function closeJobEditor() {
    setJobWorkspaceMode("inventory");
    setIsCreatingJob(false);
  }

  function openCreateUser() {
    setActiveView("access");
    setIsCreatingUser(true);
    setSelectedUserId(undefined);
    setUserDraft(createEmptyUserDraft());
  }

  async function saveJob() {
    if (!token) {
      return;
    }

    const payload = draftToJobPayload(jobDraft);
    if (isCreatingJob || !selectedJob) {
      const created = await apiFetch<Job>("/api/jobs", token, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setMessage(`Created job ${created.name}.`);
      setIsCreatingJob(false);
      setJobWorkspaceMode("inventory");
      setJobQuery((current) => ({ ...current, page: 1 }));
      setSelectedJobId(created.id);
    } else {
      await apiFetch<Job>(`/api/jobs/${selectedJob.id}`, token, {
        method: "PATCH",
        body: JSON.stringify(payload as UpdateJobPayload)
      });
      setMessage(`Saved changes to ${selectedJob.name}.`);
      setJobWorkspaceMode("inventory");
    }

    await refreshAll();
  }

  async function triggerSelectedJob() {
    if (!token || !selectedJob) {
      return;
    }

    await apiFetch<Job>(`/api/jobs/${selectedJob.id}/trigger`, token, {
      method: "POST"
    });
    setMessage(`Triggered ${selectedJob.name}.`);
    await refreshAll();
  }

  async function pauseSelectedJob() {
    if (!token || !selectedJob) {
      return;
    }

    await apiFetch<Job>(`/api/jobs/${selectedJob.id}/pause`, token, {
      method: "POST"
    });
    setMessage(`Paused ${selectedJob.name}.`);
    await refreshAll();
  }

  async function resumeSelectedJob() {
    if (!token || !selectedJob) {
      return;
    }

    await apiFetch<Job>(`/api/jobs/${selectedJob.id}/resume`, token, {
      method: "POST"
    });
    setMessage(`Resumed ${selectedJob.name}.`);
    await refreshAll();
  }

  async function deleteSelectedJob() {
    if (!token || !selectedJob) {
      return;
    }

    await apiFetch<void>(`/api/jobs/${selectedJob.id}`, token, {
      method: "DELETE"
    });
    setMessage(`Deleted ${selectedJob.name}.`);
    setIsCreatingJob(false);
    setJobWorkspaceMode("inventory");
    setJobQuery((current) => ({ ...current, page: 1 }));
    await refreshAll();
  }

  async function cancelRun(runId: string) {
    if (!token) {
      return;
    }

    await apiFetch<{ ok: true }>(`/api/job-runs/${runId}/cancel`, token, {
      method: "POST"
    });
    setMessage(`Cancellation requested for run ${runId}.`);
    await refreshAll();
  }

  async function saveUser() {
    if (!token) {
      return;
    }

    const payload = draftToUserPayload(userDraft);
    if (isCreatingUser || !selectedUser) {
      if (!payload.password) {
        throw new Error("Password is required for new users.");
      }
      await apiFetch<User>("/api/users", token, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setMessage(`Created user ${payload.username}.`);
      setIsCreatingUser(false);
    } else {
      const updatePayload: UpdateUserPayload = {
        ...payload,
        password: payload.password || undefined
      };
      await apiFetch<User>(`/api/users/${selectedUser.id}`, token, {
        method: "PATCH",
        body: JSON.stringify(updatePayload)
      });
      setMessage(`Saved user ${payload.username}.`);
    }

    await refreshAll();
  }

  if (!token) {
    return (
      <LoginForm
        error={authError}
        onSubmit={async (username, password) => {
          try {
            await handleLogin(username, password);
          } catch (error) {
            setAuthError(error instanceof Error ? error.message : "Login failed.");
          }
        }}
      />
    );
  }

  const currentViewMeta = activeView === "jobs" && jobWorkspaceMode === "editor" ? jobEditorMeta : viewMeta[activeView];

  function renderOverview() {
    return (
      <div className="view-stack">
        {!schedulerStatus.running ? (
          <section className="system-alert system-alert-critical" role="alert">
            <div>
              <span className="eyebrow">Critical Status</span>
              <h2>Scheduler is offline. New scheduled work is not being dispatched.</h2>
              <p>
                Review the worker service immediately. Jobs can still be viewed and edited, but time-based execution is
                currently stalled.
              </p>
            </div>
            <div className="system-alert-meta">
              <div>
                <span>Running now</span>
                <strong>{summary.runningJobs}</strong>
              </div>
              <div>
                <span>Last tick</span>
                <strong>{formatDateTime(schedulerStatus.lastTickAt)}</strong>
              </div>
            </div>
          </section>
        ) : null}

        <section className="brand-hero panel panel-hero">
          <div className="brand-hero-copy">
            <span className="eyebrow">{currentViewMeta.eyebrow}</span>
            <h1>{currentViewMeta.title}</h1>
            <p>{currentViewMeta.description}</p>
            <div className="button-row">
              <button className="primary-button" onClick={openCreateJob} type="button">
                Create job
              </button>
              <button className="secondary-button" onClick={() => setActiveView("runs")} type="button">
                Review live runs
              </button>
            </div>
          </div>
          <div className="hero-highlight-card">
            <span className={`status-pill status-pill-${schedulerStatus.running ? "healthy" : "attention"}`}>
              {schedulerStatus.running ? "Scheduler online" : "Scheduler offline"}
            </span>
            <strong>{summary.runningJobs}</strong>
            <p>Jobs currently executing across the platform.</p>
            <ul className="hero-metadata">
              <li>Polling every {schedulerStatus.pollIntervalSeconds} seconds</li>
              <li>Last tick: {formatDateTime(schedulerStatus.lastTickAt)}</li>
              <li>Recent triggers: {schedulerStatus.lastTriggeredJobIds.length || 0}</li>
            </ul>
          </div>
        </section>

        <section className="stats-grid stats-grid-wide">
          <StatCard
            hint="Shell, HTTP, recurring, one-time, and dependency-driven automations."
            icon="jobs"
            isLoading={isRefreshing}
            label="Total Jobs"
            value={summary.totalJobs}
          />
          <StatCard
            label="Running"
            icon="activity"
            isLoading={isRefreshing}
            tone={summary.runningJobs > 0 ? "live" : "default"}
            value={summary.runningJobs}
            hint="Executions presently active across the scheduler fleet."
          />
          <StatCard
            label="Blocked"
            icon="alert"
            isLoading={isRefreshing}
            tone={summary.blockedJobs > 0 ? "attention" : "default"}
            value={summary.blockedJobs}
            hint="Jobs waiting on upstream success before they can be dispatched."
          />
          <StatCard
            label="Failed"
            icon="alert"
            isLoading={isRefreshing}
            tone={summary.failedJobs > 0 ? "critical" : "default"}
            value={summary.failedJobs}
            hint="Workflows that require operator review or payload correction."
          />
          <StatCard
            label="Team Access"
            icon="team"
            isLoading={isRefreshing}
            value={summary.totalUsers}
            hint={`${permissionSummary.usersWithCreatePermission} users can create jobs, ${permissionSummary.usersWithDeletePermission} can delete.`}
          />
        </section>

        <section className="workspace-grid workspace-grid-overview">
          <div className="stack overview-left-column">
            <div className={`loading-panel-shell ${isRefreshing ? "is-loading" : ""}`}>
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <span className="eyebrow">Priority Watchlist</span>
                    <h2>Jobs needing attention</h2>
                  </div>
                </div>
                <div className="watchlist">
                  {watchlistJobs.length ? (
                    watchlistJobs.map((job) => (
                      <button
                        className="watchlist-item"
                        key={job.id}
                        onClick={() => {
                          setActiveView("jobs");
                          setIsCreatingJob(false);
                          setSelectedJobId(job.id);
                        }}
                        type="button"
                      >
                        <div>
                          <strong>{job.name}</strong>
                          <p>{scheduleSummary(job)}</p>
                        </div>
                        <span className={`status-pill status-pill-${statusTone(job.isPaused ? "paused" : job.status)}`}>
                          {job.isPaused ? "paused" : job.status}
                        </span>
                      </button>
                    ))
                  ) : (
                    <EmptyState
                      compact
                      description="The watchlist is clear. Failed, blocked, and paused jobs will surface here automatically."
                      footnote="This is the fastest path from fleet status into the exact job needing intervention."
                      icon="check"
                      title="No attention items"
                    />
                  )}
                </div>
              </div>
              {isRefreshing ? <PanelLoadingOverlay lines={4} /> : null}
            </div>

            <div className={`loading-panel-shell ${isRefreshing ? "is-loading" : ""}`}>
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <span className="eyebrow">Execution Snapshot</span>
                    <h2>Live run queue</h2>
                  </div>
                </div>
                <div className="watchlist">
                  {liveRuns.length ? (
                    liveRuns.map((run) => (
                      <button
                        className="watchlist-item"
                        key={run.id}
                        onClick={() => {
                          setActiveView("runs");
                          setSelectedRunId(run.id);
                        }}
                        type="button"
                      >
                        <div>
                          <strong>{run.jobId}</strong>
                          <p>{run.outputSummary ?? "Execution started and awaiting additional output."}</p>
                        </div>
                        <span className={`status-pill status-pill-${statusTone(run.status)}`}>{run.status}</span>
                      </button>
                    ))
                  ) : (
                    <EmptyState
                      compact
                      description="The queue is quiet right now. New executions will appear here as they start."
                      footnote="Use the Runs workspace to inspect historical output and cancellation events."
                      icon="activity"
                      title="No live runs"
                    />
                  )}
                </div>
              </div>
              {isRefreshing ? <PanelLoadingOverlay lines={4} /> : null}
            </div>
          </div>

          <div className="stack overview-right-column">
            <div className={`loading-panel-shell ${isRefreshing ? "is-loading" : ""}`}>
              <JobDetail
                job={selectedJob}
                onInspectDependency={(jobId) => {
                  setActiveView("jobs");
                  setIsCreatingJob(false);
                  setSelectedJobId(jobId);
                }}
              />
              {isRefreshing ? <PanelLoadingOverlay lines={6} /> : null}
            </div>
          </div>
        </section>
      </div>
    );
  }

  function renderJobsView() {
    if (jobWorkspaceMode === "editor") {
      return (
        <div className="view-stack">
          <section className="stats-grid stats-grid-compact jobs-insight-grid">
            <StatCard icon="jobs" isLoading={isRefreshing} label="Inventory" value={jobTotal} hint="Jobs matching the current search and status filters." />
            <StatCard
              label="Recurring"
              icon="clock"
              isLoading={isRefreshing}
              value={recurringJobsCount}
              hint="Time-based automations running on cron schedules."
              tone={recurringJobsCount > 0 ? "live" : "default"}
            />
            <StatCard
              label="Needs Attention"
              icon="alert"
              isLoading={isRefreshing}
              value={blockedJobsCount}
              hint="Blocked or paused jobs that require operator review."
              tone={blockedJobsCount > 0 ? "attention" : "default"}
            />
            <StatCard
              label="Recent Failures"
              icon="alert"
              isLoading={isRefreshing}
              value={failedJobsCount}
              hint="Jobs currently marked failed in the latest known state."
              tone={failedJobsCount > 0 ? "critical" : "default"}
            />
          </section>

          <section className="workspace-grid workspace-grid-2-1">
            <div className="stack">
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <span className="eyebrow">Dedicated Workspace</span>
                    <h2>{isCreatingJob ? "Create a new job" : `Editing ${selectedJob?.name ?? "selected job"}`}</h2>
                  </div>
                </div>
                <p className="subtle">
                  Authoring lives in its own view so configuration changes stay focused and the inventory page remains easy to scan.
                </p>
              </div>
              <JobEditor
                canEdit={canEditSelectedJob}
                draft={jobDraft}
                isNew={isCreatingJob}
                job={selectedJob}
                jobs={jobOptions}
                onCancel={closeJobEditor}
                onChange={setJobDraft}
                onDelete={selectedJob ? () => runAction(deleteSelectedJob) : undefined}
                onPause={selectedJob && !selectedJob.isPaused ? () => runAction(pauseSelectedJob) : undefined}
                onResume={selectedJob?.isPaused ? () => runAction(resumeSelectedJob) : undefined}
                onSave={() => runAction(saveJob)}
                onTrigger={selectedJob ? () => runAction(triggerSelectedJob) : undefined}
              />
            </div>
            <div className="stack">
              <JobDetail
                job={selectedJob}
                onInspectDependency={(jobId) => {
                  setIsCreatingJob(false);
                  setSelectedJobId(jobId);
                }}
              />
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <span className="eyebrow">Editor Notes</span>
                    <h2>{isCreatingJob ? "Before you create" : "Before you save"}</h2>
                  </div>
                </div>
                <div className="summary-detail-list">
                  <div className="summary-detail-item">
                    <span>Scheduling</span>
                    <strong>Choose manual, one-time, recurring, or dependency mode before wiring the payload.</strong>
                  </div>
                  <div className="summary-detail-item">
                    <span>Runtime Safety</span>
                    <strong>Set timeout and retry values deliberately so failures remain observable instead of silent.</strong>
                  </div>
                  <div className="summary-detail-item">
                    <span>Operator Experience</span>
                    <strong>Use clear names and group IDs so the inventory stays readable once the job goes live.</strong>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      );
    }

    return (
      <div className="view-stack">
        <section className="stats-grid stats-grid-compact jobs-insight-grid">
          <StatCard icon="jobs" isLoading={isRefreshing} label="Inventory" value={jobTotal} hint="Jobs matching the current search and status filters." />
          <StatCard
            label="Recurring"
            icon="clock"
            isLoading={isRefreshing}
            value={recurringJobsCount}
            hint="Time-based automations running on cron schedules."
            tone={recurringJobsCount > 0 ? "live" : "default"}
          />
          <StatCard
            label="Needs Attention"
            icon="alert"
            isLoading={isRefreshing}
            value={blockedJobsCount}
            hint="Blocked or paused jobs that require operator review."
            tone={blockedJobsCount > 0 ? "attention" : "default"}
          />
          <StatCard
            label="Recent Failures"
            icon="alert"
            isLoading={isRefreshing}
            value={failedJobsCount}
            hint="Jobs currently marked failed in the latest known state."
            tone={failedJobsCount > 0 ? "critical" : "default"}
          />
        </section>

        <section className="workspace-grid workspace-grid-2-1">
          <JobTable
            jobs={jobs}
            onCreate={openCreateJob}
            onPageChange={(page) => setJobQuery((current) => ({ ...current, page }))}
            onPausedChange={(paused) => setJobQuery((current) => ({ ...current, paused, page: 1 }))}
            onResetFilters={() =>
              setJobQuery((current) => ({
                ...current,
                page: 1,
                paused: "all",
                search: "",
                status: "all"
              }))
            }
            onSearchChange={(search) => setJobQuery((current) => ({ ...current, search, page: 1 }))}
            onSelect={(jobId) => {
              setIsCreatingJob(false);
              setSelectedJobId(jobId);
              setRunQuery((current) => ({ ...current, page: 1 }));
            }}
            onStatusChange={(status) => setJobQuery((current) => ({ ...current, status, page: 1 }))}
            page={jobQuery.page}
            pageSize={jobQuery.pageSize}
            paused={jobQuery.paused}
            search={jobQuery.search}
            selectedJobId={selectedJobId}
            status={jobQuery.status}
            total={jobTotal}
          />
          <div className="stack">
            <JobDetail
              job={selectedJob}
              onInspectDependency={(jobId) => {
                setIsCreatingJob(false);
                setSelectedJobId(jobId);
              }}
            />
            <div className="panel">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">Operator Snapshot</span>
                  <h2>{selectedJob ? "What matters now" : "No job selected"}</h2>
                </div>
                <div className="button-row">
                  {selectedJob ? (
                    <button
                      className="secondary-button"
                      onClick={() => {
                        setActiveView("runs");
                        setRunQuery((current) => ({ ...current, page: 1 }));
                      }}
                      type="button"
                    >
                      View in runs
                    </button>
                  ) : null}
                  {selectedJob && canEditJob(currentUser, selectedJob) ? (
                    <button className="secondary-button" onClick={openEditSelectedJob} type="button">
                      Edit job
                    </button>
                  ) : null}
                </div>
              </div>
              {selectedJob ? (
                <div className="context-summary-card">
                  <div className="context-summary-header">
                    <div>
                      <strong className="context-summary-title">{selectedJob.name}</strong>
                      <div className="context-summary-meta">
                        <span>{selectedJob.groupId || "Ungrouped"}</span>
                        <span>{selectedJob.ownerUserId}</span>
                        <span>{selectedJobRunCount} visible run record(s)</span>
                      </div>
                    </div>
                    <span className={`status-chip status-${selectedJob.isPaused ? "paused" : selectedJob.status}`}>
                      {formatStatusLabel(selectedJob.status, selectedJob.isPaused)}
                    </span>
                  </div>

                  <div className="context-kpi-grid">
                    <div className="context-kpi">
                      <span>Schedule posture</span>
                      <strong>{scheduleSummary(selectedJob)}</strong>
                    </div>
                    <div className="context-kpi">
                      <span>Runtime</span>
                      <strong>{runtimeSummary(selectedJob)}</strong>
                    </div>
                    <div className="context-kpi">
                      <span>Next operator step</span>
                      <strong>{operatorNextStep(selectedJob)}</strong>
                    </div>
                  </div>

                  <p className="context-footnote subtle">
                    Use this snapshot for quick triage. Open the dedicated editor for configuration changes and the Runs workspace for execution evidence.
                  </p>
                </div>
              ) : (
                <EmptyState
                  compact
                  description="Select a job to reveal a concise operational snapshot with next-step guidance."
                  footnote="This panel stays intentionally short so the main detail surface can remain focused on the selected job itself."
                  icon="jobs"
                  title="Choose a job"
                />
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  function renderRunsView() {
    return (
      <div className="view-stack">
        <section className="run-focus-banner panel">
          <div>
            <span className="eyebrow">Run Center</span>
            <h2>{selectedRun ? `${selectedRun.jobId} · ${selectedRun.id}` : "Execution telemetry"}</h2>
            <p>
              {selectedRun
                ? `Triggered by ${selectedRun.trigger} at ${formatDateTime(selectedRun.startedAt)}.`
                : "Choose a run to inspect output, errors, and operator actions."}
            </p>
          </div>
          <div className="run-focus-metrics">
            <div>
              <span>Running now</span>
              <strong>{summary.runningJobs}</strong>
            </div>
            <div>
              <span>Current filter</span>
              <strong>{selectedJob?.name ?? "All jobs"}</strong>
            </div>
          </div>
        </section>

        <section className="stats-grid stats-grid-compact runs-insight-grid">
          <StatCard icon="runs" isLoading={isRefreshing} label="Visible Runs" value={runTotal} hint="Run records matching the current run filters." />
          <StatCard
            label="Running"
            icon="activity"
            isLoading={isRefreshing}
            value={runningVisibleRunsCount}
            hint="Executions still active in the current result set."
            tone={runningVisibleRunsCount > 0 ? "live" : "default"}
          />
          <StatCard
            label="Failures"
            icon="alert"
            isLoading={isRefreshing}
            value={failedVisibleRunsCount}
            hint="Runs in the current result set that ended in failure."
            tone={failedVisibleRunsCount > 0 ? "critical" : "default"}
          />
          <StatCard
            label="Cancelled"
            icon="alert"
            isLoading={isRefreshing}
            value={cancelledVisibleRunsCount}
            hint="Executions cancelled by an operator or system action."
            tone={cancelledVisibleRunsCount > 0 ? "attention" : "default"}
          />
        </section>

        <section className="workspace-grid workspace-grid-equal">
          <RunList
            onCancelRun={(runId) => runAction(() => cancelRun(runId))}
            onPageChange={(page) => setRunQuery((current) => ({ ...current, page }))}
            onResetFilters={() =>
              setRunQuery((current) => ({
                ...current,
                page: 1,
                search: "",
                status: "all"
              }))
            }
            onSearchChange={(search) => setRunQuery((current) => ({ ...current, search, page: 1 }))}
            onSelectRun={setSelectedRunId}
            onStatusChange={(status) => setRunQuery((current) => ({ ...current, status, page: 1 }))}
            page={runQuery.page}
            pageSize={runQuery.pageSize}
            runs={runs}
            search={runQuery.search}
            selectedRunId={selectedRunId}
            status={runQuery.status}
            total={runTotal}
          />
          <RunLogViewer logs={runLogs} run={selectedRun} />
        </section>
      </div>
    );
  }

  function renderAccessView() {
    if (!userCanManageUsers) {
      return null;
    }

    return (
      <div className="view-stack">
        <section className="stats-grid stats-grid-compact">
          <StatCard icon="team" isLoading={isRefreshing} label="Users" value={summary.totalUsers} hint="All active and inactive identities provisioned for the platform." />
          <StatCard icon="check" isLoading={isRefreshing} label="Creators" value={permissionSummary.usersWithCreatePermission} hint="Users who can create or clone jobs." />
          <StatCard icon="alert" isLoading={isRefreshing} label="Deleters" value={permissionSummary.usersWithDeletePermission} hint="Users allowed to permanently remove jobs." />
          <StatCard icon="access" isLoading={isRefreshing} label="Scoped Editors" value={permissionSummary.scopedEditors} hint="Users limited to a selected set of jobs." />
        </section>

        <section className="workspace-grid workspace-grid-2-1">
          <UserPermissionTable
            onCreate={openCreateUser}
            onSelect={(userId) => {
              setIsCreatingUser(false);
              setSelectedUserId(userId);
            }}
            selectedUserId={selectedUserId}
            users={users}
          />
          <UserEditor
            canManageUsers={userCanManageUsers}
            draft={userDraft}
            isNew={isCreatingUser}
            jobs={jobOptions}
            onChange={setUserDraft}
            onSave={() => runAction(saveUser)}
          />
        </section>
      </div>
    );
  }

  function renderAuditView() {
    if (!userCanManageUsers) {
      return null;
    }

    return (
      <div className="view-stack">
        <section className="stats-grid stats-grid-compact">
          <StatCard icon="audit" isLoading={isRefreshing} label="Visible Entries" value={auditTotal} hint="Audit records matching the current filters." />
          <StatCard
            label="Job Events"
            icon="jobs"
            isLoading={isRefreshing}
            value={auditJobEntriesCount}
            hint="Create, update, delete, trigger, pause, and resume records."
            tone={auditJobEntriesCount > 0 ? "live" : "default"}
          />
          <StatCard
            label="User Events"
            icon="team"
            isLoading={isRefreshing}
            value={auditUserEntriesCount}
            hint="Permission and account administration changes."
            tone={auditUserEntriesCount > 0 ? "attention" : "default"}
          />
          <StatCard
            label="Run Events"
            icon="runs"
            isLoading={isRefreshing}
            value={auditRunEntriesCount}
            hint="Cancellation and execution-related administrative actions."
            tone={auditRunEntriesCount > 0 ? "critical" : "default"}
          />
        </section>

        <section className="workspace-grid workspace-grid-2-1">
          <AuditLogTable
            isLoading={isRefreshing}
            logs={auditLogs}
            onPageChange={(page) => setAuditQuery((current) => ({ ...current, page }))}
            onResetFilters={() =>
              setAuditQuery((current) => ({
                ...current,
                page: 1,
                resourceType: "",
                search: ""
              }))
            }
            onResourceTypeChange={(resourceType) => setAuditQuery((current) => ({ ...current, resourceType, page: 1 }))}
            onSearchChange={(search) => setAuditQuery((current) => ({ ...current, search, page: 1 }))}
            onSelect={setSelectedAuditLogId}
            page={auditQuery.page}
            pageSize={auditQuery.pageSize}
            resourceType={auditQuery.resourceType}
            search={auditQuery.search}
            selectedAuditLogId={selectedAuditLogId}
            total={auditTotal}
          />
          <div className={`loading-panel-shell ${isRefreshing ? "is-loading" : ""}`}>
            <AuditLogDetail entry={selectedAuditLog} />
            {isRefreshing ? <PanelLoadingOverlay lines={7} /> : null}
          </div>
        </section>
      </div>
    );
  }

  function renderActiveView() {
    switch (activeView) {
      case "overview":
        return renderOverview();
      case "jobs":
        return renderJobsView();
      case "runs":
        return renderRunsView();
      case "access":
        return renderAccessView();
      case "audit":
        return renderAuditView();
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar-shell">
        <div className="sidebar-brand">
          <div className="logo-surface logo-surface-sidebar">
            <img alt="X-Schedule" className="brand-logo" src={BRAND_LOGO_SRC} />
          </div>
          <div>
            <span className="eyebrow">X-Schedule</span>
            <h2>Job Schedule Manager</h2>
            <p>Commercial-grade orchestration for shell scripts, HTTP tasks, and dependency chains.</p>
          </div>
        </div>

        <nav className="nav-stack" aria-label="Primary">
          {visibleViews.map((view) => (
            <button
              className={`nav-item ${activeView === view ? "active" : ""}`}
              key={view}
              onClick={() => setActiveView(view)}
              type="button"
            >
              <span className="nav-item-row">
                <span className="nav-item-icon" aria-hidden="true">
                  <Icon name={viewMeta[view].icon} />
                </span>
                <span>
                  <span className="nav-item-label">{viewMeta[view].label}</span>
                  <small>{viewMeta[view].eyebrow}</small>
                </span>
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-card">
          <span className="eyebrow">Platform Health</span>
          <div className="sidebar-health-row">
            <strong>{summary.runningJobs}</strong>
            <span>Running jobs</span>
          </div>
          <div className="sidebar-health-row">
            <strong>{schedulerStatus.pollIntervalSeconds}s</strong>
            <span>Polling cadence</span>
          </div>
          <div className="sidebar-health-row">
            <strong>{watchlistJobs.length}</strong>
            <span>Attention items</span>
          </div>
        </div>

        <div className="sidebar-user-card">
          <span className="eyebrow">Signed In</span>
          <strong>{currentUser?.displayName}</strong>
          <p>{currentUser?.email}</p>
          <div className="user-role-line">
            <span>{currentUser?.username}</span>
            <span>{userCanManageUsers ? "Administrator" : "Operator"}</span>
          </div>
        </div>
      </aside>

      <main className="main-shell">
        <header className={`topbar ${activeView === "overview" ? "topbar-compact" : ""}`}>
          <div>
            {activeView === "overview" ? (
              <>
                <span className="eyebrow">Operations Status</span>
                <h1>X-Schedule workspace</h1>
                <p>
                  Monitor health, prioritize issues, and jump from global status into the exact job or run that needs attention.
                </p>
              </>
            ) : (
              <>
                <span className="eyebrow">{currentViewMeta.eyebrow}</span>
                <h1>{currentViewMeta.title}</h1>
                <p>{currentViewMeta.description}</p>
              </>
            )}
          </div>
          <div className="topbar-actions">
            <button className="secondary-button" disabled={isRefreshing} onClick={() => void runAction(refreshAll)} type="button">
              <span className="button-content">
                <Icon className={isRefreshing ? "spin" : ""} name="refresh" />
                {isRefreshing ? "Refreshing..." : "Refresh data"}
              </span>
            </button>
            {activeView === "jobs" && jobWorkspaceMode === "editor" ? (
              <button className="secondary-button" onClick={closeJobEditor} type="button">
                Back to jobs
              </button>
            ) : null}
            {activeView === "jobs" && jobWorkspaceMode === "inventory" && selectedJob && canEditJob(currentUser, selectedJob) ? (
              <button className="secondary-button" onClick={openEditSelectedJob} type="button">
                Edit selected
              </button>
            ) : null}
            {activeView === "jobs" && jobWorkspaceMode === "inventory" && currentUser?.permissions.canCreateJob ? (
              <button className="primary-button" onClick={openCreateJob} type="button">
                New job
              </button>
            ) : null}
            {activeView === "access" && userCanManageUsers ? (
              <button className="primary-button" onClick={openCreateUser} type="button">
                New user
              </button>
            ) : null}
            <button
              className="secondary-button"
              onClick={() => {
                localStorage.removeItem(TOKEN_STORAGE_KEY);
                setToken("");
                setCurrentUser(undefined);
              }}
              type="button"
            >
              Sign out
            </button>
          </div>
        </header>

        {message ? (
          <div className="toast" role="status">
            <span>{message}</span>
            <button className="ghost-button" onClick={() => setMessage(undefined)} type="button">
              Dismiss
            </button>
          </div>
        ) : null}

        {renderActiveView()}
      </main>
    </div>
  );
}

import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { AuditLogTable } from "./components/AuditLogTable";
import { AuditLogDetail } from "./components/AuditLogDetail";
import { EmptyState } from "./components/EmptyState";
import { Icon } from "./components/Icon";
import { JobDetail } from "./components/JobDetail";
import { JobEditor, createEmptyJobDraft, draftToJobPayload, jobToDraft } from "./components/JobEditor";
import { JobTable } from "./components/JobTable";
import { LoginForm } from "./components/LoginForm";
import { PanelLoadingOverlay } from "./components/LoadingSkeleton";
import { RunList } from "./components/RunList";
import { RunLogViewer } from "./components/RunLogViewer";
import { StatCard } from "./components/StatCard";
import { UserEditor, createEmptyUserDraft, draftToUserPayload, userToDraft } from "./components/UserEditor";
import { UserPermissionTable } from "./components/UserPermissionTable";
import { mockJobs, mockPermissionSummary, mockRuns, mockSummary, mockUsers } from "./data/mock";
import { formatLongDateTime, formatStatusLabel } from "./lib/presentation";
const TOKEN_STORAGE_KEY = "scheduler-token";
const BRAND_LOGO_SRC = "/x-schedule-logo.png";
const viewMeta = {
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
const jobEditorMeta = {
    label: "Jobs",
    eyebrow: "Job Editor",
    title: "Create and update jobs in a dedicated authoring workspace.",
    description: "Keep editing separate from the job inventory so operators can focus on configuration without fighting page height.",
    icon: "jobs"
};
async function apiFetch(path, token, init) {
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
        return undefined;
    }
    return (await response.json());
}
function toQueryString(values) {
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
function canManageUsers(user) {
    if (!user) {
        return false;
    }
    return (user.permissions.canCreateJob &&
        user.permissions.canDeleteJob &&
        user.permissions.editScope === "all" &&
        user.permissions.viewScope === "all");
}
function canEditJob(user, job) {
    if (!user || !job) {
        return false;
    }
    if (user.permissions.editScope === "all") {
        return true;
    }
    return user.permissions.editableJobIds.includes(job.id);
}
function formatDateTime(value) {
    return formatLongDateTime(value);
}
function statusTone(status) {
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
function scheduleSummary(job) {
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
function runtimeSummary(job) {
    if (job.definition.kind === "shell") {
        return `Shell script · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`;
    }
    return `${job.definition.method} request · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`;
}
function operatorNextStep(job) {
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
    const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) ?? "");
    const [authError, setAuthError] = useState();
    const [currentUser, setCurrentUser] = useState();
    const [summary, setSummary] = useState(mockSummary);
    const [permissionSummary, setPermissionSummary] = useState(mockPermissionSummary);
    const [schedulerStatus, setSchedulerStatus] = useState({
        running: false,
        pollIntervalSeconds: 15,
        lastTriggeredJobIds: []
    });
    const [jobs, setJobs] = useState(mockJobs);
    const [jobOptions, setJobOptions] = useState(mockJobs);
    const [jobTotal, setJobTotal] = useState(mockJobs.length);
    const [runs, setRuns] = useState(mockRuns);
    const [runTotal, setRunTotal] = useState(mockRuns.length);
    const [runLogs, setRunLogs] = useState([]);
    const [auditLogs, setAuditLogs] = useState([]);
    const [auditTotal, setAuditTotal] = useState(0);
    const [users, setUsers] = useState(mockUsers);
    const [selectedJobId, setSelectedJobId] = useState();
    const [selectedRunId, setSelectedRunId] = useState();
    const [selectedAuditLogId, setSelectedAuditLogId] = useState();
    const [selectedUserId, setSelectedUserId] = useState();
    const [jobDraft, setJobDraft] = useState(createEmptyJobDraft());
    const [userDraft, setUserDraft] = useState(createEmptyUserDraft());
    const [isCreatingJob, setIsCreatingJob] = useState(false);
    const [isCreatingUser, setIsCreatingUser] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [message, setMessage] = useState();
    const [activeView, setActiveView] = useState("overview");
    const [jobWorkspaceMode, setJobWorkspaceMode] = useState("inventory");
    const [jobQuery, setJobQuery] = useState({
        page: 1,
        pageSize: 8,
        search: "",
        status: "all",
        paused: "all"
    });
    const [runQuery, setRunQuery] = useState({
        page: 1,
        pageSize: 6,
        search: "",
        status: "all"
    });
    const [auditQuery, setAuditQuery] = useState({
        page: 1,
        pageSize: 8,
        search: "",
        resourceType: ""
    });
    const selectedJob = useMemo(() => jobs.find((job) => job.id === selectedJobId) ?? jobOptions.find((job) => job.id === selectedJobId), [jobOptions, jobs, selectedJobId]);
    const selectedRun = useMemo(() => runs.find((run) => run.id === selectedRunId), [runs, selectedRunId]);
    const selectedAuditLog = useMemo(() => auditLogs.find((entry) => entry.id === selectedAuditLogId), [auditLogs, selectedAuditLogId]);
    const selectedUser = useMemo(() => users.find((user) => user.id === selectedUserId), [users, selectedUserId]);
    const userCanManageUsers = canManageUsers(currentUser);
    const canEditSelectedJob = isCreatingJob ? Boolean(currentUser?.permissions.canCreateJob) : canEditJob(currentUser, selectedJob);
    const watchlistJobs = useMemo(() => jobOptions.filter((job) => job.status === "failed" || job.status === "blocked" || job.isPaused).slice(0, 5), [jobOptions]);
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
        const base = ["overview", "jobs", "runs"];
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
        void apiFetch(`/api/job-runs/${selectedRunId}/logs`, token)
            .then(setRunLogs)
            .catch((error) => setMessage(error instanceof Error ? error.message : "Failed to load run logs."));
    }, [token, selectedRunId]);
    async function loadSession(activeToken) {
        try {
            const me = await apiFetch("/api/auth/me", activeToken);
            setCurrentUser(me);
            setAuthError(undefined);
        }
        catch (error) {
            setToken("");
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setCurrentUser(undefined);
            setAuthError(error instanceof Error ? error.message : "Authentication failed.");
        }
    }
    async function loadOverview(activeToken, user) {
        const [dashboardData, permissionData, schedulerData, usersData] = await Promise.all([
            apiFetch("/api/summary/dashboard", activeToken),
            apiFetch("/api/summary/permissions", activeToken),
            apiFetch("/api/summary/scheduler", activeToken),
            canManageUsers(user) ? apiFetch("/api/users", activeToken) : Promise.resolve([])
        ]);
        setSummary(dashboardData);
        setPermissionSummary(permissionData);
        setSchedulerStatus(schedulerData);
        setUsers(usersData);
        setSelectedUserId((current) => current && usersData.some((userItem) => userItem.id === current) ? current : usersData[0]?.id);
        await loadJobOptions(activeToken);
    }
    async function loadJobs(activeToken, user) {
        const query = toQueryString({
            page: jobQuery.page,
            pageSize: jobQuery.pageSize,
            search: jobQuery.search,
            status: jobQuery.status,
            paused: jobQuery.paused
        });
        const result = await apiFetch(`/api/jobs${query}`, activeToken);
        setJobs(result.items);
        setJobTotal(result.total);
        setSelectedJobId((current) => current && result.items.some((job) => job.id === current) ? current : result.items[0]?.id);
        if (!result.items.length && canManageUsers(user)) {
            setSelectedJobId(undefined);
        }
    }
    async function loadRuns(activeToken, _user) {
        const query = toQueryString({
            page: runQuery.page,
            pageSize: runQuery.pageSize,
            search: runQuery.search,
            status: runQuery.status,
            jobId: selectedJobId
        });
        const result = await apiFetch(`/api/job-runs${query}`, activeToken);
        setRuns(result.items);
        setRunTotal(result.total);
        setSelectedRunId((current) => current && result.items.some((run) => run.id === current) ? current : result.items[0]?.id);
    }
    async function loadJobOptions(activeToken) {
        const result = await apiFetch(`/api/jobs${toQueryString({ page: 1, pageSize: 100, status: "all", paused: "all" })}`, activeToken);
        setJobOptions(result.items);
    }
    async function loadAuditLogs(activeToken) {
        const result = await apiFetch(`/api/audit-logs${toQueryString({
            page: auditQuery.page,
            pageSize: auditQuery.pageSize,
            search: auditQuery.search,
            resourceType: auditQuery.resourceType
        })}`, activeToken);
        setAuditLogs(result.items);
        setAuditTotal(result.total);
        setSelectedAuditLogId((current) => current && result.items.some((entry) => entry.id === current) ? current : result.items[0]?.id);
    }
    async function handleLogin(username, password) {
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
        const data = (await response.json());
        localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
        setToken(data.token);
        setCurrentUser(data.user);
    }
    async function runAction(task) {
        try {
            await task();
        }
        catch (error) {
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
        }
        finally {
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
            const created = await apiFetch("/api/jobs", token, {
                method: "POST",
                body: JSON.stringify(payload)
            });
            setMessage(`Created job ${created.name}.`);
            setIsCreatingJob(false);
            setJobWorkspaceMode("inventory");
            setJobQuery((current) => ({ ...current, page: 1 }));
            setSelectedJobId(created.id);
        }
        else {
            await apiFetch(`/api/jobs/${selectedJob.id}`, token, {
                method: "PATCH",
                body: JSON.stringify(payload)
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
        await apiFetch(`/api/jobs/${selectedJob.id}/trigger`, token, {
            method: "POST"
        });
        setMessage(`Triggered ${selectedJob.name}.`);
        await refreshAll();
    }
    async function pauseSelectedJob() {
        if (!token || !selectedJob) {
            return;
        }
        await apiFetch(`/api/jobs/${selectedJob.id}/pause`, token, {
            method: "POST"
        });
        setMessage(`Paused ${selectedJob.name}.`);
        await refreshAll();
    }
    async function resumeSelectedJob() {
        if (!token || !selectedJob) {
            return;
        }
        await apiFetch(`/api/jobs/${selectedJob.id}/resume`, token, {
            method: "POST"
        });
        setMessage(`Resumed ${selectedJob.name}.`);
        await refreshAll();
    }
    async function deleteSelectedJob() {
        if (!token || !selectedJob) {
            return;
        }
        await apiFetch(`/api/jobs/${selectedJob.id}`, token, {
            method: "DELETE"
        });
        setMessage(`Deleted ${selectedJob.name}.`);
        setIsCreatingJob(false);
        setJobWorkspaceMode("inventory");
        setJobQuery((current) => ({ ...current, page: 1 }));
        await refreshAll();
    }
    async function cancelRun(runId) {
        if (!token) {
            return;
        }
        await apiFetch(`/api/job-runs/${runId}/cancel`, token, {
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
            await apiFetch("/api/users", token, {
                method: "POST",
                body: JSON.stringify(payload)
            });
            setMessage(`Created user ${payload.username}.`);
            setIsCreatingUser(false);
        }
        else {
            const updatePayload = {
                ...payload,
                password: payload.password || undefined
            };
            await apiFetch(`/api/users/${selectedUser.id}`, token, {
                method: "PATCH",
                body: JSON.stringify(updatePayload)
            });
            setMessage(`Saved user ${payload.username}.`);
        }
        await refreshAll();
    }
    if (!token) {
        return (_jsx(LoginForm, { error: authError, onSubmit: async (username, password) => {
                try {
                    await handleLogin(username, password);
                }
                catch (error) {
                    setAuthError(error instanceof Error ? error.message : "Login failed.");
                }
            } }));
    }
    const currentViewMeta = activeView === "jobs" && jobWorkspaceMode === "editor" ? jobEditorMeta : viewMeta[activeView];
    function renderOverview() {
        return (_jsxs("div", { className: "view-stack", children: [!schedulerStatus.running ? (_jsxs("section", { className: "system-alert system-alert-critical", role: "alert", children: [_jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Critical Status" }), _jsx("h2", { children: "Scheduler is offline. New scheduled work is not being dispatched." }), _jsx("p", { children: "Review the worker service immediately. Jobs can still be viewed and edited, but time-based execution is currently stalled." })] }), _jsxs("div", { className: "system-alert-meta", children: [_jsxs("div", { children: [_jsx("span", { children: "Running now" }), _jsx("strong", { children: summary.runningJobs })] }), _jsxs("div", { children: [_jsx("span", { children: "Last tick" }), _jsx("strong", { children: formatDateTime(schedulerStatus.lastTickAt) })] })] })] })) : null, _jsxs("section", { className: "brand-hero panel panel-hero", children: [_jsxs("div", { className: "brand-hero-copy", children: [_jsx("span", { className: "eyebrow", children: currentViewMeta.eyebrow }), _jsx("h1", { children: currentViewMeta.title }), _jsx("p", { children: currentViewMeta.description }), _jsxs("div", { className: "button-row", children: [_jsx("button", { className: "primary-button", onClick: openCreateJob, type: "button", children: "Create job" }), _jsx("button", { className: "secondary-button", onClick: () => setActiveView("runs"), type: "button", children: "Review live runs" })] })] }), _jsxs("div", { className: "hero-highlight-card", children: [_jsx("span", { className: `status-pill status-pill-${schedulerStatus.running ? "healthy" : "attention"}`, children: schedulerStatus.running ? "Scheduler online" : "Scheduler offline" }), _jsx("strong", { children: summary.runningJobs }), _jsx("p", { children: "Jobs currently executing across the platform." }), _jsxs("ul", { className: "hero-metadata", children: [_jsxs("li", { children: ["Polling every ", schedulerStatus.pollIntervalSeconds, " seconds"] }), _jsxs("li", { children: ["Last tick: ", formatDateTime(schedulerStatus.lastTickAt)] }), _jsxs("li", { children: ["Recent triggers: ", schedulerStatus.lastTriggeredJobIds.length || 0] })] })] })] }), _jsxs("section", { className: "stats-grid stats-grid-wide", children: [_jsx(StatCard, { hint: "Shell, HTTP, recurring, one-time, and dependency-driven automations.", icon: "jobs", isLoading: isRefreshing, label: "Total Jobs", value: summary.totalJobs }), _jsx(StatCard, { label: "Running", icon: "activity", isLoading: isRefreshing, tone: summary.runningJobs > 0 ? "live" : "default", value: summary.runningJobs, hint: "Executions presently active across the scheduler fleet." }), _jsx(StatCard, { label: "Blocked", icon: "alert", isLoading: isRefreshing, tone: summary.blockedJobs > 0 ? "attention" : "default", value: summary.blockedJobs, hint: "Jobs waiting on upstream success before they can be dispatched." }), _jsx(StatCard, { label: "Failed", icon: "alert", isLoading: isRefreshing, tone: summary.failedJobs > 0 ? "critical" : "default", value: summary.failedJobs, hint: "Workflows that require operator review or payload correction." }), _jsx(StatCard, { label: "Team Access", icon: "team", isLoading: isRefreshing, value: summary.totalUsers, hint: `${permissionSummary.usersWithCreatePermission} users can create jobs, ${permissionSummary.usersWithDeletePermission} can delete.` })] }), _jsxs("section", { className: "workspace-grid workspace-grid-overview", children: [_jsxs("div", { className: "stack overview-left-column", children: [_jsxs("div", { className: `loading-panel-shell ${isRefreshing ? "is-loading" : ""}`, children: [_jsxs("div", { className: "panel", children: [_jsx("div", { className: "panel-header", children: _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Priority Watchlist" }), _jsx("h2", { children: "Jobs needing attention" })] }) }), _jsx("div", { className: "watchlist", children: watchlistJobs.length ? (watchlistJobs.map((job) => (_jsxs("button", { className: "watchlist-item", onClick: () => {
                                                            setActiveView("jobs");
                                                            setIsCreatingJob(false);
                                                            setSelectedJobId(job.id);
                                                        }, type: "button", children: [_jsxs("div", { children: [_jsx("strong", { children: job.name }), _jsx("p", { children: scheduleSummary(job) })] }), _jsx("span", { className: `status-pill status-pill-${statusTone(job.isPaused ? "paused" : job.status)}`, children: job.isPaused ? "paused" : job.status })] }, job.id)))) : (_jsx(EmptyState, { compact: true, description: "The watchlist is clear. Failed, blocked, and paused jobs will surface here automatically.", footnote: "This is the fastest path from fleet status into the exact job needing intervention.", icon: "check", title: "No attention items" })) })] }), isRefreshing ? _jsx(PanelLoadingOverlay, { lines: 4 }) : null] }), _jsxs("div", { className: `loading-panel-shell ${isRefreshing ? "is-loading" : ""}`, children: [_jsxs("div", { className: "panel", children: [_jsx("div", { className: "panel-header", children: _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Execution Snapshot" }), _jsx("h2", { children: "Live run queue" })] }) }), _jsx("div", { className: "watchlist", children: liveRuns.length ? (liveRuns.map((run) => (_jsxs("button", { className: "watchlist-item", onClick: () => {
                                                            setActiveView("runs");
                                                            setSelectedRunId(run.id);
                                                        }, type: "button", children: [_jsxs("div", { children: [_jsx("strong", { children: run.jobId }), _jsx("p", { children: run.outputSummary ?? "Execution started and awaiting additional output." })] }), _jsx("span", { className: `status-pill status-pill-${statusTone(run.status)}`, children: run.status })] }, run.id)))) : (_jsx(EmptyState, { compact: true, description: "The queue is quiet right now. New executions will appear here as they start.", footnote: "Use the Runs workspace to inspect historical output and cancellation events.", icon: "activity", title: "No live runs" })) })] }), isRefreshing ? _jsx(PanelLoadingOverlay, { lines: 4 }) : null] })] }), _jsx("div", { className: "stack overview-right-column", children: _jsxs("div", { className: `loading-panel-shell ${isRefreshing ? "is-loading" : ""}`, children: [_jsx(JobDetail, { job: selectedJob, onInspectDependency: (jobId) => {
                                            setActiveView("jobs");
                                            setIsCreatingJob(false);
                                            setSelectedJobId(jobId);
                                        } }), isRefreshing ? _jsx(PanelLoadingOverlay, { lines: 6 }) : null] }) })] })] }));
    }
    function renderJobsView() {
        if (jobWorkspaceMode === "editor") {
            return (_jsxs("div", { className: "view-stack", children: [_jsxs("section", { className: "stats-grid stats-grid-compact jobs-insight-grid", children: [_jsx(StatCard, { icon: "jobs", isLoading: isRefreshing, label: "Inventory", value: jobTotal, hint: "Jobs matching the current search and status filters." }), _jsx(StatCard, { label: "Recurring", icon: "clock", isLoading: isRefreshing, value: recurringJobsCount, hint: "Time-based automations running on cron schedules.", tone: recurringJobsCount > 0 ? "live" : "default" }), _jsx(StatCard, { label: "Needs Attention", icon: "alert", isLoading: isRefreshing, value: blockedJobsCount, hint: "Blocked or paused jobs that require operator review.", tone: blockedJobsCount > 0 ? "attention" : "default" }), _jsx(StatCard, { label: "Recent Failures", icon: "alert", isLoading: isRefreshing, value: failedJobsCount, hint: "Jobs currently marked failed in the latest known state.", tone: failedJobsCount > 0 ? "critical" : "default" })] }), _jsxs("section", { className: "workspace-grid workspace-grid-2-1", children: [_jsxs("div", { className: "stack", children: [_jsxs("div", { className: "panel", children: [_jsx("div", { className: "panel-header", children: _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Dedicated Workspace" }), _jsx("h2", { children: isCreatingJob ? "Create a new job" : `Editing ${selectedJob?.name ?? "selected job"}` })] }) }), _jsx("p", { className: "subtle", children: "Authoring lives in its own view so configuration changes stay focused and the inventory page remains easy to scan." })] }), _jsx(JobEditor, { canEdit: canEditSelectedJob, draft: jobDraft, isNew: isCreatingJob, job: selectedJob, jobs: jobOptions, onCancel: closeJobEditor, onChange: setJobDraft, onDelete: selectedJob ? () => runAction(deleteSelectedJob) : undefined, onPause: selectedJob && !selectedJob.isPaused ? () => runAction(pauseSelectedJob) : undefined, onResume: selectedJob?.isPaused ? () => runAction(resumeSelectedJob) : undefined, onSave: () => runAction(saveJob), onTrigger: selectedJob ? () => runAction(triggerSelectedJob) : undefined })] }), _jsxs("div", { className: "stack", children: [_jsx(JobDetail, { job: selectedJob, onInspectDependency: (jobId) => {
                                            setIsCreatingJob(false);
                                            setSelectedJobId(jobId);
                                        } }), _jsxs("div", { className: "panel", children: [_jsx("div", { className: "panel-header", children: _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Editor Notes" }), _jsx("h2", { children: isCreatingJob ? "Before you create" : "Before you save" })] }) }), _jsxs("div", { className: "summary-detail-list", children: [_jsxs("div", { className: "summary-detail-item", children: [_jsx("span", { children: "Scheduling" }), _jsx("strong", { children: "Choose manual, one-time, recurring, or dependency mode before wiring the payload." })] }), _jsxs("div", { className: "summary-detail-item", children: [_jsx("span", { children: "Runtime Safety" }), _jsx("strong", { children: "Set timeout and retry values deliberately so failures remain observable instead of silent." })] }), _jsxs("div", { className: "summary-detail-item", children: [_jsx("span", { children: "Operator Experience" }), _jsx("strong", { children: "Use clear names and group IDs so the inventory stays readable once the job goes live." })] })] })] })] })] })] }));
        }
        return (_jsxs("div", { className: "view-stack", children: [_jsxs("section", { className: "stats-grid stats-grid-compact jobs-insight-grid", children: [_jsx(StatCard, { icon: "jobs", isLoading: isRefreshing, label: "Inventory", value: jobTotal, hint: "Jobs matching the current search and status filters." }), _jsx(StatCard, { label: "Recurring", icon: "clock", isLoading: isRefreshing, value: recurringJobsCount, hint: "Time-based automations running on cron schedules.", tone: recurringJobsCount > 0 ? "live" : "default" }), _jsx(StatCard, { label: "Needs Attention", icon: "alert", isLoading: isRefreshing, value: blockedJobsCount, hint: "Blocked or paused jobs that require operator review.", tone: blockedJobsCount > 0 ? "attention" : "default" }), _jsx(StatCard, { label: "Recent Failures", icon: "alert", isLoading: isRefreshing, value: failedJobsCount, hint: "Jobs currently marked failed in the latest known state.", tone: failedJobsCount > 0 ? "critical" : "default" })] }), _jsxs("section", { className: "workspace-grid workspace-grid-2-1", children: [_jsx(JobTable, { jobs: jobs, onCreate: openCreateJob, onPageChange: (page) => setJobQuery((current) => ({ ...current, page })), onPausedChange: (paused) => setJobQuery((current) => ({ ...current, paused, page: 1 })), onResetFilters: () => setJobQuery((current) => ({
                                ...current,
                                page: 1,
                                paused: "all",
                                search: "",
                                status: "all"
                            })), onSearchChange: (search) => setJobQuery((current) => ({ ...current, search, page: 1 })), onSelect: (jobId) => {
                                setIsCreatingJob(false);
                                setSelectedJobId(jobId);
                                setRunQuery((current) => ({ ...current, page: 1 }));
                            }, onStatusChange: (status) => setJobQuery((current) => ({ ...current, status, page: 1 })), page: jobQuery.page, pageSize: jobQuery.pageSize, paused: jobQuery.paused, search: jobQuery.search, selectedJobId: selectedJobId, status: jobQuery.status, total: jobTotal }), _jsxs("div", { className: "stack", children: [_jsx(JobDetail, { job: selectedJob, onInspectDependency: (jobId) => {
                                        setIsCreatingJob(false);
                                        setSelectedJobId(jobId);
                                    } }), _jsxs("div", { className: "panel", children: [_jsxs("div", { className: "panel-header", children: [_jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Operator Snapshot" }), _jsx("h2", { children: selectedJob ? "What matters now" : "No job selected" })] }), _jsxs("div", { className: "button-row", children: [selectedJob ? (_jsx("button", { className: "secondary-button", onClick: () => {
                                                                setActiveView("runs");
                                                                setRunQuery((current) => ({ ...current, page: 1 }));
                                                            }, type: "button", children: "View in runs" })) : null, selectedJob && canEditJob(currentUser, selectedJob) ? (_jsx("button", { className: "secondary-button", onClick: openEditSelectedJob, type: "button", children: "Edit job" })) : null] })] }), selectedJob ? (_jsxs("div", { className: "context-summary-card", children: [_jsxs("div", { className: "context-summary-header", children: [_jsxs("div", { children: [_jsx("strong", { className: "context-summary-title", children: selectedJob.name }), _jsxs("div", { className: "context-summary-meta", children: [_jsx("span", { children: selectedJob.groupId || "Ungrouped" }), _jsx("span", { children: selectedJob.ownerUserId }), _jsxs("span", { children: [selectedJobRunCount, " visible run record(s)"] })] })] }), _jsx("span", { className: `status-chip status-${selectedJob.isPaused ? "paused" : selectedJob.status}`, children: formatStatusLabel(selectedJob.status, selectedJob.isPaused) })] }), _jsxs("div", { className: "context-kpi-grid", children: [_jsxs("div", { className: "context-kpi", children: [_jsx("span", { children: "Schedule posture" }), _jsx("strong", { children: scheduleSummary(selectedJob) })] }), _jsxs("div", { className: "context-kpi", children: [_jsx("span", { children: "Runtime" }), _jsx("strong", { children: runtimeSummary(selectedJob) })] }), _jsxs("div", { className: "context-kpi", children: [_jsx("span", { children: "Next operator step" }), _jsx("strong", { children: operatorNextStep(selectedJob) })] })] }), _jsx("p", { className: "context-footnote subtle", children: "Use this snapshot for quick triage. Open the dedicated editor for configuration changes and the Runs workspace for execution evidence." })] })) : (_jsx(EmptyState, { compact: true, description: "Select a job to reveal a concise operational snapshot with next-step guidance.", footnote: "This panel stays intentionally short so the main detail surface can remain focused on the selected job itself.", icon: "jobs", title: "Choose a job" }))] })] })] })] }));
    }
    function renderRunsView() {
        return (_jsxs("div", { className: "view-stack", children: [_jsxs("section", { className: "run-focus-banner panel", children: [_jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Run Center" }), _jsx("h2", { children: selectedRun ? `${selectedRun.jobId} · ${selectedRun.id}` : "Execution telemetry" }), _jsx("p", { children: selectedRun
                                        ? `Triggered by ${selectedRun.trigger} at ${formatDateTime(selectedRun.startedAt)}.`
                                        : "Choose a run to inspect output, errors, and operator actions." })] }), _jsxs("div", { className: "run-focus-metrics", children: [_jsxs("div", { children: [_jsx("span", { children: "Running now" }), _jsx("strong", { children: summary.runningJobs })] }), _jsxs("div", { children: [_jsx("span", { children: "Current filter" }), _jsx("strong", { children: selectedJob?.name ?? "All jobs" })] })] })] }), _jsxs("section", { className: "stats-grid stats-grid-compact runs-insight-grid", children: [_jsx(StatCard, { icon: "runs", isLoading: isRefreshing, label: "Visible Runs", value: runTotal, hint: "Run records matching the current run filters." }), _jsx(StatCard, { label: "Running", icon: "activity", isLoading: isRefreshing, value: runningVisibleRunsCount, hint: "Executions still active in the current result set.", tone: runningVisibleRunsCount > 0 ? "live" : "default" }), _jsx(StatCard, { label: "Failures", icon: "alert", isLoading: isRefreshing, value: failedVisibleRunsCount, hint: "Runs in the current result set that ended in failure.", tone: failedVisibleRunsCount > 0 ? "critical" : "default" }), _jsx(StatCard, { label: "Cancelled", icon: "alert", isLoading: isRefreshing, value: cancelledVisibleRunsCount, hint: "Executions cancelled by an operator or system action.", tone: cancelledVisibleRunsCount > 0 ? "attention" : "default" })] }), _jsxs("section", { className: "workspace-grid workspace-grid-equal", children: [_jsx(RunList, { onCancelRun: (runId) => runAction(() => cancelRun(runId)), onPageChange: (page) => setRunQuery((current) => ({ ...current, page })), onResetFilters: () => setRunQuery((current) => ({
                                ...current,
                                page: 1,
                                search: "",
                                status: "all"
                            })), onSearchChange: (search) => setRunQuery((current) => ({ ...current, search, page: 1 })), onSelectRun: setSelectedRunId, onStatusChange: (status) => setRunQuery((current) => ({ ...current, status, page: 1 })), page: runQuery.page, pageSize: runQuery.pageSize, runs: runs, search: runQuery.search, selectedRunId: selectedRunId, status: runQuery.status, total: runTotal }), _jsx(RunLogViewer, { logs: runLogs, run: selectedRun })] })] }));
    }
    function renderAccessView() {
        if (!userCanManageUsers) {
            return null;
        }
        return (_jsxs("div", { className: "view-stack", children: [_jsxs("section", { className: "stats-grid stats-grid-compact", children: [_jsx(StatCard, { icon: "team", isLoading: isRefreshing, label: "Users", value: summary.totalUsers, hint: "All active and inactive identities provisioned for the platform." }), _jsx(StatCard, { icon: "check", isLoading: isRefreshing, label: "Creators", value: permissionSummary.usersWithCreatePermission, hint: "Users who can create or clone jobs." }), _jsx(StatCard, { icon: "alert", isLoading: isRefreshing, label: "Deleters", value: permissionSummary.usersWithDeletePermission, hint: "Users allowed to permanently remove jobs." }), _jsx(StatCard, { icon: "access", isLoading: isRefreshing, label: "Scoped Editors", value: permissionSummary.scopedEditors, hint: "Users limited to a selected set of jobs." })] }), _jsxs("section", { className: "workspace-grid workspace-grid-2-1", children: [_jsx(UserPermissionTable, { onCreate: openCreateUser, onSelect: (userId) => {
                                setIsCreatingUser(false);
                                setSelectedUserId(userId);
                            }, selectedUserId: selectedUserId, users: users }), _jsx(UserEditor, { canManageUsers: userCanManageUsers, draft: userDraft, isNew: isCreatingUser, jobs: jobOptions, onChange: setUserDraft, onSave: () => runAction(saveUser) })] })] }));
    }
    function renderAuditView() {
        if (!userCanManageUsers) {
            return null;
        }
        return (_jsxs("div", { className: "view-stack", children: [_jsxs("section", { className: "stats-grid stats-grid-compact", children: [_jsx(StatCard, { icon: "audit", isLoading: isRefreshing, label: "Visible Entries", value: auditTotal, hint: "Audit records matching the current filters." }), _jsx(StatCard, { label: "Job Events", icon: "jobs", isLoading: isRefreshing, value: auditJobEntriesCount, hint: "Create, update, delete, trigger, pause, and resume records.", tone: auditJobEntriesCount > 0 ? "live" : "default" }), _jsx(StatCard, { label: "User Events", icon: "team", isLoading: isRefreshing, value: auditUserEntriesCount, hint: "Permission and account administration changes.", tone: auditUserEntriesCount > 0 ? "attention" : "default" }), _jsx(StatCard, { label: "Run Events", icon: "runs", isLoading: isRefreshing, value: auditRunEntriesCount, hint: "Cancellation and execution-related administrative actions.", tone: auditRunEntriesCount > 0 ? "critical" : "default" })] }), _jsxs("section", { className: "workspace-grid workspace-grid-2-1", children: [_jsx(AuditLogTable, { isLoading: isRefreshing, logs: auditLogs, onPageChange: (page) => setAuditQuery((current) => ({ ...current, page })), onResetFilters: () => setAuditQuery((current) => ({
                                ...current,
                                page: 1,
                                resourceType: "",
                                search: ""
                            })), onResourceTypeChange: (resourceType) => setAuditQuery((current) => ({ ...current, resourceType, page: 1 })), onSearchChange: (search) => setAuditQuery((current) => ({ ...current, search, page: 1 })), onSelect: setSelectedAuditLogId, page: auditQuery.page, pageSize: auditQuery.pageSize, resourceType: auditQuery.resourceType, search: auditQuery.search, selectedAuditLogId: selectedAuditLogId, total: auditTotal }), _jsxs("div", { className: `loading-panel-shell ${isRefreshing ? "is-loading" : ""}`, children: [_jsx(AuditLogDetail, { entry: selectedAuditLog }), isRefreshing ? _jsx(PanelLoadingOverlay, { lines: 7 }) : null] })] })] }));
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
    return (_jsxs("div", { className: "app-shell", children: [_jsxs("aside", { className: "sidebar-shell", children: [_jsxs("div", { className: "sidebar-brand", children: [_jsx("div", { className: "logo-surface logo-surface-sidebar", children: _jsx("img", { alt: "X-Schedule", className: "brand-logo", src: BRAND_LOGO_SRC }) }), _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "X-Schedule" }), _jsx("h2", { children: "Job Schedule Manager" }), _jsx("p", { children: "Commercial-grade orchestration for shell scripts, HTTP tasks, and dependency chains." })] })] }), _jsx("nav", { className: "nav-stack", "aria-label": "Primary", children: visibleViews.map((view) => (_jsx("button", { className: `nav-item ${activeView === view ? "active" : ""}`, onClick: () => setActiveView(view), type: "button", children: _jsxs("span", { className: "nav-item-row", children: [_jsx("span", { className: "nav-item-icon", "aria-hidden": "true", children: _jsx(Icon, { name: viewMeta[view].icon }) }), _jsxs("span", { children: [_jsx("span", { className: "nav-item-label", children: viewMeta[view].label }), _jsx("small", { children: viewMeta[view].eyebrow })] })] }) }, view))) }), _jsxs("div", { className: "sidebar-card", children: [_jsx("span", { className: "eyebrow", children: "Platform Health" }), _jsxs("div", { className: "sidebar-health-row", children: [_jsx("strong", { children: summary.runningJobs }), _jsx("span", { children: "Running jobs" })] }), _jsxs("div", { className: "sidebar-health-row", children: [_jsxs("strong", { children: [schedulerStatus.pollIntervalSeconds, "s"] }), _jsx("span", { children: "Polling cadence" })] }), _jsxs("div", { className: "sidebar-health-row", children: [_jsx("strong", { children: watchlistJobs.length }), _jsx("span", { children: "Attention items" })] })] }), _jsxs("div", { className: "sidebar-user-card", children: [_jsx("span", { className: "eyebrow", children: "Signed In" }), _jsx("strong", { children: currentUser?.displayName }), _jsx("p", { children: currentUser?.email }), _jsxs("div", { className: "user-role-line", children: [_jsx("span", { children: currentUser?.username }), _jsx("span", { children: userCanManageUsers ? "Administrator" : "Operator" })] })] })] }), _jsxs("main", { className: "main-shell", children: [_jsxs("header", { className: `topbar ${activeView === "overview" ? "topbar-compact" : ""}`, children: [_jsx("div", { children: activeView === "overview" ? (_jsxs(_Fragment, { children: [_jsx("span", { className: "eyebrow", children: "Operations Status" }), _jsx("h1", { children: "X-Schedule workspace" }), _jsx("p", { children: "Monitor health, prioritize issues, and jump from global status into the exact job or run that needs attention." })] })) : (_jsxs(_Fragment, { children: [_jsx("span", { className: "eyebrow", children: currentViewMeta.eyebrow }), _jsx("h1", { children: currentViewMeta.title }), _jsx("p", { children: currentViewMeta.description })] })) }), _jsxs("div", { className: "topbar-actions", children: [_jsx("button", { className: "secondary-button", disabled: isRefreshing, onClick: () => void runAction(refreshAll), type: "button", children: _jsxs("span", { className: "button-content", children: [_jsx(Icon, { className: isRefreshing ? "spin" : "", name: "refresh" }), isRefreshing ? "Refreshing..." : "Refresh data"] }) }), activeView === "jobs" && jobWorkspaceMode === "editor" ? (_jsx("button", { className: "secondary-button", onClick: closeJobEditor, type: "button", children: "Back to jobs" })) : null, activeView === "jobs" && jobWorkspaceMode === "inventory" && selectedJob && canEditJob(currentUser, selectedJob) ? (_jsx("button", { className: "secondary-button", onClick: openEditSelectedJob, type: "button", children: "Edit selected" })) : null, activeView === "jobs" && jobWorkspaceMode === "inventory" && currentUser?.permissions.canCreateJob ? (_jsx("button", { className: "primary-button", onClick: openCreateJob, type: "button", children: "New job" })) : null, activeView === "access" && userCanManageUsers ? (_jsx("button", { className: "primary-button", onClick: openCreateUser, type: "button", children: "New user" })) : null, _jsx("button", { className: "secondary-button", onClick: () => {
                                            localStorage.removeItem(TOKEN_STORAGE_KEY);
                                            setToken("");
                                            setCurrentUser(undefined);
                                        }, type: "button", children: "Sign out" })] })] }), message ? (_jsxs("div", { className: "toast", role: "status", children: [_jsx("span", { children: message }), _jsx("button", { className: "ghost-button", onClick: () => setMessage(undefined), type: "button", children: "Dismiss" })] })) : null, renderActiveView()] })] }));
}

export const mockSummary = {
    totalJobs: 3,
    runningJobs: 0,
    failedJobs: 0,
    blockedJobs: 1,
    totalUsers: 3
};
export const mockPermissionSummary = {
    totalUsers: 3,
    usersWithCreatePermission: 2,
    usersWithDeletePermission: 1,
    scopedEditors: 2,
    scopedViewers: 1
};
export const mockJobs = [
    {
        id: "job-nightly-report",
        name: "Nightly Sales Report",
        description: "Generate daily sales BI output.",
        groupId: "analytics",
        ownerUserId: "u-admin",
        schedule: {
            kind: "recurring",
            cronExpression: "0 2 * * *",
            timezone: "Asia/Shanghai"
        },
        definition: {
            kind: "shell",
            script: "bash scripts/nightly-sales-report.sh",
            timeoutSeconds: 600,
            retryCount: 2
        },
        status: "scheduled",
        isPaused: false,
        dependencyJobIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    },
    {
        id: "job-sync-orders",
        name: "Sync Orders To ERP",
        description: "Manual integration job for incremental orders.",
        groupId: "integration",
        ownerUserId: "u-ops",
        schedule: {
            kind: "manual"
        },
        definition: {
            kind: "http",
            method: "POST",
            url: "https://example.internal/api/orders/sync",
            headers: {
                Authorization: "Bearer ${ERP_TOKEN}"
            },
            body: "{\"mode\":\"incremental\"}",
            timeoutSeconds: 30,
            retryCount: 3
        },
        status: "idle",
        isPaused: false,
        dependencyJobIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    },
    {
        id: "job-billing-webhook",
        name: "Billing Reconciliation",
        description: "Triggered after report success.",
        groupId: "finance",
        ownerUserId: "u-admin",
        schedule: {
            kind: "dependency",
            dependencyJobIds: ["job-nightly-report"]
        },
        definition: {
            kind: "http",
            method: "POST",
            url: "https://example.internal/api/billing/reconcile",
            headers: {
                "Content-Type": "application/json"
            },
            body: "{\"source\":\"nightly-report\"}",
            timeoutSeconds: 45,
            retryCount: 1
        },
        status: "blocked",
        isPaused: false,
        dependencyJobIds: ["job-nightly-report"],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    }
];
export const mockRuns = [
    {
        id: "run-01",
        jobId: "job-nightly-report",
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        status: "success",
        trigger: "schedule",
        outputSummary: "Sales report delivered."
    }
];
export const mockUsers = [
    {
        id: "u-admin",
        username: "admin",
        displayName: "Platform Admin",
        email: "admin@example.com",
        isActive: true,
        permissions: {
            canCreateJob: true,
            canDeleteJob: true,
            editScope: "all",
            viewScope: "all",
            editableJobIds: [],
            visibleJobIds: []
        }
    },
    {
        id: "u-ops",
        username: "ops",
        displayName: "Operations",
        email: "ops@example.com",
        isActive: true,
        permissions: {
            canCreateJob: true,
            canDeleteJob: false,
            editScope: "selected",
            viewScope: "all",
            editableJobIds: ["job-nightly-report", "job-sync-orders"],
            visibleJobIds: []
        }
    }
];

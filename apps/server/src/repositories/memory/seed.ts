import type { AuditLogEntry, Job, JobRun, JobRunLogEntry, User } from "@scheduler/shared";
import { PasswordService } from "../../services/passwordService.js";

const now = new Date().toISOString();
const passwordService = new PasswordService();

export const seedUsers: User[] = [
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
  },
  {
    id: "u-auditor",
    username: "auditor",
    displayName: "Audit Viewer",
    email: "audit@example.com",
    isActive: true,
    permissions: {
      canCreateJob: false,
      canDeleteJob: false,
      editScope: "selected",
      viewScope: "selected",
      editableJobIds: [],
      visibleJobIds: ["job-nightly-report", "job-billing-webhook"]
    }
  }
];

export const seedUserPasswordHashes = new Map<string, string>([
  ["admin", passwordService.hashPassword("admin123")],
  ["ops", passwordService.hashPassword("ops123")],
  ["auditor", passwordService.hashPassword("audit123")]
]);

export const seedJobs: Job[] = [
  {
    id: "job-nightly-report",
    name: "Nightly Sales Report",
    description: "Generate the nightly sales report and deliver it to BI storage.",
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
    lastRunAt: undefined,
    nextRunAt: now,
    dependencyJobIds: [],
    createdAt: now,
    updatedAt: now
  },
  {
    id: "job-sync-orders",
    name: "Sync Orders To ERP",
    description: "Push new orders to the ERP endpoint.",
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
    lastRunAt: undefined,
    nextRunAt: undefined,
    dependencyJobIds: [],
    createdAt: now,
    updatedAt: now
  },
  {
    id: "job-billing-webhook",
    name: "Billing Reconciliation",
    description: "Run after upstream report succeeds.",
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
    lastRunAt: undefined,
    nextRunAt: undefined,
    dependencyJobIds: ["job-nightly-report"],
    createdAt: now,
    updatedAt: now
  }
];

export const seedRuns: JobRun[] = [];

export const seedLogs: JobRunLogEntry[] = [];

export const seedAuditLogs: AuditLogEntry[] = [];

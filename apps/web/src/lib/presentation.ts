import type { AuditLogEntry, Job, JobRun } from "@scheduler/shared";

const shortDateTimeFormatter = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

const longDateTimeFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

export function formatShortDateTime(value?: string, fallback = "Not scheduled"): string {
  if (!value) {
    return fallback;
  }

  return shortDateTimeFormatter.format(new Date(value));
}

export function formatLongDateTime(value?: string, fallback = "Not available"): string {
  if (!value) {
    return fallback;
  }

  return longDateTimeFormatter.format(new Date(value));
}

export function formatStatusLabel(
  status: Job["status"] | JobRun["status"],
  isPaused?: boolean
): string {
  if (isPaused) {
    return "Paused";
  }

  switch (status) {
    case "idle":
      return "Idle";
    case "scheduled":
      return "Scheduled";
    case "running":
      return "Running";
    case "success":
      return "Healthy";
    case "failed":
      return "Failed";
    case "blocked":
      return "Blocked";
    case "paused":
      return "Paused";
    case "cancelled":
      return "Cancelled";
    case "queued":
      return "Queued";
  }
}

export function formatAuditResourceLabel(entry: AuditLogEntry): string {
  return `${entry.resourceType.toUpperCase()} · ${entry.resourceId}`;
}

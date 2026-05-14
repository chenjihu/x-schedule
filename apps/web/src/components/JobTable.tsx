import type { Job } from "@scheduler/shared";
import { EmptyState } from "./EmptyState";
import { formatShortDateTime, formatStatusLabel } from "../lib/presentation";
import { PaginationBar } from "./PaginationBar";

interface JobTableProps {
  jobs: Job[];
  search: string;
  status: string;
  paused: string;
  total: number;
  page: number;
  pageSize: number;
  selectedJobId?: string;
  onSearchChange(value: string): void;
  onStatusChange(value: string): void;
  onPausedChange(value: string): void;
  onPageChange(page: number): void;
  onSelect(jobId: string): void;
  onCreate(): void;
  onResetFilters(): void;
}

function scheduleLabel(job: Job): string {
  switch (job.schedule.kind) {
    case "manual":
      return "Manual";
    case "one_time":
      return `Once at ${job.schedule.runAt}`;
    case "recurring":
      return `Cron ${job.schedule.cronExpression}`;
    case "dependency":
      return `After ${job.schedule.dependencyJobIds.length} upstream jobs`;
  }
}

function statusReason(job: Job): string {
  if (job.isPaused) {
    return "Paused by operator until resumed.";
  }

  if (job.status === "blocked") {
    return job.dependencyJobIds.length
      ? `Waiting on ${job.dependencyJobIds.length} upstream job(s): ${job.dependencyJobIds.join(", ")}`
      : "Waiting on upstream completion.";
  }

  if (job.status === "failed") {
    return "Last execution needs review.";
  }

  if (job.status === "scheduled") {
    return `Next run ${formatShortDateTime(job.nextRunAt)}`;
  }

  if (job.status === "success") {
    return `Last run ${formatShortDateTime(job.lastRunAt, "No history")}`;
  }

  return job.definition.kind === "shell" ? "Shell workflow" : `${job.definition.method} request workflow`;
}

export function JobTable({
  jobs,
  search,
  status,
  paused,
  total,
  page,
  pageSize,
  selectedJobId,
  onSearchChange,
  onStatusChange,
  onPausedChange,
  onPageChange,
  onSelect,
  onCreate,
  onResetFilters
}: JobTableProps) {
  const activeFilters = [
    search.trim() ? `Search: ${search.trim()}` : null,
    status !== "all" ? `Status: ${status}` : null,
    paused !== "all" ? `Activity: ${paused}` : null
  ].filter(Boolean) as string[];

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Jobs</span>
          <h2>Execution Inventory</h2>
        </div>
        <button className="secondary-button" onClick={onCreate} type="button">
          New job
        </button>
      </div>
      <div className="toolbar-grid">
        <input placeholder="Search jobs..." value={search} onChange={(event) => onSearchChange(event.target.value)} />
        <select value={status} onChange={(event) => onStatusChange(event.target.value)}>
          <option value="all">All statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="running">Running</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="blocked">Blocked</option>
          <option value="paused">Paused</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select value={paused} onChange={(event) => onPausedChange(event.target.value)}>
          <option value="all">All activity</option>
          <option value="active">Active only</option>
          <option value="paused">Paused only</option>
        </select>
      </div>
      <div className="toolbar-meta">
        <div className="toolbar-status-line">
          <strong>{total}</strong>
          <span>jobs in the current query</span>
        </div>
        <div className="toolbar-chip-row">
          {activeFilters.length ? (
            activeFilters.map((filter) => (
              <span className="filter-chip" key={filter}>
                {filter}
              </span>
            ))
          ) : (
            <span className="toolbar-empty-copy">No filters applied</span>
          )}
        </div>
        <button className="ghost-button toolbar-reset-button" onClick={onResetFilters} type="button">
          Reset
        </button>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Group</th>
            <th>Schedule</th>
            <th>Definition</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {jobs.length ? (
            jobs.map((job) => (
              <tr
              key={job.id}
              className={selectedJobId === job.id ? "selected" : undefined}
              onClick={() => onSelect(job.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(job.id);
                }
              }}
              tabIndex={0}
            >
                <td>
                  <strong>{job.name}</strong>
                  <div className="subtle">{job.description}</div>
                  <div className="table-meta-line">
                    <span>{job.groupId ?? "Ungrouped"}</span>
                    <span>{job.definition.kind === "shell" ? "Shell" : job.definition.method}</span>
                  </div>
                </td>
                <td>{job.groupId ?? "-"}</td>
                <td>
                  <strong>{scheduleLabel(job)}</strong>
                  <div className="subtle table-secondary-text">
                    {job.schedule.kind === "dependency"
                      ? `${job.dependencyJobIds.length} dependency link(s)`
                      : `Next run ${formatShortDateTime(job.nextRunAt)}`}
                  </div>
                </td>
                <td>
                  <strong>{job.definition.kind === "shell" ? "Shell payload" : `${job.definition.method} call`}</strong>
                  <div className="subtle table-secondary-text">
                    Timeout {job.definition.timeoutSeconds}s · Retries {job.definition.retryCount}
                  </div>
                </td>
                <td>
                  <span className={`status-chip status-${job.isPaused ? "paused" : job.status}`}>
                    {formatStatusLabel(job.status, job.isPaused)}
                  </span>
                  <div className="status-explainer">{statusReason(job)}</div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5}>
                <div className="table-empty-state">
                  <EmptyState
                    actions={
                      <div className="button-row">
                        <button className="secondary-button" onClick={onResetFilters} type="button">
                          Clear filters
                        </button>
                        <button className="primary-button" onClick={onCreate} type="button">
                          Create job
                        </button>
                      </div>
                    }
                    compact
                    description="Try clearing the current filters or create a new job to start building your schedule inventory."
                    footnote="Shell, HTTP, cron, and dependency-driven jobs all appear here."
                    icon="jobs"
                    title="No jobs match the current filters"
                  />
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <PaginationBar page={page} pageSize={pageSize} total={total} onPageChange={onPageChange} />
    </div>
  );
}

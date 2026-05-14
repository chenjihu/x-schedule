import type { JobRun } from "@scheduler/shared";
import { EmptyState } from "./EmptyState";
import { formatShortDateTime, formatStatusLabel } from "../lib/presentation";
import { PaginationBar } from "./PaginationBar";

interface RunListProps {
  runs: JobRun[];
  search: string;
  status: string;
  selectedRunId?: string;
  total: number;
  page: number;
  pageSize: number;
  onSearchChange(value: string): void;
  onStatusChange(value: string): void;
  onPageChange(page: number): void;
  onSelectRun(runId: string): void;
  onCancelRun?(runId: string): Promise<void>;
  onResetFilters(): void;
}

export function RunList({
  runs,
  search,
  status,
  selectedRunId,
  total,
  page,
  pageSize,
  onSearchChange,
  onStatusChange,
  onPageChange,
  onSelectRun,
  onCancelRun,
  onResetFilters
}: RunListProps) {
  const activeFilters = [
    search.trim() ? `Search: ${search.trim()}` : null,
    status !== "all" ? `Status: ${status}` : null
  ].filter(Boolean) as string[];

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Run History</span>
          <h2>Recent Executions</h2>
        </div>
      </div>
      <div className="toolbar-grid">
        <input placeholder="Search runs..." value={search} onChange={(event) => onSearchChange(event.target.value)} />
        <select value={status} onChange={(event) => onStatusChange(event.target.value)}>
          <option value="all">All run statuses</option>
          <option value="running">Running</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
      <div className="toolbar-meta">
        <div className="toolbar-status-line">
          <strong>{total}</strong>
          <span>runs in the current query</span>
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
      <div className="run-list">
        {runs.length ? (
          runs.map((run) => (
            <article
            key={run.id}
            className={`run-item ${selectedRunId === run.id ? "selected-run" : ""}`}
            onClick={() => onSelectRun(run.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelectRun(run.id);
              }
            }}
            tabIndex={0}
          >
              <div className="run-title-row">
                <div>
                  <strong>{run.jobId}</strong>
                  <div className="table-meta-line">
                    <span>{run.id}</span>
                    <span>Started {formatShortDateTime(run.startedAt, "Pending")}</span>
                  </div>
                </div>
                <div className="button-row">
                  <span className={`status-chip status-${run.status}`}>{formatStatusLabel(run.status)}</span>
                  {run.status === "running" && onCancelRun ? (
                    <button
                      className="danger-button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void onCancelRun(run.id);
                      }}
                      type="button"
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
              <p>{run.outputSummary ?? "Waiting for output summary from the executor."}</p>
              <div className="run-footnote-row">
                <small>Triggered by {run.trigger}</small>
                <small>Finished {formatShortDateTime(run.finishedAt, "Still running")}</small>
              </div>
            </article>
          ))
        ) : (
          <EmptyState
            actions={
              <div className="button-row">
                <button className="secondary-button" onClick={onResetFilters} type="button">
                  Reset filters
                </button>
              </div>
            }
            description="Trigger a job or wait for the scheduler to dispatch work. Completed and failed executions will appear here."
            footnote="Use this view to inspect live, failed, and cancelled runs."
            icon="runs"
            title="No run records yet"
          />
        )}
      </div>
      <PaginationBar page={page} pageSize={pageSize} total={total} onPageChange={onPageChange} />
    </div>
  );
}

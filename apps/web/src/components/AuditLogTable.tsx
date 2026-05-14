import type { AuditLogEntry } from "@scheduler/shared";
import { EmptyState } from "./EmptyState";
import { extractChangeRows, isPlainObject } from "../lib/auditPresentation";
import { formatAuditResourceLabel, formatLongDateTime } from "../lib/presentation";
import { Icon } from "./Icon";
import { PanelLoadingOverlay } from "./LoadingSkeleton";
import { PaginationBar } from "./PaginationBar";

interface AuditLogTableProps {
  logs: AuditLogEntry[];
  search: string;
  resourceType: string;
  page: number;
  pageSize: number;
  total: number;
  selectedAuditLogId?: string;
  isLoading?: boolean;
  onSearchChange(value: string): void;
  onResourceTypeChange(value: string): void;
  onPageChange(page: number): void;
  onSelect(auditLogId: string): void;
  onResetFilters(): void;
}

function describeMetadata(entry: AuditLogEntry): string {
  if (!entry.metadata || !isPlainObject(entry.metadata)) {
    return "Summary only";
  }

  const notes: string[] = [];
  const changeCount = extractChangeRows(entry.metadata).length;

  if (changeCount) {
    notes.push(`${changeCount} change${changeCount === 1 ? "" : "s"}`);
  }

  if (entry.metadata.snapshot) {
    notes.push("Created snapshot");
  }

  if (entry.metadata.deleted) {
    notes.push("Deleted snapshot");
  }

  if (typeof entry.metadata.passwordChanged === "boolean") {
    notes.push(entry.metadata.passwordChanged ? "Password update" : "Password retained");
  }

  return notes.join(" · ") || "Metadata available";
}

export function AuditLogTable({
  logs,
  search,
  resourceType,
  page,
  pageSize,
  total,
  selectedAuditLogId,
  isLoading = false,
  onSearchChange,
  onResourceTypeChange,
  onPageChange,
  onSelect,
  onResetFilters
}: AuditLogTableProps) {
  const activeFilters = [
    search.trim() ? `Search: ${search.trim()}` : null,
    resourceType ? `Resource: ${resourceType}` : null
  ].filter(Boolean) as string[];

  return (
    <div className={`panel ${isLoading ? "is-loading" : ""}`}>
      <div className="panel-header">
        <div className="panel-title-with-icon">
          <span className="panel-icon-badge">
            <Icon name="audit" />
          </span>
          <div>
            <span className="eyebrow">Audit Logs</span>
            <h2>Administrative History</h2>
          </div>
        </div>
      </div>
      <div className="toolbar-grid">
        <input
          placeholder="Search actor, action, summary..."
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
        <select value={resourceType} onChange={(event) => onResourceTypeChange(event.target.value)}>
          <option value="">All resources</option>
          <option value="job">Job</option>
          <option value="user">User</option>
          <option value="run">Run</option>
          <option value="auth">Auth</option>
          <option value="scheduler">Scheduler</option>
        </select>
      </div>
      <div className="toolbar-meta">
        <div className="toolbar-status-line">
          <strong>{total}</strong>
          <span>audit events in the current query</span>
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
            <th>Time</th>
            <th>Actor</th>
            <th>Action</th>
            <th>Resource</th>
            <th>Summary</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((entry) => (
            <tr
              key={entry.id}
              className={selectedAuditLogId === entry.id ? "selected" : undefined}
              onClick={() => onSelect(entry.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(entry.id);
                }
              }}
              tabIndex={0}
            >
              <td>{formatLongDateTime(entry.createdAt)}</td>
              <td>
                <strong>{entry.actorUsername ?? "system"}</strong>
                <div className="subtle table-secondary-text">{entry.actorUserId ?? "Automated actor"}</div>
              </td>
              <td>
                <strong>{entry.action}</strong>
                <div className="subtle table-secondary-text">{entry.resourceType}</div>
              </td>
              <td>
                <strong>{formatAuditResourceLabel(entry)}</strong>
              </td>
              <td>
                <div>{entry.summary}</div>
                <div className="subtle table-secondary-text">{describeMetadata(entry)}</div>
              </td>
            </tr>
          ))}
          {!logs.length ? (
            <tr>
              <td colSpan={5}>
                <div className="table-empty-state">
                  <EmptyState
                    actions={
                      <div className="button-row">
                        <button className="secondary-button" onClick={onResetFilters} type="button">
                          Clear filters
                        </button>
                      </div>
                    }
                    compact
                    description="Try broadening the search or wait for new administrative activity to be recorded."
                    footnote="Audit events appear for job mutations, user administration, and selected run actions."
                    icon="audit"
                    title="No audit entries match this filter"
                  />
                </div>
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <PaginationBar page={page} pageSize={pageSize} total={total} onPageChange={onPageChange} />
      {isLoading ? <PanelLoadingOverlay lines={6} /> : null}
    </div>
  );
}

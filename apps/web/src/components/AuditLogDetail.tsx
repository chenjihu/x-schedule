import type { AuditLogEntry } from "@scheduler/shared";
import { extractChangeRows, formatAuditValue, humanizePath, isPlainObject } from "../lib/auditPresentation";
import { formatAuditResourceLabel, formatLongDateTime } from "../lib/presentation";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";

interface AuditLogDetailProps {
  entry?: AuditLogEntry;
}

function renderSnapshotBlock(title: string, value: unknown) {
  if (!isPlainObject(value)) {
    return null;
  }

  return (
    <section className="audit-section">
      <strong>{title}</strong>
      <div className="audit-kv-list">
        {Object.entries(value).map(([key, itemValue]) => (
          <div className="audit-kv-item" key={key}>
            <span>{humanizePath(key)}</span>
            <pre>{formatAuditValue(itemValue)}</pre>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AuditLogDetail({ entry }: AuditLogDetailProps) {
  if (!entry) {
    return (
      <div className="panel detail-panel">
        <EmptyState
          description="Choose an entry to inspect actor identity, changed fields, snapshots, and downstream impact."
          footnote="The detail panel consolidates field diffs, snapshots, and governance metadata."
          icon="audit"
          title="Select an audit event"
        />
      </div>
    );
  }

  const metadata = isPlainObject(entry.metadata) ? entry.metadata : undefined;
  const changeRows = metadata ? extractChangeRows(metadata) : [];
  const snapshot = metadata?.snapshot;
  const deleted = metadata?.deleted;
  const passwordChanged = metadata?.passwordChanged;
  const statusAfter = metadata?.statusAfter;

  return (
    <div className="panel detail-panel">
      <div className="panel-header">
        <div className="panel-title-with-icon">
          <span className="panel-icon-badge">
            <Icon name="audit" />
          </span>
          <div>
            <span className="eyebrow">Audit Detail</span>
            <h2>{entry.summary}</h2>
          </div>
        </div>
        <span className="status-chip status-scheduled">{entry.action}</span>
      </div>

      <div className="audit-summary-card">
        <div className="audit-summary-label">Change summary</div>
        <p>{entry.summary}</p>
      </div>

      <dl className="detail-grid audit-detail-grid">
        <div>
          <dt>Timestamp</dt>
          <dd>{formatLongDateTime(entry.createdAt)}</dd>
        </div>
        <div>
          <dt>Actor</dt>
          <dd>{entry.actorUsername ?? "System actor"}</dd>
        </div>
        <div>
          <dt>Actor ID</dt>
          <dd>{entry.actorUserId ?? "Automated workflow"}</dd>
        </div>
        <div>
          <dt>Resource</dt>
          <dd>{formatAuditResourceLabel(entry)}</dd>
        </div>
      </dl>

      <div className="audit-chip-row">
        <span className="status-chip status-running">{entry.resourceType}</span>
        {typeof statusAfter === "string" ? <span className={`status-chip status-${statusAfter}`}>{statusAfter}</span> : null}
        {typeof passwordChanged === "boolean" ? (
          <span className={`status-chip status-${passwordChanged ? "failed" : "success"}`}>
            {passwordChanged ? "Password changed" : "Password unchanged"}
          </span>
        ) : null}
      </div>

      {changeRows.length ? (
        <section className="audit-section">
          <strong>Field changes</strong>
          <div className="audit-change-list">
            {changeRows.map((row) => (
              <div className="audit-change-item" key={row.path}>
                <div className="audit-change-path">{humanizePath(row.path)}</div>
                <div className="audit-change-values">
                  <div>
                    <span className="audit-label">Before</span>
                    <pre>{formatAuditValue(row.before)}</pre>
                  </div>
                  <div>
                    <span className="audit-label">After</span>
                    <pre>{formatAuditValue(row.after)}</pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {renderSnapshotBlock("Created snapshot", snapshot)}
      {renderSnapshotBlock("Deleted snapshot", deleted)}

      {metadata && !changeRows.length && !snapshot && !deleted && passwordChanged === undefined && statusAfter === undefined ? (
        <section className="audit-section">
          <strong>Metadata payload</strong>
          <pre>{JSON.stringify(metadata, null, 2)}</pre>
        </section>
      ) : null}
    </div>
  );
}

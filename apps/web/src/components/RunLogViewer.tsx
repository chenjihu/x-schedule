import type { JobRun, JobRunLogEntry } from "@scheduler/shared";
import { EmptyState } from "./EmptyState";
import { formatLongDateTime, formatStatusLabel } from "../lib/presentation";

interface RunLogViewerProps {
  run?: JobRun;
  logs: JobRunLogEntry[];
}

export function RunLogViewer({ run, logs }: RunLogViewerProps) {
  return (
    <div className="panel">
      <span className="eyebrow">Run Logs</span>
      <h2>{run ? `${run.jobId} · ${run.id}` : "Select a run"}</h2>
      {run ? (
        <>
          <div className="run-log-summary">
            <div className="summary-detail-item">
              <span>Status</span>
              <strong>{formatStatusLabel(run.status)}</strong>
            </div>
            <div className="summary-detail-item">
              <span>Trigger</span>
              <strong>{run.trigger}</strong>
            </div>
            <div className="summary-detail-item">
              <span>Started</span>
              <strong>{formatLongDateTime(run.startedAt, "Pending")}</strong>
            </div>
            <div className="summary-detail-item">
              <span>Finished</span>
              <strong>{formatLongDateTime(run.finishedAt, "Still running")}</strong>
            </div>
          </div>
          <div className="section-title-row">
            <span className="eyebrow">Execution Output</span>
            <p className="subtle">
              {logs.length ? `${logs.length} log line(s) captured for this run.` : "Waiting for the worker to stream output."}
            </p>
          </div>
          <div className="log-list">
            {logs.length ? (
              logs.map((entry) => (
                <article key={entry.id} className="log-item">
                  <div className="run-title-row">
                    <strong>{entry.level}</strong>
                    <small>{formatLongDateTime(entry.createdAt)}</small>
                  </div>
                  <pre>{entry.message}</pre>
                </article>
              ))
            ) : (
              <EmptyState
                compact
                description="This run exists, but the executor has not produced any log output so far."
                footnote="Log lines will stream in here as the worker starts emitting output."
                icon="activity"
                title="No log lines yet"
              />
            )}
          </div>
        </>
      ) : (
        <EmptyState
          compact
          description="Choose a run from the list to inspect detailed execution logs, triggers, and execution timing."
          footnote="Selected runs show a structured summary above the raw output."
          icon="runs"
          title="Select a run"
        />
      )}
    </div>
  );
}

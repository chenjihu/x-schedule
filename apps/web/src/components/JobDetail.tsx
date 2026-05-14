import { useState } from "react";
import type { Job } from "@scheduler/shared";
import { EmptyState } from "./EmptyState";
import { formatLongDateTime, formatStatusLabel } from "../lib/presentation";

interface JobDetailProps {
  job?: Job;
  onInspectDependency?(jobId: string): void;
}

export function JobDetail({ job, onInspectDependency }: JobDetailProps) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  if (!job) {
    return (
      <div className="panel">
        <EmptyState
          description="Choose a job from the list to inspect its schedule, trigger rules, runtime contract, and payload."
          footnote="Selected jobs reveal dependency links, next run timing, and copyable execution content."
          icon="jobs"
          title="Select a job"
        />
      </div>
    );
  }

  const scheduleDescription = (() => {
    switch (job.schedule.kind) {
      case "manual":
        return "Triggered on demand by an operator or another service.";
      case "one_time":
        return `Scheduled to run once at ${job.schedule.runAt}.`;
      case "recurring":
        return `Recurring on cron ${job.schedule.cronExpression} in ${job.schedule.timezone}.`;
      case "dependency":
        return `Runs after ${job.schedule.dependencyJobIds.length} upstream job(s) succeed.`;
    }
  })();

  const definitionText =
    job.definition.kind === "shell" ? job.definition.script : JSON.stringify(job.definition, null, 2);
  const runtimeLabel =
    job.definition.kind === "shell"
      ? `Shell · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`
      : `${job.definition.method} · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`;

  async function copyDefinition() {
    try {
      await navigator.clipboard.writeText(definitionText);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 1800);
    } catch {
      setCopyState("failed");
      window.setTimeout(() => setCopyState("idle"), 1800);
    }
  }

  return (
    <div className="panel detail-panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Job Detail</span>
          <h2>{job.name}</h2>
        </div>
        <span className={`status-chip status-${job.isPaused ? "paused" : job.status}`}>
          {formatStatusLabel(job.status, job.isPaused)}
        </span>
      </div>
      <p>{job.description || "No additional description was provided for this job."}</p>
      <div className="detail-metric-grid">
        <div className="summary-detail-item">
          <span>Next Run</span>
          <strong>{formatLongDateTime(job.nextRunAt, "Not scheduled")}</strong>
        </div>
        <div className="summary-detail-item">
          <span>Last Run</span>
          <strong>{formatLongDateTime(job.lastRunAt, "No prior execution")}</strong>
        </div>
        <div className="summary-detail-item">
          <span>Runtime</span>
          <strong>{runtimeLabel}</strong>
        </div>
        <div className="summary-detail-item">
          <span>Dependencies</span>
          <strong>{job.dependencyJobIds.length ? `${job.dependencyJobIds.length} upstream job(s)` : "No upstream blockers"}</strong>
        </div>
      </div>
      <dl className="detail-grid">
        <div>
          <dt>Owner</dt>
          <dd>{job.ownerUserId}</dd>
        </div>
        <div>
          <dt>Group</dt>
          <dd>{job.groupId || "Unassigned"}</dd>
        </div>
        <div>
          <dt>Schedule Type</dt>
          <dd>{job.schedule.kind}</dd>
        </div>
        <div>
          <dt>Dependencies</dt>
          <dd>{job.dependencyJobIds.join(", ") || "None"}</dd>
        </div>
        <div>
          <dt>Next Run</dt>
          <dd>{formatLongDateTime(job.nextRunAt, "Not scheduled")}</dd>
        </div>
        <div>
          <dt>Last Run</dt>
          <dd>{formatLongDateTime(job.lastRunAt, "No prior execution")}</dd>
        </div>
      </dl>

      <div className="section-title-row">
        <span className="eyebrow">Execution Contract</span>
        <p className="subtle">How this job becomes eligible to run and what operators should expect.</p>
      </div>
      <div className="inline-note">
        <strong>Schedule behavior</strong>
        <p>{scheduleDescription}</p>
        {job.schedule.kind === "dependency" && job.schedule.dependencyJobIds.length ? (
          <div className="inline-actions">
            {job.schedule.dependencyJobIds.map((dependencyJobId) => (
              <button
                className="ghost-button"
                key={dependencyJobId}
                onClick={() => onInspectDependency?.(dependencyJobId)}
                type="button"
              >
                Review upstream: {dependencyJobId}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="section-title-row">
        <span className="eyebrow">Payload</span>
        <p className="subtle">The exact command or HTTP request definition that the worker will execute.</p>
      </div>
      <div className="code-block">
        <div className="code-block-header">
          <strong>{job.definition.kind === "shell" ? "Shell payload" : "HTTP payload"}</strong>
          <div className="button-row">
            <button className="secondary-button code-copy-button" onClick={() => void copyDefinition()} type="button">
              {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy payload"}
            </button>
          </div>
        </div>
        <pre>{definitionText}</pre>
      </div>
    </div>
  );
}

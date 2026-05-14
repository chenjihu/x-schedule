import type { CreateJobPayload, Job, JobSchedule } from "@scheduler/shared";

export interface JobFormState {
  id?: string;
  name: string;
  description: string;
  groupId: string;
  scheduleKind: JobSchedule["kind"];
  runAt: string;
  cronExpression: string;
  timezone: string;
  dependencyJobIds: string[];
  definitionKind: Job["definition"]["kind"];
  script: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  url: string;
  headersText: string;
  body: string;
  timeoutSeconds: number;
  retryCount: number;
}

interface JobEditorProps {
  draft: JobFormState;
  job?: Job;
  jobs: Job[];
  canEdit: boolean;
  isNew: boolean;
  onChange(draft: JobFormState): void;
  onCancel?(): void;
  onSave(): Promise<void>;
  onTrigger?(): Promise<void>;
  onDelete?(): Promise<void>;
  onPause?(): Promise<void>;
  onResume?(): Promise<void>;
}

export function createEmptyJobDraft(): JobFormState {
  return {
    name: "",
    description: "",
    groupId: "",
    scheduleKind: "manual",
    runAt: "",
    cronExpression: "0 * * * *",
    timezone: "Asia/Shanghai",
    dependencyJobIds: [],
    definitionKind: "shell",
    script: "echo 'hello scheduler'",
    method: "POST",
    url: "",
    headersText: "{\n  \"Content-Type\": \"application/json\"\n}",
    body: "{\n  \"message\": \"hello\"\n}",
    timeoutSeconds: 30,
    retryCount: 0
  };
}

export function jobToDraft(job: Job): JobFormState {
  return {
    id: job.id,
    name: job.name,
    description: job.description ?? "",
    groupId: job.groupId ?? "",
    scheduleKind: job.schedule.kind,
    runAt: job.schedule.kind === "one_time" ? toDateTimeLocal(job.schedule.runAt) : "",
    cronExpression: job.schedule.kind === "recurring" ? job.schedule.cronExpression : "0 * * * *",
    timezone: job.schedule.kind === "recurring" ? job.schedule.timezone : "Asia/Shanghai",
    dependencyJobIds: job.dependencyJobIds,
    definitionKind: job.definition.kind,
    script: job.definition.kind === "shell" ? job.definition.script : "",
    method: job.definition.kind === "http" ? job.definition.method : "POST",
    url: job.definition.kind === "http" ? job.definition.url : "",
    headersText:
      job.definition.kind === "http"
        ? JSON.stringify(job.definition.headers, null, 2)
        : "{\n  \"Content-Type\": \"application/json\"\n}",
    body: job.definition.kind === "http" ? job.definition.body ?? "" : "",
    timeoutSeconds: job.definition.timeoutSeconds,
    retryCount: job.definition.retryCount
  };
}

export function draftToJobPayload(draft: JobFormState): CreateJobPayload {
  const schedule = buildSchedule(draft);
  return {
    name: draft.name,
    description: draft.description || undefined,
    groupId: draft.groupId || undefined,
    schedule,
    definition:
      draft.definitionKind === "shell"
        ? {
            kind: "shell",
            script: draft.script,
            timeoutSeconds: draft.timeoutSeconds,
            retryCount: draft.retryCount
          }
        : {
            kind: "http",
            method: draft.method,
            url: draft.url,
            headers: JSON.parse(draft.headersText || "{}") as Record<string, string>,
            body: draft.body || undefined,
            timeoutSeconds: draft.timeoutSeconds,
            retryCount: draft.retryCount
          },
    dependencyJobIds: draft.scheduleKind === "dependency" ? draft.dependencyJobIds : []
  };
}

function buildSchedule(draft: JobFormState): JobSchedule {
  switch (draft.scheduleKind) {
    case "manual":
      return { kind: "manual" };
    case "one_time":
      return { kind: "one_time", runAt: new Date(draft.runAt).toISOString() };
    case "recurring":
      return {
        kind: "recurring",
        cronExpression: draft.cronExpression,
        timezone: draft.timezone
      };
    case "dependency":
      return {
        kind: "dependency",
        dependencyJobIds: draft.dependencyJobIds
      };
  }
}

function toDateTimeLocal(value: string): string {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

export function JobEditor({
  draft,
  job,
  jobs,
  canEdit,
  isNew,
  onChange,
  onCancel,
  onSave,
  onTrigger,
  onDelete,
  onPause,
  onResume
}: JobEditorProps) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Job Editor</span>
          <h2>{isNew ? "Create job" : draft.name || "Edit job"}</h2>
        </div>
        <div className="button-row">
          {onCancel ? (
            <button className="secondary-button" onClick={onCancel} type="button">
              Back to jobs
            </button>
          ) : null}
          {!isNew && job?.isPaused && onResume ? (
            <button className="secondary-button" disabled={!canEdit} onClick={() => void onResume()} type="button">
              Resume
            </button>
          ) : null}
          {!isNew && !job?.isPaused && onPause ? (
            <button className="secondary-button" disabled={!canEdit} onClick={() => void onPause()} type="button">
              Pause
            </button>
          ) : null}
          {!isNew && onTrigger ? (
            <button
              className="secondary-button"
              disabled={!canEdit || job?.isPaused}
              onClick={() => void onTrigger()}
              type="button"
            >
              Trigger now
            </button>
          ) : null}
          {!isNew && onDelete ? (
            <button className="danger-button" disabled={!canEdit} onClick={() => void onDelete()} type="button">
              Delete
            </button>
          ) : null}
          <button className="primary-button" disabled={!canEdit} onClick={() => void onSave()} type="button">
            {isNew ? "Create job" : "Save changes"}
          </button>
        </div>
      </div>

      <div className="editor-form">
        <label>
          <span>Name</span>
          <input disabled={!canEdit} value={draft.name} onChange={(event) => onChange({ ...draft, name: event.target.value })} />
        </label>
        <label>
          <span>Group</span>
          <input disabled={!canEdit} value={draft.groupId} onChange={(event) => onChange({ ...draft, groupId: event.target.value })} />
        </label>
        <label className="full-width">
          <span>Description</span>
          <textarea disabled={!canEdit} rows={3} value={draft.description} onChange={(event) => onChange({ ...draft, description: event.target.value })} />
        </label>
        <label>
          <span>Schedule type</span>
          <select
            disabled={!canEdit}
            value={draft.scheduleKind}
            onChange={(event) => onChange({ ...draft, scheduleKind: event.target.value as JobSchedule["kind"] })}
          >
            <option value="manual">Manual</option>
            <option value="one_time">One time</option>
            <option value="recurring">Recurring</option>
            <option value="dependency">Dependency</option>
          </select>
        </label>
        {draft.scheduleKind === "one_time" ? (
          <label>
            <span>Run at</span>
            <input
              disabled={!canEdit}
              type="datetime-local"
              value={draft.runAt}
              onChange={(event) => onChange({ ...draft, runAt: event.target.value })}
            />
          </label>
        ) : null}
        {draft.scheduleKind === "recurring" ? (
          <>
            <label>
              <span>Cron</span>
              <input
                disabled={!canEdit}
                value={draft.cronExpression}
                onChange={(event) => onChange({ ...draft, cronExpression: event.target.value })}
              />
            </label>
            <label>
              <span>Timezone</span>
              <input
                disabled={!canEdit}
                value={draft.timezone}
                onChange={(event) => onChange({ ...draft, timezone: event.target.value })}
              />
            </label>
          </>
        ) : null}
        {draft.scheduleKind === "dependency" ? (
          <label className="full-width">
            <span>Upstream jobs</span>
            <select
              disabled={!canEdit}
              multiple
              value={draft.dependencyJobIds}
              onChange={(event) =>
                onChange({
                  ...draft,
                  dependencyJobIds: Array.from(event.target.selectedOptions, (option) => option.value)
                })
              }
            >
              {jobs
                .filter((job) => job.id !== draft.id)
                .map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.name}
                  </option>
                ))}
            </select>
          </label>
        ) : null}
        <label>
          <span>Execution type</span>
          <select
            disabled={!canEdit}
            value={draft.definitionKind}
            onChange={(event) => onChange({ ...draft, definitionKind: event.target.value as Job["definition"]["kind"] })}
          >
            <option value="shell">Shell</option>
            <option value="http">HTTP</option>
          </select>
        </label>
        <label>
          <span>Timeout (seconds)</span>
          <input
            disabled={!canEdit}
            type="number"
            value={draft.timeoutSeconds}
            onChange={(event) => onChange({ ...draft, timeoutSeconds: Number(event.target.value) })}
          />
        </label>
        <label>
          <span>Retry count</span>
          <input
            disabled={!canEdit}
            type="number"
            value={draft.retryCount}
            onChange={(event) => onChange({ ...draft, retryCount: Number(event.target.value) })}
          />
        </label>
        {draft.definitionKind === "shell" ? (
          <label className="full-width">
            <span>Shell script</span>
            <textarea disabled={!canEdit} rows={8} value={draft.script} onChange={(event) => onChange({ ...draft, script: event.target.value })} />
          </label>
        ) : (
          <>
            <label>
              <span>Method</span>
              <select
                disabled={!canEdit}
                value={draft.method}
                onChange={(event) => onChange({ ...draft, method: event.target.value as JobFormState["method"] })}
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </label>
            <label className="full-width">
              <span>URL</span>
              <input disabled={!canEdit} value={draft.url} onChange={(event) => onChange({ ...draft, url: event.target.value })} />
            </label>
            <label className="full-width">
              <span>Headers JSON</span>
              <textarea disabled={!canEdit} rows={6} value={draft.headersText} onChange={(event) => onChange({ ...draft, headersText: event.target.value })} />
            </label>
            <label className="full-width">
              <span>Body</span>
              <textarea disabled={!canEdit} rows={6} value={draft.body} onChange={(event) => onChange({ ...draft, body: event.target.value })} />
            </label>
          </>
        )}
      </div>
    </div>
  );
}

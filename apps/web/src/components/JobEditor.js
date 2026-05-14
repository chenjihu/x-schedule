import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
export function createEmptyJobDraft() {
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
export function jobToDraft(job) {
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
        headersText: job.definition.kind === "http"
            ? JSON.stringify(job.definition.headers, null, 2)
            : "{\n  \"Content-Type\": \"application/json\"\n}",
        body: job.definition.kind === "http" ? job.definition.body ?? "" : "",
        timeoutSeconds: job.definition.timeoutSeconds,
        retryCount: job.definition.retryCount
    };
}
export function draftToJobPayload(draft) {
    const schedule = buildSchedule(draft);
    return {
        name: draft.name,
        description: draft.description || undefined,
        groupId: draft.groupId || undefined,
        schedule,
        definition: draft.definitionKind === "shell"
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
                headers: JSON.parse(draft.headersText || "{}"),
                body: draft.body || undefined,
                timeoutSeconds: draft.timeoutSeconds,
                retryCount: draft.retryCount
            },
        dependencyJobIds: draft.scheduleKind === "dependency" ? draft.dependencyJobIds : []
    };
}
function buildSchedule(draft) {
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
function toDateTimeLocal(value) {
    const date = new Date(value);
    const offset = date.getTimezoneOffset();
    const local = new Date(date.getTime() - offset * 60_000);
    return local.toISOString().slice(0, 16);
}
export function JobEditor({ draft, job, jobs, canEdit, isNew, onChange, onCancel, onSave, onTrigger, onDelete, onPause, onResume }) {
    return (_jsxs("div", { className: "panel", children: [_jsxs("div", { className: "panel-header", children: [_jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Job Editor" }), _jsx("h2", { children: isNew ? "Create job" : draft.name || "Edit job" })] }), _jsxs("div", { className: "button-row", children: [onCancel ? (_jsx("button", { className: "secondary-button", onClick: onCancel, type: "button", children: "Back to jobs" })) : null, !isNew && job?.isPaused && onResume ? (_jsx("button", { className: "secondary-button", disabled: !canEdit, onClick: () => void onResume(), type: "button", children: "Resume" })) : null, !isNew && !job?.isPaused && onPause ? (_jsx("button", { className: "secondary-button", disabled: !canEdit, onClick: () => void onPause(), type: "button", children: "Pause" })) : null, !isNew && onTrigger ? (_jsx("button", { className: "secondary-button", disabled: !canEdit || job?.isPaused, onClick: () => void onTrigger(), type: "button", children: "Trigger now" })) : null, !isNew && onDelete ? (_jsx("button", { className: "danger-button", disabled: !canEdit, onClick: () => void onDelete(), type: "button", children: "Delete" })) : null, _jsx("button", { className: "primary-button", disabled: !canEdit, onClick: () => void onSave(), type: "button", children: isNew ? "Create job" : "Save changes" })] })] }), _jsxs("div", { className: "editor-form", children: [_jsxs("label", { children: [_jsx("span", { children: "Name" }), _jsx("input", { disabled: !canEdit, value: draft.name, onChange: (event) => onChange({ ...draft, name: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Group" }), _jsx("input", { disabled: !canEdit, value: draft.groupId, onChange: (event) => onChange({ ...draft, groupId: event.target.value }) })] }), _jsxs("label", { className: "full-width", children: [_jsx("span", { children: "Description" }), _jsx("textarea", { disabled: !canEdit, rows: 3, value: draft.description, onChange: (event) => onChange({ ...draft, description: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Schedule type" }), _jsxs("select", { disabled: !canEdit, value: draft.scheduleKind, onChange: (event) => onChange({ ...draft, scheduleKind: event.target.value }), children: [_jsx("option", { value: "manual", children: "Manual" }), _jsx("option", { value: "one_time", children: "One time" }), _jsx("option", { value: "recurring", children: "Recurring" }), _jsx("option", { value: "dependency", children: "Dependency" })] })] }), draft.scheduleKind === "one_time" ? (_jsxs("label", { children: [_jsx("span", { children: "Run at" }), _jsx("input", { disabled: !canEdit, type: "datetime-local", value: draft.runAt, onChange: (event) => onChange({ ...draft, runAt: event.target.value }) })] })) : null, draft.scheduleKind === "recurring" ? (_jsxs(_Fragment, { children: [_jsxs("label", { children: [_jsx("span", { children: "Cron" }), _jsx("input", { disabled: !canEdit, value: draft.cronExpression, onChange: (event) => onChange({ ...draft, cronExpression: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Timezone" }), _jsx("input", { disabled: !canEdit, value: draft.timezone, onChange: (event) => onChange({ ...draft, timezone: event.target.value }) })] })] })) : null, draft.scheduleKind === "dependency" ? (_jsxs("label", { className: "full-width", children: [_jsx("span", { children: "Upstream jobs" }), _jsx("select", { disabled: !canEdit, multiple: true, value: draft.dependencyJobIds, onChange: (event) => onChange({
                                    ...draft,
                                    dependencyJobIds: Array.from(event.target.selectedOptions, (option) => option.value)
                                }), children: jobs
                                    .filter((job) => job.id !== draft.id)
                                    .map((job) => (_jsx("option", { value: job.id, children: job.name }, job.id))) })] })) : null, _jsxs("label", { children: [_jsx("span", { children: "Execution type" }), _jsxs("select", { disabled: !canEdit, value: draft.definitionKind, onChange: (event) => onChange({ ...draft, definitionKind: event.target.value }), children: [_jsx("option", { value: "shell", children: "Shell" }), _jsx("option", { value: "http", children: "HTTP" })] })] }), _jsxs("label", { children: [_jsx("span", { children: "Timeout (seconds)" }), _jsx("input", { disabled: !canEdit, type: "number", value: draft.timeoutSeconds, onChange: (event) => onChange({ ...draft, timeoutSeconds: Number(event.target.value) }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Retry count" }), _jsx("input", { disabled: !canEdit, type: "number", value: draft.retryCount, onChange: (event) => onChange({ ...draft, retryCount: Number(event.target.value) }) })] }), draft.definitionKind === "shell" ? (_jsxs("label", { className: "full-width", children: [_jsx("span", { children: "Shell script" }), _jsx("textarea", { disabled: !canEdit, rows: 8, value: draft.script, onChange: (event) => onChange({ ...draft, script: event.target.value }) })] })) : (_jsxs(_Fragment, { children: [_jsxs("label", { children: [_jsx("span", { children: "Method" }), _jsxs("select", { disabled: !canEdit, value: draft.method, onChange: (event) => onChange({ ...draft, method: event.target.value }), children: [_jsx("option", { value: "GET", children: "GET" }), _jsx("option", { value: "POST", children: "POST" }), _jsx("option", { value: "PUT", children: "PUT" }), _jsx("option", { value: "DELETE", children: "DELETE" })] })] }), _jsxs("label", { className: "full-width", children: [_jsx("span", { children: "URL" }), _jsx("input", { disabled: !canEdit, value: draft.url, onChange: (event) => onChange({ ...draft, url: event.target.value }) })] }), _jsxs("label", { className: "full-width", children: [_jsx("span", { children: "Headers JSON" }), _jsx("textarea", { disabled: !canEdit, rows: 6, value: draft.headersText, onChange: (event) => onChange({ ...draft, headersText: event.target.value }) })] }), _jsxs("label", { className: "full-width", children: [_jsx("span", { children: "Body" }), _jsx("textarea", { disabled: !canEdit, rows: 6, value: draft.body, onChange: (event) => onChange({ ...draft, body: event.target.value }) })] })] }))] })] }));
}

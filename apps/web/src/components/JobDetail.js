import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { EmptyState } from "./EmptyState";
import { formatLongDateTime, formatStatusLabel } from "../lib/presentation";
export function JobDetail({ job, onInspectDependency }) {
    const [copyState, setCopyState] = useState("idle");
    if (!job) {
        return (_jsx("div", { className: "panel", children: _jsx(EmptyState, { description: "Choose a job from the list to inspect its schedule, trigger rules, runtime contract, and payload.", footnote: "Selected jobs reveal dependency links, next run timing, and copyable execution content.", icon: "jobs", title: "Select a job" }) }));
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
    const definitionText = job.definition.kind === "shell" ? job.definition.script : JSON.stringify(job.definition, null, 2);
    const runtimeLabel = job.definition.kind === "shell"
        ? `Shell · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`
        : `${job.definition.method} · ${job.definition.timeoutSeconds}s timeout · ${job.definition.retryCount} retries`;
    async function copyDefinition() {
        try {
            await navigator.clipboard.writeText(definitionText);
            setCopyState("copied");
            window.setTimeout(() => setCopyState("idle"), 1800);
        }
        catch {
            setCopyState("failed");
            window.setTimeout(() => setCopyState("idle"), 1800);
        }
    }
    return (_jsxs("div", { className: "panel detail-panel", children: [_jsxs("div", { className: "panel-header", children: [_jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Job Detail" }), _jsx("h2", { children: job.name })] }), _jsx("span", { className: `status-chip status-${job.isPaused ? "paused" : job.status}`, children: formatStatusLabel(job.status, job.isPaused) })] }), _jsx("p", { children: job.description || "No additional description was provided for this job." }), _jsxs("div", { className: "detail-metric-grid", children: [_jsxs("div", { className: "summary-detail-item", children: [_jsx("span", { children: "Next Run" }), _jsx("strong", { children: formatLongDateTime(job.nextRunAt, "Not scheduled") })] }), _jsxs("div", { className: "summary-detail-item", children: [_jsx("span", { children: "Last Run" }), _jsx("strong", { children: formatLongDateTime(job.lastRunAt, "No prior execution") })] }), _jsxs("div", { className: "summary-detail-item", children: [_jsx("span", { children: "Runtime" }), _jsx("strong", { children: runtimeLabel })] }), _jsxs("div", { className: "summary-detail-item", children: [_jsx("span", { children: "Dependencies" }), _jsx("strong", { children: job.dependencyJobIds.length ? `${job.dependencyJobIds.length} upstream job(s)` : "No upstream blockers" })] })] }), _jsxs("dl", { className: "detail-grid", children: [_jsxs("div", { children: [_jsx("dt", { children: "Owner" }), _jsx("dd", { children: job.ownerUserId })] }), _jsxs("div", { children: [_jsx("dt", { children: "Group" }), _jsx("dd", { children: job.groupId || "Unassigned" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Schedule Type" }), _jsx("dd", { children: job.schedule.kind })] }), _jsxs("div", { children: [_jsx("dt", { children: "Dependencies" }), _jsx("dd", { children: job.dependencyJobIds.join(", ") || "None" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Next Run" }), _jsx("dd", { children: formatLongDateTime(job.nextRunAt, "Not scheduled") })] }), _jsxs("div", { children: [_jsx("dt", { children: "Last Run" }), _jsx("dd", { children: formatLongDateTime(job.lastRunAt, "No prior execution") })] })] }), _jsxs("div", { className: "section-title-row", children: [_jsx("span", { className: "eyebrow", children: "Execution Contract" }), _jsx("p", { className: "subtle", children: "How this job becomes eligible to run and what operators should expect." })] }), _jsxs("div", { className: "inline-note", children: [_jsx("strong", { children: "Schedule behavior" }), _jsx("p", { children: scheduleDescription }), job.schedule.kind === "dependency" && job.schedule.dependencyJobIds.length ? (_jsx("div", { className: "inline-actions", children: job.schedule.dependencyJobIds.map((dependencyJobId) => (_jsxs("button", { className: "ghost-button", onClick: () => onInspectDependency?.(dependencyJobId), type: "button", children: ["Review upstream: ", dependencyJobId] }, dependencyJobId))) })) : null] }), _jsxs("div", { className: "section-title-row", children: [_jsx("span", { className: "eyebrow", children: "Payload" }), _jsx("p", { className: "subtle", children: "The exact command or HTTP request definition that the worker will execute." })] }), _jsxs("div", { className: "code-block", children: [_jsxs("div", { className: "code-block-header", children: [_jsx("strong", { children: job.definition.kind === "shell" ? "Shell payload" : "HTTP payload" }), _jsx("div", { className: "button-row", children: _jsx("button", { className: "secondary-button code-copy-button", onClick: () => void copyDefinition(), type: "button", children: copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy payload" }) })] }), _jsx("pre", { children: definitionText })] })] }));
}

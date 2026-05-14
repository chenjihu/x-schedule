import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { EmptyState } from "./EmptyState";
import { formatShortDateTime, formatStatusLabel } from "../lib/presentation";
import { PaginationBar } from "./PaginationBar";
function scheduleLabel(job) {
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
function statusReason(job) {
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
export function JobTable({ jobs, search, status, paused, total, page, pageSize, selectedJobId, onSearchChange, onStatusChange, onPausedChange, onPageChange, onSelect, onCreate, onResetFilters }) {
    const activeFilters = [
        search.trim() ? `Search: ${search.trim()}` : null,
        status !== "all" ? `Status: ${status}` : null,
        paused !== "all" ? `Activity: ${paused}` : null
    ].filter(Boolean);
    return (_jsxs("div", { className: "panel", children: [_jsxs("div", { className: "panel-header", children: [_jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Jobs" }), _jsx("h2", { children: "Execution Inventory" })] }), _jsx("button", { className: "secondary-button", onClick: onCreate, type: "button", children: "New job" })] }), _jsxs("div", { className: "toolbar-grid", children: [_jsx("input", { placeholder: "Search jobs...", value: search, onChange: (event) => onSearchChange(event.target.value) }), _jsxs("select", { value: status, onChange: (event) => onStatusChange(event.target.value), children: [_jsx("option", { value: "all", children: "All statuses" }), _jsx("option", { value: "scheduled", children: "Scheduled" }), _jsx("option", { value: "running", children: "Running" }), _jsx("option", { value: "success", children: "Success" }), _jsx("option", { value: "failed", children: "Failed" }), _jsx("option", { value: "blocked", children: "Blocked" }), _jsx("option", { value: "paused", children: "Paused" }), _jsx("option", { value: "cancelled", children: "Cancelled" })] }), _jsxs("select", { value: paused, onChange: (event) => onPausedChange(event.target.value), children: [_jsx("option", { value: "all", children: "All activity" }), _jsx("option", { value: "active", children: "Active only" }), _jsx("option", { value: "paused", children: "Paused only" })] })] }), _jsxs("div", { className: "toolbar-meta", children: [_jsxs("div", { className: "toolbar-status-line", children: [_jsx("strong", { children: total }), _jsx("span", { children: "jobs in the current query" })] }), _jsx("div", { className: "toolbar-chip-row", children: activeFilters.length ? (activeFilters.map((filter) => (_jsx("span", { className: "filter-chip", children: filter }, filter)))) : (_jsx("span", { className: "toolbar-empty-copy", children: "No filters applied" })) }), _jsx("button", { className: "ghost-button toolbar-reset-button", onClick: onResetFilters, type: "button", children: "Reset" })] }), _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Group" }), _jsx("th", { children: "Schedule" }), _jsx("th", { children: "Definition" }), _jsx("th", { children: "Status" })] }) }), _jsx("tbody", { children: jobs.length ? (jobs.map((job) => (_jsxs("tr", { className: selectedJobId === job.id ? "selected" : undefined, onClick: () => onSelect(job.id), onKeyDown: (event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    onSelect(job.id);
                                }
                            }, tabIndex: 0, children: [_jsxs("td", { children: [_jsx("strong", { children: job.name }), _jsx("div", { className: "subtle", children: job.description }), _jsxs("div", { className: "table-meta-line", children: [_jsx("span", { children: job.groupId ?? "Ungrouped" }), _jsx("span", { children: job.definition.kind === "shell" ? "Shell" : job.definition.method })] })] }), _jsx("td", { children: job.groupId ?? "-" }), _jsxs("td", { children: [_jsx("strong", { children: scheduleLabel(job) }), _jsx("div", { className: "subtle table-secondary-text", children: job.schedule.kind === "dependency"
                                                ? `${job.dependencyJobIds.length} dependency link(s)`
                                                : `Next run ${formatShortDateTime(job.nextRunAt)}` })] }), _jsxs("td", { children: [_jsx("strong", { children: job.definition.kind === "shell" ? "Shell payload" : `${job.definition.method} call` }), _jsxs("div", { className: "subtle table-secondary-text", children: ["Timeout ", job.definition.timeoutSeconds, "s \u00B7 Retries ", job.definition.retryCount] })] }), _jsxs("td", { children: [_jsx("span", { className: `status-chip status-${job.isPaused ? "paused" : job.status}`, children: formatStatusLabel(job.status, job.isPaused) }), _jsx("div", { className: "status-explainer", children: statusReason(job) })] })] }, job.id)))) : (_jsx("tr", { children: _jsx("td", { colSpan: 5, children: _jsx("div", { className: "table-empty-state", children: _jsx(EmptyState, { actions: _jsxs("div", { className: "button-row", children: [_jsx("button", { className: "secondary-button", onClick: onResetFilters, type: "button", children: "Clear filters" }), _jsx("button", { className: "primary-button", onClick: onCreate, type: "button", children: "Create job" })] }), compact: true, description: "Try clearing the current filters or create a new job to start building your schedule inventory.", footnote: "Shell, HTTP, cron, and dependency-driven jobs all appear here.", icon: "jobs", title: "No jobs match the current filters" }) }) }) })) })] }), _jsx(PaginationBar, { page: page, pageSize: pageSize, total: total, onPageChange: onPageChange })] }));
}

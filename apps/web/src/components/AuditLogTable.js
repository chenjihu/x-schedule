import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { EmptyState } from "./EmptyState";
import { extractChangeRows, isPlainObject } from "../lib/auditPresentation";
import { formatAuditResourceLabel, formatLongDateTime } from "../lib/presentation";
import { Icon } from "./Icon";
import { PanelLoadingOverlay } from "./LoadingSkeleton";
import { PaginationBar } from "./PaginationBar";
function describeMetadata(entry) {
    if (!entry.metadata || !isPlainObject(entry.metadata)) {
        return "Summary only";
    }
    const notes = [];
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
export function AuditLogTable({ logs, search, resourceType, page, pageSize, total, selectedAuditLogId, isLoading = false, onSearchChange, onResourceTypeChange, onPageChange, onSelect, onResetFilters }) {
    const activeFilters = [
        search.trim() ? `Search: ${search.trim()}` : null,
        resourceType ? `Resource: ${resourceType}` : null
    ].filter(Boolean);
    return (_jsxs("div", { className: `panel ${isLoading ? "is-loading" : ""}`, children: [_jsx("div", { className: "panel-header", children: _jsxs("div", { className: "panel-title-with-icon", children: [_jsx("span", { className: "panel-icon-badge", children: _jsx(Icon, { name: "audit" }) }), _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Audit Logs" }), _jsx("h2", { children: "Administrative History" })] })] }) }), _jsxs("div", { className: "toolbar-grid", children: [_jsx("input", { placeholder: "Search actor, action, summary...", value: search, onChange: (event) => onSearchChange(event.target.value) }), _jsxs("select", { value: resourceType, onChange: (event) => onResourceTypeChange(event.target.value), children: [_jsx("option", { value: "", children: "All resources" }), _jsx("option", { value: "job", children: "Job" }), _jsx("option", { value: "user", children: "User" }), _jsx("option", { value: "run", children: "Run" }), _jsx("option", { value: "auth", children: "Auth" }), _jsx("option", { value: "scheduler", children: "Scheduler" })] })] }), _jsxs("div", { className: "toolbar-meta", children: [_jsxs("div", { className: "toolbar-status-line", children: [_jsx("strong", { children: total }), _jsx("span", { children: "audit events in the current query" })] }), _jsx("div", { className: "toolbar-chip-row", children: activeFilters.length ? (activeFilters.map((filter) => (_jsx("span", { className: "filter-chip", children: filter }, filter)))) : (_jsx("span", { className: "toolbar-empty-copy", children: "No filters applied" })) }), _jsx("button", { className: "ghost-button toolbar-reset-button", onClick: onResetFilters, type: "button", children: "Reset" })] }), _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Time" }), _jsx("th", { children: "Actor" }), _jsx("th", { children: "Action" }), _jsx("th", { children: "Resource" }), _jsx("th", { children: "Summary" })] }) }), _jsxs("tbody", { children: [logs.map((entry) => (_jsxs("tr", { className: selectedAuditLogId === entry.id ? "selected" : undefined, onClick: () => onSelect(entry.id), onKeyDown: (event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                        event.preventDefault();
                                        onSelect(entry.id);
                                    }
                                }, tabIndex: 0, children: [_jsx("td", { children: formatLongDateTime(entry.createdAt) }), _jsxs("td", { children: [_jsx("strong", { children: entry.actorUsername ?? "system" }), _jsx("div", { className: "subtle table-secondary-text", children: entry.actorUserId ?? "Automated actor" })] }), _jsxs("td", { children: [_jsx("strong", { children: entry.action }), _jsx("div", { className: "subtle table-secondary-text", children: entry.resourceType })] }), _jsx("td", { children: _jsx("strong", { children: formatAuditResourceLabel(entry) }) }), _jsxs("td", { children: [_jsx("div", { children: entry.summary }), _jsx("div", { className: "subtle table-secondary-text", children: describeMetadata(entry) })] })] }, entry.id))), !logs.length ? (_jsx("tr", { children: _jsx("td", { colSpan: 5, children: _jsx("div", { className: "table-empty-state", children: _jsx(EmptyState, { actions: _jsx("div", { className: "button-row", children: _jsx("button", { className: "secondary-button", onClick: onResetFilters, type: "button", children: "Clear filters" }) }), compact: true, description: "Try broadening the search or wait for new administrative activity to be recorded.", footnote: "Audit events appear for job mutations, user administration, and selected run actions.", icon: "audit", title: "No audit entries match this filter" }) }) }) })) : null] })] }), _jsx(PaginationBar, { page: page, pageSize: pageSize, total: total, onPageChange: onPageChange }), isLoading ? _jsx(PanelLoadingOverlay, { lines: 6 }) : null] }));
}

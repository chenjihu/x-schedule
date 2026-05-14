import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { extractChangeRows, formatAuditValue, humanizePath, isPlainObject } from "../lib/auditPresentation";
import { formatAuditResourceLabel, formatLongDateTime } from "../lib/presentation";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
function renderSnapshotBlock(title, value) {
    if (!isPlainObject(value)) {
        return null;
    }
    return (_jsxs("section", { className: "audit-section", children: [_jsx("strong", { children: title }), _jsx("div", { className: "audit-kv-list", children: Object.entries(value).map(([key, itemValue]) => (_jsxs("div", { className: "audit-kv-item", children: [_jsx("span", { children: humanizePath(key) }), _jsx("pre", { children: formatAuditValue(itemValue) })] }, key))) })] }));
}
export function AuditLogDetail({ entry }) {
    if (!entry) {
        return (_jsx("div", { className: "panel detail-panel", children: _jsx(EmptyState, { description: "Choose an entry to inspect actor identity, changed fields, snapshots, and downstream impact.", footnote: "The detail panel consolidates field diffs, snapshots, and governance metadata.", icon: "audit", title: "Select an audit event" }) }));
    }
    const metadata = isPlainObject(entry.metadata) ? entry.metadata : undefined;
    const changeRows = metadata ? extractChangeRows(metadata) : [];
    const snapshot = metadata?.snapshot;
    const deleted = metadata?.deleted;
    const passwordChanged = metadata?.passwordChanged;
    const statusAfter = metadata?.statusAfter;
    return (_jsxs("div", { className: "panel detail-panel", children: [_jsxs("div", { className: "panel-header", children: [_jsxs("div", { className: "panel-title-with-icon", children: [_jsx("span", { className: "panel-icon-badge", children: _jsx(Icon, { name: "audit" }) }), _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "Audit Detail" }), _jsx("h2", { children: entry.summary })] })] }), _jsx("span", { className: "status-chip status-scheduled", children: entry.action })] }), _jsxs("div", { className: "audit-summary-card", children: [_jsx("div", { className: "audit-summary-label", children: "Change summary" }), _jsx("p", { children: entry.summary })] }), _jsxs("dl", { className: "detail-grid audit-detail-grid", children: [_jsxs("div", { children: [_jsx("dt", { children: "Timestamp" }), _jsx("dd", { children: formatLongDateTime(entry.createdAt) })] }), _jsxs("div", { children: [_jsx("dt", { children: "Actor" }), _jsx("dd", { children: entry.actorUsername ?? "System actor" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Actor ID" }), _jsx("dd", { children: entry.actorUserId ?? "Automated workflow" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Resource" }), _jsx("dd", { children: formatAuditResourceLabel(entry) })] })] }), _jsxs("div", { className: "audit-chip-row", children: [_jsx("span", { className: "status-chip status-running", children: entry.resourceType }), typeof statusAfter === "string" ? _jsx("span", { className: `status-chip status-${statusAfter}`, children: statusAfter }) : null, typeof passwordChanged === "boolean" ? (_jsx("span", { className: `status-chip status-${passwordChanged ? "failed" : "success"}`, children: passwordChanged ? "Password changed" : "Password unchanged" })) : null] }), changeRows.length ? (_jsxs("section", { className: "audit-section", children: [_jsx("strong", { children: "Field changes" }), _jsx("div", { className: "audit-change-list", children: changeRows.map((row) => (_jsxs("div", { className: "audit-change-item", children: [_jsx("div", { className: "audit-change-path", children: humanizePath(row.path) }), _jsxs("div", { className: "audit-change-values", children: [_jsxs("div", { children: [_jsx("span", { className: "audit-label", children: "Before" }), _jsx("pre", { children: formatAuditValue(row.before) })] }), _jsxs("div", { children: [_jsx("span", { className: "audit-label", children: "After" }), _jsx("pre", { children: formatAuditValue(row.after) })] })] })] }, row.path))) })] })) : null, renderSnapshotBlock("Created snapshot", snapshot), renderSnapshotBlock("Deleted snapshot", deleted), metadata && !changeRows.length && !snapshot && !deleted && passwordChanged === undefined && statusAfter === undefined ? (_jsxs("section", { className: "audit-section", children: [_jsx("strong", { children: "Metadata payload" }), _jsx("pre", { children: JSON.stringify(metadata, null, 2) })] })) : null] }));
}

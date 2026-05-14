import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "./Icon";
import { PanelLoadingOverlay } from "./LoadingSkeleton";
export function StatCard({ label, value, hint, icon, isLoading = false, tone = "default" }) {
    return (_jsxs("div", { className: `panel stat-card stat-card-${tone} ${isLoading ? "is-loading" : ""}`, children: [_jsxs("div", { className: "stat-card-header", children: [_jsx("span", { className: "eyebrow", children: label }), icon ? (_jsx("span", { className: "stat-card-icon", "aria-hidden": "true", children: _jsx(Icon, { name: icon }) })) : null] }), _jsx("strong", { children: value }), _jsx("p", { children: hint }), isLoading ? _jsx(PanelLoadingOverlay, { lines: 2 }) : null] }));
}

import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Icon } from "./Icon";
export function EmptyState({ icon, title, description, actions, footnote, compact = false }) {
    return (_jsxs("div", { className: `empty-state empty-state-rich ${compact ? "empty-state-compact" : ""}`, children: [_jsx("div", { className: "empty-state-icon", "aria-hidden": "true", children: _jsx(Icon, { name: icon }) }), _jsxs("div", { className: "empty-state-copy", children: [_jsx("strong", { children: title }), _jsx("p", { className: "subtle", children: description }), actions ? _jsx("div", { className: "empty-state-actions", children: actions }) : null, footnote ? _jsx("div", { className: "empty-state-footnote", children: footnote }) : null] })] }));
}

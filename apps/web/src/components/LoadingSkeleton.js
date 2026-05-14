import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function PanelLoadingOverlay({ lines = 4 }) {
    return (_jsxs("div", { className: "panel-loading-overlay", "aria-hidden": "true", children: [_jsx("div", { className: "skeleton-line skeleton-line-title" }), Array.from({ length: lines }).map((_, index) => (_jsx("div", { className: `skeleton-line ${index % 3 === 0 ? "skeleton-line-short" : index % 3 === 1 ? "skeleton-line-medium" : ""}` }, index)))] }));
}

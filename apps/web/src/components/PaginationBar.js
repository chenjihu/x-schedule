import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
export function PaginationBar({ page, pageSize, total, onPageChange }) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const end = Math.min(total, page * pageSize);
    return (_jsxs("div", { className: "pagination-row", children: [_jsxs("small", { children: ["Showing ", start, "-", end, " of ", total, " \u00B7 Page ", page, " / ", totalPages] }), _jsxs("div", { className: "button-row", children: [_jsx("button", { className: "secondary-button", disabled: page <= 1, onClick: () => onPageChange(page - 1), type: "button", children: "Previous" }), _jsx("button", { className: "secondary-button", disabled: page >= totalPages, onClick: () => onPageChange(page + 1), type: "button", children: "Next" })] })] }));
}

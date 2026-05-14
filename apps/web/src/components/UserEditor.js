import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function createEmptyUserDraft() {
    return {
        username: "",
        displayName: "",
        email: "",
        password: "",
        isActive: true,
        permissions: {
            canCreateJob: false,
            canDeleteJob: false,
            editScope: "selected",
            viewScope: "selected",
            editableJobIds: [],
            visibleJobIds: []
        }
    };
}
export function userToDraft(user) {
    return {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        password: "",
        isActive: user.isActive,
        permissions: user.permissions
    };
}
export function draftToUserPayload(draft) {
    return {
        username: draft.username,
        displayName: draft.displayName,
        email: draft.email,
        password: draft.password,
        isActive: draft.isActive,
        permissions: draft.permissions
    };
}
export function UserEditor({ draft, jobs, canManageUsers, isNew, onChange, onSave }) {
    return (_jsxs("div", { className: "panel", children: [_jsxs("div", { className: "panel-header", children: [_jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "User Editor" }), _jsx("h2", { children: isNew ? "Create user" : draft.displayName || draft.username || "Edit user" })] }), _jsx("button", { className: "primary-button", disabled: !canManageUsers, onClick: () => void onSave(), type: "button", children: isNew ? "Create user" : "Save user" })] }), _jsxs("div", { className: "editor-form", children: [_jsxs("label", { children: [_jsx("span", { children: "Username" }), _jsx("input", { disabled: !canManageUsers, value: draft.username, onChange: (event) => onChange({ ...draft, username: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Display name" }), _jsx("input", { disabled: !canManageUsers, value: draft.displayName, onChange: (event) => onChange({ ...draft, displayName: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Email" }), _jsx("input", { disabled: !canManageUsers, value: draft.email, onChange: (event) => onChange({ ...draft, email: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: isNew ? "Password" : "Reset password" }), _jsx("input", { disabled: !canManageUsers, type: "password", value: draft.password, onChange: (event) => onChange({ ...draft, password: event.target.value }) })] }), _jsxs("label", { className: "checkbox-row", children: [_jsx("input", { disabled: !canManageUsers, checked: draft.isActive, type: "checkbox", onChange: (event) => onChange({ ...draft, isActive: event.target.checked }) }), _jsx("span", { children: "Active user" })] }), _jsxs("label", { className: "checkbox-row", children: [_jsx("input", { disabled: !canManageUsers, checked: draft.permissions.canCreateJob, type: "checkbox", onChange: (event) => onChange({
                                    ...draft,
                                    permissions: { ...draft.permissions, canCreateJob: event.target.checked }
                                }) }), _jsx("span", { children: "Can create jobs" })] }), _jsxs("label", { className: "checkbox-row", children: [_jsx("input", { disabled: !canManageUsers, checked: draft.permissions.canDeleteJob, type: "checkbox", onChange: (event) => onChange({
                                    ...draft,
                                    permissions: { ...draft.permissions, canDeleteJob: event.target.checked }
                                }) }), _jsx("span", { children: "Can delete jobs" })] }), _jsxs("label", { children: [_jsx("span", { children: "View scope" }), _jsxs("select", { disabled: !canManageUsers, value: draft.permissions.viewScope, onChange: (event) => onChange({
                                    ...draft,
                                    permissions: {
                                        ...draft.permissions,
                                        viewScope: event.target.value
                                    }
                                }), children: [_jsx("option", { value: "all", children: "All jobs" }), _jsx("option", { value: "selected", children: "Selected jobs" })] })] }), _jsxs("label", { children: [_jsx("span", { children: "Edit scope" }), _jsxs("select", { disabled: !canManageUsers, value: draft.permissions.editScope, onChange: (event) => onChange({
                                    ...draft,
                                    permissions: {
                                        ...draft.permissions,
                                        editScope: event.target.value
                                    }
                                }), children: [_jsx("option", { value: "all", children: "All jobs" }), _jsx("option", { value: "selected", children: "Selected jobs" })] })] }), _jsxs("label", { className: "full-width", children: [_jsx("span", { children: "Visible jobs" }), _jsx("select", { disabled: !canManageUsers || draft.permissions.viewScope !== "selected", multiple: true, value: draft.permissions.visibleJobIds, onChange: (event) => onChange({
                                    ...draft,
                                    permissions: {
                                        ...draft.permissions,
                                        visibleJobIds: Array.from(event.target.selectedOptions, (option) => option.value)
                                    }
                                }), children: jobs.map((job) => (_jsx("option", { value: job.id, children: job.name }, job.id))) })] }), _jsxs("label", { className: "full-width", children: [_jsx("span", { children: "Editable jobs" }), _jsx("select", { disabled: !canManageUsers || draft.permissions.editScope !== "selected", multiple: true, value: draft.permissions.editableJobIds, onChange: (event) => onChange({
                                    ...draft,
                                    permissions: {
                                        ...draft.permissions,
                                        editableJobIds: Array.from(event.target.selectedOptions, (option) => option.value)
                                    }
                                }), children: jobs.map((job) => (_jsx("option", { value: job.id, children: job.name }, job.id))) })] })] })] }));
}

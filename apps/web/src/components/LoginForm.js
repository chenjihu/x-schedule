import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
export function LoginForm({ onSubmit, error }) {
    const [username, setUsername] = useState("admin");
    const [password, setPassword] = useState("admin123");
    const [submitting, setSubmitting] = useState(false);
    return (_jsx("div", { className: "login-shell", children: _jsxs("div", { className: "login-card", children: [_jsxs("div", { className: "login-brand", children: [_jsx("div", { className: "logo-surface logo-surface-login", children: _jsx("img", { alt: "X-Schedule", className: "login-logo", src: "/x-schedule-logo.png" }) }), _jsxs("div", { children: [_jsx("span", { className: "eyebrow", children: "X-Schedule" }), _jsx("h1", { children: "Run your scheduling platform like a commercial operations product." }), _jsx("p", { className: "subtle", children: "Secure job orchestration for shell workflows, HTTP tasks, dependency chains, and governed operator access." })] })] }), _jsxs("div", { className: "login-seed-panel", children: [_jsx("strong", { children: "Development accounts" }), _jsxs("div", { className: "seed-grid", children: [_jsx("span", { children: "admin / admin123" }), _jsx("span", { children: "ops / ops123" }), _jsx("span", { children: "auditor / audit123" })] })] }), _jsxs("form", { className: "editor-form", onSubmit: async (event) => {
                        event.preventDefault();
                        setSubmitting(true);
                        try {
                            await onSubmit(username, password);
                        }
                        finally {
                            setSubmitting(false);
                        }
                    }, children: [_jsxs("label", { children: [_jsx("span", { children: "Username" }), _jsx("input", { autoComplete: "username", placeholder: "Enter your operator account", value: username, onChange: (event) => setUsername(event.target.value) })] }), _jsxs("label", { children: [_jsx("span", { children: "Password" }), _jsx("input", { autoComplete: "current-password", placeholder: "Enter your password", type: "password", value: password, onChange: (event) => setPassword(event.target.value) })] }), error ? _jsx("p", { className: "error-text", children: error }) : null, _jsx("button", { className: "primary-button", disabled: submitting, type: "submit", children: submitting ? "Signing in..." : "Sign in" })] })] }) }));
}

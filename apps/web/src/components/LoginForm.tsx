import { useState } from "react";

interface LoginFormProps {
  onSubmit(username: string, password: string): Promise<void>;
  error?: string;
}

export function LoginForm({ onSubmit, error }: LoginFormProps) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [submitting, setSubmitting] = useState(false);

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <div className="logo-surface logo-surface-login">
            <img alt="X-Schedule" className="login-logo" src="/x-schedule-logo.png" />
          </div>
          <div>
            <span className="eyebrow">X-Schedule</span>
            <h1>Run your scheduling platform like a commercial operations product.</h1>
            <p className="subtle">
              Secure job orchestration for shell workflows, HTTP tasks, dependency chains, and governed operator access.
            </p>
          </div>
        </div>
        <div className="login-seed-panel">
          <strong>Development accounts</strong>
          <div className="seed-grid">
            <span>admin / admin123</span>
            <span>ops / ops123</span>
            <span>auditor / audit123</span>
          </div>
        </div>
        <form
          className="editor-form"
          onSubmit={async (event) => {
            event.preventDefault();
            setSubmitting(true);
            try {
              await onSubmit(username, password);
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <label>
            <span>Username</span>
            <input
              autoComplete="username"
              placeholder="Enter your operator account"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </label>
          <label>
            <span>Password</span>
            <input
              autoComplete="current-password"
              placeholder="Enter your password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error ? <p className="error-text">{error}</p> : null}
          <button className="primary-button" disabled={submitting} type="submit">
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

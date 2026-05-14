import type { CreateUserPayload, Job, User, UserPermissionSet } from "@scheduler/shared";

export interface UserFormState {
  id?: string;
  username: string;
  displayName: string;
  email: string;
  password: string;
  isActive: boolean;
  permissions: UserPermissionSet;
}

interface UserEditorProps {
  draft: UserFormState;
  jobs: Job[];
  canManageUsers: boolean;
  isNew: boolean;
  onChange(draft: UserFormState): void;
  onSave(): Promise<void>;
}

export function createEmptyUserDraft(): UserFormState {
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

export function userToDraft(user: User): UserFormState {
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

export function draftToUserPayload(draft: UserFormState): CreateUserPayload {
  return {
    username: draft.username,
    displayName: draft.displayName,
    email: draft.email,
    password: draft.password,
    isActive: draft.isActive,
    permissions: draft.permissions
  };
}

export function UserEditor({ draft, jobs, canManageUsers, isNew, onChange, onSave }: UserEditorProps) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">User Editor</span>
          <h2>{isNew ? "Create user" : draft.displayName || draft.username || "Edit user"}</h2>
        </div>
        <button className="primary-button" disabled={!canManageUsers} onClick={() => void onSave()} type="button">
          {isNew ? "Create user" : "Save user"}
        </button>
      </div>

      <div className="editor-form">
        <label>
          <span>Username</span>
          <input disabled={!canManageUsers} value={draft.username} onChange={(event) => onChange({ ...draft, username: event.target.value })} />
        </label>
        <label>
          <span>Display name</span>
          <input disabled={!canManageUsers} value={draft.displayName} onChange={(event) => onChange({ ...draft, displayName: event.target.value })} />
        </label>
        <label>
          <span>Email</span>
          <input disabled={!canManageUsers} value={draft.email} onChange={(event) => onChange({ ...draft, email: event.target.value })} />
        </label>
        <label>
          <span>{isNew ? "Password" : "Reset password"}</span>
          <input
            disabled={!canManageUsers}
            type="password"
            value={draft.password}
            onChange={(event) => onChange({ ...draft, password: event.target.value })}
          />
        </label>
        <label className="checkbox-row">
          <input
            disabled={!canManageUsers}
            checked={draft.isActive}
            type="checkbox"
            onChange={(event) => onChange({ ...draft, isActive: event.target.checked })}
          />
          <span>Active user</span>
        </label>
        <label className="checkbox-row">
          <input
            disabled={!canManageUsers}
            checked={draft.permissions.canCreateJob}
            type="checkbox"
            onChange={(event) =>
              onChange({
                ...draft,
                permissions: { ...draft.permissions, canCreateJob: event.target.checked }
              })
            }
          />
          <span>Can create jobs</span>
        </label>
        <label className="checkbox-row">
          <input
            disabled={!canManageUsers}
            checked={draft.permissions.canDeleteJob}
            type="checkbox"
            onChange={(event) =>
              onChange({
                ...draft,
                permissions: { ...draft.permissions, canDeleteJob: event.target.checked }
              })
            }
          />
          <span>Can delete jobs</span>
        </label>
        <label>
          <span>View scope</span>
          <select
            disabled={!canManageUsers}
            value={draft.permissions.viewScope}
            onChange={(event) =>
              onChange({
                ...draft,
                permissions: {
                  ...draft.permissions,
                  viewScope: event.target.value as UserPermissionSet["viewScope"]
                }
              })
            }
          >
            <option value="all">All jobs</option>
            <option value="selected">Selected jobs</option>
          </select>
        </label>
        <label>
          <span>Edit scope</span>
          <select
            disabled={!canManageUsers}
            value={draft.permissions.editScope}
            onChange={(event) =>
              onChange({
                ...draft,
                permissions: {
                  ...draft.permissions,
                  editScope: event.target.value as UserPermissionSet["editScope"]
                }
              })
            }
          >
            <option value="all">All jobs</option>
            <option value="selected">Selected jobs</option>
          </select>
        </label>
        <label className="full-width">
          <span>Visible jobs</span>
          <select
            disabled={!canManageUsers || draft.permissions.viewScope !== "selected"}
            multiple
            value={draft.permissions.visibleJobIds}
            onChange={(event) =>
              onChange({
                ...draft,
                permissions: {
                  ...draft.permissions,
                  visibleJobIds: Array.from(event.target.selectedOptions, (option) => option.value)
                }
              })
            }
          >
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.name}
              </option>
            ))}
          </select>
        </label>
        <label className="full-width">
          <span>Editable jobs</span>
          <select
            disabled={!canManageUsers || draft.permissions.editScope !== "selected"}
            multiple
            value={draft.permissions.editableJobIds}
            onChange={(event) =>
              onChange({
                ...draft,
                permissions: {
                  ...draft.permissions,
                  editableJobIds: Array.from(event.target.selectedOptions, (option) => option.value)
                }
              })
            }
          >
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

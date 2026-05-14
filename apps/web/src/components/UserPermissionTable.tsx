import type { User } from "@scheduler/shared";
import { EmptyState } from "./EmptyState";

interface UserPermissionTableProps {
  users: User[];
  selectedUserId?: string;
  onSelect(userId: string): void;
  onCreate(): void;
}

export function UserPermissionTable({ users, selectedUserId, onSelect, onCreate }: UserPermissionTableProps) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Permissions</span>
          <h2>User Access Matrix</h2>
        </div>
        <button className="secondary-button" onClick={onCreate} type="button">
          New user
        </button>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Status</th>
            <th>Create</th>
            <th>Delete</th>
            <th>View Scope</th>
            <th>Edit Scope</th>
          </tr>
        </thead>
        <tbody>
          {users.length ? (
            users.map((user) => (
              <tr
                key={user.id}
                className={selectedUserId === user.id ? "selected" : undefined}
                onClick={() => onSelect(user.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(user.id);
                  }
                }}
                tabIndex={0}
              >
                <td>
                  <strong>{user.displayName}</strong>
                  <div className="subtle">{user.email}</div>
                  <div className="table-meta-line">
                    <span>@{user.username}</span>
                    <span>{user.id}</span>
                  </div>
                </td>
                <td>
                  <span className={`status-chip status-${user.isActive ? "success" : "paused"}`}>
                    {user.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>{user.permissions.canCreateJob ? "Yes" : "No"}</td>
                <td>{user.permissions.canDeleteJob ? "Yes" : "No"}</td>
                <td>
                  <strong>{user.permissions.viewScope}</strong>
                  <div className="subtle table-secondary-text">
                    {user.permissions.viewScope === "all"
                      ? "Sees every job"
                      : `${user.permissions.visibleJobIds.length} visible job(s)`}
                  </div>
                </td>
                <td>
                  <strong>{user.permissions.editScope}</strong>
                  <div className="subtle table-secondary-text">
                    {user.permissions.editScope === "all"
                      ? "Can edit every job"
                      : `${user.permissions.editableJobIds.length} editable job(s)`}
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6}>
                <div className="table-empty-state">
                  <EmptyState
                    actions={
                      <div className="button-row">
                        <button className="primary-button" onClick={onCreate} type="button">
                          Create user
                        </button>
                      </div>
                    }
                    compact
                    description="Create an operator account to start assigning scoped access and editorial permissions."
                    footnote="Administrators can grant view scope, edit scope, and destructive rights here."
                    icon="team"
                    title="No users available"
                  />
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

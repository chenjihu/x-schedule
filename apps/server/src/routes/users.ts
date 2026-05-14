import { Router } from "express";
import type { User } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { AuthService } from "../services/authService.js";
import { AuditService } from "../services/auditService.js";
import { PasswordService } from "../services/passwordService.js";
import { PermissionService } from "../services/permissionService.js";
import { getCurrentUser } from "./utils.js";

function serializeUser(user: User): Record<string, unknown> {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    isActive: user.isActive,
    permissions: user.permissions
  };
}

export function createUsersRouter(
  store: DataStore,
  authService: AuthService,
  permissionService: PermissionService,
  passwordService: PasswordService,
  auditService: AuditService
) {
  const router = Router();

  router.get("/", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user || !permissionService.canManageUsers(user)) {
      response.status(403).json({ message: "No permission to manage users." });
      return;
    }

    const users = await store.listUsers();
    response.json(users);
  });

  router.post("/", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user || !permissionService.canManageUsers(user)) {
      response.status(403).json({ message: "No permission to manage users." });
      return;
    }

    const created = await store.createUser({
      ...request.body,
      passwordHash: passwordService.hashPassword(request.body.password)
    });
    await auditService.log(
      user,
      "user.create",
      "user",
      created.id,
      `Created user ${created.username}.`,
      {
        snapshot: serializeUser(created)
      }
    );
    response.status(201).json(created);
  });

  router.patch("/:id", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user || !permissionService.canManageUsers(user)) {
      response.status(403).json({ message: "No permission to manage users." });
      return;
    }

    const beforeUser = await store.getUserById(request.params.id);

    const updated = await store.updateUser(request.params.id, {
      ...request.body,
      passwordHash: request.body.password ? passwordService.hashPassword(request.body.password) : undefined
    });
    if (updated) {
      const diff = beforeUser ? auditService.diff(serializeUser(beforeUser), serializeUser(updated)) : {};
      await auditService.log(
        user,
        "user.update",
        "user",
        updated.id,
        `Updated user ${updated.username}.`,
        {
          changes: diff,
          passwordChanged: Boolean(request.body.password)
        }
      );
    }
    response.json(updated);
  });

  return router;
}

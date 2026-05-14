import { Router } from "express";
import type { DataStore } from "../domain/store.js";
import { AuthService } from "../services/authService.js";
import { PermissionService } from "../services/permissionService.js";
import { getCurrentUser, getPagination, paginate } from "./utils.js";

export function createAuditLogsRouter(
  store: DataStore,
  authService: AuthService,
  permissionService: PermissionService
) {
  const router = Router();

  router.get("/", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user || !permissionService.canManageUsers(user)) {
      response.status(403).json({ message: "No permission to view audit logs." });
      return;
    }

    const resourceType = typeof request.query.resourceType === "string" ? request.query.resourceType : "";
    const search = typeof request.query.search === "string" ? request.query.search.trim().toLowerCase() : "";
    const logs = await store.listAuditLogs();
    const filtered = logs.filter((entry) => {
      const matchesResourceType = !resourceType || entry.resourceType === resourceType;
      const matchesSearch =
        !search ||
        entry.action.toLowerCase().includes(search) ||
        entry.summary.toLowerCase().includes(search) ||
        entry.actorUsername?.toLowerCase().includes(search) ||
        entry.resourceId.toLowerCase().includes(search);
      return matchesResourceType && matchesSearch;
    });

    const { page, pageSize } = getPagination(request);
    response.json(paginate(filtered, page, pageSize));
  });

  return router;
}

import { Router } from "express";
import type { DataStore } from "../domain/store.js";
import { AuthService } from "../services/authService.js";
import { normalizeSchedulerStatus, SchedulerService } from "../services/schedulerService.js";
import { getCurrentUser } from "./utils.js";

export function createSummaryRouter(store: DataStore, authService: AuthService, schedulerService: SchedulerService) {
  const router = Router();

  router.get("/dashboard", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }
    response.json(await store.getDashboardSummary());
  });

  router.get("/permissions", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }
    response.json(await store.getPermissionSummary());
  });

  router.get("/scheduler", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }

    const localStatus = schedulerService.getStatus();
    const persistedStatus = await store.getSchedulerStatus();
    const effectiveStatus = localStatus.running
      ? {
          ...persistedStatus,
          ...localStatus,
          lastTickAt: localStatus.lastTickAt ?? persistedStatus?.lastTickAt,
          lastTriggeredJobIds: localStatus.lastTriggeredJobIds.length
            ? localStatus.lastTriggeredJobIds
            : persistedStatus?.lastTriggeredJobIds ?? [],
          updatedAt: persistedStatus?.updatedAt
        }
      : persistedStatus ?? localStatus;

    response.json(normalizeSchedulerStatus(effectiveStatus));
  });

  return router;
}

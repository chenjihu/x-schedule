import { Router } from "express";
import type { DataStore } from "../domain/store.js";
import { AuthService } from "../services/authService.js";
import { AuditService } from "../services/auditService.js";
import { getCurrentUser } from "./utils.js";

export function createAuthRouter(store: DataStore, authService: AuthService, auditService: AuditService) {
  const router = Router();

  router.post("/login", async (request, response) => {
    const { username, password } = request.body as { username?: string; password?: string };
    if (!username || !password) {
      response.status(400).json({ message: "Username and password are required." });
      return;
    }

    const result = await authService.login(username, password);
    if (!result) {
      response.status(401).json({ message: "Invalid username or password." });
      return;
    }

    await auditService.log(
      result.user,
      "auth.login",
      "auth",
      result.user.id,
      `User ${result.user.username} signed in.`
    );

    response.json(result);
  });

  router.get("/me", async (request, response) => {
    const user = await getCurrentUser(request, store, authService);
    if (!user) {
      response.status(401).json({ message: "Authentication required." });
      return;
    }

    response.json(user);
  });

  return router;
}

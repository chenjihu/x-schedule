import type { Request } from "express";
import type { PaginatedResult, User } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { AuthService } from "../services/authService.js";

export async function getCurrentUser(
  request: Request,
  store: DataStore,
  authService?: AuthService
): Promise<User | undefined> {
  const authorization = request.header("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : undefined;
  if (token && authService) {
    return authService.getUserFromToken(token);
  }

  const requestedId = request.header("x-user-id");
  if (!requestedId) {
    return undefined;
  }

  return store.getUserById(requestedId);
}

export function getPagination(request: Request): { page: number; pageSize: number } {
  const page = Math.max(1, Number(request.query.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(request.query.pageSize ?? 10)));
  return { page, pageSize };
}

export function paginate<T>(items: T[], page: number, pageSize: number): PaginatedResult<T> {
  const startIndex = (page - 1) * pageSize;
  return {
    items: items.slice(startIndex, startIndex + pageSize),
    total: items.length,
    page,
    pageSize
  };
}

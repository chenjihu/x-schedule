import type { AuditLogEntry, User } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";

export interface AuditActor {
  userId?: string;
  username?: string;
}

export class AuditService {
  constructor(private readonly store: DataStore) {}

  async log(
    actor: AuditActor | User | undefined,
    action: string,
    resourceType: AuditLogEntry["resourceType"],
    resourceId: string,
    summary: string,
    metadata?: Record<string, unknown>
  ): Promise<AuditLogEntry> {
    const normalizedActor = this.normalizeActor(actor);
    return this.store.appendAuditLog({
      actorUserId: normalizedActor.userId,
      actorUsername: normalizedActor.username,
      action,
      resourceType,
      resourceId,
      summary,
      metadata,
      createdAt: new Date().toISOString()
    });
  }

  diff(before: Record<string, unknown>, after: Record<string, unknown>) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    const changes: Record<string, { before: unknown; after: unknown }> = {};

    for (const key of keys) {
      const left = before[key];
      const right = after[key];
      if (JSON.stringify(left) === JSON.stringify(right)) {
        continue;
      }

      changes[key] = {
        before: left,
        after: right
      };
    }

    return changes;
  }

  private normalizeActor(actor: AuditActor | User | undefined): AuditActor {
    if (!actor) {
      return {
        username: "system"
      };
    }

    if ("permissions" in actor) {
      return {
        userId: actor.id,
        username: actor.username
      };
    }

    return actor;
  }
}

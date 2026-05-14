import type { AppConfig } from "../config.js";
import type { DataStore } from "../domain/store.js";
import { MemoryStore } from "./memory/memoryStore.js";
import { PostgresStore } from "./postgres/postgresStore.js";

export function createStore(config: AppConfig): DataStore {
  if (config.storeDriver === "postgres") {
    if (!config.databaseUrl) {
      throw new Error("DATABASE_URL is required when STORE_DRIVER=postgres");
    }

    return new PostgresStore(config.databaseUrl);
  }

  return new MemoryStore();
}

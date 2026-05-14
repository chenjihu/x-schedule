import { getConfig } from "./config.js";
import {
  getPostgresMigrationStatus,
  rollbackPostgresMigrations,
  runPostgresMigrations
} from "./migrations.js";
import { createStore } from "./repositories/createStore.js";

const config = getConfig();

if (config.storeDriver !== "postgres" || !config.databaseUrl) {
  throw new Error("Set STORE_DRIVER=postgres and DATABASE_URL before running migrations.");
}

const command = process.argv[2] ?? "apply";
const argument = process.argv[3];

if (command === "status") {
  const status = await getPostgresMigrationStatus(config.databaseUrl);
  console.table(
    status.map((entry) => ({
      version: entry.version,
      applied: entry.applied ? "yes" : "no",
      appliedAt: entry.appliedAt ?? "-"
    }))
  );
} else if (command === "init") {
  await runPostgresMigrations(config.databaseUrl);
  const store = createStore(config);
  await store.initialize();
  console.log("PostgreSQL initialized with migrations and seed data.");
} else if (command === "rollback") {
  const steps = Math.max(1, Number(argument ?? 1));
  const rolledBack = await rollbackPostgresMigrations(config.databaseUrl, steps);
  console.log(
    rolledBack.length
      ? `Rolled back migrations: ${rolledBack.join(", ")}`
      : "No applied migrations were available to roll back."
  );
} else if (command === "apply") {
  await runPostgresMigrations(config.databaseUrl);
  console.log("PostgreSQL migrations applied successfully.");
} else {
  throw new Error(`Unknown migrate command: ${command}`);
}

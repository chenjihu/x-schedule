import assert from "node:assert/strict";
import test from "node:test";
import { getLocalMigrationDefinitions } from "./migrations.js";

test("getLocalMigrationDefinitions groups up and down files by version", async () => {
  const definitions = await getLocalMigrationDefinitions();

  assert.deepEqual(definitions, [
    {
      version: "001_base",
      upFilename: "001_base.sql",
      downFilename: "001_base.down.sql"
    },
    {
      version: "002_audit_logs",
      upFilename: "002_audit_logs.sql",
      downFilename: "002_audit_logs.down.sql"
    },
    {
      version: "003_scheduler_status",
      upFilename: "003_scheduler_status.sql",
      downFilename: "003_scheduler_status.down.sql"
    }
  ]);
});

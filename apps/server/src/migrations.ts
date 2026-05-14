import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool, type PoolClient } from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, "..", "sql", "migrations");

export interface MigrationDefinition {
  version: string;
  upFilename: string;
  downFilename?: string;
}

export interface MigrationStatusEntry {
  version: string;
  applied: boolean;
  rollbackAvailable: boolean;
  appliedAt?: string;
}

async function ensureSchemaMigrationsTable(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function getVersionFromFilename(filename: string): string | undefined {
  if (filename.endsWith(".up.sql")) {
    return filename.slice(0, -".up.sql".length);
  }

  if (filename.endsWith(".down.sql")) {
    return filename.slice(0, -".down.sql".length);
  }

  if (filename.endsWith(".sql")) {
    return filename.slice(0, -".sql".length);
  }

  return undefined;
}

export async function getLocalMigrationDefinitions(): Promise<MigrationDefinition[]> {
  const filenames = (await readdir(migrationsDir))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  const definitions = new Map<string, MigrationDefinition>();

  for (const filename of filenames) {
    const version = getVersionFromFilename(filename);
    if (!version) {
      continue;
    }

    const current = definitions.get(version) ?? {
      version,
      upFilename: `${version}.sql`
    };

    if (filename.endsWith(".down.sql")) {
      current.downFilename = filename;
    } else if (filename.endsWith(".up.sql")) {
      current.upFilename = filename;
    } else {
      current.upFilename = filename;
    }

    definitions.set(version, current);
  }

  return [...definitions.values()].sort((left, right) => left.version.localeCompare(right.version));
}

async function runSqlFile(executor: Pool | PoolClient, filename: string): Promise<void> {
  const sql = await readFile(join(migrationsDir, filename), "utf8");
  await executor.query(sql);
}

export async function runPostgresMigrations(connectionString: string): Promise<void> {
  const pool = new Pool({ connectionString });

  try {
    await ensureSchemaMigrationsTable(pool);

    const appliedResult = await pool.query<{ version: string }>(
      `SELECT version FROM schema_migrations`
    );
    const appliedVersions = new Set(appliedResult.rows.map((row) => row.version));
    const definitions = await getLocalMigrationDefinitions();

    for (const definition of definitions) {
      if (appliedVersions.has(definition.version)) {
        continue;
      }

      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await runSqlFile(client, definition.upFilename);
        await client.query(`INSERT INTO schema_migrations (version) VALUES ($1)`, [definition.version]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }
}

export async function rollbackPostgresMigrations(
  connectionString: string,
  steps = 1
): Promise<string[]> {
  const pool = new Pool({ connectionString });

  try {
    await ensureSchemaMigrationsTable(pool);
    const definitions = await getLocalMigrationDefinitions();
    const definitionMap = new Map(definitions.map((definition) => [definition.version, definition]));
    const appliedResult = await pool.query<{ version: string }>(
      `SELECT version FROM schema_migrations ORDER BY version DESC`
    );

    const toRollback = appliedResult.rows.slice(0, steps).map((row) => row.version);
    const rolledBack: string[] = [];

    for (const version of toRollback) {
      const definition = definitionMap.get(version);
      if (!definition?.downFilename) {
        throw new Error(`No down migration file found for ${version}`);
      }

      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await runSqlFile(client, definition.downFilename);
        await client.query(`DELETE FROM schema_migrations WHERE version = $1`, [version]);
        await client.query("COMMIT");
        rolledBack.push(version);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    }

    return rolledBack;
  } finally {
    await pool.end();
  }
}

export async function getPostgresMigrationStatus(
  connectionString: string
): Promise<MigrationStatusEntry[]> {
  const pool = new Pool({ connectionString });

  try {
    await ensureSchemaMigrationsTable(pool);
    const appliedResult = await pool.query<{ version: string; applied_at: Date }>(
      `SELECT version, applied_at FROM schema_migrations ORDER BY version ASC`
    );
    const appliedMap = new Map(
      appliedResult.rows.map((row) => [row.version, row.applied_at.toISOString()])
    );
    const definitions = await getLocalMigrationDefinitions();

    return definitions.map((definition) => ({
      version: definition.version,
      applied: appliedMap.has(definition.version),
      rollbackAvailable: Boolean(definition.downFilename),
      appliedAt: appliedMap.get(definition.version)
    }));
  } finally {
    await pool.end();
  }
}

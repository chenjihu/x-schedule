export interface AppConfig {
  host: string;
  port: number;
  storeDriver: "memory" | "postgres";
  databaseUrl?: string;
  enableShellExecution: boolean;
  authSecret: string;
  authTokenTtlHours: number;
  schedulerPollSeconds: number;
  runEmbeddedScheduler: boolean;
}

export function getConfig(): AppConfig {
  return {
    host: process.env.HOST ?? "127.0.0.1",
    port: Number(process.env.PORT ?? 4000),
    storeDriver: (process.env.STORE_DRIVER ?? "memory") as "memory" | "postgres",
    databaseUrl: process.env.DATABASE_URL,
    enableShellExecution: process.env.ENABLE_SHELL_EXECUTION === "true",
    authSecret: process.env.AUTH_SECRET ?? "dev-only-secret-change-me",
    authTokenTtlHours: Number(process.env.AUTH_TOKEN_TTL_HOURS ?? 12),
    schedulerPollSeconds: Number(process.env.SCHEDULER_POLL_SECONDS ?? 15),
    runEmbeddedScheduler: process.env.RUN_EMBEDDED_SCHEDULER === "true"
  };
}

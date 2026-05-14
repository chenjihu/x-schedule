import type { AppConfig } from "./config.js";
import { runPostgresMigrations } from "./migrations.js";
import { createStore } from "./repositories/createStore.js";
import { AuditService } from "./services/auditService.js";
import { AuthService } from "./services/authService.js";
import { DependencyService } from "./services/dependencyService.js";
import { JobDispatchService } from "./services/jobDispatchService.js";
import { JobExecutor } from "./services/jobExecutor.js";
import { JobQueryService } from "./services/jobQueryService.js";
import { JobRunService } from "./services/jobRunService.js";
import { PasswordService } from "./services/passwordService.js";
import { PermissionService } from "./services/permissionService.js";
import { SchedulerService } from "./services/schedulerService.js";
import { ScheduleService } from "./services/scheduleService.js";
import { TokenService } from "./services/tokenService.js";

export async function createSystem(config: AppConfig) {
  if (config.storeDriver === "postgres" && config.databaseUrl) {
    await runPostgresMigrations(config.databaseUrl);
  }

  const store = createStore(config);
  await store.initialize();

  const permissionService = new PermissionService();
  const scheduleService = new ScheduleService();
  const queryService = new JobQueryService(store, permissionService);
  const executor = new JobExecutor(config.enableShellExecution);
  const runService = new JobRunService(store, executor, scheduleService);
  const dependencyService = new DependencyService(store, runService);
  const dispatchService = new JobDispatchService(runService, dependencyService);
  const passwordService = new PasswordService();
  const tokenService = new TokenService(config.authSecret, config.authTokenTtlHours);
  const authService = new AuthService(store, passwordService, tokenService);
  const auditService = new AuditService(store);
  const schedulerService = new SchedulerService(
    store,
    scheduleService,
    dispatchService,
    config.schedulerPollSeconds
  );

  return {
    store,
    permissionService,
    scheduleService,
    queryService,
    executor,
    runService,
    dependencyService,
    dispatchService,
    passwordService,
    tokenService,
    authService,
    auditService,
    schedulerService
  };
}

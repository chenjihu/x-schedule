import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import httpMocks from "node-mocks-http";
import type { LoginResponse } from "@scheduler/shared";
import type { createSystem } from "../bootstrap.js";
import { createApp } from "../app.js";
import type { AppConfig } from "../config.js";
import { MemoryStore } from "../repositories/memory/memoryStore.js";
import { AuditService } from "../services/auditService.js";
import { AuthService } from "../services/authService.js";
import { DependencyService } from "../services/dependencyService.js";
import { JobDispatchService } from "../services/jobDispatchService.js";
import { JobExecutor } from "../services/jobExecutor.js";
import { JobQueryService } from "../services/jobQueryService.js";
import { JobRunService } from "../services/jobRunService.js";
import { PasswordService } from "../services/passwordService.js";
import { PermissionService } from "../services/permissionService.js";
import { SchedulerService } from "../services/schedulerService.js";
import { ScheduleService } from "../services/scheduleService.js";
import { TokenService } from "../services/tokenService.js";

export type SystemContext = Awaited<ReturnType<typeof createSystem>>;

export interface InvokeOptions {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  url: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
}

export interface InvokeResult {
  statusCode: number;
  json: unknown;
  text: string;
}

export async function createTestContext(options?: {
  executor?: Pick<JobExecutor, "execute">;
}): Promise<{
  app: ReturnType<typeof createApp>;
  config: AppConfig;
  system: SystemContext;
}> {
  const config: AppConfig = {
    host: "127.0.0.1",
    port: 4000,
    storeDriver: "memory",
    databaseUrl: undefined,
    enableShellExecution: false,
    authSecret: "test-secret",
    authTokenTtlHours: 12,
    schedulerPollSeconds: 15,
    runEmbeddedScheduler: false
  };

  const store = new MemoryStore();
  await store.initialize();

  const permissionService = new PermissionService();
  const scheduleService = new ScheduleService();
  const queryService = new JobQueryService(store, permissionService);
  const executor = options?.executor ?? new JobExecutor(config.enableShellExecution);
  const runService = new JobRunService(
    store,
    executor as JobExecutor,
    scheduleService
  );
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

  const system: SystemContext = {
    store,
    permissionService,
    scheduleService,
    queryService,
    executor: executor as JobExecutor,
    runService,
    dependencyService,
    dispatchService,
    passwordService,
    tokenService,
    authService,
    auditService,
    schedulerService
  };

  return {
    app: createApp(config, system),
    config,
    system
  };
}

export async function invokeApp(
  app: ReturnType<typeof createApp>,
  options: InvokeOptions
): Promise<InvokeResult> {
  const req = httpMocks.createRequest({
    method: options.method,
    url: options.url,
    originalUrl: options.url,
    headers: options.headers,
    query: options.query,
    body: options.body as Record<string, unknown> | undefined
  });
  const res = httpMocks.createResponse({
    eventEmitter: EventEmitter,
    req
  });

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      resolve();
    };

    res.on("end", finish);
    res.on("finish", finish);

    ((app as unknown) as { handle: (req: unknown, res: unknown, next: (error?: unknown) => void) => void }).handle(req, res, (error?: unknown) => {
      if (settled) {
        return;
      }
      settled = true;
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });

  const text = res._getData() as string;
  const json = res._isJSON() ? res._getJSONData() : undefined;

  return {
    statusCode: res.statusCode,
    json,
    text
  };
}

export async function login(
  app: ReturnType<typeof createApp>,
  username: string,
  password: string
): Promise<LoginResponse> {
  const response = await invokeApp(app, {
    method: "POST",
    url: "/api/auth/login",
    body: { username, password }
  });

  assert.equal(response.statusCode, 200);
  return response.json as LoginResponse;
}

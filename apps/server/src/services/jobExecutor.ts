import { spawn } from "node:child_process";
import type { Job } from "@scheduler/shared";

export interface ExecutionResult {
  status: "success" | "failed" | "cancelled";
  summary: string;
  details: string[];
}

export interface ExecutionContext {
  signal: AbortSignal;
}

export class JobExecutor {
  constructor(private readonly enableShellExecution: boolean) {}

  async execute(job: Job, context: ExecutionContext): Promise<ExecutionResult> {
    const attempts = job.definition.retryCount + 1;
    const details: string[] = [];
    let latestFailure: ExecutionResult | undefined;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      if (context.signal.aborted) {
        return {
          status: "cancelled",
          summary: "Run was cancelled before execution started.",
          details
        };
      }

      const result =
        job.definition.kind === "shell"
          ? await this.executeShell(job.definition, attempt, attempts, context)
          : await this.executeHttp(job.definition, attempt, attempts, context);

      details.push(...result.details);
      if (result.status === "success") {
        return {
          status: "success",
          summary: result.summary,
          details
        };
      }

      if (result.status === "cancelled") {
        return {
          status: "cancelled",
          summary: result.summary,
          details
        };
      }

      latestFailure = result;
    }

    return latestFailure ?? {
      status: "failed",
      summary: "Job execution failed.",
      details
    };
  }

  private async executeShell(
    definition: Extract<Job["definition"], { kind: "shell" }>,
    attempt: number,
    totalAttempts: number,
    context: ExecutionContext
  ): Promise<ExecutionResult> {
    if (!this.enableShellExecution) {
      return {
        status: "success",
        summary: "Shell execution skipped in safe mode.",
        details: [`Attempt ${attempt}/${totalAttempts}: preview only: ${definition.script}`]
      };
    }

    try {
      const { stdout, stderr } = await this.runShellCommand(definition.script, definition.timeoutSeconds, context.signal);
      return {
        status: "success",
        summary: stdout.slice(0, 200) || "Shell job completed successfully.",
        details: [`Attempt ${attempt}/${totalAttempts}: shell execution succeeded.`, stdout, stderr].filter(Boolean)
      };
    } catch (error) {
      if (this.isAbortError(error)) {
        return {
          status: "cancelled",
          summary: "Shell execution was cancelled.",
          details: [`Attempt ${attempt}/${totalAttempts}: shell execution cancelled.`]
        };
      }

      const message = error instanceof Error ? error.message : "Unknown shell execution failure";
      return {
        status: "failed",
        summary: message,
        details: [`Attempt ${attempt}/${totalAttempts}: ${message}`]
      };
    }
  }

  private async executeHttp(
    definition: Extract<Job["definition"], { kind: "http" }>,
    attempt: number,
    totalAttempts: number,
    context: ExecutionContext
  ): Promise<ExecutionResult> {
    const controller = new AbortController();
    const abort = () => controller.abort();
    context.signal.addEventListener("abort", abort);
    const timeoutId = setTimeout(() => controller.abort(), definition.timeoutSeconds * 1000);

    try {
      const response = await fetch(definition.url, {
        method: definition.method,
        headers: definition.headers,
        body: definition.body,
        signal: controller.signal
      });

      const body = await response.text();
      return {
        status: response.ok ? "success" : "failed",
        summary: `${response.status} ${response.statusText}`,
        details: [`Attempt ${attempt}/${totalAttempts}: ${response.status} ${response.statusText}`, body.slice(0, 1000)]
      };
    } catch (error) {
      if (this.isAbortError(error) || context.signal.aborted) {
        return {
          status: "cancelled",
          summary: "HTTP execution was cancelled.",
          details: [`Attempt ${attempt}/${totalAttempts}: HTTP execution cancelled.`]
        };
      }

      const message = error instanceof Error ? error.message : "Unknown HTTP execution failure";
      return {
        status: "failed",
        summary: message,
        details: [`Attempt ${attempt}/${totalAttempts}: ${message}`]
      };
    } finally {
      clearTimeout(timeoutId);
      context.signal.removeEventListener("abort", abort);
    }
  }

  private async runShellCommand(
    script: string,
    timeoutSeconds: number,
    signal: AbortSignal
  ): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
      const child = spawn(script, {
        shell: true
      });

      let stdout = "";
      let stderr = "";
      let settled = false;

      const timeoutId = setTimeout(() => {
        child.kill("SIGTERM");
      }, timeoutSeconds * 1000);

      const abort = () => {
        child.kill("SIGTERM");
        setTimeout(() => {
          if (!settled) {
            child.kill("SIGKILL");
          }
        }, 1000);
      };

      signal.addEventListener("abort", abort);

      child.stdout.on("data", (chunk) => {
        stdout += String(chunk);
      });

      child.stderr.on("data", (chunk) => {
        stderr += String(chunk);
      });

      child.on("error", (error) => {
        settled = true;
        clearTimeout(timeoutId);
        signal.removeEventListener("abort", abort);
        reject(error);
      });

      child.on("close", (code, closeSignal) => {
        settled = true;
        clearTimeout(timeoutId);
        signal.removeEventListener("abort", abort);

        if (signal.aborted || closeSignal) {
          reject(new Error("Execution aborted"));
          return;
        }

        if (code === 0) {
          resolve({ stdout, stderr });
          return;
        }

        reject(new Error(stderr || `Shell command exited with code ${code}`));
      });
    });
  }

  private isAbortError(error: unknown): boolean {
    return error instanceof Error && /abort|cancel/i.test(error.message);
  }
}

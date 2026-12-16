import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync } from "node:fs";
import { createConnection } from "node:net";
import { dirname } from "node:path";
import { assertTestDatabaseUrl } from "./test-env";

export interface RunningTestServer {
  url: string;
  stop: () => Promise<void>;
}

function isPortOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.setTimeout(800);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => resolve(false));
  });
}

async function waitForHttp(url: string, timeoutMs: number, child: ChildProcess, logPath: string) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Test server exited early with code ${child.exitCode}. See ${logPath}.`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for test server at ${url}. See ${logPath}.`);
}

export async function startTestServer(options: {
  port: number;
  logPath: string;
  timeoutMs?: number;
}): Promise<RunningTestServer> {
  // Refuse to start the production server unless it is explicitly wired to the
  // isolated *_test database.
  assertTestDatabaseUrl(process.env.DATABASE_URL);

  const url = `http://127.0.0.1:${options.port}`;
  if (await isPortOpen(options.port)) {
    throw new Error(`Port ${options.port} is already in use. Refusing to reuse an unknown server.`);
  }

  mkdirSync(dirname(options.logPath), { recursive: true });
  const logStream = createWriteStream(options.logPath, { flags: "a" });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    BETTER_AUTH_URL: url,
    PORT: String(options.port),
  };
  delete env.npm_config_allow_scripts;

  const child = spawn(`npm run start -- -p ${options.port}`, {
    env,
    shell: true,
    stdio: "pipe",
  });
  child.stdout?.pipe(logStream);
  child.stderr?.pipe(logStream);

  try {
    await waitForHttp(url, options.timeoutMs ?? 60_000, child, options.logPath);
  } catch (error) {
    stopChild(child);
    logStream.end();
    throw error;
  }

  return {
    url,
    stop: async () => {
      await stopChild(child);
      await new Promise<void>((resolve) => logStream.end(resolve));
    },
  };
}

function stopChild(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.pid === undefined) {
      resolve();
      return;
    }
    const finish = () => resolve();
    child.once("exit", finish);
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
    setTimeout(() => {
      if (child.exitCode === null) child.kill("SIGKILL");
      resolve();
    }, 5_000);
  });
}

export function assertProductionBuildExists() {
  if (!existsSync(".next/BUILD_ID")) {
    throw new Error("Production build missing (.next/BUILD_ID). Run `npm run build` first.");
  }
}

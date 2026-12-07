import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const nextBin = path.join(rootDir, "node_modules", "next", "dist", "bin", "next");

const [command = "dev", target = "main", ...extraArgs] = process.argv.slice(2);

if (!["dev", "build", "start"].includes(command)) {
  console.error(`Unsupported command "${command}". Use: dev | build | start`);
  process.exit(1);
}

if (!["main", "admin", "all"].includes(target)) {
  console.error(`Unsupported target "${target}". Use: main | admin | all`);
  process.exit(1);
}

const mainPort = process.env.PORT || "3000";
const adminPort = process.env.ADMIN_PORT || "3001";

function portalEnv(portal) {
  return {
    ...process.env,
    NEXT_PUBLIC_PORTAL: portal,
    NEXT_PUBLIC_MAIN_PORTAL_URL:
      process.env.NEXT_PUBLIC_MAIN_PORTAL_URL || `http://localhost:${mainPort}`,
    NEXT_PUBLIC_ADMIN_PORTAL_URL:
      process.env.NEXT_PUBLIC_ADMIN_PORTAL_URL || `http://localhost:${adminPort}`,
  };
}

function nextArgs(portal) {
  const args = [nextBin, command];
  if (command !== "build") {
    const port = portal === "admin" ? adminPort : mainPort;
    args.push("-p", String(port));
  }
  return [...args, ...extraArgs];
}

function spawnSingle(portal, { prefix = false } = {}) {
  const port = portal === "admin" ? adminPort : mainPort;
  const label = portal === "admin" ? `[admin:${port}]` : `[portal:${port}]`;

  const child = spawn(process.execPath, nextArgs(portal), {
    cwd: rootDir,
    env: portalEnv(portal),
    stdio: prefix ? ["inherit", "pipe", "pipe"] : "inherit",
  });

  if (prefix) {
    const writePrefixed = (stream, chunk) => {
      const lines = chunk.toString().split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (i === lines.length - 1 && line === "") continue;
        stream.write(`${label} ${line}\n`);
      }
    };
    child.stdout?.on("data", (chunk) => writePrefixed(process.stdout, chunk));
    child.stderr?.on("data", (chunk) => writePrefixed(process.stderr, chunk));
  }

  return child;
}

if (target !== "all") {
  const child = spawnSingle(target);
  child.on("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    process.exit(code ?? 0);
  });
} else if (command === "build") {
  const runSequential = (portal) =>
    new Promise((resolve, reject) => {
      const child = spawnSingle(portal);
      child.on("exit", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`${portal} build exited with code ${code}`));
      });
    });

  runSequential("main")
    .then(() => runSequential("admin"))
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
} else {
  console.log(`Starting GAWA Talent & Business Portal on http://localhost:${mainPort}`);
  console.log(`Starting GAWA Admin Portal on http://localhost:${adminPort}`);

  const children = [
    spawnSingle("main", { prefix: true }),
    spawnSingle("admin", { prefix: true }),
  ];

  const shutdown = (signal) => {
    for (const child of children) {
      if (!child.killed) {
        child.kill(signal);
      }
    }
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  let exited = 0;
  let exitCode = 0;
  for (const child of children) {
    child.on("exit", (code) => {
      if (code && code !== 0 && exitCode === 0) {
        exitCode = code;
        shutdown("SIGTERM");
      }
      exited += 1;
      if (exited === children.length) {
        process.exit(exitCode);
      }
    });
  }
}

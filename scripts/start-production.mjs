import { spawn } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const services = [
  ["web", ["run", "start"]],
  ["document worker", ["run", "worker:documents"]],
  ["study worker", ["run", "worker:study"]],
];

const children = services.map(([name, args]) => {
  const child = spawn(npm, args, { stdio: "inherit" });
  child.on("error", (error) => {
    console.error(`Unable to start ${name}:`, error);
    shutdown(1);
  });
  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(
        `${name} exited unexpectedly (${signal ?? `code ${code ?? "unknown"}`}).`,
      );
      shutdown(code && code !== 0 ? code : 1);
    }
  });
  return child;
});

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGTERM");
    }
  }

  const timeout = setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGKILL");
      }
    }
    process.exit(exitCode);
  }, 10_000);
  timeout.unref();

  Promise.all(
    children.map(
      (child) =>
        new Promise((resolve) => {
          if (child.exitCode !== null || child.signalCode !== null) {
            resolve();
          } else {
            child.once("exit", resolve);
          }
        }),
    ),
  ).then(() => process.exit(exitCode));
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => shutdown());
}

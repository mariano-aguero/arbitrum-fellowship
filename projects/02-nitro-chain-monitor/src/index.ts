import { flag, hasFlag } from "./args.js";
import { makeClient } from "./clients.js";
import { resolveTarget, settings } from "./config.js";
import { Monitor } from "./monitor.js";
import { makeConsoleOutput } from "./outputs/console.js";
import { makeCsvOutput } from "./outputs/csv.js";
import { makeServerOutput } from "./outputs/server.js";

const target = resolveTarget(flag("--target"));
const l2 = makeClient(target.l2RpcUrl);
const l1 = target.l1RpcUrl ? makeClient(target.l1RpcUrl) : undefined;

const toConsole = makeConsoleOutput(target.label);
const toCsv = makeCsvOutput(`data/metrics-${target.name}.csv`);
const dashboard = hasFlag("--dashboard")
  ? makeServerOutput(settings.dashboardPort, target.label)
  : undefined;

const monitor = new Monitor({ l2, l1, intervalMs: settings.pollIntervalMs });

monitor.on("snapshot", (m) => {
  toConsole(m);
  toCsv(m);
  dashboard?.send(m);
});
monitor.on("error", (err) => {
  const msg = err instanceof Error ? err.message : String(err);
  process.stderr.write(`poll error (will retry): ${msg}\n`);
});

console.log(
  `Monitoring ${target.label} (${target.l2RpcUrl}) every ${settings.pollIntervalMs}ms. Ctrl+C to stop.`,
);
if (dashboard) {
  console.log(`Dashboard: http://localhost:${settings.dashboardPort}`);
}
monitor.start();

process.on("SIGINT", () => {
  monitor.stop();
  dashboard?.close();
  process.stdout.write("\nstopped.\n");
  process.exit(0);
});

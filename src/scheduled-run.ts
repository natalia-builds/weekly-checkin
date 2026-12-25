// One unattended run: waits for the internet, starts scripts/start.sh, writes
// logs/scheduled-run.log and shows a Mac notification with the result.
import { execFile, execFileSync, spawn } from "node:child_process";
import { appendFileSync, closeSync, mkdirSync, openSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { folderWarning, notificationArgs, outcome, waitForInternet } from "./unattended.ts";

const LOG = "logs/scheduled-run.log";
const RUN_TIMEOUT_MS = 15 * 60 * 1000;

function log(line: string): void {
  appendFileSync(LOG, `${line}\n`);
}

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

/** Any HTTP answer counts as connected. No token is sent. */
async function reachGitHub(): Promise<boolean> {
  await fetch("https://api.github.com", { method: "HEAD", signal: AbortSignal.timeout(10_000) });
  return true;
}

/** Runs the start script with its output and errors going straight into the log. */
async function startAgent(): Promise<{ exitCode: number; output: string }> {
  const before = statSync(LOG).size;
  const file = openSync(LOG, "a");
  try {
    const exitCode = await new Promise<number>((resolve, reject) => {
      const child = spawn("sh", ["scripts/start.sh"], {
        stdio: ["ignore", file, file],
        timeout: RUN_TIMEOUT_MS,
      });
      child.on("error", reject);
      child.on("exit", (code, signal) => {
        if (signal) log(`The run was stopped by ${signal}. The time limit is 15 minutes.`);
        resolve(code ?? 1);
      });
    });
    return { exitCode, output: readFileSync(LOG).subarray(before).toString("utf8") };
  } finally {
    closeSync(file);
  }
}

async function notify(title: string, body: string): Promise<void> {
  try {
    await promisify(execFile)("/usr/bin/osascript", notificationArgs(title, body));
  } catch (error) {
    log(`Could not show the notification: ${error instanceof Error ? error.message : error}`);
  }
}

/** Logs the result and shows it. */
async function report(result: ReturnType<typeof outcome>): Promise<void> {
  log(`${result.title}: ${result.body}`);
  await notify(result.title, result.body);
  process.exitCode = result.ok ? 0 : 1;
}

let warning: string | null = null;
try {
  process.chdir(join(import.meta.dirname, ".."));
  mkdirSync("logs", { recursive: true });

  let branch = "unknown";
  try {
    branch = git("branch", "--show-current").trim();
    warning = folderWarning(branch, git("status", "--porcelain"));
  } catch {
    warning = "The project folder's Git status could not be read.";
  }
  log(`\n${new Date().toISOString()} start, branch "${branch}". ${warning ?? ""}`.trimEnd());

  if (await waitForInternet(reachGitHub, sleep)) {
    const { exitCode, output } = await startAgent();
    await report(outcome(exitCode, output, warning));
  } else {
    log("No internet connection after 10 tries.");
    await report(outcome(1, "", warning));
  }
} catch (error) {
  process.exitCode = 1;
  const failed = outcome(1, "", warning);
  try {
    log(error instanceof Error ? (error.stack ?? error.message) : String(error));
    await report(failed);
  } catch {
    // The log cannot be written, so the notification is all that is left.
    console.error(error);
    await promisify(execFile)("/usr/bin/osascript", notificationArgs(failed.title, failed.body));
  }
}

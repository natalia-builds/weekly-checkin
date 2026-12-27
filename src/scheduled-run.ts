// One unattended run: waits for the internet, starts scripts/start.sh, writes
// logs/scheduled-run.log and shows a Mac notification with the result and what
// is new since the last one. After a successful run it opens the report as a
// web page.
import { execFile, execFileSync, spawn } from "node:child_process";
import {
  appendFileSync,
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { loadRepos } from "./config.ts";
import { factsPath } from "./facts.ts";
import { renderPage } from "./page.ts";
import { saveReport } from "./report.ts";
import {
  buildAlert,
  folderWarning,
  notificationArgs,
  openPath,
  outcome,
  pagePath,
  savedPath,
  waitForInternet,
} from "./unattended.ts";

const LOG = "logs/scheduled-run.log";
/** What was flagged at the last successful scheduled run. */
const KEYS = "data/last-scheduled.json";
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

/** Null when there is no file yet. Any other problem is thrown. */
function readKeys(): string | null {
  try {
    return readFileSync(KEYS, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Written beside the file and renamed over it, so it is never left half written. */
function saveKeys(keys: string[]): void {
  try {
    mkdirSync("data", { recursive: true });
    writeFileSync(`${KEYS}.tmp`, `${JSON.stringify(keys, null, 2)}\n`);
    renameSync(`${KEYS}.tmp`, KEYS);
  } catch (error) {
    log(`Could not save ${KEYS}: ${error instanceof Error ? error.message : error}`);
  }
}

/** Saves the page beside the report and opens it, or opens the report if there is no page. */
async function openResult(reportPath: string, page: ReturnType<typeof buildAlert>["page"]): Promise<void> {
  let pageSaved = false;
  if (page) {
    try {
      saveReport(renderPage({ date: new Date(), ...page }), pagePath(reportPath));
      pageSaved = true;
    } catch (error) {
      log(`Could not make the page: ${error instanceof Error ? error.message : error}`);
    }
  }
  const file = openPath(reportPath, pageSaved);
  try {
    await promisify(execFile)("/usr/bin/open", [resolve(file)]);
  } catch (error) {
    log(`Could not open ${file}: ${error instanceof Error ? error.message : error}`);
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
    const path = savedPath(exitCode, output);
    // A failed run changes nothing in data/.
    const news =
      path === null
        ? null
        : buildAlert({
            readRepos: loadRepos,
            readFacts: () => readFileSync(factsPath(path), "utf8"),
            readKeys,
            log,
          });
    await report(outcome(exitCode, output, warning, news?.alert));
    // After the notification, so that a run stopped in between repeats the news.
    if (news?.keys) saveKeys(news.keys);
    // A failed run opens nothing.
    if (path !== null && news) await openResult(path, news.page);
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

// The decisions behind an unattended run. Everything that touches the outside
// world is passed in, and nothing runs on import.
import { alertText, compare, findFlags, unchecked, type Facts } from "./facts.ts";
import type { PageInput } from "./page.ts";

/** True on the first `check` that succeeds, false if every try fails. */
export async function waitForInternet(
  check: () => Promise<boolean>,
  sleep: (ms: number) => Promise<unknown>,
  attempts = 10,
  waitMs = 30_000,
): Promise<boolean> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      if (await check()) return true;
    } catch {
      // A check that throws is a failed try.
    }
    if (attempt < attempts) await sleep(waitMs);
  }
  return false;
}

/** One sentence if the folder is not a clean `main`, otherwise null. */
export function folderWarning(branch: string, status: string): string | null {
  const name = branch.trim();
  const problems: string[] = [];
  // Git prints no branch name when a commit is checked out directly.
  if (name === "") problems.push("was not on a branch");
  else if (name !== "main") problems.push(`was on branch "${name}"`);
  if (status.trim() !== "") problems.push("had uncommitted changes");
  return problems.length ? `The project folder ${problems.join(" and ")}.` : null;
}

/** The saved report's path, or null if the run failed. */
export function savedPath(exitCode: number, output: string): string | null {
  // The last such line is the script's own: the reply is printed before it.
  const saved = output.split("\n").findLast((line) => line.startsWith("saved: "));
  return exitCode === 0 && saved !== undefined ? saved.slice("saved: ".length) : null;
}

export function outcome(exitCode: number, output: string, warning: string | null, alert = "") {
  const path = savedPath(exitCode, output);
  const ok = path !== null;
  const body = ok ? [alert, `Saved as ${path}.`].filter(Boolean).join(" ") : "Details are in logs/scheduled-run.log.";
  return {
    ok,
    title: ok ? "Weekly check-in ready" : "Weekly check-in failed",
    body: warning ? `${body} ${warning}` : body,
  };
}

/** The page is saved beside the report, with the same name. */
export function pagePath(reportPath: string): string {
  return reportPath.replace(/\.md$/, ".html");
}

/** What to open after a run: the page, or the report when no page was saved. */
export function openPath(reportPath: string, pageSaved: boolean): string {
  return pageSaved ? pagePath(reportPath) : reportPath;
}

const NO_ALERT = "Could not work out what is new.";

function parseKeys(text: string): string[] {
  const keys: unknown = JSON.parse(text);
  if (!Array.isArray(keys) || !keys.every((key) => typeof key === "string")) {
    throw new Error("Not a list of keys.");
  }
  return keys;
}

/**
 * What the notification says is new, the keys to save (null to leave the saved
 * ones alone) and what the page is made from (null when what is new is not
 * known). `readKeys` returns null when no keys were ever saved.
 */
export function buildAlert({
  readRepos,
  readFacts,
  readKeys,
  log,
}: {
  readRepos: () => string[];
  readFacts: () => string;
  readKeys: () => string | null;
  log: (line: string) => void;
}): { alert: string; keys: string[] | null; page: Omit<PageInput, "date"> | null } {
  const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

  let repos: string[];
  let facts: Facts;
  let flags: ReturnType<typeof findFlags>;
  let uncheckedRepos: string[];
  try {
    repos = readRepos();
    facts = JSON.parse(readFacts()) as Facts;
    flags = findFlags(facts, repos);
    uncheckedRepos = unchecked(facts, repos);
  } catch (error) {
    log(`Could not read the facts: ${reason(error)}`);
    return { alert: NO_ALERT, keys: null, page: null };
  }

  let previousKeys: string[] | null;
  try {
    const text = readKeys();
    previousKeys = text === null ? null : parseKeys(text);
  } catch (error) {
    log(`Could not read the saved keys: ${reason(error)}`);
    return { alert: NO_ALERT, keys: compare(flags, null, uncheckedRepos).keys, page: null };
  }

  const { fresh, keys } = compare(flags, previousKeys, uncheckedRepos);
  const page = { repos, facts, flags, fresh, uncheckedRepos, firstRun: previousKeys === null };
  return { alert: alertText(page), keys, page };
}

/** The text is passed to AppleScript as arguments, never placed inside it. */
export function notificationArgs(title: string, body: string): string[] {
  return [
    "-e",
    "on run argv",
    "-e",
    "display notification (item 2 of argv) with title (item 1 of argv)",
    "-e",
    "end run",
    title,
    body,
  ];
}

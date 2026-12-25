// The decisions behind an unattended run. Everything that touches the outside
// world is passed in, and nothing runs on import.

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

export function outcome(exitCode: number, output: string, warning: string | null) {
  // The last such line is the script's own: the reply is printed before it.
  const saved = output.split("\n").findLast((line) => line.startsWith("saved: "));
  const ok = exitCode === 0 && saved !== undefined;
  const body = ok ? saved.slice("saved: ".length) : "Details are in logs/scheduled-run.log.";
  return {
    ok,
    title: ok ? "Weekly check-in ready" : "Weekly check-in failed",
    body: warning ? `${body} ${warning}` : body,
  };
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

// The facts one run's tools returned, what in them is flagged, and what is new
// since the last scheduled run. The script decides this, not Claude, whose
// wording changes between runs. Nothing runs on import.
import type { getStalledIssues } from "./issues.ts";
import { saveReport } from "./report.ts";
import type { getRepoSnapshot } from "./snapshot.ts";

export type Snapshot = Awaited<ReturnType<typeof getRepoSnapshot>>;
export type Stalled = Awaited<ReturnType<typeof getStalledIssues>>;

/** By repository. A missing result means its tool did not succeed. */
export type Facts = Record<string, { snapshot?: Snapshot; stalled?: Stalled }>;

export type Kind = "old-pull" | "stalled" | "claude-md-size" | "no-claude-md" | "no-roadmap" | "no-milestone";

export type Flag = { key: string; repo: string; kind: Kind; text: string };

// The same limits as the urgency rule in reportPrompt.
const OLD_PULL_DAYS = 14;
const CLAUDE_MD_BYTES = 8000;
const TITLE_CHARS = 60;

/** Flags are listed in this order. */
const KINDS: Kind[] = ["old-pull", "stalled", "claude-md-size", "no-claude-md", "no-roadmap", "no-milestone"];

export function addResult(facts: Facts, repo: string, result: Snapshot | Stalled): void {
  const entry = (facts[repo] ??= {});
  if ("stalledIssues" in result) entry.stalled = result;
  else entry.snapshot = result;
}

const nameOf = (repo: string) => repo.slice(repo.indexOf("/") + 1);

/** Counted as trimComment does, so that an emoji is never cut in half. */
function shorten(title: string): string {
  const characters = Array.from(title);
  return characters.length <= TITLE_CHARS ? title : `${characters.slice(0, TITLE_CHARS).join("")}…`;
}

function repoFlags(repo: string, { snapshot, stalled }: Facts[string]): Flag[] {
  const flags: Flag[] = [];
  const name = nameOf(repo);
  const addItem = (kind: Kind, number: number, text: string) =>
    flags.push({ key: `${repo}#${number}:${kind}`, repo, kind, text });
  const addRepo = (kind: Kind, text: string) => flags.push({ key: `${repo}:${kind}`, repo, kind, text });

  if (snapshot) {
    // Oldest first.
    for (const pull of [...snapshot.openPullRequests].sort((a, b) => b.ageDays - a.ageDays)) {
      if (pull.ageDays > OLD_PULL_DAYS) {
        addItem("old-pull", pull.number, `pull request #${pull.number} ${shorten(pull.title)} has been open ${pull.ageDays} days`);
      }
    }
    if (snapshot.claudeMdBytes === null) addRepo("no-claude-md", `${name} has no CLAUDE.md`);
    else if (snapshot.claudeMdBytes > CLAUDE_MD_BYTES) addRepo("claude-md-size", `CLAUDE.md in ${name} is over 8,000 bytes`);
    if (snapshot.readmeHasRoadmap !== true) addRepo("no-roadmap", `${name} has no README Roadmap`);
    if (snapshot.earliestOpenMilestone === null) addRepo("no-milestone", `${name} has no open milestone`);
  }
  // Longest without an update first.
  for (const issue of [...(stalled?.stalledIssues ?? [])].sort((a, b) => b.daysSinceUpdate - a.daysSinceUpdate)) {
    addItem("stalled", issue.number, `#${issue.number} ${shorten(issue.title)} is stalled`);
  }
  return flags;
}

/** By kind, then in the order of `repos`, then oldest first. */
export function findFlags(facts: Facts, repos: string[]): Flag[] {
  // The sort is stable, so the order within one kind stays as built.
  return repos
    .flatMap((repo) => repoFlags(repo, facts[repo] ?? {}))
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
}

/** The repositories with a result missing. */
export function unchecked(facts: Facts, repos: string[]): string[] {
  return repos.filter((repo) => !facts[repo]?.snapshot || !facts[repo]?.stalled);
}

/**
 * The flags not saved last time, and the keys to save now. `previousKeys` is
 * null when there is no earlier scheduled run.
 */
export function compare(flags: Flag[], previousKeys: string[] | null, uncheckedRepos: string[]) {
  const previous = new Set(previousKeys);
  const fresh = previousKeys === null ? [] : flags.filter((flag) => !previous.has(flag.key));
  // Kept, so that one failed read does not make old items look new next time.
  const kept = (previousKeys ?? []).filter((key) =>
    uncheckedRepos.some((repo) => key.startsWith(`${repo}#`) || key.startsWith(`${repo}:`)),
  );
  return { fresh, keys: [...new Set([...flags.map((flag) => flag.key), ...kept])] };
}

/** The notification's sentences about what is new. */
export function alertText({
  fresh,
  flags,
  repos,
  uncheckedRepos,
  firstRun,
}: {
  fresh: Flag[];
  flags: Flag[];
  repos: string[];
  uncheckedRepos: string[];
  firstRun: boolean;
}): string {
  const [first, ...rest] = fresh;
  let news = "Nothing new.";
  if (firstRun) news = "First run, so nothing to compare with yet.";
  else if (first) news = rest.length ? `New: ${first.text}, and ${rest.length} more.` : `New: ${first.text}.`;

  const attention = new Set(
    flags.filter((flag) => flag.kind === "old-pull" || flag.kind === "stalled").map((flag) => flag.repo),
  );
  const sentences = [news, `${attention.size} of ${repos.length} repositories need attention.`];
  if (uncheckedRepos.length) sentences.push(`Could not fully check ${uncheckedRepos.map(nameOf).join(", ")}.`);
  return sentences.join(" ");
}

/** Beside the report, with the same name. */
export function factsPath(reportPath: string): string {
  return reportPath.replace(/\.md$/, ".json");
}

/** A failure here is printed only: the report is already saved. */
export function saveFacts(facts: Facts, reportPath: string): void {
  try {
    saveReport(`${JSON.stringify(facts, null, 2)}\n`, factsPath(reportPath));
  } catch (error) {
    console.error(`Could not save the facts: ${error instanceof Error ? error.message : error}`);
  }
}

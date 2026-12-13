// The weekly report: the prompt that asks Claude for the findings, and the code
// that adds the title and the run's cost and saves the file. The script writes
// the file, so Claude never gets write access.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export type RunUsage = {
  models: Record<
    string,
    {
      inputTokens: number;
      outputTokens: number;
      cacheReadInputTokens: number;
      cacheCreationInputTokens: number;
      costUSD: number;
    }
  >;
  totalCostUsd: number;
};

export function reportPrompt(repos: string[]): string {
  return `Write this week's check-in on these repositories: ${repos.join(", ")}.

Gather the facts:
- For each repository, call get_repo_snapshot and get_stalled_issues.
- Then call get_item_detail once, for the single issue that has gone longest without an update across all repositories, if there is one.

Write the report:
- Write Markdown only, with no "#" heading and no text before the first section.
- Write one "## owner/name" section per repository, the repository that needs the most attention first.
- Begin each section with a line that states its urgency in words: "Needs attention", "Worth a look" or "Nothing to flag". Then list its findings, most urgent first, at most one screen per repository.
- Flag these: an open pull request open more than 14 days, a stalled issue (the tool returns only issues with no activity in 21 days), a CLAUDE.md over 8,000 bytes, and a missing README Roadmap, open milestone or CLAUDE.md.
- Always show the earliest open milestone with its open and closed issue counts.
- After the repository sections, write a "## Longest-stalled issue" section with that issue's detail, or say there is none.
- Report only what the tools returned.
- Never use colour, emoji or symbols alone to show urgency.`;
}

function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The first name for this day that no file has yet: `.md`, then `-2.md`, `-3.md`. */
export function reportPath(date: Date, folder = "reports"): string {
  const day = localDay(date);
  let path = join(folder, `${day}.md`);
  for (let n = 2; existsSync(path); n++) {
    path = join(folder, `${day}-${n}.md`);
  }
  return path;
}

export function buildReport(date: Date, reply: string, usage: RunUsage): string {
  const models = Object.entries(usage.models).map(
    ([model, u]) =>
      `- ${model}: input ${u.inputTokens}, output ${u.outputTokens}, cache read ${u.cacheReadInputTokens}, cache write ${u.cacheCreationInputTokens}, cost $${u.costUSD}`,
  );
  return [
    `# Weekly check-in, ${localDay(date)}`,
    "",
    reply.trim(),
    "",
    "## Run",
    "",
    `- Run time: ${date.toISOString()}`,
    ...models,
    `- Total cost: $${usage.totalCostUsd}`,
    "",
  ].join("\n");
}

/** The "wx" flag fails on an existing file, so no report is ever overwritten. */
export function saveReport(text: string, path: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text, { flag: "wx" });
}

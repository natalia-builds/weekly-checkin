// The report as a web page, made from the facts and the flags, not from Claude's
// text. Titles can be written by anyone, so every value is shown as text.
// Nothing runs on import.
import type { Facts, Flag, Kind } from "./facts.ts";

export type PageInput = {
  date: Date;
  repos: string[];
  facts: Facts;
  flags: Flag[];
  fresh: Flag[];
  uncheckedRepos: string[];
  firstRun: boolean;
};

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

// The colours, sizes and structure of the approved mockup.
const STYLE = `
:root{color-scheme:light dark;--ground:#fff;--ink:#1b2a33;--soft:#4d6070;--line:#cfdade;--link:#0b5c6b;--new:#fdf0cf;--newink:#5a3d00}
@media(prefers-color-scheme:dark){:root{--ground:#14222a;--ink:#e6eef1;--soft:#a9bbc4;--line:#36495a;--link:#86d0de;--new:#46360f;--newink:#ffe3a1}}
*{box-sizing:border-box}body{margin:0;background:var(--ground);color:var(--ink);font:17px/1.55 "Avenir Next",system-ui,sans-serif}
main{max-width:46rem;margin:0 auto;padding:2.5rem 1.25rem 4rem}h1{font-size:1.9rem;line-height:1.2;margin:0 0 .3rem;font-weight:600}h2{font-size:1.3rem;line-height:1.3;margin:2.4rem 0 .5rem;font-weight:600;overflow-wrap:anywhere}p{margin:.3rem 0;overflow-wrap:anywhere}
a{color:var(--link);text-underline-offset:.18em}a:focus-visible,summary:focus-visible{outline:3px solid var(--link);outline-offset:3px}
.soft{color:var(--soft)}.new{background:var(--new);color:var(--newink);padding:1rem 1.25rem;margin:1.5rem 0}.new h2{margin:0 0 .3rem}.new a{color:inherit}
ul{list-style:none;padding:0;margin:.6rem 0}li{padding:.55rem 0;border-top:1px solid var(--line);overflow-wrap:anywhere}
.new ul{margin:0}.new li{border:0;padding:0}.new li+li{margin-top:.8rem}
.item{display:flex;gap:1rem;justify-content:space-between}.item span{flex:none;color:var(--soft)}
summary{cursor:pointer;padding:.35rem 0;color:var(--link)}
@media(max-width:480px){.item{display:block}.item span{display:block}}
`;

const nameOf = (repo: string) => repo.slice(repo.indexOf("/") + 1);

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** As in "Saturday 26 December 2026, 11:00 AM", in local time. */
function localDate(date: Date) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    // Some versions put a narrow space before AM and PM.
    new Intl.DateTimeFormat("en-US", options).format(date).replace(/\s/g, " ");
  const day = `${date.getDate()} ${format({ month: "long" })} ${date.getFullYear()}`;
  return { day, full: `${format({ weekday: "long" })} ${day}, ${format({ hour: "numeric", minute: "2-digit" })}` };
}

type Item = { number: number; title: string; days: number };

const pullItems = (facts: Facts, repo: string): Item[] =>
  (facts[repo]?.snapshot?.openPullRequests ?? [])
    .map(({ number, title, ageDays }) => ({ number, title, days: ageDays }))
    // Oldest first, as in the flags.
    .sort((a, b) => b.days - a.days);

const stalledItems = (facts: Facts, repo: string): Item[] =>
  (facts[repo]?.stalled?.stalledIssues ?? [])
    .map(({ number, title, daysSinceUpdate }) => ({ number, title, days: daysSinceUpdate }))
    // Longest without an update first, as in the flags.
    .sort((a, b) => b.days - a.days);

/** A link only to a listed repository and a whole number. Otherwise the text alone. */
function link(repos: string[], repo: string, path: "issues" | "pull", number: number, text: string): string {
  if (!repos.includes(repo) || !Number.isInteger(number) || number < 1) return escapeHtml(text);
  return `<a href="https://github.com/${escapeHtml(repo)}/${path}/${escapeHtml(number)}">${escapeHtml(text)}</a>`;
}

/** One entry under "New since the last scheduled run". */
function freshEntry({ repos, facts }: PageInput, flag: Flag): string {
  const isPull = flag.kind === "old-pull";
  const items = isPull ? pullItems(facts, flag.repo) : flag.kind === "stalled" ? stalledItems(facts, flag.repo) : [];
  // The key is built again from each item, never taken apart.
  const item = items.find(({ number }) => `${flag.repo}#${number}:${flag.kind}` === flag.key);
  if (!item) return `<li><p>${escapeHtml(flag.text)}</p></li>`;
  const why = isPull
    ? `Pull request open for ${escapeHtml(item.days)} days.`
    : `Stalled: no activity for ${escapeHtml(item.days)} days.`;
  const title = link(repos, flag.repo, isPull ? "pull" : "issues", item.number, `#${item.number} ${item.title}`);
  return `<li><p>${title}</p><p>${why} In ${escapeHtml(nameOf(flag.repo))}.</p></li>`;
}

function newSection(input: PageInput): string {
  let body = "<p>Nothing new.</p>";
  if (input.firstRun) body = "<p>First run, so nothing to compare with yet.</p>";
  else if (input.fresh.length) body = `<ul>${input.fresh.map((flag) => freshEntry(input, flag)).join("")}</ul>`;
  return `<section class="new"><h2>New since the last scheduled run</h2>${body}</section>`;
}

/** The sentence naming a repository's flags. */
function summary(flags: Flag[]): string {
  const of = (kind: Kind) => flags.filter((flag) => flag.kind === kind).length;
  const oldPulls = of("old-pull");
  const stalled = of("stalled");
  const parts = [
    oldPulls && `${count(oldPulls, "pull request")} open more than 14 days`,
    stalled && count(stalled, "stalled issue"),
    of("claude-md-size") && "CLAUDE.md is over the size limit",
    of("no-claude-md") && "no CLAUDE.md",
    of("no-roadmap") && "no README Roadmap",
    of("no-milestone") && "no open milestone",
  ].filter((part): part is string => Boolean(part));
  if (!parts.length) return "No stalled issues, and no pull request open more than 14 days.";
  const last = parts.pop();
  const sentence = parts.length ? `${parts.join(", ")}, and ${last}` : `${last}`;
  return `${sentence[0].toUpperCase()}${sentence.slice(1)}.`;
}

const needsAttention = (flag: Flag) => flag.kind === "old-pull" || flag.kind === "stalled";

// Sections come in this order. A repository with no flags that could not be
// fully checked has no urgency, and comes before the ones with nothing to flag.
const ORDER = ["Needs attention", "Worth a look", null, "Nothing to flag"] as const;

function details(
  repos: string[],
  repo: string,
  path: "issues" | "pull",
  items: Item[],
  what: string,
): string {
  if (!items.length) return "";
  const rows = items.map(
    ({ number, title, days }) =>
      `<li class="item">${link(repos, repo, path, number, `#${number} ${title}`)}<span>${escapeHtml(count(days, "day"))}</span></li>`,
  );
  return `<details><summary>Show the ${escapeHtml(count(items.length, what))}</summary><ul>${rows.join("")}</ul></details>`;
}

function repoSection({ repos, facts, uncheckedRepos }: PageInput, repo: string, flags: Flag[]) {
  const unchecked = uncheckedRepos.includes(repo);
  let urgency: (typeof ORDER)[number] = unchecked ? null : "Nothing to flag";
  if (flags.some(needsAttention)) urgency = "Needs attention";
  else if (flags.length) urgency = "Worth a look";

  const lines = [`<h2>${escapeHtml(nameOf(repo))}</h2>`];
  // With no flags and not fully checked, an urgency would claim more than was read.
  if (urgency) lines.push(`<p><strong>${urgency}.</strong> ${escapeHtml(summary(flags))}</p>`);
  if (unchecked) lines.push("<p>Could not be fully checked this week.</p>");

  // Without a snapshot, the milestones were not read.
  const snapshot = facts[repo]?.snapshot;
  if (snapshot) {
    const milestone = snapshot.earliestOpenMilestone;
    lines.push(
      milestone
        ? `<p class="soft">Milestone: ${escapeHtml(milestone.title)} (${escapeHtml(milestone.openIssues)} open, ${escapeHtml(milestone.closedIssues)} closed)</p>`
        : `<p class="soft">No open milestone.</p>`,
    );
  }
  lines.push(details(repos, repo, "issues", stalledItems(facts, repo), "stalled issue"));
  lines.push(details(repos, repo, "pull", pullItems(facts, repo), "open pull request"));
  return { rank: ORDER.indexOf(urgency), html: `<section>${lines.join("")}</section>` };
}

export function renderPage(input: PageInput): string {
  const { date, repos, flags } = input;
  const { day, full } = localDate(date);
  const attention = new Set(flags.filter(needsAttention).map((flag) => flag.repo));
  // The sort is stable, so one urgency keeps the order of `repos`.
  const sections = repos
    .map((repo) => repoSection(input, repo, flags.filter((flag) => flag.repo === repo)))
    .sort((a, b) => a.rank - b.rank);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Weekly check-in, ${escapeHtml(day)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<h1>Weekly check-in</h1>
<p class="soft">${escapeHtml(full)}</p>
<p>${attention.size} of ${repos.length} repositories need attention.</p>
${newSection(input)}
${sections.map((section) => section.html).join("\n")}
</main>
</body>
</html>
`;
}

// Serves the report page with made-up facts, and axe, for the checks in
// docs/accessibility-checks.md. Writes no files.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { findFlags, unchecked, type Facts, type Flag, type Snapshot } from "../src/facts.ts";
import { renderPage } from "../src/page.ts";

const PORT = 4400;

const REPOS = ["example/garden-planner", "example/recipe-box-with-a-rather-long-repository-name", "example/notes"];
const [GARDEN, RECIPES, NOTES] = REPOS;

function entry(
  repo: string,
  snapshot: Partial<Snapshot> = {},
  issues: { number: number; title: string; daysSinceUpdate: number }[] = [],
): Facts[string] {
  const checkedAt = new Date().toISOString();
  return {
    snapshot: {
      repo,
      checkedAt,
      openPullRequests: [],
      earliestOpenMilestone: { title: "2. Sharing", openIssues: 3, closedIssues: 8 },
      claudeMdBytes: 2000,
      readmeHasRoadmap: true,
      ...snapshot,
    },
    stalled: {
      repo,
      checkedAt,
      staleAfterDays: 21,
      stalledIssues: issues.map((issue) => ({ ...issue, labels: [], comments: 0 })),
      more: false,
    },
  };
}

const busy: Facts = {
  [GARDEN]: entry(GARDEN, { claudeMdBytes: 9000 }, [
    { number: 4, title: "Decide who keeps the planting calendar current (volunteers, a sponsor, a nonprofit)?", daysSinceUpdate: 54 },
    { number: 9, title: "Read <frost dates> from \"open data\" & cache them", daysSinceUpdate: 35 },
    { number: 12, title: `Fix the path ${"averylongunbrokenfilename".repeat(4)}.json`, daysSinceUpdate: 27 },
  ]),
  [RECIPES]: entry(RECIPES, {
    openPullRequests: [
      { number: 31, title: "Add the shopping list, grouped by the aisle each ingredient is usually found in", draft: false, ageDays: 22 },
      { number: 40, title: "Fix a typo", draft: false, ageDays: 1 },
    ],
    earliestOpenMilestone: null,
    claudeMdBytes: null,
  }),
  [NOTES]: entry(NOTES, { readmeHasRoadmap: false }),
};

const quiet: Facts = Object.fromEntries(REPOS.map((repo) => [repo, entry(repo)]));

/** The third repository has no results. */
const first: Facts = {
  [GARDEN]: busy[GARDEN],
  [RECIPES]: quiet[RECIPES],
};

function render(facts: Facts, isFresh: (flag: Flag) => boolean, firstRun = false): string {
  const flags = findFlags(facts, REPOS);
  return renderPage({
    date: new Date(),
    repos: REPOS,
    facts,
    flags,
    fresh: flags.filter(isFresh),
    uncheckedRepos: unchecked(facts, REPOS),
    firstRun,
  });
}

const NEW_KINDS = ["old-pull", "no-claude-md"];

const pages: Record<string, () => string> = {
  "/": () => render(busy, (flag) => NEW_KINDS.includes(flag.kind) || flag.key === `${GARDEN}#12:stalled`),
  "/quiet": () => render(quiet, () => false),
  "/first": () => render(first, () => false, true),
};

const axe = readFileSync(new URL("../node_modules/axe-core/axe.min.js", import.meta.url));

createServer((request, response) => {
  const path = request.url ?? "/";
  if (path === "/axe.min.js") {
    response.writeHead(200, { "content-type": "text/javascript; charset=utf-8" }).end(axe);
    return;
  }
  if (!Object.hasOwn(pages, path)) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
    return;
  }
  // The page's policy blocks every script, so it would block axe too.
  const html = pages[path]().replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, "");
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Preview at http://127.0.0.1:${PORT}/, /quiet and /first. Stop it with Ctrl+C.`);
});

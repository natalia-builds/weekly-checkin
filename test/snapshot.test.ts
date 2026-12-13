import assert from "node:assert/strict";
import { test } from "node:test";
import { getRepoSnapshot, hasRoadmap, pickEarliestMilestone, summarizePulls } from "../src/snapshot.ts";

const now = new Date("2026-03-20T12:00:00Z");

function milestone(number: number, due_on: string | null) {
  return { number, title: `M${number}`, due_on, open_issues: 2, closed_issues: 1 };
}

test("pull requests get an age in days, oldest first, drafts kept", () => {
  const pulls = [
    { number: 2, title: "Newer", draft: true, created_at: "2026-03-19T13:00:00Z" },
    { number: 1, title: "Older", draft: false, created_at: "2026-03-01T12:00:00Z" },
  ];
  assert.deepEqual(summarizePulls(pulls, now), [
    { number: 1, title: "Older", draft: false, ageDays: 19 },
    { number: 2, title: "Newer", draft: true, ageDays: 0 },
  ]);
});

test("a milestone with a due date beats one without", () => {
  const picked = pickEarliestMilestone([milestone(1, null), milestone(2, "2026-05-01T00:00:00Z")]);
  assert.deepEqual(picked, { title: "M2", openIssues: 2, closedIssues: 1 });
});

test("the earliest due date wins", () => {
  const picked = pickEarliestMilestone([
    milestone(1, "2026-06-01T00:00:00Z"),
    milestone(2, "2026-05-01T00:00:00Z"),
  ]);
  assert.equal(picked?.title, "M2");
});

test("with no due dates, the lowest number wins", () => {
  assert.equal(pickEarliestMilestone([milestone(5, null), milestone(2, null)])?.title, "M2");
});

test("no milestones gives null", () => {
  assert.equal(pickEarliestMilestone([]), null);
});

test("hasRoadmap finds headings only", () => {
  assert.equal(hasRoadmap("# App\n\n## Roadmap\n"), true);
  assert.equal(hasRoadmap("### Roadmap"), true);
  assert.equal(hasRoadmap("The roadmap is elsewhere."), false);
});

test("getRepoSnapshot reports missing files as null", async () => {
  const api = async (path: string) => (path.includes("?") ? "[]" : null);
  assert.deepEqual(await getRepoSnapshot("owner/name", now, api), {
    repo: "owner/name",
    checkedAt: now.toISOString(),
    openPullRequests: [],
    earliestOpenMilestone: null,
    claudeMdBytes: null,
    readmeHasRoadmap: null,
  });
});

test("getRepoSnapshot throws when the repository cannot be read", async () => {
  await assert.rejects(getRepoSnapshot("owner/name", now, async () => null), /404/);
});

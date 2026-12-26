import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import {
  addResult,
  alertText,
  compare,
  factsPath,
  findFlags,
  saveFacts,
  unchecked,
  type Facts,
  type Snapshot,
  type Stalled,
} from "../src/facts.ts";

const A = "me/alpha";
const B = "me/beta";

/** A repository with nothing to flag, changed by `changes`. */
function snapshot(repo: string, changes: Partial<Snapshot> = {}): Snapshot {
  return {
    repo,
    checkedAt: "2027-01-02T19:00:00.000Z",
    openPullRequests: [],
    earliestOpenMilestone: { title: "1. First", openIssues: 1, closedIssues: 0 },
    claudeMdBytes: 100,
    readmeHasRoadmap: true,
    ...changes,
  };
}

function stalled(repo: string, issues: { number: number; title?: string; days?: number }[] = []): Stalled {
  return {
    repo,
    checkedAt: "2027-01-02T19:00:00.000Z",
    staleAfterDays: 21,
    stalledIssues: issues.map(({ number, title = `Issue ${number}`, days = 30 }) => ({
      number,
      title,
      labels: [],
      daysSinceUpdate: days,
      comments: 0,
    })),
    more: false,
  };
}

const pull = (number: number, ageDays: number, title = `Pull ${number}`) => ({
  number,
  title,
  draft: false,
  ageDays,
});

const one = (changes: Partial<Snapshot> = {}, issues: { number: number; title?: string; days?: number }[] = []) =>
  findFlags({ [A]: { snapshot: snapshot(A, changes), stalled: stalled(A, issues) } }, [A]);

test("a repository with nothing wrong has no flags", () => {
  assert.deepEqual(one(), []);
});

test("a pull request is flagged when open more than 14 days", () => {
  assert.deepEqual(one({ openPullRequests: [pull(3, 14)] }), []);
  assert.deepEqual(one({ openPullRequests: [pull(3, 15)] }), [
    { key: "me/alpha#3:old-pull", repo: A, kind: "old-pull", text: "pull request #3 Pull 3 has been open 15 days" },
  ]);
});

test("a stalled issue is flagged", () => {
  assert.deepEqual(one({}, [{ number: 7, title: "Fix it" }]), [
    { key: "me/alpha#7:stalled", repo: A, kind: "stalled", text: "#7 Fix it is stalled" },
  ]);
});

test("CLAUDE.md is flagged when over 8,000 bytes", () => {
  assert.deepEqual(one({ claudeMdBytes: 8000 }), []);
  assert.deepEqual(one({ claudeMdBytes: 8001 }), [
    { key: "me/alpha:claude-md-size", repo: A, kind: "claude-md-size", text: "CLAUDE.md in alpha is over 8,000 bytes" },
  ]);
});

test("a missing CLAUDE.md is flagged", () => {
  assert.deepEqual(one({ claudeMdBytes: null }), [
    { key: "me/alpha:no-claude-md", repo: A, kind: "no-claude-md", text: "alpha has no CLAUDE.md" },
  ]);
});

test("a README without a Roadmap, or no README, is flagged", () => {
  const expected = [{ key: "me/alpha:no-roadmap", repo: A, kind: "no-roadmap", text: "alpha has no README Roadmap" }];
  assert.deepEqual(one({ readmeHasRoadmap: false }), expected);
  assert.deepEqual(one({ readmeHasRoadmap: null }), expected);
});

test("no open milestone is flagged", () => {
  assert.deepEqual(one({ earliestOpenMilestone: null }), [
    { key: "me/alpha:no-milestone", repo: A, kind: "no-milestone", text: "alpha has no open milestone" },
  ]);
});

test("flags are ordered by kind, then repository, then oldest first", () => {
  const bad = (repo: string): Partial<Snapshot> => ({
    repo,
    openPullRequests: [pull(1, 20), pull(2, 40)],
    claudeMdBytes: 9000,
    readmeHasRoadmap: false,
    earliestOpenMilestone: null,
  });
  const facts: Facts = {
    [B]: { snapshot: snapshot(B, bad(B)), stalled: stalled(B, [{ number: 5, days: 22 }, { number: 6, days: 50 }]) },
    [A]: { snapshot: snapshot(A, { claudeMdBytes: null }), stalled: stalled(A, [{ number: 9 }]) },
  };
  assert.deepEqual(
    findFlags(facts, [B, A]).map((flag) => flag.key),
    [
      "me/beta#2:old-pull",
      "me/beta#1:old-pull",
      "me/beta#6:stalled",
      "me/beta#5:stalled",
      "me/alpha#9:stalled",
      "me/beta:claude-md-size",
      "me/alpha:no-claude-md",
      "me/beta:no-roadmap",
      "me/beta:no-milestone",
    ],
  );
});

test("a title over 60 characters is cut, counting an emoji as one", () => {
  const sixty = `${"a".repeat(59)}🙂`;
  assert.equal(one({}, [{ number: 1, title: sixty }])[0]?.text, `#1 ${sixty} is stalled`);
  assert.equal(one({}, [{ number: 1, title: `${sixty}b` }])[0]?.text, `#1 ${sixty}… is stalled`);
  assert.equal(
    one({ openPullRequests: [pull(2, 15, `${sixty}b`)] })[0]?.text,
    `pull request #2 ${sixty}… has been open 15 days`,
  );
});

test("a repository with either result missing is unchecked", () => {
  const C = "me/gamma";
  const facts: Facts = { [A]: { snapshot: snapshot(A), stalled: stalled(A) }, [B]: { snapshot: snapshot(B) } };
  assert.deepEqual(unchecked(facts, [A, B, C]), [B, C]);
  assert.deepEqual(unchecked({ [A]: { stalled: stalled(A) } }, [A]), [A]);
});

const flagsFor = (...numbers: number[]) => one({}, numbers.map((number) => ({ number })));
const key = (number: number) => `me/alpha#${number}:stalled`;

test("flags with a key not saved before are new", () => {
  const { fresh, keys } = compare(flagsFor(1, 2), [key(1)], []);
  assert.deepEqual(fresh.map((flag) => flag.key), [key(2)]);
  assert.deepEqual(keys, [key(1), key(2)]);
});

test("with no earlier run nothing is new, and the current keys are saved", () => {
  assert.deepEqual(compare(flagsFor(1), null, []), { fresh: [], keys: [key(1)] });
});

test("an item no longer flagged is new when it is flagged again", () => {
  const gone = compare(flagsFor(), [key(1)], []);
  assert.deepEqual(gone, { fresh: [], keys: [] });
  assert.deepEqual(compare(flagsFor(1), gone.keys, []).fresh.map((flag) => flag.key), [key(1)]);
});

test("an unchecked repository keeps its previous keys, and only its own", () => {
  const previous = [key(1), "me/alpha:no-roadmap", "me/alpha-two#1:stalled", "me/beta:no-milestone"];
  const { fresh, keys } = compare([], previous, [A]);
  assert.deepEqual(fresh, []);
  assert.deepEqual(keys, [key(1), "me/alpha:no-roadmap"]);
});

test("a key both current and kept is saved once", () => {
  assert.deepEqual(compare(flagsFor(1), [key(1)], [A]).keys, [key(1)]);
});

const alert = (changes: Partial<Parameters<typeof alertText>[0]>) =>
  alertText({ fresh: [], flags: [], repos: [A, B], uncheckedRepos: [], firstRun: false, ...changes });

test("one new item is named", () => {
  const flags = flagsFor(1);
  assert.equal(alert({ flags, fresh: flags }), "New: #1 Issue 1 is stalled. 1 of 2 repositories need attention.");
});

test("several new items name the first and count the rest", () => {
  const flags = flagsFor(1, 2, 3);
  assert.equal(
    alert({ flags, fresh: flags }),
    "New: #1 Issue 1 is stalled, and 2 more. 1 of 2 repositories need attention.",
  );
});

test("nothing new is said", () => {
  assert.equal(alert({ flags: flagsFor(1) }), "Nothing new. 1 of 2 repositories need attention.");
});

test("a first run says there is nothing to compare with", () => {
  assert.equal(alert({ firstRun: true }), "First run, so nothing to compare with yet. 0 of 2 repositories need attention.");
});

test("only an old pull request or a stalled issue needs attention", () => {
  const facts: Facts = {
    [A]: { snapshot: snapshot(A, { openPullRequests: [pull(1, 15)] }), stalled: stalled(A) },
    [B]: { snapshot: snapshot(B, { claudeMdBytes: null }), stalled: stalled(B) },
  };
  assert.equal(alert({ flags: findFlags(facts, [A, B]) }), "Nothing new. 1 of 2 repositories need attention.");
});

test("unchecked repositories are named", () => {
  assert.equal(
    alert({ uncheckedRepos: [A, B] }),
    "Nothing new. 0 of 2 repositories need attention. Could not fully check alpha, beta.",
  );
});

test("each result is filed under its repository", () => {
  const facts: Facts = {};
  addResult(facts, A, snapshot(A));
  addResult(facts, A, stalled(A));
  assert.deepEqual(facts, { [A]: { snapshot: snapshot(A), stalled: stalled(A) } });
});

test("the facts file has the report's name, ending .json", () => {
  assert.equal(factsPath("reports/2027-01-02.md"), "reports/2027-01-02.json");
  assert.equal(factsPath("reports/2027-01-02-2.md"), "reports/2027-01-02-2.json");
});

function temporaryFolder(t: TestContext): string {
  const folder = mkdtempSync(join(tmpdir(), "facts-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

test("the facts are saved as JSON beside the report", (t) => {
  const report = join(temporaryFolder(t), "2027-01-02.md");
  const facts: Facts = { [A]: { snapshot: snapshot(A) } };
  saveFacts(facts, report);
  assert.deepEqual(JSON.parse(readFileSync(factsPath(report), "utf8")), facts);
});

test("facts that cannot be saved are reported, not thrown, and nothing is overwritten", (t) => {
  const report = join(temporaryFolder(t), "2027-01-02.md");
  writeFileSync(factsPath(report), "kept");
  const errors = t.mock.method(console, "error", () => {});
  saveFacts({}, report);
  assert.match(String(errors.mock.calls[0]?.arguments[0]), /EEXIST/);
  assert.equal(readFileSync(factsPath(report), "utf8"), "kept");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import type { Facts } from "../src/facts.ts";
import {
  buildAlert,
  folderWarning,
  notificationArgs,
  openPath,
  outcome,
  savedPath,
  waitForInternet,
} from "../src/unattended.ts";

/** A check that fails until try number `succeedsOn`, and a record of the waits. */
function fakeNetwork(succeedsOn: number) {
  const seen = { checks: 0, waits: [] as number[] };
  return {
    seen,
    check: async () => ++seen.checks >= succeedsOn,
    sleep: async (ms: number) => {
      seen.waits.push(ms);
    },
  };
}

test("connected on the first try does not wait", async () => {
  const { seen, check, sleep } = fakeNetwork(1);
  assert.equal(await waitForInternet(check, sleep), true);
  assert.equal(seen.checks, 1);
  assert.deepEqual(seen.waits, []);
});

test("connected on the third try", async () => {
  const { seen, check, sleep } = fakeNetwork(3);
  assert.equal(await waitForInternet(check, sleep), true);
  assert.equal(seen.checks, 3);
  assert.deepEqual(seen.waits, [30_000, 30_000]);
});

test("never connected gives up after 10 tries, with no wait after the last", async () => {
  const { seen, check, sleep } = fakeNetwork(Infinity);
  assert.equal(await waitForInternet(check, sleep), false);
  assert.equal(seen.checks, 10);
  assert.equal(seen.waits.length, 9);
});

test("a check that throws counts as a failed try", async () => {
  let checks = 0;
  const check = async () => {
    if (++checks === 1) throw new Error("offline");
    return true;
  };
  assert.equal(await waitForInternet(check, async () => {}), true);
  assert.equal(checks, 2);
});

test("a clean main has no warning", () => {
  assert.equal(folderWarning("main\n", ""), null);
});

test("another branch is named", () => {
  assert.equal(folderWarning("x\n", ""), 'The project folder was on branch "x".');
});

test("uncommitted changes are reported", () => {
  assert.equal(folderWarning("main\n", " M README.md\n"), "The project folder had uncommitted changes.");
});

test("another branch and uncommitted changes make one sentence", () => {
  assert.equal(
    folderWarning("x\n", "?? notes.txt\n"),
    'The project folder was on branch "x" and had uncommitted changes.',
  );
});

test("a detached HEAD, which has no branch name, is described", () => {
  assert.equal(folderWarning("", ""), "The project folder was not on a branch.");
});

const ALERT = "Nothing new. 0 of 3 repositories need attention.";

test("the last saved line wins over one quoted in the reply", () => {
  const output = "reply: text\nsaved: not-the-file\nsaved: reports/2026-12-26.md\n";
  assert.equal(savedPath(0, output), "reports/2026-12-26.md");
});

test("exit code 0 with no saved line is a failure", () => {
  assert.equal(savedPath(0, "reply: the report was saved: no\n"), null);
  assert.deepEqual(outcome(0, "reply: the report was saved: no\n", null), {
    ok: false,
    title: "Weekly check-in failed",
    body: "Details are in logs/scheduled-run.log.",
  });
});

test("a non-zero exit code is a failure", () => {
  assert.equal(savedPath(1, "saved: reports/2026-12-26.md\n"), null);
  const result = outcome(1, "saved: reports/2026-12-26.md\n", null);
  assert.equal(result.ok, false);
  assert.equal(result.title, "Weekly check-in failed");
});

test("success gives the alert, then the saved path", () => {
  const output = "model: m\nsaved: reports/2026-12-26.md\ntotal_cost_usd: 0.002\n";
  assert.deepEqual(outcome(0, output, null, ALERT), {
    ok: true,
    title: "Weekly check-in ready",
    body: `${ALERT} Saved as reports/2026-12-26.md.`,
  });
});

test("a warning is added to the end of both bodies", () => {
  const warning = "The project folder had uncommitted changes.";
  assert.equal(
    outcome(0, "saved: reports/a.md\n", warning, ALERT).body,
    `${ALERT} Saved as reports/a.md. ${warning}`,
  );
  assert.equal(outcome(1, "", warning).body, `Details are in logs/scheduled-run.log. ${warning}`);
});

const REPOS = ["me/alpha"];

const FACTS: Facts = {
  "me/alpha": {
    snapshot: {
      repo: "me/alpha",
      checkedAt: "2027-01-02T19:00:00.000Z",
      openPullRequests: [],
      earliestOpenMilestone: null,
      claudeMdBytes: 100,
      readmeHasRoadmap: true,
    },
    stalled: {
      repo: "me/alpha",
      checkedAt: "2027-01-02T19:00:00.000Z",
      staleAfterDays: 21,
      stalledIssues: [],
      more: false,
    },
  },
};

/** buildAlert with the files stood in for, and a record of what it logged. */
function alertWith(files: { repos?: () => string[]; facts?: () => unknown; keys?: () => string | null }) {
  const logged: string[] = [];
  const result = buildAlert({
    readRepos: files.repos ?? (() => REPOS),
    readFacts: () => JSON.stringify((files.facts ?? (() => FACTS))()),
    readKeys: files.keys ?? (() => null),
    log: (line) => logged.push(line),
  });
  return { ...result, logged };
}

const fails = (message: string) => () => {
  throw new Error(message);
};

const COULD_NOT = "Could not work out what is new.";

test("with no saved keys it is a first run, and the current keys are to be saved", () => {
  const { alert, keys, logged } = alertWith({});
  assert.deepEqual({ alert, keys, logged }, {
    alert: "First run, so nothing to compare with yet. 0 of 1 repositories need attention.",
    keys: ["me/alpha:no-milestone"],
    logged: [],
  });
});

test("a key missing from the saved ones is named as new", () => {
  assert.equal(
    alertWith({ keys: () => "[]" }).alert,
    "New: alpha has no open milestone. 0 of 1 repositories need attention.",
  );
});

test("unreadable facts leave the saved keys alone", () => {
  for (const facts of [fails("no such file"), () => null]) {
    const { alert, keys, page, logged } = alertWith({ facts, keys: () => "[]" });
    assert.equal(alert, COULD_NOT);
    assert.equal(keys, null);
    assert.equal(page, null);
    assert.equal(logged.length, 1);
    assert.match(logged[0] ?? "", /^Could not read the facts: /);
  }
});

test("unreadable saved keys are replaced with the current ones", () => {
  for (const keys of [fails("not allowed"), () => "not JSON", () => '{"a": 1}', () => "[1]"]) {
    const result = alertWith({ keys });
    assert.equal(result.alert, COULD_NOT);
    assert.deepEqual(result.keys, ["me/alpha:no-milestone"]);
    // What is new is unknown, so a page would wrongly say "Nothing new."
    assert.equal(result.page, null);
    assert.match(result.logged[0] ?? "", /^Could not read the saved keys: /);
  }
});

test("an unreadable repository list is treated as unreadable facts", () => {
  const { alert, keys } = alertWith({ repos: fails("repos.json is not valid JSON.") });
  assert.equal(alert, COULD_NOT);
  assert.equal(keys, null);
});

const FLAG = {
  key: "me/alpha:no-milestone",
  repo: "me/alpha",
  kind: "no-milestone",
  text: "alpha has no open milestone",
};

test("the page gets what the alert was made from, with something new", () => {
  assert.deepEqual(alertWith({ keys: () => "[]" }).page, {
    repos: REPOS,
    facts: FACTS,
    flags: [FLAG],
    fresh: [FLAG],
    uncheckedRepos: [],
    firstRun: false,
  });
});

test("the page of a first run says so, and has nothing new", () => {
  const { page } = alertWith({});
  assert.equal(page?.firstRun, true);
  assert.deepEqual(page?.fresh, []);
  assert.deepEqual(page?.flags, [FLAG]);
});

test("a saved page is opened, from beside the report", () => {
  assert.equal(openPath("reports/2027-01-02.md", true), "reports/2027-01-02.html");
  assert.equal(openPath("reports/2027-01-02-2.md", true), "reports/2027-01-02-2.html");
});

test("with no page, the report is opened", () => {
  assert.equal(openPath("reports/2027-01-02.md", false), "reports/2027-01-02.md");
});

test("notification text is passed as arguments, unchanged", () => {
  const body = 'a "quoted" word and a back\\slash';
  const args = notificationArgs("Title", body);
  assert.deepEqual(args, [
    "-e",
    "on run argv",
    "-e",
    "display notification (item 2 of argv) with title (item 1 of argv)",
    "-e",
    "end run",
    "Title",
    body,
  ]);
  assert.equal(args.at(-1), body);
});

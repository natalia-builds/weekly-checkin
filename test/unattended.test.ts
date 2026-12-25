import assert from "node:assert/strict";
import { test } from "node:test";
import { folderWarning, notificationArgs, outcome, waitForInternet } from "../src/unattended.ts";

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

test("success gives the saved path", () => {
  const output = "model: m\nsaved: reports/2026-12-26.md\ntotal_cost_usd: 0.002\n";
  assert.deepEqual(outcome(0, output, null), {
    ok: true,
    title: "Weekly check-in ready",
    body: "reports/2026-12-26.md",
  });
});

test("the last saved line wins over one quoted in the reply", () => {
  const output = "reply: text\nsaved: not-the-file\nsaved: reports/2026-12-26.md\n";
  assert.equal(outcome(0, output, null).body, "reports/2026-12-26.md");
});

test("exit code 0 with no saved line is a failure", () => {
  assert.deepEqual(outcome(0, "reply: the report was saved: no\n", null), {
    ok: false,
    title: "Weekly check-in failed",
    body: "Details are in logs/scheduled-run.log.",
  });
});

test("a non-zero exit code is a failure", () => {
  const result = outcome(1, "saved: reports/2026-12-26.md\n", null);
  assert.equal(result.ok, false);
  assert.equal(result.title, "Weekly check-in failed");
});

test("a warning is added to the end of both bodies", () => {
  const warning = "The project folder had uncommitted changes.";
  assert.equal(
    outcome(0, "saved: reports/a.md\n", warning).body,
    `reports/a.md ${warning}`,
  );
  assert.equal(outcome(1, "", warning).body, `Details are in logs/scheduled-run.log. ${warning}`);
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

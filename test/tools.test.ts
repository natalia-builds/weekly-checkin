import assert from "node:assert/strict";
import { test } from "node:test";
import { guarded } from "../src/tools.ts";

test("guarded refuses a repository that is not listed, without doing the work", async () => {
  let called = false;
  const result = await guarded(["a/b"], "c/d", async () => {
    called = true;
  });
  assert.deepEqual(result, {
    content: [{ type: "text", text: "c/d is not in repos.json" }],
    isError: true,
  });
  assert.equal(called, false);
});

test("guarded returns the result as JSON text", async () => {
  const result = await guarded(["a/b"], "a/b", async () => ({ n: 1 }));
  assert.deepEqual(result, { content: [{ type: "text", text: '{"n":1}' }] });
});

test("guarded turns a failure into an error result", async () => {
  const result = await guarded(["a/b"], "a/b", async () => {
    throw new Error("GitHub is down");
  });
  assert.deepEqual(result, {
    content: [{ type: "text", text: "GitHub is down" }],
    isError: true,
  });
});

test("a successful result is passed on, and the answer is the same", async () => {
  const seen: unknown[] = [];
  const work = async () => ({ n: 1 });
  const answer = await guarded(["a/b"], "a/b", work, (repo, result) => seen.push([repo, result]));
  assert.deepEqual(seen, [["a/b", { n: 1 }]]);
  assert.deepEqual(answer, await guarded(["a/b"], "a/b", work));
});

test("nothing is passed on after a failure or a refusal", async () => {
  let calls = 0;
  const count = () => calls++;
  const fail = async (): Promise<never> => {
    throw new Error("GitHub is down");
  };
  const failed = await guarded(["a/b"], "a/b", fail, count);
  const refused = await guarded(["a/b"], "c/d", async () => 1, count);
  assert.equal(calls, 0);
  assert.deepEqual(failed, await guarded(["a/b"], "a/b", fail));
  assert.deepEqual(refused, await guarded(["a/b"], "c/d", async () => 1));
});

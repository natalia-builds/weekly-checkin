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

import assert from "node:assert/strict";
import { test } from "node:test";
import { requireGhToken } from "../src/github.ts";

test("a missing token throws", () => {
  assert.throws(() => requireGhToken({}), /GH_TOKEN is missing or empty/);
});

test("an empty token throws", () => {
  assert.throws(() => requireGhToken({ GH_TOKEN: "" }), /GH_TOKEN is missing or empty/);
});

test("a set token is returned", () => {
  assert.equal(requireGhToken({ GH_TOKEN: "test-token" }), "test-token");
});

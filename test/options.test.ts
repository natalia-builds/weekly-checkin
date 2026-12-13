import assert from "node:assert/strict";
import { test } from "node:test";
import { agentOptions, ALLOWED_TOOLS, BLOCKED_TOOLS } from "../src/options.ts";

test("the run's options keep every restriction", () => {
  const options = agentOptions(["o/r"], { ANTHROPIC_API_KEY: "k" });
  assert.deepEqual(options.tools, []);
  assert.equal(options.permissionMode, "dontAsk");
  assert.deepEqual(options.allowedTools, ALLOWED_TOOLS);
  assert.deepEqual(ALLOWED_TOOLS, [
    "mcp__github__get_repo_snapshot",
    "mcp__github__get_stalled_issues",
    "mcp__github__get_item_detail",
  ]);
  for (const name of BLOCKED_TOOLS) assert.ok(options.disallowedTools?.includes(name), name);
  assert.equal(options.strictMcpConfig, true);
  assert.deepEqual(options.settingSources, []);
  assert.deepEqual(options.settings, { autoMemoryEnabled: false });
  assert.equal(options.maxBudgetUsd, 0.5);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { agentEnv } from "../src/env.ts";

test("a missing key throws", () => {
  assert.throws(() => agentEnv({}), /ANTHROPIC_API_KEY/);
});

test("an empty key throws", () => {
  assert.throws(() => agentEnv({ ANTHROPIC_API_KEY: "" }), /ANTHROPIC_API_KEY/);
});

test("the server address, other credentials and provider switches are removed", () => {
  const result = agentEnv({
    ANTHROPIC_API_KEY: "test-key",
    ANTHROPIC_BASE_URL: "https://example.com",
    ANTHROPIC_AUTH_TOKEN: "x",
    CLAUDE_CODE_OAUTH_TOKEN: "x",
    CLAUDE_CODE_USE_BEDROCK: "1",
    CLAUDE_CODE_USE_VERTEX: "1",
    CLAUDE_CODE_USE_FOUNDRY: "1",
  });
  assert.deepEqual(result, { ANTHROPIC_API_KEY: "test-key", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" });
});

test("GitHub tokens are removed", () => {
  const result = agentEnv({
    ANTHROPIC_API_KEY: "test-key",
    GH_TOKEN: "x",
    GITHUB_TOKEN: "x",
    GH_ENTERPRISE_TOKEN: "x",
    GITHUB_ENTERPRISE_TOKEN: "x",
  });
  assert.deepEqual(result, { ANTHROPIC_API_KEY: "test-key", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" });
});

test("auto-memory is turned off even if the input turns it on", () => {
  const result = agentEnv({ ANTHROPIC_API_KEY: "test-key", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0" });
  assert.equal(result.CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1");
});

test("other variables are kept and the input is not changed", () => {
  const input = {
    ANTHROPIC_API_KEY: "test-key",
    ANTHROPIC_AUTH_TOKEN: "x",
    PATH: "/usr/bin",
    HOME: "/home/example",
  };
  const result = agentEnv(input);
  assert.equal(result.PATH, "/usr/bin");
  assert.equal(result.HOME, "/home/example");
  assert.equal(input.ANTHROPIC_AUTH_TOKEN, "x");
});

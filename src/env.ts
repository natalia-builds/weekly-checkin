// Kept from Claude's process: credentials and provider switches that would let a
// run use something other than the API key, the server address that would send
// the key elsewhere, and every GitHub token. The tools run in the Node process,
// which keeps GH_TOKEN. One variable is added: it turns off Claude Code's
// auto-memory, so private notes stay out of the agent's context.
const REMOVED = [
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_AUTH_TOKEN",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CODE_USE_BEDROCK",
  "CLAUDE_CODE_USE_VERTEX",
  "CLAUDE_CODE_USE_FOUNDRY",
  "GH_TOKEN",
  "GITHUB_TOKEN",
  "GH_ENTERPRISE_TOKEN",
  "GITHUB_ENTERPRISE_TOKEN",
];

/** Returns the environment for the agent, or throws if there is no API key. */
export function agentEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  if (!env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY is missing or empty. Start the agent with `npm start`, which reads the key from the Keychain.",
    );
  }
  const copy = { ...env };
  for (const name of REMOVED) delete copy[name];
  copy.CLAUDE_CODE_DISABLE_AUTO_MEMORY = "1";
  return copy;
}

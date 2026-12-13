// One agent run: read one repository through a read-only tool, then print the
// reply, the token counts and the cost.
import { query } from "@anthropic-ai/claude-agent-sdk";
import { loadRepos } from "./config.ts";
import { requireGhToken } from "./github.ts";
import { agentOptions, ALLOWED_TOOLS } from "./options.ts";

try {
  requireGhToken(process.env);
  const repos = loadRepos();
  const run = query({
    prompt: `Call get_repo_snapshot for ${repos[0]}. Then report, in a few short lines, the open pull requests with their age in days, the earliest open milestone with its open and closed issue counts, the CLAUDE.md size in bytes, and whether the README has a Roadmap. Report only what the tool returned.`,
    options: agentOptions(repos, process.env),
  });

  for await (const message of run) {
    if (message.type === "system" && message.subtype === "init") {
      console.log(`apiKeySource: ${message.apiKeySource}`);
      console.log(`model: ${message.model}`);
      console.log(`tools: ${JSON.stringify(message.tools)}`);
      if (message.apiKeySource !== "ANTHROPIC_API_KEY") {
        throw new Error("The run is not using ANTHROPIC_API_KEY. Stopped.");
      }
      if (JSON.stringify([...message.tools].sort()) !== JSON.stringify([...ALLOWED_TOOLS].sort())) {
        throw new Error(`Unexpected tools: ${message.tools.join(", ")}. Stopped.`);
      }
    } else if (message.type === "assistant") {
      for (const block of message.message.content) {
        if (block.type === "tool_use") {
          console.log(`tool call: ${block.name} ${JSON.stringify(block.input)}`);
        }
      }
    } else if (message.type === "result") {
      // A "success" result can still carry an error, such as a rejected key.
      if (message.subtype === "success") {
        console.log(`${message.is_error ? "error" : "reply"}: ${message.result}`);
      } else {
        console.log(`error: ${message.subtype}`);
      }
      for (const [model, usage] of Object.entries(message.modelUsage)) {
        console.log(
          `usage ${model}: input ${usage.inputTokens}, output ${usage.outputTokens}, cache read ${usage.cacheReadInputTokens}, cache write ${usage.cacheCreationInputTokens}, cost $${usage.costUSD}`,
        );
      }
      console.log(`total_cost_usd: ${message.total_cost_usd}`);
      if (message.is_error) process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

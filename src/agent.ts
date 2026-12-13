// One agent run: read every repository in repos.json through three read-only
// tools, print the reply, the token counts and the cost, and save the report.
import { query } from "@anthropic-ai/claude-agent-sdk";
import { loadRepos } from "./config.ts";
import { requireGhToken } from "./github.ts";
import { agentOptions, ALLOWED_TOOLS } from "./options.ts";
import { buildReport, reportPath, reportPrompt, saveReport } from "./report.ts";

try {
  const startedAt = new Date();
  requireGhToken(process.env);
  const repos = loadRepos();
  const run = query({
    prompt: reportPrompt(repos),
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
      // A failed run saves no file, so nothing looks like a real report.
      if (message.subtype === "success" && !message.is_error) {
        try {
          const report = buildReport(startedAt, message.result, {
            models: message.modelUsage,
            totalCostUsd: message.total_cost_usd,
          });
          const path = reportPath(startedAt);
          saveReport(report, path);
          console.log(`saved: ${path}`);
        } catch (error) {
          console.error(error instanceof Error ? error.message : error);
          console.log(`reply: ${message.result}`);
          process.exitCode = 1;
        }
      }
      if (message.is_error) process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

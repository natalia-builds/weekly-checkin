// A first agent run: one prompt, no tools, then the reply and what it cost.
import { query } from "@anthropic-ai/claude-agent-sdk";
import { agentEnv } from "./env.ts";

try {
  const run = query({
    prompt: "In one sentence, what is a pull request?",
    options: {
      model: "claude-haiku-5-5",
      tools: [], // no built-in tools
      settingSources: [], // no user or project settings, and no CLAUDE.md
      persistSession: false,
      maxBudgetUsd: 0.5,
      maxTurns: 15,
      env: agentEnv(process.env),
    },
  });

  for await (const message of run) {
    if (message.type === "system" && message.subtype === "init") {
      console.log(`apiKeySource: ${message.apiKeySource}`);
      console.log(`model: ${message.model}`);
      console.log(`tools: ${JSON.stringify(message.tools)}`);
      if (message.apiKeySource !== "ANTHROPIC_API_KEY") {
        throw new Error("The run is not using ANTHROPIC_API_KEY. Stopped.");
      }
    } else if (message.type === "result") {
      // A "success" result can still carry an error, such as a rejected key.
      if (message.subtype === "success") {
        console.log(`${message.is_error ? "error" : "reply"}: ${message.result}`);
      } else {
        console.log(`error: ${message.subtype}`);
      }
      console.log(`total_cost_usd: ${message.total_cost_usd}`);
      if (message.is_error) process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

// The permission settings for every run, in one place so that the check in
// check-refusals.ts tests the same ones the agent uses.
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { agentEnv } from "./env.ts";
import { makeGithubServer, type ResultListener } from "./tools.ts";

export const ALLOWED_TOOLS = [
  "mcp__github__get_repo_snapshot",
  "mcp__github__get_stalled_issues",
  "mcp__github__get_item_detail",
];

// Files, shell, network and subagents.
export const BLOCKED_TOOLS = [
  "Bash",
  "Read",
  "Write",
  "Edit",
  "NotebookEdit",
  "Glob",
  "Grep",
  "WebFetch",
  "WebSearch",
  "Agent",
];

export function agentOptions(repos: string[], env: NodeJS.ProcessEnv, onResult?: ResultListener): Options {
  return {
    model: "claude-haiku-5-5",
    tools: [], // no built-in tools
    mcpServers: { github: makeGithubServer(repos, onResult) },
    strictMcpConfig: true, // no MCP servers from settings or plugins
    allowedTools: ALLOWED_TOOLS,
    disallowedTools: BLOCKED_TOOLS,
    permissionMode: "dontAsk", // anything not pre-approved is denied
    settingSources: [], // no user or project settings, and no CLAUDE.md
    // Stops the SDK loading Claude Code's auto-memory into the agent's context.
    settings: { autoMemoryEnabled: false },
    persistSession: false,
    maxBudgetUsd: 0.5,
    maxTurns: 15,
    env: agentEnv(env),
  };
}

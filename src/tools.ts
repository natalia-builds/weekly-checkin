// The agent's custom tools. Each one only reads.
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { checkRepo } from "./config.ts";
import { getRepoSnapshot } from "./snapshot.ts";

export function makeGithubServer(allowed: string[]) {
  const getRepoSnapshotTool = tool(
    "get_repo_snapshot",
    "Read-only summary of one GitHub repository: open pull requests with age in days, the earliest open milestone with issue counts, CLAUDE.md size in bytes, and whether the README has a Roadmap heading.",
    { repo: z.string().describe("owner/name, from the list in the prompt") },
    async ({ repo }) => {
      try {
        checkRepo(repo, allowed);
        const snapshot = await getRepoSnapshot(repo, new Date());
        return { content: [{ type: "text", text: JSON.stringify(snapshot) }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { content: [{ type: "text", text: message }], isError: true };
      }
    },
  );
  return createSdkMcpServer({ name: "github", version: "1.0.0", tools: [getRepoSnapshotTool] });
}

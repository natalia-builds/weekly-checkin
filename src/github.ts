// Read-only access to the GitHub API through `gh`, with a read-only token.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * Returns the token, or throws. Without GH_TOKEN, `gh` would quietly fall back
 * to the stored login, which can write.
 */
export function requireGhToken(env: NodeJS.ProcessEnv): string {
  if (!env.GH_TOKEN) {
    throw new Error(
      "GH_TOKEN is missing or empty. Start with `npm start`, which reads the read-only token from the Keychain.",
    );
  }
  return env.GH_TOKEN;
}

/**
 * GETs one API path. Returns null when GitHub answers 404.
 *
 * No field, input or method flag is ever passed to `gh api`: any of them would
 * turn the call into a write. execFile runs `gh` directly, with no shell, so
 * nothing in the path is read as a command.
 */
export async function ghApi(path: string, raw = false): Promise<string | null> {
  requireGhToken(process.env);
  const args = ["api", path];
  if (raw) args.push("-H", "Accept: application/vnd.github.raw");
  try {
    // A full page of pull requests is larger than the default 1 MB buffer.
    const { stdout } = await run("gh", args, { maxBuffer: 20 * 1024 * 1024 });
    return stdout;
  } catch (error) {
    const { stderr, message } = error as Error & { stderr?: string };
    if (stderr?.includes("HTTP 404")) return null;
    throw new Error((stderr || message).split("\n")[0], { cause: error });
  }
}

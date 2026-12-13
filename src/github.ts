// Read-only access to the GitHub API through the existing `gh` login.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * GETs one API path. Returns null when GitHub answers 404.
 *
 * No field, input or method flag is ever passed to `gh api`: any of them would
 * turn the call into a write. execFile runs `gh` directly, with no shell, so
 * nothing in the path is read as a command.
 */
export async function ghApi(path: string, raw = false): Promise<string | null> {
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

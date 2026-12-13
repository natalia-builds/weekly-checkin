// The repositories the agent may read, listed in repos.json.
import { readFileSync } from "node:fs";

const REPO_NAME = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function loadRepos(path = "repos.json"): string[] {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    throw new Error(`Could not read ${path}.`, { cause: error });
  }
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch (error) {
    throw new Error(`${path} is not valid JSON.`, { cause: error });
  }
  if (!Array.isArray(list)) throw new Error(`${path} must be an array of "owner/name" strings.`);
  if (list.length === 0) throw new Error(`${path} lists no repositories.`);
  for (const entry of list) {
    // "." and ".." fit the pattern but would change the API path.
    const dotsOnly = typeof entry === "string" && entry.split("/").some((part) => /^\.+$/.test(part));
    if (typeof entry !== "string" || !REPO_NAME.test(entry) || dotsOnly) {
      throw new Error(`${path} has an entry that is not "owner/name": ${JSON.stringify(entry)}`);
    }
  }
  return list;
}

export function checkRepo(repo: string, allowed: string[]): void {
  if (!allowed.includes(repo)) throw new Error(`${repo} is not in repos.json`);
}

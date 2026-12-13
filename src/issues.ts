// Turns GitHub's answers about issues into short summaries: the stalled ones in
// a repository, and the detail of one issue or pull request.
import { ghApi } from "./github.ts";

export const STALE_DAYS = 21;

const DAY_MS = 86_400_000;
const COMMENT_CHARS = 500;
const LAST_COMMENTS = 3;

type Item = {
  number: number;
  title: string;
  state: string;
  labels: { name: string }[];
  updated_at: string;
  html_url: string;
  comments: number;
  pull_request?: object; // present only on pull requests
};

type Comment = { user: { login: string }; created_at: string; body: string };

const labelNames = (item: Item) => item.labels.map((label) => label.name);

/** Open issues with no activity for more than `days`, least recently updated first. */
export function summarizeStalled(items: Item[], now: Date, days = STALE_DAYS) {
  const age = (item: Item) => now.getTime() - Date.parse(item.updated_at);
  return items
    .filter((item) => !item.pull_request && age(item) > days * DAY_MS)
    .sort((a, b) => age(b) - age(a))
    .map((item) => ({
      number: item.number,
      title: item.title,
      labels: labelNames(item),
      daysSinceUpdate: Math.floor(age(item) / DAY_MS),
      comments: item.comments,
    }));
}

export async function getStalledIssues(repo: string, now: Date, api = ghApi) {
  // This list holds pull requests too, least recently updated first, so the
  // most stalled issues are always on the first page.
  const page = await api(`repos/${repo}/issues?state=open&sort=updated&direction=asc&per_page=100`);
  if (page === null) {
    throw new Error(`GitHub returned 404 for ${repo}. Check the name, and that the repository is public: the token reads public repositories only.`);
  }
  const items: Item[] = JSON.parse(page);
  return {
    repo,
    checkedAt: now.toISOString(),
    staleAfterDays: STALE_DAYS,
    stalledIssues: summarizeStalled(items, now),
    more: items.length === 100,
  };
}

/** The first 500 characters, counted so that an emoji is never cut in half. */
export function trimComment(body: string): string {
  const characters = Array.from(body);
  if (characters.length <= COMMENT_CHARS) return body;
  return `${characters.slice(0, COMMENT_CHARS).join("")}…`;
}

export function summarizeItem(item: Item, comments: Comment[]) {
  return {
    number: item.number,
    kind: item.pull_request ? "pull request" : "issue",
    state: item.state,
    title: item.title,
    labels: labelNames(item),
    updatedAt: item.updated_at,
    url: item.html_url,
    lastComments: comments.slice(-LAST_COMMENTS).map((comment) => ({
      author: comment.user.login,
      createdAt: comment.created_at,
      text: trimComment(comment.body),
    })),
  };
}

export async function getItemDetail(repo: string, number: number, now: Date, api = ghApi) {
  const read = async (path: string) => {
    const answer = await api(path);
    if (answer === null) throw new Error(`#${number} was not found in ${repo}`);
    return JSON.parse(answer);
  };
  const item: Item = await read(`repos/${repo}/issues/${number}`);
  let comments: Comment[] = [];
  if (item.comments > 0) {
    // Comments come oldest first, so the newest are on the last page.
    const readPage = (page: number): Promise<Comment[]> =>
      read(`repos/${repo}/issues/${number}/comments?per_page=100&page=${page}`);
    const lastPage = Math.ceil(item.comments / 100);
    comments = await readPage(lastPage);
    if (comments.length < LAST_COMMENTS && lastPage > 1) {
      comments = [...(await readPage(lastPage - 1)), ...comments];
    }
  }
  return { ...summarizeItem(item, comments), repo, checkedAt: now.toISOString() };
}

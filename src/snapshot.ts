// Turns GitHub's answers into a short summary of one repository.
import { ghApi } from "./github.ts";

type Pull = { number: number; title: string; draft: boolean; created_at: string };

type Milestone = {
  number: number;
  title: string;
  due_on: string | null;
  open_issues: number;
  closed_issues: number;
};

/** Open pull requests with their age in whole days, oldest first. */
export function summarizePulls(pulls: Pull[], now: Date) {
  return [...pulls]
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .map((pull) => ({
      number: pull.number,
      title: pull.title,
      draft: pull.draft,
      ageDays: Math.floor((now.getTime() - Date.parse(pull.created_at)) / 86_400_000),
    }));
}

/** The earliest due date wins; with no due dates, the lowest number. */
export function pickEarliestMilestone(milestones: Milestone[]) {
  const due = (milestone: Milestone) =>
    milestone.due_on ? Date.parse(milestone.due_on) : Number.MAX_SAFE_INTEGER;
  const [first] = [...milestones].sort((a, b) => due(a) - due(b) || a.number - b.number);
  if (!first) return null;
  return { title: first.title, openIssues: first.open_issues, closedIssues: first.closed_issues };
}

/** True only for a Roadmap heading, not the word in a sentence. */
export function hasRoadmap(readme: string): boolean {
  return /^#{1,6}\s+Roadmap\b/im.test(readme);
}

export async function getRepoSnapshot(repo: string, now: Date, api = ghApi) {
  const [pulls, milestones, claudeMd, readme] = await Promise.all([
    api(`repos/${repo}/pulls?state=open&per_page=100`),
    api(`repos/${repo}/milestones?state=open&per_page=100`),
    api(`repos/${repo}/contents/CLAUDE.md`),
    api(`repos/${repo}/readme`, true),
  ]);
  // A missing file is a finding. A missing list means the repository itself
  // could not be read.
  if (pulls === null || milestones === null) {
    throw new Error(`GitHub returned 404 for ${repo}. Check the name, and that the repository is public: the token reads public repositories only.`);
  }
  return {
    repo,
    checkedAt: now.toISOString(),
    openPullRequests: summarizePulls(JSON.parse(pulls), now),
    earliestOpenMilestone: pickEarliestMilestone(JSON.parse(milestones)),
    claudeMdBytes: claudeMd === null ? null : (JSON.parse(claudeMd).size as number),
    readmeHasRoadmap: readme === null ? null : hasRoadmap(readme),
  };
}

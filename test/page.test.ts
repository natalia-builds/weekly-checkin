import assert from "node:assert/strict";
import { test } from "node:test";
import { findFlags, unchecked, type Facts, type Snapshot, type Stalled } from "../src/facts.ts";
import { renderPage, type PageInput } from "../src/page.ts";

const A = "me/alpha";
const B = "me/beta";
const C = "me/gamma";

function snapshot(repo: string, changes: Partial<Snapshot> = {}): Snapshot {
  return {
    repo,
    checkedAt: "2027-01-02T19:00:00.000Z",
    openPullRequests: [],
    earliestOpenMilestone: { title: "1. First", openIssues: 1, closedIssues: 2 },
    claudeMdBytes: 100,
    readmeHasRoadmap: true,
    ...changes,
  };
}

function stalled(repo: string, issues: { number: number; title?: string; days?: number }[] = []): Stalled {
  return {
    repo,
    checkedAt: "2027-01-02T19:00:00.000Z",
    staleAfterDays: 21,
    stalledIssues: issues.map(({ number, title = `Issue ${number}`, days = 30 }) => ({
      number,
      title,
      labels: [],
      daysSinceUpdate: days,
      comments: 0,
    })),
    more: false,
  };
}

const pull = (number: number, ageDays: number, title = `Pull ${number}`) => ({ number, title, draft: false, ageDays });

const entry = (repo: string, changes: Partial<Snapshot> = {}, issues: Parameters<typeof stalled>[1] = []) => ({
  snapshot: snapshot(repo, changes),
  stalled: stalled(repo, issues),
});

/** The page for these facts, with every flag new unless `changes` says otherwise. */
function page(facts: Facts, changes: Partial<PageInput> = {}): string {
  const repos = changes.repos ?? Object.keys(facts);
  const flags = findFlags(facts, repos);
  return renderPage({
    // Local time, so the test passes in any time zone.
    date: new Date(2026, 11, 26, 11, 0),
    repos,
    facts,
    flags,
    fresh: flags,
    uncheckedRepos: unchecked(facts, repos),
    firstRun: false,
    ...changes,
  });
}

const sectionOf = (html: string, name: string) =>
  html.split("<section").find((section) => section.includes(`<h2>${name}</h2>`)) ?? "";

test("shows the date, the time and how many repositories need attention", () => {
  const html = page({ [A]: entry(A, {}, [{ number: 1 }]), [B]: entry(B) });

  assert.match(html, /<title>Weekly check-in, 26 December 2026<\/title>/);
  assert.match(html, /Saturday 26 December 2026, 11:00 AM/);
  assert.match(html, /1 of 2 repositories need attention\./);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /content="default-src 'none'; style-src 'unsafe-inline'"/);
});

test("shows markup and quotation marks in titles as text", () => {
  const title = `<script>alert("x")</script> & 'y'`;
  const html = page({
    [A]: {
      snapshot: snapshot(A, {
        openPullRequests: [pull(2, 20, title)],
        earliestOpenMilestone: { title, openIssues: 1, closedIssues: 0 },
      }),
      stalled: stalled(A, [{ number: 1, title }]),
    },
  });

  const escaped = "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;";
  assert.ok(html.includes(`#1 ${escaped}`));
  assert.ok(html.includes(`#2 ${escaped}`));
  assert.ok(html.includes(`Milestone: ${escaped}`));
  assert.doesNotMatch(html, /<script/i);
});

test("loads and runs nothing", () => {
  const html = page({ [A]: entry(A, { openPullRequests: [pull(2, 20)] }, [{ number: 1 }]) });

  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /src=/i);
  assert.doesNotMatch(html, /@import/i);
  assert.doesNotMatch(html, /url\(/i);
  assert.doesNotMatch(html, /<link/i);
});

test("links to the issue and the pull request, with the full title", () => {
  const title = "A title that is long enough to be cut short in the notification but not on the page";
  const html = page({ [A]: entry(A, { openPullRequests: [pull(2, 20)] }, [{ number: 1, title }]) });

  assert.ok(html.includes(`<a href="https://github.com/me/alpha/issues/1">#1 ${title}</a>`));
  assert.ok(html.includes('<a href="https://github.com/me/alpha/pull/2">#2 Pull 2</a>'));
  assert.doesNotMatch(html, /…/);
});

test("makes no link for an unlisted repository or a number that is not whole", () => {
  const facts = { [A]: entry(A, {}, [{ number: 1.5 }]) };

  assert.doesNotMatch(page(facts), /<a /);
});

test("says why each new item is new and in which repository", () => {
  const html = page({ [A]: entry(A, { openPullRequests: [pull(2, 15)], claudeMdBytes: null }, [{ number: 1, days: 27 }]) });
  const news = sectionOf(html, "New since the last scheduled run");

  assert.match(news, /#1 Issue 1<\/a><\/p><p>Stalled: no activity for 27 days\. In alpha\./);
  assert.match(news, /#2 Pull 2<\/a><\/p><p>Pull request open for 15 days\. In alpha\./);
  // No number, so the flag's text and no link.
  assert.match(news, /<li><p>alpha has no CLAUDE\.md<\/p><\/li>/);
});

test("says when nothing is new, and on a first run", () => {
  const facts = { [A]: entry(A, {}, [{ number: 1 }]) };

  assert.match(sectionOf(page(facts, { fresh: [] }), "New since the last scheduled run"), /<p>Nothing new\.<\/p>/);
  assert.match(
    sectionOf(page(facts, { fresh: [], firstRun: true }), "New since the last scheduled run"),
    /First run, so nothing to compare with yet\./,
  );
});

test("orders the sections by urgency, then as the repositories are listed", () => {
  const D = "me/delta";
  const html = page({
    [A]: entry(A),
    [B]: entry(B, { readmeHasRoadmap: false }),
    [C]: entry(C, {}, [{ number: 1 }]),
    [D]: entry(D, { openPullRequests: [pull(2, 20)] }),
  });
  const names = [...html.matchAll(/<h2>(.*?)<\/h2>/g)].map((match) => match[1]);

  assert.deepEqual(names, ["New since the last scheduled run", "gamma", "delta", "beta", "alpha"]);
  assert.match(sectionOf(html, "gamma"), /<strong>Needs attention\.<\/strong> 1 stalled issue\./);
  assert.match(sectionOf(html, "beta"), /<strong>Worth a look\.<\/strong> No README Roadmap\./);
  assert.match(
    sectionOf(html, "alpha"),
    /<strong>Nothing to flag\.<\/strong> No stalled issues, and no pull request open more than 14 days\./,
  );
});

test("names every kind of flag in one sentence", () => {
  const html = page({ [A]: entry(A, { claudeMdBytes: 9000 }, [1, 2, 3, 4].map((number) => ({ number }))) });

  assert.match(html, /4 stalled issues, and CLAUDE\.md is over the size limit\./);
});

test("lists one and several stalled issues and open pull requests", () => {
  const one = page({ [A]: entry(A, { openPullRequests: [pull(2, 1)] }, [{ number: 1, days: 30 }]) });
  assert.match(one, /<summary>Show the 1 stalled issue<\/summary>/);
  assert.match(one, /<summary>Show the 1 open pull request<\/summary>/);
  assert.match(one, /<span>30 days<\/span>/);
  assert.match(one, /<span>1 day<\/span>/);

  const several = page({
    [A]: entry(A, { openPullRequests: [pull(3, 1), pull(4, 20)] }, [{ number: 1 }, { number: 2 }]),
  });
  assert.match(several, /<summary>Show the 2 stalled issues<\/summary>/);
  assert.match(several, /<summary>Show the 2 open pull requests<\/summary>/);
});

test("has no list to show when there is nothing to list", () => {
  assert.doesNotMatch(page({ [A]: entry(A) }), /<details>/);
});

test("says when a repository could not be fully checked", () => {
  const nothing = sectionOf(page({ [A]: {} }), "alpha");
  assert.match(nothing, /Could not be fully checked this week\./);
  assert.doesNotMatch(nothing, /<strong>|milestone|No stalled issues/i);

  const some = sectionOf(page({ [A]: { stalled: stalled(A, [{ number: 1 }]) } }), "alpha");
  assert.match(some, /<strong>Needs attention\.<\/strong>/);
  assert.match(some, /Could not be fully checked this week\./);
});

test("puts an unchecked repository with no flags above those with nothing to flag", () => {
  const D = "me/delta";
  const E = "me/epsilon";
  const html = page({
    [A]: entry(A),
    [B]: {},
    [C]: entry(C, { readmeHasRoadmap: false }),
    [D]: { stalled: stalled(D) },
    [E]: { stalled: stalled(E, [{ number: 1 }]) },
  });
  const names = [...html.matchAll(/<h2>(.*?)<\/h2>/g)].map((match) => match[1]);

  // One with flags keeps the place its flags give it, checked fully or not.
  assert.deepEqual(names.slice(1), ["epsilon", "gamma", "beta", "delta", "alpha"]);
});

test("shows the earliest open milestone, or says there is none", () => {
  assert.match(page({ [A]: entry(A) }), /Milestone: 1\. First \(1 open, 2 closed\)/);
  assert.match(page({ [A]: entry(A, { earliestOpenMilestone: null }) }), /<p class="soft">No open milestone\.<\/p>/);
});

test("has one h1 and skips no heading level", () => {
  const html = page({ [A]: entry(A, {}, [{ number: 1 }]), [B]: entry(B) });
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((match) => Number(match[1]));

  assert.equal(levels.filter((level) => level === 1).length, 1);
  assert.equal(levels[0], 1);
  levels.slice(1).forEach((level, i) => assert.ok(level <= levels[i] + 1));
});

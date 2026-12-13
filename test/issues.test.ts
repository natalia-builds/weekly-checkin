import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getItemDetail,
  getStalledIssues,
  summarizeItem,
  summarizeStalled,
  trimComment,
} from "../src/issues.ts";

const now = new Date("2026-03-30T12:00:00Z");

function daysAgo(days: number): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

function item(number: number, days: number, extra: object = {}) {
  return {
    number,
    title: `Issue ${number}`,
    state: "open",
    labels: [{ name: "bug" }],
    updated_at: daysAgo(days),
    html_url: `https://github.com/o/r/issues/${number}`,
    comments: 0,
    ...extra,
  };
}

function comment(n: number) {
  return { user: { login: `user${n}` }, created_at: daysAgo(1), body: `Comment ${n}` };
}

test("stalled issues: no pull requests or recent ones, least recently updated first", () => {
  const items = [
    item(1, 22),
    item(2, 21),
    item(3, 40),
    item(4, 90, { pull_request: {} }),
    item(5, 2),
  ];
  assert.deepEqual(summarizeStalled(items, now), [
    { number: 3, title: "Issue 3", labels: ["bug"], daysSinceUpdate: 40, comments: 0 },
    { number: 1, title: "Issue 1", labels: ["bug"], daysSinceUpdate: 22, comments: 0 },
  ]);
});

test("getStalledIssues asks for the least recently updated issues first", async () => {
  const paths: string[] = [];
  const api = async (path: string) => {
    paths.push(path);
    return JSON.stringify([item(1, 30)]);
  };
  const result = await getStalledIssues("o/r", now, api);
  assert.deepEqual(paths, ["repos/o/r/issues?state=open&sort=updated&direction=asc&per_page=100"]);
  assert.equal(result.repo, "o/r");
  assert.equal(result.checkedAt, now.toISOString());
  assert.equal(result.staleAfterDays, 21);
  assert.equal(result.stalledIssues.length, 1);
});

test("getStalledIssues sets more only when the page is full", async () => {
  const page = (length: number) => async () =>
    JSON.stringify(Array.from({ length }, (_, index) => item(index + 1, 30)));
  assert.equal((await getStalledIssues("o/r", now, page(100))).more, true);
  assert.equal((await getStalledIssues("o/r", now, page(99))).more, false);
});

test("getStalledIssues throws when the repository cannot be read", async () => {
  await assert.rejects(getStalledIssues("o/r", now, async () => null), /404 for o\/r/);
});

test("trimComment cuts only past 500 characters", () => {
  assert.equal(trimComment("a".repeat(500)), "a".repeat(500));
  assert.equal(trimComment("a".repeat(501)), `${"a".repeat(500)}…`);
});

test("trimComment does not split an emoji at the cut", () => {
  const body = `${"a".repeat(499)}🙂b`;
  assert.equal(trimComment(body), `${"a".repeat(499)}🙂…`);
});

test("summarizeItem marks pull requests and keeps the last 3 comments", () => {
  const summary = summarizeItem(item(7, 5, { pull_request: {} }), [1, 2, 3, 4].map(comment));
  assert.equal(summary.kind, "pull request");
  assert.deepEqual(summary.lastComments, [
    { author: "user2", createdAt: daysAgo(1), text: "Comment 2" },
    { author: "user3", createdAt: daysAgo(1), text: "Comment 3" },
    { author: "user4", createdAt: daysAgo(1), text: "Comment 4" },
  ]);
});

test("summarizeItem reports an issue's fields", () => {
  assert.deepEqual(summarizeItem(item(7, 5), []), {
    number: 7,
    kind: "issue",
    state: "open",
    title: "Issue 7",
    labels: ["bug"],
    updatedAt: daysAgo(5),
    url: "https://github.com/o/r/issues/7",
    lastComments: [],
  });
});

/** An api with one item and `count` comments, recording the paths asked for. */
function fakeApi(count: number) {
  const paths: string[] = [];
  const all = Array.from({ length: count }, (_, index) => comment(index + 1));
  const api = async (path: string) => {
    paths.push(path);
    const page = /comments\?per_page=100&page=(\d+)$/.exec(path);
    if (!page) return JSON.stringify(item(7, 30, { comments: count }));
    const start = (Number(page[1]) - 1) * 100;
    return JSON.stringify(all.slice(start, start + 100));
  };
  return { api, paths };
}

test("getItemDetail with no comments fetches none", async () => {
  const { api, paths } = fakeApi(0);
  const detail = await getItemDetail("o/r", 7, now, api);
  assert.deepEqual(paths, ["repos/o/r/issues/7"]);
  assert.equal(detail.repo, "o/r");
  assert.equal(detail.checkedAt, now.toISOString());
  assert.deepEqual(detail.lastComments, []);
});

test("getItemDetail reaches back a page when the last one is short", async () => {
  const { api, paths } = fakeApi(101);
  const detail = await getItemDetail("o/r", 7, now, api);
  assert.deepEqual(paths.slice(1), [
    "repos/o/r/issues/7/comments?per_page=100&page=2",
    "repos/o/r/issues/7/comments?per_page=100&page=1",
  ]);
  assert.deepEqual(
    detail.lastComments.map((entry) => entry.author),
    ["user99", "user100", "user101"],
  );
});

test("getItemDetail throws when the item is not found", async () => {
  await assert.rejects(getItemDetail("o/r", 7, now, async () => null), {
    message: "#7 was not found in o/r",
  });
});

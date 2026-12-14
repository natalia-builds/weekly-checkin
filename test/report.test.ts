import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { buildReport, reportPath, reportPrompt, saveReport, type RunUsage } from "../src/report.ts";

const folder = mkdtempSync(join(tmpdir(), "weekly-checkin-"));
after(() => rmSync(folder, { recursive: true }));

// Built from local parts, so the expected names hold in every time zone.
const date = new Date(2026, 0, 5);

test("reportPath uses the local date and counts up instead of reusing a name", () => {
  const reports = join(folder, "names");
  assert.equal(reportPath(date, reports), join(reports, "2026-01-05.md"));
  saveReport("first", join(reports, "2026-01-05.md"));
  assert.equal(reportPath(date, reports), join(reports, "2026-01-05-2.md"));
  saveReport("second", join(reports, "2026-01-05-2.md"));
  assert.equal(reportPath(date, reports), join(reports, "2026-01-05-3.md"));
});

test("saveReport refuses to overwrite a file", () => {
  const path = join(folder, "existing.md");
  writeFileSync(path, "original");
  assert.throws(() => saveReport("replacement", path), /EEXIST/);
  assert.equal(readFileSync(path, "utf8"), "original");
});

test("saveReport creates a missing folder", () => {
  const path = join(folder, "missing", "deeper", "report.md");
  saveReport("text", path);
  assert.equal(readFileSync(path, "utf8"), "text");
});

test("buildReport adds the title and the Run section around the reply", () => {
  const usage: RunUsage = {
    models: {
      "claude-haiku-5-5": {
        inputTokens: 10,
        outputTokens: 20,
        cacheReadInputTokens: 30,
        cacheCreationInputTokens: 40,
        costUSD: 0.0051,
      },
      "other-model": {
        inputTokens: 1,
        outputTokens: 2,
        cacheReadInputTokens: 3,
        cacheCreationInputTokens: 4,
        costUSD: 0.001,
      },
    },
    totalCostUsd: 0.0061,
  };
  const report = buildReport(date, "\n\n## owner/name\n\nNothing to flag\n\n", usage);
  assert.ok(report.startsWith("# Weekly check-in, 2026-01-05\n\n## owner/name\n\nNothing to flag\n\n## Run\n"));
  assert.ok(
    report.endsWith(
      [
        "## Run",
        "",
        `- Run time: ${date.toISOString()}`,
        "- claude-haiku-5-5: input 10, output 20, cache read 30, cache write 40, cost $0.0051",
        "- other-model: input 1, output 2, cache read 3, cache write 4, cost $0.001",
        "- Total cost: $0.0061",
        "",
      ].join("\n"),
    ),
  );
});

test("reportPrompt names every repository and the thresholds", () => {
  const prompt = reportPrompt(["a/one", "b/two", "c/three"]);
  for (const text of [
    "a/one",
    "b/two",
    "c/three",
    "14 days",
    "8,000 bytes",
    "Needs attention",
    "Worth a look",
    "Nothing to flag",
    "any stalled issue",
    "keep the order the repositories are listed in",
    "## Longest-stalled issue",
    "get_item_detail",
  ]) {
    assert.ok(prompt.includes(text), `the prompt lacks ${text}`);
  }
});

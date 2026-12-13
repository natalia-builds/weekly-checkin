import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { checkRepo, loadRepos } from "../src/config.ts";

const folder = mkdtempSync(join(tmpdir(), "weekly-checkin-"));
after(() => rmSync(folder, { recursive: true }));

function file(text: string): string {
  const path = join(folder, "repos.json");
  writeFileSync(path, text);
  return path;
}

test("a valid list loads", () => {
  assert.deepEqual(loadRepos(file('["owner/name", "a-b/c.d_e"]')), ["owner/name", "broken/on-purpose"]);
});

test("a missing file throws", () => {
  assert.throws(() => loadRepos(join(folder, "none.json")), /Could not read/);
});

test("text that is not JSON throws", () => {
  assert.throws(() => loadRepos(file("owner/name")), /not valid JSON/);
});

test("an empty array throws", () => {
  assert.throws(() => loadRepos(file("[]")), /no repositories/);
});

test("a non-array throws", () => {
  assert.throws(() => loadRepos(file('{"repo": "owner/name"}')), /must be an array/);
});

test("an entry that is not owner/name throws", () => {
  for (const entry of ['"a/b; rm -rf"', '"name-only"', '"a/b/c"', "7", '"../.."', '"owner/.."', '"./name"']) {
    assert.throws(() => loadRepos(file(`[${entry}]`)), /not "owner\/name"/);
  }
});

test("checkRepo throws for a name that is not on the list", () => {
  checkRepo("owner/name", ["owner/name"]);
  assert.throws(() => checkRepo("owner/other", ["owner/name"]), /owner\/other is not in repos\.json/);
});

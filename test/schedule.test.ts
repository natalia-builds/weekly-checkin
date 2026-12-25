import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildPlist, findOnPath, LABEL } from "../src/schedule.ts";

const holds = (...paths: string[]) => (path: string) => paths.includes(path);

const folders = { nodeDir: "/opt/node/bin", ghDir: "/opt/gh/bin", projectDir: "/Users/someone/project" };

test("a program is found in the second folder", () => {
  assert.equal(findOnPath("gh", "/first:/second", holds("/second/gh")), "/second");
});

test("a folder inside node_modules is skipped", () => {
  const found = holds("/p/node_modules/.bin/node", "/usr/local/bin/node");
  assert.equal(findOnPath("node", "/p/node_modules/.bin:/usr/local/bin", found), "/usr/local/bin");
});

test("an empty or relative PATH entry is skipped", () => {
  const found = holds("gh", "bin/gh", "/usr/local/bin/gh");
  assert.equal(findOnPath("gh", ":bin:/usr/local/bin", found), "/usr/local/bin");
});

test("a missing program is named", () => {
  assert.throws(() => findOnPath("gh", "/first:/second", holds()), { message: "Could not find gh." });
});

test("the job holds the label, the program, the folder and the time", () => {
  const plist = buildPlist(folders);
  assert.equal(LABEL, "com.weekly-checkin.report");
  assert.match(plist, /<key>Label<\/key>\s*<string>com\.weekly-checkin\.report<\/string>/);
  assert.match(
    plist,
    /<key>ProgramArguments<\/key>\s*<array>\s*<string>\/opt\/node\/bin\/node<\/string>\s*<string>src\/scheduled-run\.ts<\/string>\s*<\/array>/,
  );
  assert.match(plist, /<key>WorkingDirectory<\/key>\s*<string>\/Users\/someone\/project<\/string>/);
  assert.match(plist, /<key>Weekday<\/key>\s*<integer>6<\/integer>/);
  assert.match(plist, /<key>Hour<\/key>\s*<integer>11<\/integer>/);
  assert.match(plist, /<key>Minute<\/key>\s*<integer>0<\/integer>/);
  for (const key of ["StandardOutPath", "StandardErrorPath"]) {
    assert.match(
      plist,
      new RegExp(`<key>${key}</key>\\s*<string>/Users/someone/project/logs/launchd\\.log</string>`),
    );
  }
});

test("PATH is the only environment variable and holds each folder once", () => {
  assert.match(
    buildPlist(folders),
    /<key>EnvironmentVariables<\/key>\s*<dict>\s*<key>PATH<\/key>\s*<string>\/opt\/node\/bin:\/opt\/gh\/bin:\/usr\/bin:\/bin:\/usr\/sbin:\/sbin<\/string>\s*<\/dict>/,
  );
});

test("node and gh in one folder give one PATH entry", () => {
  const plist = buildPlist({ ...folders, nodeDir: "/opt/homebrew/bin", ghDir: "/opt/homebrew/bin" });
  assert.match(plist, /<string>\/opt\/homebrew\/bin:\/usr\/bin:\/bin:\/usr\/sbin:\/sbin<\/string>/);
});

test("a path with &, < or > and a space is escaped for XML", () => {
  const plist = buildPlist({ ...folders, projectDir: "/Users/someone/A & B <c>" });
  assert.match(plist, /<string>\/Users\/someone\/A &amp; B &lt;c&gt;<\/string>/);
  assert.match(plist, /<string>\/Users\/someone\/A &amp; B &lt;c&gt;\/logs\/launchd\.log<\/string>/);
});

test("the job does not run when loaded and holds no key or token", () => {
  const plist = buildPlist(folders);
  assert.doesNotMatch(plist, /RunAtLoad|ANTHROPIC_API_KEY|GH_TOKEN/);
});

test("macOS accepts the job file", () => {
  const folder = mkdtempSync(join(tmpdir(), "schedule-"));
  try {
    const file = join(folder, `${LABEL}.plist`);
    writeFileSync(file, buildPlist({ ...folders, projectDir: "/Users/someone/A & B <c>" }));
    // Throws with plutil's message if the file is not a valid property list.
    execFileSync("/usr/bin/plutil", ["-lint", file]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

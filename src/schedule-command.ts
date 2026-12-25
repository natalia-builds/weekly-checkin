// Turns the weekly launchd job on or off.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { buildPlist, findOnPath, LABEL } from "./schedule.ts";

const run = promisify(execFile);

const jobFile = join(homedir(), "Library", "LaunchAgents", `${LABEL}.plist`);
const domain = `gui/${process.getuid!()}`;
const service = `${domain}/${LABEL}`;

async function launchctl(...args: string[]): Promise<void> {
  await run("/bin/launchctl", args);
}

/** Unloads the job. A job that was not loaded is not an error. */
async function unload(): Promise<void> {
  try {
    await launchctl("bootout", service);
  } catch (error) {
    // `print` succeeds only for a loaded job, so this one is still scheduled.
    const loaded = await launchctl("print", service).then(() => true, () => false);
    if (loaded) throw error;
  }
}

async function on(): Promise<void> {
  const projectDir = join(import.meta.dirname, "..");
  const path = process.env.PATH ?? "";
  const plist = buildPlist({
    nodeDir: findOnPath("node", path, existsSync),
    ghDir: findOnPath("gh", path, existsSync),
    projectDir,
  });

  mkdirSync(join(projectDir, "logs"), { recursive: true });
  mkdirSync(dirname(jobFile), { recursive: true });
  writeFileSync(jobFile, plist);
  await run("/usr/bin/plutil", ["-lint", jobFile]);
  await unload();
  try {
    await launchctl("bootstrap", domain, jobFile);
  } catch (error) {
    // macOS loads the files in this folder at login, so this one still matters.
    console.error(`The job file is still at ${jobFile}. "npm run schedule:off" removes it.`);
    throw error;
  }

  console.log("The schedule is on. The report runs on Saturdays at 11:00 AM.");
  console.log(`Job file: ${jobFile}`);
  console.log('To turn it off: "npm run schedule:off"');
}

async function off(): Promise<void> {
  await unload();
  rmSync(jobFile, { force: true });
  console.log("The schedule is off.");
}

const args = process.argv.slice(2);
const word = args.length === 1 ? args[0] : undefined;
const command = word === "on" ? on : word === "off" ? off : undefined;

if (!command) {
  console.error('Give one argument, "on" or "off".');
  process.exitCode = 1;
} else {
  try {
    await command();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

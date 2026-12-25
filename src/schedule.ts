// What goes into the weekly launchd job. Nothing runs on import.
import { isAbsolute, join, sep } from "node:path";

export const LABEL = "com.weekly-checkin.report";

/**
 * The first folder in `pathValue` that holds `name`. Symbolic links are not
 * resolved, so the job keeps working after an update of the program.
 */
export function findOnPath(name: string, pathValue: string, exists: (path: string) => boolean): string {
  const found = pathValue.split(":").find(
    (folder) =>
      // launchd would not read a relative folder the way a shell does.
      isAbsolute(folder) &&
      // npm adds these to PATH for the scripts it runs.
      !folder.split(sep).includes("node_modules") &&
      exists(join(folder, name)),
  );
  if (found === undefined) throw new Error(`Could not find ${name}.`);
  return found;
}

function xml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** The job's property list: Saturdays at 11:00 AM local time. No key or token goes in it. */
export function buildPlist({ nodeDir, ghDir, projectDir }: { nodeDir: string; ghDir: string; projectDir: string }): string {
  const path = [...new Set([nodeDir, ghDir, "/usr/bin", "/bin", "/usr/sbin", "/sbin"])].join(":");
  const log = xml(join(projectDir, "logs", "launchd.log"));
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xml(join(nodeDir, "node"))}</string>
    <string>src/scheduled-run.ts</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${xml(projectDir)}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>${xml(path)}</string>
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Weekday</key>
    <integer>6</integer>
    <key>Hour</key>
    <integer>11</integer>
    <key>Minute</key>
    <integer>0</integer>
  </dict>
  <key>StandardOutPath</key>
  <string>${log}</string>
  <key>StandardErrorPath</key>
  <string>${log}</string>
</dict>
</plist>
`;
}

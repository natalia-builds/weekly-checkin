# A weekly launchd job on the Mac

- **Status:** Decided
- **Date:** 2026-12-24
- **Issue:** [#12](https://github.com/natalia-builds/weekly-checkin/issues/12)

## Question

Scheduled runs were kept out of scope until two reports in a row were accurate, which happened on 24 December 2026 ([#6](https://github.com/natalia-builds/weekly-checkin/issues/6)). A scheduled run has nobody at the keyboard. How it starts decides whether it can find its programs and read the API key and the GitHub token from the macOS Keychain, and how a failure is noticed.

## Options compared

1. **A `launchd` job that runs on the Mac:** the scheduler built into macOS. Its manual says a run missed during sleep starts at the next wake. It does not read shell profiles, so the job has to be told where `node` and `gh` are.
2. **A `cron` job:** needs the same setup, but the `launchd` manual says `cron` skips a run when the computer is asleep.
3. **Not now:** nothing to build, but a run by hand is easy to forget.

A schedule that goes through a Claude session was ruled out, because the script, not Claude, runs the agent and handles the key. A cloud schedule cannot reach the local Keychain.

## Decision

Option 1, because the Mac is a laptop that sleeps on battery, and only `launchd` catches up after sleep. The details:

- **When:** Saturdays at 11:00 AM local time, so the report is made on the morning weekend work starts.
- **Being told:** a Mac notification after every run, whether it worked or failed. A Saturday with no notification then means that the run did not start.
- **Before starting:** the run waits up to about 5 minutes for an internet connection, because a Mac that has just woken may not have one. Without a connection it fails and nothing is billed.
- **Turning it on and off:** one command each. The job file is created on the Mac, so no personal folder name is in the repository.

## Consequences

- **Finding `gh` and `node`:** the job file sets `PATH` to the folders that hold them. If either program or the project folder moves, the command that turns the schedule on has to be run again.
- **A locked Keychain:** `scripts/start.sh` cannot read the key, so it stops with its "No API key found" message before anything is billed, and the notification says the run failed. This is what the script's code does; it has not been tested with a locked Keychain.
- **Reading the Keychain from a `launchd` job** works while the maintainer is logged in: on 24 December 2026, a temporary job on macOS 27.2 read both items. The scheduled run of 26 December 2026 read them too, the day after a restart and during a brief background wake from sleep.
- **A Mac that is shut down or logged out** at the set time may skip that week. The manual promises to catch up only after sleep. Catching up after sleeping well past the set time has not been tested.
- **Showing a notification from a `launchd` job** works: it appeared after both runs started by the job, on 24 and 26 December 2026. A Focus mode can hide it.
- The job uses the project folder as it is at that moment. The log records the branch and any uncommitted changes, and the notification mentions them.
- The log holds the report's text, so it stays on the Mac and is never committed.
- Built in [#29](https://github.com/natalia-builds/weekly-checkin/issues/29) (the unattended run) and then [#30](https://github.com/natalia-builds/weekly-checkin/issues/30) (the two commands).

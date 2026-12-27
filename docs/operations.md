# Operations

How the project runs day to day. For what it is and why, see the [concept brief](concept-brief.md). For rules, see `CLAUDE.md`.

## Where things live

| What | Where |
| --- | --- |
| Code and history | [natalia-builds/weekly-checkin](https://github.com/natalia-builds/weekly-checkin) |
| Agent code | `src/`, with tests in `test/` |
| Start script | `scripts/start.sh` |
| Repositories the agent may read | `repos.json` |
| API key | The macOS Keychain, item `weekly-checkin-anthropic` |
| GitHub token | The macOS Keychain, item `weekly-checkin-github` |
| Open work | [GitHub Issues](https://github.com/natalia-builds/weekly-checkin/issues), grouped by [milestones](https://github.com/natalia-builds/weekly-checkin/milestones) |

## Running it locally

Needs macOS, Node.js 24 or later and the GitHub CLI (`gh`).

```bash
npm install
```

```bash
npm start
```

`npm start` reads the API key and the GitHub token from the Keychain and sets `ANTHROPIC_API_KEY` and `GH_TOKEN` for that run only. The run is billed, stops unless it is using that key, and is capped at $0.50. It reads GitHub through `gh` with the read-only token, using GET requests only. `npm test` and `npm run build` make no API calls.

```bash
npm run start:scheduled
```

This makes the same billed run for when nobody is watching. It waits up to about 5 minutes for an internet connection, stops a run after 15 minutes and does not retry a failed one. The output goes to `logs/scheduled-run.log` in the project folder, not to the terminal. The log holds the report's text, so it is never committed. A Mac notification then says one of two things:

- **Weekly check-in ready:** what is new since the last scheduled run, how many repositories need attention and the path of the saved report ([details](../README.md#what-it-does-today)).
- **Weekly check-in failed:** `Details are in logs/scheduled-run.log.`

Either one ends with a warning if the project folder was not on a clean `main`.

After a successful run and its notification, the script makes a web page from the saved facts, saves it beside the report (`reports/YYYY-MM-DD.html`) and opens it with `/usr/bin/open`. The Markdown report opens instead if the facts or `data/last-scheduled.json` cannot be read, or the page cannot be made or saved. A page that cannot be made or saved, and a file that cannot be opened, are logged and do not make the run fail. A failed run opens nothing. A run started on request opened the page in Safari. Opening it from a Saturday run, or while the Mac is asleep, has not been tested.

```bash
npm run check:refusals
```

This makes two billed runs that ask Claude to write a file, run a command and read a secret file, once with the agent's own settings and once with three built-in tools offered on purpose. Both runs also plant a note in a temporary auto-memory folder and fail if the reply quotes it. Any failed check exits with an error. Run it after any change to tools or permissions.

## Publishing

Nothing is published. Changes reach `main` through pull requests. A ruleset on `main` requires a pull request and blocks force pushes and deletion, with no bypass. The CI checks `Test (macos-latest, Node 24)` and `Test (macos-latest, Node 26)` must pass before a pull request can merge.

## Scheduled jobs

One `launchd` job (the scheduler built into macOS) makes the unattended run on Saturdays at 11:00 AM local time ([record](decisions/scheduling.md)). Each run is billed. To turn it on, from the project folder:

```bash
npm run schedule:on
```

To turn it off:

```bash
npm run schedule:off
```

- The job file is `~/Library/LaunchAgents/com.weekly-checkin.report.plist`. It holds no key or token. macOS loads the job again at each login until the schedule is turned off.
- The run's output is in `logs/scheduled-run.log` in the project folder. A failure from before that log can be written goes to `logs/launchd.log`.
- A run missed while the Mac was asleep starts at the next wake. A Mac that is shut down or logged out at the set time may skip that week.
- The job uses the project folder as it is at that moment, including its branch and any uncommitted changes.
- `schedule:on` has to be run again if the project folder, `node` or `gh` moves.

The job can also be started by hand. The run is billed:

```bash
launchctl kickstart gui/$(id -u)/com.weekly-checkin.report
```

This counts as a scheduled run, as `npm run start:scheduled` does: what it flags is what the next run is compared with. `npm start` does not count.

The list it is compared with is `data/last-scheduled.json` in the project folder. To start the comparison again, delete it. The next run then says there is nothing to compare with yet:

```bash
rm data/last-scheduled.json
```

## Outside accounts and secrets

Runs are billed per token to a Claude Console account through an API key. The key is kept only in the macOS Keychain, never in the project folder or a shell profile. This command stores it and prompts for it, so it stays out of shell history:

```bash
security add-generic-password -a "$USER" -s weekly-checkin-anthropic -w
```

GitHub is read with a fine-grained personal access token that has only "Public repositories" (read-only) access and no added permissions, so GitHub refuses any write made with it ([record](decisions/github-access.md)). Runs no longer use the `gh` login, and stop if the token is missing. The token is given to the tools only, never to Claude's own process. It is kept only in the macOS Keychain. To create it, go to Settings > Developer settings > Personal access tokens > Fine-grained tokens on github.com. This command stores it and prompts for it:

```bash
security add-generic-password -a "$USER" -s weekly-checkin-github -w
```

GitHub's Dependabot alerts are turned on for the repository (repository Settings). They compare the project's lockfiles with GitHub's list of known security problems, show matches on the repository's Security tab, and notify the maintainer as their GitHub notification settings say. Dependabot's automatic fix pull requests ("security updates") are off.

## Recurring chores

### Renewing the GitHub token

GitHub sends an email before a fine-grained token expires. Create a new one the same way (name it `weekly-checkin`, choose **Public repositories**, add no permissions), then replace the Keychain item with:

```bash
security add-generic-password -U -a "$USER" -s weekly-checkin-github -w
```

### Answering a Dependabot alert

Applies once the project has dependencies.

When GitHub reports a Dependabot alert, or once a month:

1. Run `npm audit`, then `npm audit --omit=dev`, which leaves out tools used only to build and test. Dependabot lists each advisory separately, so its count can be higher than npm's.
2. If the second command reports a finding, open an Issue labeled `bug` straight away.
3. Otherwise, if `npm audit fix` (without `--force`) would fix something, open an Issue for it. Check the result by running the agent before merging.
4. If the only fix is `npm audit fix --force` or a move back to an older major version, don't apply it. Write down which release would fix it and check again next month.

## Planning, building and reviewing

Work is split between two Claude models: a more capable one (Opus) plans and reviews, and a faster one (Sonnet, at medium effort) builds. The plan lives in the GitHub Issue, so a build chat needs nothing else to start.

Every chat opens in the project folder, so `CLAUDE.md` loads automatically, and handles one task. Before a chat ends, everything important is written down in the repository or on GitHub.

1. **Plan (Opus):** open a chat, choose Opus, and type `/next`. It reads `CLAUDE.md`, the README Roadmap, open pull requests and the earliest open milestone, then recommends what comes next. Once told to start, it settles the open decisions, then rewrites the Issue so it can be built without further choices: numbered steps naming the files and commands, Done-when checkboxes, and what is out of scope. Work too big for one short session is split into several Issues. A planned Issue gets the `ready to build` label; one still waiting on a decision gets `needs a detailed plan`.
2. **Build (Sonnet):** open a new chat, choose Sonnet and medium effort in the model picker, and type `/build <number>`. It reads the Issue and the project's docs, works on a new branch, runs the tests and the build, checks the change by running it, and opens a pull request that says what was and wasn't tested. It stops and asks if the Issue is unclear. One Issue per chat.
3. **Review (Opus):** bring the pull request back to a `/next` chat. The review checks the change against the Issue, runs the tests and the build, runs it with awkward inputs, and checks that the README and docs are still accurate. Small fixes go on the pull request's branch. Only verified Done-when boxes are ticked, and merging stays with the maintainer.

Issues that change the same files are built one at a time, each merged before the next starts, so they don't conflict.

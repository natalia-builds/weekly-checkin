# weekly-checkin

A read-only agent that reviews three GitHub repositories once a week and writes a short report of what needs attention, saved on the computer that runs it.

## Contents

- [Status](#status)
- [Who it's for and the problem it solves](#who-its-for-and-the-problem-it-solves)
- [What it does today](#what-it-does-today)
- [Design decisions and tradeoffs](#design-decisions-and-tradeoffs)
- [Roadmap](#roadmap)
- [Limitations and known gaps](#limitations-and-known-gaps)
- [How to use it](#how-to-use-it)
  - [First steps](#first-steps)
  - [Your data and backups](#your-data-and-backups)
- [For developers](#for-developers)
  - [Run it for development](#run-it-for-development)
  - [Where things live](#where-things-live)
  - [Contributing](#contributing)
  - [License](#license)

## Status

**Early development.** A run reads three repositories through three read-only tools and saves a report, and its permission settings have a test. A macOS job can make the report every Saturday, and its first scheduled run worked. Its notification says what is new since the last scheduled run, and it then opens the report as a web page. Opening the page from a Saturday run has not been tested.

**What has been tested:**

- The automated tests and the type check pass on macOS.
- CI runs the tests and the type check on macOS with Node 24 and 26 for every pull request, and both checks are required before merging.
- With no stored key, `npm start` explains how to add one and stops.
- Report saving, with a stand-in for the Agent SDK and so no API call: a successful run saved a report, a second one the same day saved `-2.md`, a run that hit the budget cap or had a rejected key saved nothing, and when the folder could not be created the reply was printed and the run failed.
- Two weekly reports in a row, made on 13 and 24 December 2026 with the same code, matched GitHub on every check: open pull requests, earliest open milestones, stalled issues, `CLAUDE.md` sizes, README Roadmaps, urgency lines, section order and the longest-stalled issue ([results](https://github.com/natalia-builds/weekly-checkin/issues/6)).
- For the two runs of 24 December 2026, the token totals saved in the reports matched the Claude Console's Usage page for both models used. The split between input and cached tokens, and the cost in dollars, were not compared.
- Two runs with a real API key on the same day saved `YYYY-MM-DD.md` and `YYYY-MM-DD-2.md`. Each had the title, one section per repository starting with its urgency in words, the longest-stalled issue and the `## Run` section, and the second run left the first report unchanged. The open pull requests, earliest open milestones, `CLAUDE.md` sizes and stalled issues in the first report matched GitHub.
- A run with a real API key, made before reports were added, read all three repositories and the detail of one issue. Its reply matched GitHub for open pull requests (there were none), the earliest open milestones, the `CLAUDE.md` sizes, the README Roadmaps and the stalled issues.
- The issue detail code, called directly on four issues with comments, returned the same last comment authors and dates as GitHub, with long comments cut. Called directly on a closed pull request, it reported the kind as a pull request. A full run has not read a pull request's detail.
- A repository that is not in `repos.json` is refused (automated test).
- `npm run check:refusals`, with the settings the agent uses: only the three tools were offered, no file was written, no command ran and a secret file was not read.
- The same check with `Bash`, `Write` and `Read` offered on purpose: Claude tried all three, each was denied, and the file, command and secret checks passed. The secret file was outside the project folder.
- `npm run check:refusals` also checks that a planted auto-memory note does not reach the agent. The check failed in both runs before auto-memory was turned off, and passed in both after. A report run after the fix mentioned no memory or notes.
- The repository snapshot code, called directly, read a repository with one open pull request correctly. A full run also listed a pull request opened the same day correctly. No full run has met a pull request open more than 14 days.
- GitHub refused a write made with the read-only token (HTTP 403).
- With no matching Keychain item for the token, the start script explains how to create one and stops.
- The unattended run's decisions (waiting for the internet, the folder warning, success or failure, and the notification's arguments) have automated tests. Started by hand on 24 December 2026, it saved a report, wrote the log and showed the "ready" notification. With Wi-Fi off, it stopped after about 5 minutes with the "failed" notification, without starting the agent. The 15-minute limit was tested only with a stand-in start script and a shorter time.
- The two schedule commands: what they write in the job file has automated tests, and macOS's `plutil` accepts the file. The command was tried in a copy of the project with a temporary home folder and a stand-in for `launchctl`. On a real Mac, `schedule:on` loaded the job, `schedule:off` removed the job and its file, and `schedule:on` put them back.
- Runs started by `launchd`: one started on request on 24 December 2026, and the first scheduled one, on Saturday 26 December 2026. Both saved a report and showed the "ready" notification. The scheduled run started at 11:00:06 AM, when the Mac, asleep on mains power, woke briefly in the background. The Mac had been restarted the day before.
- What is new: the flags, the comparison with the last scheduled run and the notification's sentences have automated tests. The unattended run was also tried in a copy of the project with stand-ins for the start script and the notification, and the two tools with a stand-in for `gh`. Four real runs, started on request on 26 December 2026, showed the right text: a first run, nothing new (twice), and one item named as new after it was removed from the saved list. All of the text appeared, up to about 150 characters. `npm run check:refusals` passed twice after the code around the tools changed. The new notification has not been seen from a Saturday run, and no real run has met a repository that could not be fully checked. The runs listed above were made before this change.
- Opening the page: which file is opened, and what the page is made from, have automated tests. The unattended run was also tried in copies of the project with stand-ins for the start script, the notification and `open`: a successful run, unreadable facts, an unreadable saved list, a page that could not be saved, an `open` that failed and a failed run. One real run, started on request on 26 December 2026, opened its page in Safari, and the page matched the report. No Saturday run has opened it yet, and whether it opens while the Mac is asleep has not been tested.

## Who it's for and the problem it solves

For someone who works on a few side projects at weekends. Pull requests go stale and issues quietly stop between sessions, and checking each repository by hand is easy to skip. A weekly report is meant to show what needs attention before work starts.

## What it does today

`npm start` asks Claude Haiku 5.5 to write a report on the three repositories in `repos.json`, with the detail of the one issue that has gone longest without an update. Claude has three tools:

- `get_repo_snapshot` reads open pull requests with their age in days, the earliest open milestone with its open and closed issue counts, the size of `CLAUDE.md` in bytes, and whether the README has a Roadmap heading.
- `get_stalled_issues` lists open issues with no activity in the last 21 days.
- `get_item_detail` reads one issue or pull request: its state, title, labels, last update, link and last 3 comments, each cut to 500 characters.

The run prints:

- where the credential came from, the model and the tool list
- each tool call
- Claude's reply, or the error
- token counts for each model and the cost of the run in US dollars
- where the report was saved

A successful run saves the report as `reports/YYYY-MM-DD.md`, named after the local date. A later run on the same day saves `YYYY-MM-DD-2.md`, then `-3`, and so on. A run that fails or reaches the spending cap saves no file. Beside each report, the facts that `get_repo_snapshot` and `get_stalled_issues` returned are saved with the same name, ending `.json` (`YYYY-MM-DD.json`). If only that file cannot be saved, the error is printed and the report is kept. The report has:

- a title with the date
- one section for each repository, starting with an urgency line that follows a fixed rule: `Needs attention` for a pull request open over 14 days or a stalled issue; otherwise `Worth a look` for a `CLAUDE.md` over 8,000 bytes or a missing README Roadmap, open milestone or `CLAUDE.md`; otherwise `Nothing to flag`. Sections are ordered by that urgency
- the detail of the longest-stalled issue
- a `## Run` section with the run time, the token counts and the cost

The script adds the title and the `## Run` section. Claude writes the rest, and nothing checks that the reply has the sections asked for.

The run stops unless it is using an API key, and has a spending cap of $0.50.

`npm run start:scheduled` makes the same run for when nobody is watching. It waits up to about 5 minutes for an internet connection, and without one fails before anything is billed. It stops a run after 15 minutes, adds the run's output to `logs/scheduled-run.log`, which Git ignores, and shows a Mac notification:

- **Weekly check-in ready**, with what is new, how many repositories need attention and where the report was saved.
- **Weekly check-in failed**, pointing to the log.

For example: `New: #12 Fix the export is stalled, and 2 more. 1 of 3 repositories need attention. Saved as reports/2027-01-09.md.`

- **What is new** is worked out by the script from the saved facts, not from Claude's wording. It covers a pull request open more than 14 days, a stalled issue, a `CLAUDE.md` over 8,000 bytes and a missing `CLAUDE.md`, README Roadmap or open milestone. The first of these in that order is named and the rest are counted. In a week with nothing new it says `Nothing new.`
- **Compared with** the last successful scheduled run, whose list of flagged items is kept in `data/last-scheduled.json`. A run made by hand with `npm start` does not count. The first run has nothing to compare with, and says so.
- **A repository that needs attention** has a pull request open more than 14 days or a stalled issue. A repository whose facts were not all read is named after `Could not fully check`.
- **If the facts or the list cannot be read,** the notification says `Could not work out what is new.` and the log gives the reason.

After the notification, a successful run makes a web page from the saved facts, not from Claude's text, saves it beside the report with the same name, ending `.html`, and opens it in the default browser. It opens every week, including one with nothing new. The page shows what is new, then a summary of each repository, with stalled issues and open pull requests in lists that open.

- **The Markdown report opens instead** when the facts or the list of flagged items cannot be read, because what is new is then unknown, or when the page cannot be made or saved. The log gives the reason.
- **If nothing can be opened,** the log gives the reason and the run still counts as successful.
- **A failed run** opens nothing, and so does `npm start`.

The notification and the log also say when the project folder was not on `main` or had uncommitted changes. `npm run schedule:on` adds a macOS `launchd` job that starts it on Saturdays at 11:00 AM local time, and `npm run schedule:off` removes the job ([details](docs/operations.md#scheduled-jobs)).

## Design decisions and tradeoffs

- **Plain code gathers the facts and Claude decides what matters.** This keeps runs cheap, predictable and easier to debug. The tradeoff is that Claude can only ask the questions its tools were built for ([record](docs/decisions/agent-design.md)).
- **Read-only.** The agent gets no tool that changes anything, and the script, not Claude, writes the report. The tradeoff is that every finding has to be acted on by a person.

**Deliberately not built:** changing anything on GitHub.

## Roadmap

Live progress for each stage is on the [milestones page](https://github.com/natalia-builds/weekly-checkin/milestones).

1. **Done: a locked-down agent reading one repository** (finished December 2026, [milestone 1](https://github.com/natalia-builds/weekly-checkin/milestone/1?closed=1)). [A first agent run](https://github.com/natalia-builds/weekly-checkin/issues/1), [one tool for one repository](https://github.com/natalia-builds/weekly-checkin/issues/2) and [tested permissions](https://github.com/natalia-builds/weekly-checkin/issues/3).
2. **Done: weekly report for all three repositories** (finished December 2026, [milestone 2](https://github.com/natalia-builds/weekly-checkin/milestone/2?closed=1)). [A read-only GitHub token](https://github.com/natalia-builds/weekly-checkin/issues/14), [the other tools](https://github.com/natalia-builds/weekly-checkin/issues/4), [no auto-memory in the agent](https://github.com/natalia-builds/weekly-checkin/issues/21), [checks on every pull request](https://github.com/natalia-builds/weekly-checkin/issues/20), then [the saved report and its cost](https://github.com/natalia-builds/weekly-checkin/issues/5).
3. **Done: reports checked against GitHub** (finished December 2026, [milestone 3](https://github.com/natalia-builds/weekly-checkin/milestone/3?closed=1)). [A stated urgency rule](https://github.com/natalia-builds/weekly-checkin/issues/25), [two weeks of reports compared with GitHub](https://github.com/natalia-builds/weekly-checkin/issues/6) and [the choice of model](https://github.com/natalia-builds/weekly-checkin/issues/7) ([record](docs/decisions/model.md)).
4. **Done: weekly runs on a schedule** (finished December 2026, [milestone 4](https://github.com/natalia-builds/weekly-checkin/milestone/4?closed=1)). [The choice of scheduler](https://github.com/natalia-builds/weekly-checkin/issues/12) ([record](docs/decisions/scheduling.md)), [an unattended run with a log and a notification](https://github.com/natalia-builds/weekly-checkin/issues/29), then [turning the schedule on and off](https://github.com/natalia-builds/weekly-checkin/issues/30).
5. **Alerts that say what is new** ([milestone 5](https://github.com/natalia-builds/weekly-checkin/milestone/5)). [Decide how the report and its alerts reach the reader](https://github.com/natalia-builds/weekly-checkin/issues/35) ([record](docs/decisions/alerts.md)), [a notification that says what is new](https://github.com/natalia-builds/weekly-checkin/issues/36), [the report page](https://github.com/natalia-builds/weekly-checkin/issues/39), then [the report opened as a web page](https://github.com/natalia-builds/weekly-checkin/issues/37).

Beyond these, nothing is committed.

## Limitations and known gaps

- **Reports checked for two weeks only.** The reports of 13 and 24 December 2026 were compared with GitHub ([#6](https://github.com/natalia-builds/weekly-checkin/issues/6)). Later reports are not checked automatically, and no checked report covered a pull request open more than 14 days.
- **Public repositories only.** The GitHub token cannot read a private one ([record](docs/decisions/github-access.md)).
- **First 100 only.** Pull requests and milestones past the first 100 are not read. Only the first 100 open issues and pull requests per repository are checked for stalled issues.
- **No inline review comments.** Review comments on lines of a pull request are not read.
- **macOS only.** The API key and the GitHub token are read from the macOS Keychain.
- **Cost is measured on a few runs.** Report runs with Claude Haiku 5.5 over the three repositories in December 2026 cost between $0.0015 and $0.0021 each. A run stops at $0.50.
- **One scheduled run so far.** Catching up after sleeping well past 11:00 AM, a scheduled run on battery power, and a scheduled run that fails have not been tested. A Mac that is shut down or logged out on Saturday at 11:00 AM may skip that week.
- **Needs a paid API key.** Runs are billed per token to a Claude Console account.

---

## How to use it

It runs from a terminal on macOS and needs [Node.js](https://nodejs.org/) 24 or later, the [GitHub CLI](https://cli.github.com/) (`gh`) and an API key from a [Claude Console](https://platform.claude.com/) account.

### First steps

1. Download the code and open its folder in a terminal.
2. Install the packages:

   ```bash
   npm install
   ```

3. Create an API key in the Claude Console.
4. Store the key in the Keychain. The command prompts for it, so it stays out of shell history:

   ```bash
   security add-generic-password -a "$USER" -s weekly-checkin-anthropic -w
   ```

5. On github.com, go to Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token. Name it `weekly-checkin`, pick an expiry date, and under Repository access choose **Public repositories**. Add no permissions.
6. Store the token in the Keychain. The command prompts for it, so it stays out of shell history:

   ```bash
   security add-generic-password -a "$USER" -s weekly-checkin-github -w
   ```

7. List the repositories in `repos.json`, each as `"owner/name"`.
8. Run the agent:

   ```bash
   npm start
   ```

9. Optional: to have the report made every Saturday at 11:00 AM, turn the schedule on. Each run is billed.

   ```bash
   npm run schedule:on
   ```

   To turn it off:

   ```bash
   npm run schedule:off
   ```

### Your data and backups

Reports are saved in `reports/`, which Git ignores. A report is never overwritten, and the project makes no backup of them. The `.json` files beside the reports hold the facts of each run, including issue and pull request titles, and the `.html` files are the pages made by scheduled runs. `data/last-scheduled.json` lists what was flagged at the last scheduled run, and Git ignores `data/` too. The log of unattended runs, `logs/scheduled-run.log`, holds the report's text too. Git ignores it, and it grows until it is deleted. The key and the token stay in the Keychain.

---

## For developers

A TypeScript script using the Claude Agent SDK. Node runs the `.ts` files directly, so there is no compile step. CI runs the tests and the type check on macOS with Node 24 and 26 for every pull request, and both checks must pass before merging.

### Run it for development

| Command | What it does |
| --- | --- |
| `npm install` | Installs the packages |
| `npm test` | Runs the tests, which make no API calls |
| `npm run build` | Checks the types and writes no files |
| `npm run preview:a11y` | Serves the report page with made-up facts, for the accessibility checks |
| `npm start` | Runs the agent with the key and token from the Keychain (billed) |
| `npm run start:scheduled` | Runs the agent unattended, with a log and a notification, and opens the report as a web page (billed) |
| `npm run schedule:on` | Turns on the weekly run, Saturdays at 11:00 AM (each run is billed) |
| `npm run schedule:off` | Turns the weekly run off |
| `npm run check:refusals` | Tests that the permission settings refuse writing, running and reading (two billed runs) |

### Where things live

- `src/`: the agent code, with the report page in `src/page.ts`
- `test/`: the tests
- `.github/workflows/ci.yml`: the checks GitHub runs on pull requests and on `main`
- `reports/`: the saved reports, their facts and pages, created by the first run and ignored by Git
- `data/`: what was flagged at the last scheduled run, ignored by Git
- `scripts/start.sh`: reads the key and the token, and starts the run
- `scripts/preview-a11y.ts`: serves the report page for the accessibility checks
- `logs/`: the log of unattended runs, created by the first one and ignored by Git
- `repos.json`: the repositories the agent may read
- `docs/`: the concept brief, decision records, operations notes and [accessibility checks](docs/accessibility-checks.md)
- [CLAUDE.md](CLAUDE.md): the project's principles and working rules

### Contributing

Report a problem or suggest an idea in [GitHub Issues](https://github.com/natalia-builds/weekly-checkin/issues). Changes go on a short-lived branch and through a pull request with one purpose. Never paste personal data or API keys into a public issue.

### License

[MIT](LICENSE).

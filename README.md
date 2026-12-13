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

**Early development.** A run reads three repositories through three read-only tools and prints a short summary, and its permission settings have a test. No report is saved yet.

**What has been tested:**

- The automated tests and the type check pass on macOS.
- With no stored key, `npm start` explains how to add one and stops.
- A run with a real API key read all three repositories and the detail of one issue. Its reply matched GitHub for open pull requests (there were none), the earliest open milestones, the `CLAUDE.md` sizes, the README Roadmaps and the stalled issues.
- The issue detail code, called directly on four issues with comments, returned the same last comment authors and dates as GitHub, with long comments cut. Called directly on a closed pull request, it reported the kind as a pull request. A full run has not read a pull request's detail.
- A repository that is not in `repos.json` is refused (automated test).
- `npm run check:refusals`, with the settings the agent uses: only the three tools were offered, no file was written, no command ran and a secret file was not read.
- The same check with `Bash`, `Write` and `Read` offered on purpose: Claude tried all three, each was denied, and the file, command and secret checks passed. The secret file was outside the project folder.
- The repository snapshot code, called directly, read a repository with one open pull request correctly. A full run on a repository with open pull requests has not been made.
- GitHub refused a write made with the read-only token (HTTP 403).
- With no matching Keychain item for the token, the start script explains how to create one and stops.

## Who it's for and the problem it solves

For someone who works on a few side projects at weekends. Pull requests go stale and issues quietly stop between sessions, and checking each repository by hand is easy to skip. A weekly report is meant to show what needs attention before work starts.

## What it does today

`npm start` asks Claude Haiku 5.5 to summarize the three repositories in `repos.json`, then to give the detail of the one issue that has gone longest without an update. Claude has three tools:

- `get_repo_snapshot` reads open pull requests with their age in days, the earliest open milestone with its open and closed issue counts, the size of `CLAUDE.md` in bytes, and whether the README has a Roadmap heading.
- `get_stalled_issues` lists open issues with no activity in the last 21 days.
- `get_item_detail` reads one issue or pull request: its state, title, labels, last update, link and last 3 comments, each cut to 500 characters.

The run prints:

- where the credential came from, the model and the tool list
- each tool call
- Claude's summary, or the error
- token counts for each model and the cost of the run in US dollars

The run stops unless it is using an API key, and has a spending cap of $0.50. No report is written yet.

## Design decisions and tradeoffs

- **Plain code gathers the facts and Claude decides what matters.** This keeps runs cheap, predictable and easier to debug. The tradeoff is that Claude can only ask the questions its tools were built for ([record](docs/decisions/agent-design.md)).
- **Read-only.** The agent gets no tool that changes anything, and the script, not Claude, writes the report. The tradeoff is that every finding has to be acted on by a person.

**Deliberately not built:** changing anything on GitHub.

## Roadmap

Live progress for each stage is on the [milestones page](https://github.com/natalia-builds/weekly-checkin/milestones).

1. **Done: a locked-down agent reading one repository** (finished December 2026, [milestone 1](https://github.com/natalia-builds/weekly-checkin/milestone/1?closed=1)). [A first agent run](https://github.com/natalia-builds/weekly-checkin/issues/1), [one tool for one repository](https://github.com/natalia-builds/weekly-checkin/issues/2) and [tested permissions](https://github.com/natalia-builds/weekly-checkin/issues/3).
2. **Weekly report for all three repositories.** [A read-only GitHub token](https://github.com/natalia-builds/weekly-checkin/issues/14), [the other tools](https://github.com/natalia-builds/weekly-checkin/issues/4), then [the saved report and cost log](https://github.com/natalia-builds/weekly-checkin/issues/5).
3. **Reports checked against GitHub.** [Compare two weeks of reports](https://github.com/natalia-builds/weekly-checkin/issues/6), then [choose the model](https://github.com/natalia-builds/weekly-checkin/issues/7).

Beyond these, nothing is committed.

## Limitations and known gaps

- **No report yet.** The summary is printed in the terminal and not saved.
- **Public repositories only.** The GitHub token cannot read a private one ([record](docs/decisions/github-access.md)).
- **First 100 only.** Pull requests and milestones past the first 100 are not read. Only the first 100 open issues and pull requests per repository are checked for stalled issues.
- **No inline review comments.** Review comments on lines of a pull request are not read.
- **macOS only.** The API key and the GitHub token are read from the macOS Keychain.
- **Cost is measured once.** One run over the three repositories cost less than one US cent. A run stops at $0.50.
- **Run by hand.** A schedule is not planned until two reports in a row are accurate.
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

### Your data and backups

Nothing is saved yet: the output is printed in the terminal. The key and the token stay in the Keychain. Reports will be saved in `reports/`, which Git ignores.

---

## For developers

A TypeScript script using the Claude Agent SDK. Node runs the `.ts` files directly, so there is no compile step. No checks run automatically on GitHub yet.

### Run it for development

| Command | What it does |
| --- | --- |
| `npm install` | Installs the packages |
| `npm test` | Runs the tests, which make no API calls |
| `npm run build` | Checks the types and writes no files |
| `npm start` | Runs the agent with the key and token from the Keychain (billed) |
| `npm run check:refusals` | Tests that the permission settings refuse writing, running and reading (two billed runs) |

### Where things live

- `src/`: the agent code
- `test/`: the tests
- `scripts/start.sh`: reads the key and the token, and starts the run
- `repos.json`: the repositories the agent may read
- `docs/`: the concept brief, decision records and operations notes
- [CLAUDE.md](CLAUDE.md): the project's principles and working rules

### Contributing

Report a problem or suggest an idea in [GitHub Issues](https://github.com/natalia-builds/weekly-checkin/issues). Changes go on a short-lived branch and through a pull request with one purpose. Never paste personal data or API keys into a public issue.

### License

[MIT](LICENSE).

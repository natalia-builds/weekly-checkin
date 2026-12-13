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

**Planning.** The plan and documentation exist. No code has been written.

**What has been tested:**

- Nothing yet: there is nothing to run.

## Who it's for and the problem it solves

For someone who works on a few side projects at weekends. Pull requests go stale and issues quietly stop between sessions, and checking each repository by hand is easy to skip. A weekly report is meant to show what needs attention before work starts.

## What it does today

Not yet.

## Design decisions and tradeoffs

- **Plain code gathers the facts and Claude decides what matters.** This keeps runs cheap, predictable and easier to debug. The tradeoff is that Claude can only ask the questions its tools were built for ([record](docs/decisions/agent-design.md)).
- **Read-only.** The agent gets no tool that changes anything, and the script, not Claude, writes the report. The tradeoff is that every finding has to be acted on by a person.

**Deliberately not built:** changing anything on GitHub.

## Roadmap

Live progress for each stage is on the [milestones page](https://github.com/natalia-builds/weekly-checkin/milestones).

1. **A locked-down agent reading one repository.** [A first agent run](https://github.com/natalia-builds/weekly-checkin/issues/1), [one tool for one repository](https://github.com/natalia-builds/weekly-checkin/issues/2) and [tested permissions](https://github.com/natalia-builds/weekly-checkin/issues/3).
2. **Weekly report for all three repositories.** [The other tools](https://github.com/natalia-builds/weekly-checkin/issues/4), then [the saved report and cost log](https://github.com/natalia-builds/weekly-checkin/issues/5).
3. **Reports checked against GitHub.** [Compare two weeks of reports](https://github.com/natalia-builds/weekly-checkin/issues/6), then [choose the model](https://github.com/natalia-builds/weekly-checkin/issues/7).

Beyond these, nothing is committed.

## Limitations and known gaps

- **Nothing runs yet.** This repository holds the plan only.
- **Cost is unmeasured.** The aim is well under $0.50 a run, with a hard cap at that figure.
- **Run by hand.** A schedule is not planned until two reports in a row are accurate.
- **Needs a paid API key.** Runs are billed per token to a Claude Console account.

---

## How to use it

Not yet.

### First steps

1. Not yet.

### Your data and backups

Not yet. Reports will be saved in `reports/`, which Git ignores.

---

## For developers

Planned as a TypeScript script using the Claude Agent SDK. There are no automated checks yet.

### Run it for development

Not yet.

### Where things live

- `docs/`: the concept brief, decision records and operations notes
- [CLAUDE.md](CLAUDE.md): the project's principles and working rules

### Contributing

Report a problem or suggest an idea in [GitHub Issues](https://github.com/natalia-builds/weekly-checkin/issues). Changes go on a short-lived branch and through a pull request with one purpose. Never paste personal data or API keys into a public issue.

### License

[MIT](LICENSE).

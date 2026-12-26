# weekly-checkin: Concept Brief

*Prepared by Natalia. A living document, with its full history on [GitHub](https://github.com/natalia-builds/weekly-checkin/commits/main/docs/concept-brief.md).*

## Vision

A short report, ready before weekend work starts, that shows which of three repositories needs attention and why.

## Problem

Across several side projects, stale pull requests drift from `main`, work stops without anyone noticing, and a project can lose the files its planning depends on. Checking all of this by hand is easy to skip.

## Who it's for

- A person building side projects in short sessions, who needs to see quickly what to pick up.
- Not for teams: there are no accounts, messages to other people or shared dashboards.

## Principles

- **Read-only.** The agent never changes anything on GitHub.
- **Least privilege, tested.** Only the tools it needs, with the refusal of everything else checked rather than assumed.
- **Code gathers, Claude judges.** Tools return trimmed summaries, not raw API output.
- **Capped spending.** Every run has a budget limit and records its cost.
- **No secrets in the folder.** The API key is set only for the agent's run.

## Scope

- **In scope:** a weekly report on `financial-wellness-app`, `search-pipeline-tracker-app` and `search-pipeline-and-tracker`, at most one screen per repository, most urgent first, saved as `reports/YYYY-MM-DD.md`.

| Check | Flag when | Why it matters |
| --- | --- | --- |
| Open pull requests | Open more than 14 days | Stale pull requests drift from `main` |
| Earliest open milestone | Show open and closed issue counts | It is where planning starts |
| Stalled issues | No activity in 21 days | Shows work that quietly stopped |
| `CLAUDE.md` size | Over about 8 KB | A long file should be split |
| Project basics | No README Roadmap, open milestone or `CLAUDE.md` | Planning needs all three |

- **Not in scope:** changing anything on GitHub.

## Decisions

- **Agent design:** one Agent SDK session with three custom read-only tools; the script writes the report. ([record](decisions/agent-design.md))
- **GitHub access:** a fine-grained token with read-only access to public repositories, instead of the `gh` login. ([record](decisions/github-access.md))
- **Model:** Claude Haiku 5.5, which passed every accuracy check at about a fourteenth of the cost of Claude Sonnet 5.6. ([record](decisions/model.md))
- **Scheduling:** a `launchd` job on the Mac, Saturdays at 11:00 AM, with a notification after every run. ([record](decisions/scheduling.md))
- **Alerts:** a Mac notification that names what is new, and the report opened as a local web page every Saturday. ([record](decisions/alerts.md))

## Open questions

None.

## Roadmap

Progress for each stage is on the [milestones page](https://github.com/natalia-builds/weekly-checkin/milestones).

1. **A locked-down agent reading one repository:** the agent loop, one tool and tested permissions, so safety is settled before the agent does more.
2. **Weekly report for all three repositories:** the remaining tools, the saved report and its cost.
3. **Reports checked against GitHub:** judge accuracy and choose the model before relying on it.
4. **Weekly runs on a schedule:** a report every Saturday with nobody at the keyboard, now that two reports in a row were accurate.
5. **Alerts that say what is new:** a notification that names what changed since the last scheduled run, and the report opened on the Mac, so that it gets read.

Beyond these, nothing is committed.

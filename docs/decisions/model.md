# Claude Haiku 5.5 for the weekly report

- **Status:** Decided
- **Date:** 2026-12-24
- **Issue:** [#7](https://github.com/natalia-builds/weekly-checkin/issues/7)

## Question

Every run used Claude Haiku 5.5, the cheapest option, and no other model had been tested. Whether Claude Sonnet 5.6 writes a more accurate report, at a higher price per token, had to be settled before scheduled runs ([#12](https://github.com/natalia-builds/weekly-checkin/issues/12)) depend on the choice.

The rule was set before the comparison: stay on Haiku 5.5 unless Sonnet 5.6 passes an accuracy check that Haiku 5.5 fails on the same day.

## Options compared

1. **Stay on Claude Haiku 5.5:** the lowest cost, and no change to the code.
2. **Move to Claude Sonnet 5.6:** a higher price per token, and possibly better judgement.

Each model made one report on 2026-12-24, about 90 seconds apart, with the same code and prompt. Both reports were compared with GitHub using the checklist in [#6](https://github.com/natalia-builds/weekly-checkin/issues/6).

| Check | Claude Haiku 5.5 | Claude Sonnet 5.6 |
| --- | --- | --- |
| Pull requests | Passed | Passed |
| Earliest open milestones and issue counts | Passed | Passed |
| Stalled issues and days since update | Passed | Passed |
| `CLAUDE.md` size and flag | Passed | The one flagged size was correct; the other two were not stated |
| README Roadmap | Passed | Not stated; none was wrongly flagged as missing |
| Urgency lines and section order | Passed | Passed |
| Longest-stalled issue | Passed | Passed |
| No invented facts | Passed | Passed |
| Cost of the run | $0.0021 | $0.0282 |

The facts missing from the Sonnet 5.6 report are not errors: the prompt asks for a problem with `CLAUDE.md` or the Roadmap to be flagged, not for its absence to be stated.

## Decision

Option 1: stay on Claude Haiku 5.5. Sonnet 5.6 passed no check that Haiku 5.5 failed, and its run cost about 14 times as much.

## Consequences

- The model setting in `src/options.ts` stays as it is, so no build issue is needed.
- The comparison is one run of each model on one day, with no pull request open more than 14 days in any repository. It does not show how either model handles a stale pull request.
- The question is worth reopening if a Haiku 5.5 report fails an accuracy check that a prompt or tool fix does not solve, or if the agent is given work that needs more judgement.

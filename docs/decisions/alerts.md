# Alerts on the Mac that say what is new

- **Status:** Decided
- **Date:** 2026-12-26
- **Issue:** [#35](https://github.com/natalia-builds/weekly-checkin/issues/35)

## Question

The scheduled run saves a report every Saturday, but its notification says only that the report is ready. The reader has to find and open the file to learn whether anything matters. Items also stay flagged for weeks: the reports of 24 and 26 December 2026 list the same 11 stalled issues, so a new one is easy to miss. How should the report and its alerts reach the reader?

## Options compared

1. **On the Mac:** a notification that names what is new, and the report opened as a local web page. It needs no new account or secret, but reaches the reader only at the Mac.
2. **Email or phone alerts:** these arrive away from the Mac, but need another service and another stored secret.
3. **A GitHub issue with the report:** GitHub would send the alert, but the agent would need write access, which breaks the read-only principle.
4. **Not now:** nothing to build, but the reader still has to open a file to learn whether anything changed.

## Decision

Option 1, because the report is read at the Mac before weekend work starts, and nothing new has to be trusted with the report or a secret. The details:

- **What is new:** the script works it out from the facts the tools return, not from Claude's wording, which changes between runs. This is a comparison of two lists, so it needs no judgment from Claude.
- **Compared with:** the last successful scheduled run. A run made by hand with `npm start` does not count, so it does not use up Saturday's alerts.
- **The notification** names the most important new item and says how many repositories need attention. In a week with nothing new it says so.
- **The report opens every Saturday,** not only when something is new, so it is seen even when the notification is missed.
- **As a web page:** the script makes it from the saved facts, not from the report's text, and keeps it on the Mac. The Markdown file stays as the record.
- **The look** was chosen from three mockups on 26 December 2026: what is new and a short summary of every repository first, with older items one click away.

## Consequences

- The prompt, the model and the tools Claude is offered stay the same, so the cost of a run is not expected to change.
- The first run after this is built has nothing to compare with, and its notification says so.
- The script has to keep the facts of each run and the list from the last scheduled run. Both stay on the Mac and are never committed.
- The code around the tools changes, so the refusals have to be tested again (`npm run check:refusals`).
- Issue titles and comments can be written by other people, so the page has to show them as text and never run them.
- The page is the project's first, so it needs accessibility rules and checks. Its look is chosen from mockups before it is built.
- Whether a page opens properly when the run starts while the Mac is asleep has not been tested.
- A Focus mode can hide the notification, and nothing reaches the reader away from the Mac. Email or phone alerts can be reconsidered if that becomes a problem.
- Built in [#36](https://github.com/natalia-builds/weekly-checkin/issues/36) (the notification) then [#39](https://github.com/natalia-builds/weekly-checkin/issues/39) (the page) and [#37](https://github.com/natalia-builds/weekly-checkin/issues/37) (making and opening it in a run).

# weekly-checkin

A read-only agent that writes a weekly report on three repositories. Why and what: [docs/concept-brief.md](docs/concept-brief.md).

## Principles

- Read-only: no tool changes anything on GitHub. The script, not Claude, writes the report.
- GitHub is read through a read-only token, never the `gh` login.
- Built-in tools stay blocked. A new capability is one new tool, added deliberately, with the refusals re-tested.
- Tools return trimmed summaries, not raw API output.
- Every run has a budget cap and records its cost.
- Never commit API keys, `reports/` or `logs/`. Set `ANTHROPIC_API_KEY` only for the agent's run, not in a shell profile.

## Where things live

- [docs/concept-brief.md](docs/concept-brief.md): why, scope, checks and thresholds
- [docs/decisions/](docs/decisions/): decision records
- [docs/operations.md](docs/operations.md): how it runs, and the workflow

## Running it

- `npm test`: tests, no API calls
- `npm run build`: type check only
- `npm run preview:a11y`: serves the report page with made-up facts for the accessibility checks, with no API calls
- `npm start`: one billed run, with the key read from the macOS Keychain by `scripts/start.sh`
- `npm run start:scheduled`: the same billed run unattended, with a log in `logs/scheduled-run.log`, a Mac notification and, after a successful run, the report opened as a web page
- `npm run schedule:on`: loads a `launchd` job that makes the unattended run, billed, every Saturday at 11:00 AM. Run it only from the main project folder, because the job uses the folder it was run in.
- `npm run schedule:off`: removes that job
- `npm run check:refusals`: two billed runs that test the refusals. Run it after any change to tools or permissions.

## Accessibility

Reports are plain Markdown with real headings, and urgency is stated in words, never by color or symbol alone.

The report page (`src/page.ts`) meets WCAG 2.2 Level AA:

- real HTML elements for headings, lists and lists that open
- everything works from the keyboard, with a visible focus outline
- text contrast of at least 4.5:1 in light and dark mode
- nothing is shown by color alone
- no sideways scrolling at 320px wide

Before a pull request that changes the page, run [docs/accessibility-checks.md](docs/accessibility-checks.md).

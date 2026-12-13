# Custom read-only tools in one agent session

- **Status:** Decided
- **Date:** 2026-12-12
- **Issue:** None recorded. Settled during planning, before the repository existed.

## Question

How the agent reads GitHub, and how much it is allowed to do, had to be settled before any tool was built.

## Options compared

1. **Three custom tools, defined by the script:** each runs `gh api` and returns a trimmed summary. Narrow and predictable, but a new question needs a new tool.
2. **Letting Claude run shell commands:** flexible, but harder to keep read-only and to predict in cost.

## Decision

Three custom tools: `get_repo_snapshot`, `get_stalled_issues` and `get_item_detail`. The script writes the report file, so Claude never gets write access.

## Consequences

- Built-in tools have to be blocked, and the block tested.
- Each new kind of question is one new tool, added deliberately.
- GitHub access first used the existing `gh` login. It now uses a read-only token instead ([record](github-access.md)). Claude access needs an API key, which is never kept in the project folder.

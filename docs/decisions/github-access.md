# A read-only token for GitHub

- **Status:** Decided
- **Date:** 2026-12-13
- **Issue:** [#13](https://github.com/natalia-builds/weekly-checkin/issues/13)

## Question

The agent's tools read GitHub through `gh`. Until now, `gh` used the login stored on the computer that runs it. `gh auth status` on 2026-12-13 showed that login with the scopes `gist`, `read:org`, `repo` and `workflow`, so it can write to every repository its owner can. The code sends only GET requests, so the agent stays read-only only as long as the code stays correct. [#4](https://github.com/natalia-builds/weekly-checkin/issues/4) adds more GitHub calls, so this had to be settled first.

## Options compared

1. **Keep the `gh` login:** needs no setup, but GitHub would accept a write if the code ever sent one.
2. **A fine-grained personal access token with only "Public repositories" (read-only) access:** GitHub itself refuses any write, and there are no permissions to choose. It needs a second Keychain item and a token to renew before it expires. It reads public repositories only. All three target repositories were public on 2026-12-13.
3. **A fine-grained token limited to the three repositories, with read-only Contents, Issues, Pull requests and Metadata permissions:** it would also read private repositories, but there are more permissions to choose and keep right, and the token has to change whenever the list of repositories does.

## Decision

Option 2: a fine-grained token with only "Public repositories" (read-only) access. GitHub then enforces read-only on its side as well, with the least to set up and keep right.

## Consequences

- The token is kept in the macOS Keychain and given to `gh` as `GH_TOKEN` for the run only. It is never passed to Claude's own process. Runs stop if it is missing, rather than falling back to the `gh` login.
- The token expires and has to be renewed. `docs/operations.md` describes how.
- A private repository cannot be read. Adding one means revisiting this record, most likely in favour of option 3.
- Built in [#14](https://github.com/natalia-builds/weekly-checkin/issues/14).

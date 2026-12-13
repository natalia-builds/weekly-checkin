#!/bin/sh
# Reads the API key from the macOS Keychain and passes it to this one run.
# The key is never printed or written to a file.
cd "$(dirname "$0")/.." || exit 1

if ! key=$(security find-generic-password -s weekly-checkin-anthropic -w 2>/dev/null); then
  cat >&2 <<'MESSAGE'
No API key found in the Keychain under "weekly-checkin-anthropic".
Create a key in the Claude Console, then store it with this command,
which prompts for the key so it stays out of shell history:

  security add-generic-password -a "$USER" -s weekly-checkin-anthropic -w
MESSAGE
  exit 1
fi

exec env ANTHROPIC_API_KEY="$key" node src/hello.ts

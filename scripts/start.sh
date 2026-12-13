#!/bin/sh
# Reads the API key and the read-only GitHub token from the macOS Keychain and
# passes them to this one run. Neither is printed or written to a file.
cd "$(dirname "$0")/.." || exit 1

# Only these two scripts can be started with the secrets.
name=${1-agent}
case "$#:$name" in
  0:agent | 1:agent | 1:check-refusals) ;;
  *)
    echo "Unknown argument. Accepted names: agent, check-refusals." >&2
    exit 1
    ;;
esac

if ! key=$(security find-generic-password -s weekly-checkin-anthropic -w 2>/dev/null); then
  cat >&2 <<'MESSAGE'
No API key found in the Keychain under "weekly-checkin-anthropic".
Create a key in the Claude Console, then store it with this command,
which prompts for the key so it stays out of shell history:

  security add-generic-password -a "$USER" -s weekly-checkin-anthropic -w
MESSAGE
  exit 1
fi

if ! gh_token=$(security find-generic-password -s weekly-checkin-github -w 2>/dev/null); then
  cat >&2 <<'MESSAGE'
No GitHub token found in the Keychain under "weekly-checkin-github".

1. On github.com, go to Settings > Developer settings > Personal access tokens >
   Fine-grained tokens > Generate new token. Name it "weekly-checkin", pick an
   expiry date, and under Repository access choose "Public repositories".
   Add no permissions.
2. Store it with this command, which prompts for the token so it stays out of
   shell history:

   security add-generic-password -a "$USER" -s weekly-checkin-github -w
MESSAGE
  exit 1
fi

exec env ANTHROPIC_API_KEY="$key" GH_TOKEN="$gh_token" node "src/$name.ts"

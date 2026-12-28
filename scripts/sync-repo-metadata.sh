#!/usr/bin/env bash
# Sync the GitHub description and topics from .github/. Dry run by default.
set -euo pipefail
cd "$(dirname "$0")/.."
repo="${LACUNA_REPO:-maekass/Lacuna}"
description="$(cat .github/repository-description.txt)"
mapfile -t wanted < <(grep -Ev '^\s*(#|$)' .github/topics.txt)
mapfile -t current < <(gh repo view "$repo" --json repositoryTopics -q '.repositoryTopics[]?.name')

args=(--description "$description")
for topic in "${current[@]:-}"; do
  [[ -z "$topic" ]] && continue
  if ! printf '%s\n' "${wanted[@]}" | grep -qx "$topic"; then
    args+=(--remove-topic "$topic")
  fi
done
for topic in "${wanted[@]}"; do
  if ! printf '%s\n' "${current[@]:-}" | grep -qx "$topic"; then
    args+=(--add-topic "$topic")
  fi
done

if [[ "${1:-}" == "--apply" ]]; then
  gh repo edit "$repo" "${args[@]}"
else
  printf 'Dry run: gh repo edit %q' "$repo"
  printf ' %q' "${args[@]}"
  printf '\n'
fi

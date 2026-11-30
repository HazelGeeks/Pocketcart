#!/usr/bin/env bash
set -euo pipefail

# Only the push workflow for the selected main commit can satisfy the release gate.
endpoint="repos/$GITHUB_REPOSITORY/actions/workflows/mobile-release-check.yml/runs"
for ((attempt=1; ; attempt++)); do
  run=$(gh api --method GET "$endpoint" -f event=push -f branch=main \
    -f head_sha="$GITHUB_SHA" -F per_page=1 | jq -c '.workflow_runs[0]')
  if [[ $run == null ]]; then
    # Allow GitHub time to register a new push before falling back to the same CI job.
    if (( attempt >= 4 )); then
      echo "No push check found. Running Mobile Release Check for $GITHUB_SHA."
      echo "reuse=false" >> "$GITHUB_OUTPUT"
      exit 0
    fi
  else
    jq -e --arg sha "$GITHUB_SHA" '.event == "push" and .head_branch == "main" and .head_sha == $sha' <<< "$run" > /dev/null
    if [[ $(jq -r '.status' <<< "$run") == completed ]]; then
      url=$(jq -r '.html_url' <<< "$run")
      result=$(jq -r '.conclusion' <<< "$run")
      echo "Mobile Release Check: $result ($url)"
      [[ $result == success ]] || exit 1
      echo "Reused [Mobile Release Check]($url) for \`$GITHUB_SHA\`." >> "$GITHUB_STEP_SUMMARY"
      echo "reuse=true" >> "$GITHUB_OUTPUT"
      exit 0
    fi
  fi
  sleep 15
done

#!/usr/bin/env bash
# Tags every change on main with its version from VERSIONS.md (v1.0 … vN.M),
# pushes the tags, and publishes a GitHub Release for each major version.
# Safe to re-run: existing tags and releases are skipped. Rewrites nothing.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git fetch -q origin main --tags

grep -E '^\| v[0-9]+\.[0-9]+ ' VERSIONS.md | while IFS='|' read -r _ v _ h w _; do
  v=$(echo "$v" | xargs); h=$(echo "$h" | tr -d '` '); w=$(echo "$w" | sed 's/^ *//;s/ *$//')
  [[ "$h" =~ ^[0-9a-f]{7,40}$ ]] || continue  # rows without a commit yet (the latest change) are skipped
  if git rev-parse -q --verify "refs/tags/$v" >/dev/null; then echo "skip $v (exists)"; continue; fi
  git tag -a "$v" "$h" -m "$v: $w" && echo "tag  $v -> $h"
done
git push origin --tags

if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
  grep -E '^### v[0-9]+: ' VERSIONS.md | while read -r _ head; do
    major=${head%%:*}; title=${head#*: }
    if gh release view "$major.0" >/dev/null 2>&1; then echo "skip release $major.0"; continue; fi
    notes=$(awk -v m="### $major:" '$0 ~ "^"m {on=1; next} /^### / {on=0} on && /^\| v/' VERSIONS.md \
      | awk -F'|' '{gsub(/^ +| +$/,"",$2); gsub(/^ +| +$/,"",$5); print "- **" $2 "** " $5}')
    gh release create "$major.0" --title "$major: $title" --notes "$notes" --verify-tag && echo "release $major.0"
  done
else
  echo "Tags pushed. Install and log in to the GitHub CLI (gh auth login) and re-run to publish Releases."
fi

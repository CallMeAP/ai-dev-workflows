#!/usr/bin/env bash
# Push one prepared branch and open its merge request (a developer's run; the Henry job publishes with its own checks).
#   publish.sh --clone <dir> --project <group/path> --branch <name> --title-file <f> --desc-file <f>
#              [--target development] [--draft] [--labels a,b] [--reviewer-id <n>]
# The branch must exist in <clone> with the commit(s) to publish; nothing is committed here. Prints the MR URL.
set -euo pipefail
target=development; draft=0; labels=""; reviewer=""
while [ $# -gt 0 ]; do
  case "$1" in
    --clone) clone=$2; shift ;;
    --project) project=$2; shift ;;
    --branch) branch=$2; shift ;;
    --title-file) title_file=$2; shift ;;
    --desc-file) desc_file=$2; shift ;;
    --target) target=$2; shift ;;
    --labels) labels=$2; shift ;;
    --reviewer-id) reviewer=$2; shift ;;
    --draft) draft=1 ;;
    *) echo "unknown argument $1" >&2; exit 2 ;;
  esac; shift
done
: "${clone:?--clone}" "${project:?--project}" "${branch:?--branch}" "${title_file:?--title-file}" "${desc_file:?--desc-file}"
case "$branch" in development|staging|main|master) echo "FAIL — refusing to publish the stage branch $branch" >&2; exit 1 ;; esac
[ "$(git -C "$clone" rev-parse --abbrev-ref HEAD)" = "$branch" ] || { echo "FAIL — $clone is not on $branch" >&2; exit 1; }
[ -z "$(git -C "$clone" status --porcelain)" ] || { echo "FAIL — uncommitted changes in $clone" >&2; exit 1; }
[ "$(git -C "$clone" rev-list --count "origin/$target..$branch")" -gt 0 ] || { echo "FAIL — no commit to publish on $branch" >&2; exit 1; }

git -C "$clone" push --quiet -u origin "$branch"
enc=$(printf %s "$project" | sed 's#/#%2F#g')
title=$(head -n 1 "$title_file"); [ "$draft" = 1 ] && title="Draft: $title"
me=$(glab api user | jq -r .id)
set -- --method POST "projects/$enc/merge_requests" -f "source_branch=$branch" -f "target_branch=$target" \
  -f "title=$title" -f "description=$(cat "$desc_file")" -F "assignee_id=$me" -F remove_source_branch=true
[ -n "$labels" ] && set -- "$@" -f "labels=$labels"
[ -n "$reviewer" ] && set -- "$@" -F "reviewer_ids=[$reviewer]"
glab api "$@" | jq -r '.web_url // ("FAIL — " + (.message | tostring))'

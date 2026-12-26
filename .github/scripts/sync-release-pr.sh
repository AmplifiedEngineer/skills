#!/usr/bin/env bash
# Sets the release version on one pull request and posts the release / verify status for the head
# that results. Every commit goes through the GitHub API, which signs commits that an app makes;
# the branch ruleset requires signed commits, and a plain git push would land unsigned.
#
# Run it from a checkout of the default branch. The version rules come from that checkout, and
# the pull request branch is checked out in a separate worktree, so a pull request cannot change
# the script that checks it. Usage: sync-release-pr.sh <pull-request-number>. Needs GH_TOKEN.
#
# A pull request from a fork gets a read-only token, so its version is checked, never written.
set -euo pipefail

readonly PR_NUMBER="${1:?usage: sync-release-pr.sh <pull-request-number>}"
readonly SYNC_SCRIPT=".github/scripts/sync-version.mjs"
readonly STATUS_CONTEXT="release / verify"
readonly CHECK_WORKFLOW="check.yml"
readonly STATUS_DESCRIPTION_LIMIT=140
readonly COMMIT_BODY="The release workflow keeps this version in step with the pull request title and the latest tag."
# shellcheck disable=SC2016 # GraphQL variables, not shell ones.
readonly CREATE_COMMIT_QUERY='mutation($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) { commit { oid } }
}'

scratch="$(mktemp -d)"
head_dir="${scratch}/head"
changed_file="${scratch}/changed.txt"
tags_file="${scratch}/tags.txt"
trap 'git worktree remove --force "${head_dir}" >/dev/null 2>&1 || true; rm -rf "${scratch}"' EXIT

pull_request="$(gh api "repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}")"
title="$(jq -r '.title' <<<"${pull_request}")"
head_ref="$(jq -r '.head.ref' <<<"${pull_request}")"
head_sha="$(jq -r '.head.sha' <<<"${pull_request}")"
head_repo="$(jq -r '.head.repo.full_name // ""' <<<"${pull_request}")"

if [[ -z "${head_repo}" ]]; then
  echo "Pull request ${PR_NUMBER} has no head repository (deleted fork). Nothing to sync."
  exit 0
fi

if [[ "${head_repo}" == "${GITHUB_REPOSITORY}" ]]; then
  mode="sync"
  remote="origin"
else
  mode="check"
  remote="https://github.com/${head_repo}.git"
fi

fetched_ref="refs/remotes/pull-request/${PR_NUMBER}"
git fetch --no-tags --quiet "${remote}" "+refs/heads/${head_ref}:${fetched_ref}"
if [[ "$(git rev-parse "${fetched_ref}")" != "${head_sha}" ]]; then
  echo "Pull request ${PR_NUMBER} moved after this run started. The run for its new head syncs it."
  exit 0
fi

git fetch --no-tags --quiet origin main

# The version is computed against the current manifests, so a branch behind main gets main first.
# GitHub makes that merge commit, and the push it makes starts a new run that sets the version.
if [[ "${mode}" == "sync" ]] && ! git merge-base --is-ancestor origin/main "${head_sha}"; then
  if ! gh api --method PUT "repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}/update-branch" \
    -f expected_head_sha="${head_sha}" >/dev/null; then
    echo "::error::Pull request ${PR_NUMBER} could not merge main. Merge main into the branch by hand."
    exit 1
  fi
  echo "Pull request ${PR_NUMBER}: merged main. The run for the new head sets the version."
  exit 0
fi

git worktree add --quiet --detach "${head_dir}" "${head_sha}"
gh api --paginate "repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}/files" --jq '.[].filename' >"${changed_file}"
git for-each-ref --format='%(refname)' refs/tags >"${tags_file}"

result="$(node "${SYNC_SCRIPT}" --mode "${mode}" --root "${head_dir}" --title "${title}" \
  --changed "${changed_file}" --tags "${tags_file}")"
relevant="$(jq -r '.relevant' <<<"${result}")"
expected="$(jq -r '.expected // ""' <<<"${result}")"
edited="$(jq -r '.edited' <<<"${result}")"

final_sha="${head_sha}"
if [[ "${edited}" == "true" ]]; then
  additions="[]"
  while IFS= read -r file; do
    additions="$(jq -c --arg p "${file}" --arg c "$(base64 <"${head_dir}/${file}" | tr -d '\n')" \
      '. + [{path: $p, contents: $c}]' <<<"${additions}")"
  done < <(jq -r '.files[]' <<<"${result}")
  # expectedHeadOid makes GitHub refuse the commit when someone pushed to the branch meanwhile.
  final_sha="$(jq -n --arg repo "${GITHUB_REPOSITORY}" --arg branch "${head_ref}" \
    --arg head "${head_sha}" --arg headline "chore(release): set version ${expected}" \
    --arg body "${COMMIT_BODY}" --argjson additions "${additions}" --arg query "${CREATE_COMMIT_QUERY}" \
    '{query: $query, variables: {input: {
      branch: {repositoryNameWithOwner: $repo, branchName: $branch},
      expectedHeadOid: $head,
      message: {headline: $headline, body: $body},
      fileChanges: {additions: $additions}}}}' \
    | gh api graphql --input - --jq '.data.createCommitOnBranch.commit.oid')"
  if ! dispatch_error="$(gh workflow run "${CHECK_WORKFLOW}" --repo "${GITHUB_REPOSITORY}" --ref "${head_ref}" 2>&1)"; then
    # A workflow command ends at the first newline, so the error goes on one line.
    echo "::warning::The check workflow did not start on ${head_ref}: ${dispatch_error//$'\n'/ }"
  fi
fi

if [[ "${relevant}" == "true" ]]; then
  description="Version ${expected} on the pull request title"
else
  description="No release-worthy files changed"
fi
description="${description:0:${STATUS_DESCRIPTION_LIMIT}}"

if [[ "${mode}" == "sync" ]]; then
  gh api --method POST "repos/${GITHUB_REPOSITORY}/statuses/${final_sha}" \
    -f state=success -f context="${STATUS_CONTEXT}" -f description="${description}" >/dev/null
fi

echo "Pull request ${PR_NUMBER} (${mode}): ${description} on ${final_sha}."

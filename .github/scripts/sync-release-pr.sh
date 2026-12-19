#!/usr/bin/env bash
# Sets the release version on one pull request, publishes it through the GitHub API and posts the
# release / verify status for the head that results. GitHub signs commits that an app makes
# through the API, which the branch ruleset requires; a plain git push would land unsigned.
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
readonly COMMIT_NAME="github-actions[bot]"
readonly COMMIT_EMAIL="41898282+github-actions[bot]@users.noreply.github.com"
readonly STATUS_DESCRIPTION_LIMIT=140
readonly MANIFEST_FILES=(plugins/ae/plugin.json plugins/ae/.claude-plugin/plugin.json)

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

git worktree add --quiet --detach "${head_dir}" "${head_sha}"
git fetch --no-tags --quiet origin main

# Brings main into the branch so the version is computed against the current manifests. Only the
# manifests may conflict. The branch side wins there, and the version step sets them next.
update_from_main() {
  local -a identity=(-c user.name="${COMMIT_NAME}" -c user.email="${COMMIT_EMAIL}")
  if git -C "${head_dir}" "${identity[@]}" merge --quiet --no-edit origin/main; then
    return 0
  fi
  local file
  while IFS= read -r file; do
    case " ${MANIFEST_FILES[*]} " in
      *" ${file} "*) ;;
      *)
        git -C "${head_dir}" merge --abort
        echo "::error::Pull request ${PR_NUMBER} conflicts with main in ${file}. Merge main into the branch by hand."
        exit 1
        ;;
    esac
  done < <(git -C "${head_dir}" diff --name-only --diff-filter=U)
  git -C "${head_dir}" checkout --quiet --ours -- "${MANIFEST_FILES[@]}"
  git -C "${head_dir}" add -- "${MANIFEST_FILES[@]}"
  git -C "${head_dir}" "${identity[@]}" commit --quiet --no-edit
}

# Recreates one local commit on GitHub and prints the new sha. The tree starts from the tree of
# <base>, which must already exist on GitHub, and gets every path that differs from it. The tree
# GitHub builds must match the local one, so the published commit holds exactly the local files.
publish_commit() {
  local commit="$1" base="$2"
  shift 2
  local -a parents=("$@")
  local entries="[]" meta path old_mode new_mode new_sha status blob
  while IFS= read -r -d '' meta && IFS= read -r -d '' path; do
    read -r old_mode new_mode _ new_sha status <<<"${meta#:}"
    if [[ "${status}" == "D" ]]; then
      entries="$(jq -c --arg p "${path}" --arg m "${old_mode}" \
        '. + [{path: $p, mode: $m, type: "blob", sha: null}]' <<<"${entries}")"
      continue
    fi
    if [[ "${new_mode}" == "160000" ]]; then
      entries="$(jq -c --arg p "${path}" --arg s "${new_sha}" \
        '. + [{path: $p, mode: "160000", type: "commit", sha: $s}]' <<<"${entries}")"
      continue
    fi
    blob="$(git -C "${head_dir}" cat-file blob "${new_sha}" | base64 | tr -d '\n' \
      | jq -Rs '{content: ., encoding: "base64"}' \
      | gh api --method POST "repos/${GITHUB_REPOSITORY}/git/blobs" --input - --jq '.sha')"
    entries="$(jq -c --arg p "${path}" --arg m "${new_mode}" --arg s "${blob}" \
      '. + [{path: $p, mode: $m, type: "blob", sha: $s}]' <<<"${entries}")"
  done < <(git -C "${head_dir}" diff-tree -r -z --raw --no-renames --no-abbrev "${base}" "${commit}")

  local base_tree tree local_tree message
  base_tree="$(git -C "${head_dir}" rev-parse "${base}^{tree}")"
  local_tree="$(git -C "${head_dir}" rev-parse "${commit}^{tree}")"
  tree="$(jq -n --arg b "${base_tree}" --argjson t "${entries}" '{base_tree: $b, tree: $t}' \
    | gh api --method POST "repos/${GITHUB_REPOSITORY}/git/trees" --input - --jq '.sha')"
  if [[ "${tree}" != "${local_tree}" ]]; then
    echo "::error::GitHub built tree ${tree} for ${commit}, but the local tree is ${local_tree}." >&2
    exit 1
  fi
  message="$(git -C "${head_dir}" log -1 --format=%B "${commit}")"
  jq -n --arg m "${message}" --arg t "${tree}" --args '{message: $m, tree: $t, parents: $ARGS.positional}' \
    "${parents[@]}" \
    | gh api --method POST "repos/${GITHUB_REPOSITORY}/git/commits" --input - --jq '.sha'
}

merged=false
if [[ "${mode}" == "sync" ]] && ! git -C "${head_dir}" merge-base --is-ancestor origin/main HEAD; then
  update_from_main
  # A branch with no commits of its own fast-forwards to main, and main already exists on GitHub.
  if [[ "$(git -C "${head_dir}" rev-parse HEAD)" != "$(git -C "${head_dir}" rev-parse origin/main)" ]]; then
    merged=true
  fi
fi

gh api --paginate "repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}/files" --jq '.[].filename' >"${changed_file}"
git for-each-ref --format='%(refname)' refs/tags >"${tags_file}"

result="$(node "${SYNC_SCRIPT}" --mode "${mode}" --root "${head_dir}" --title "${title}" \
  --changed "${changed_file}" --tags "${tags_file}")"
relevant="$(jq -r '.relevant' <<<"${result}")"
expected="$(jq -r '.expected // ""' <<<"${result}")"
edited="$(jq -r '.edited' <<<"${result}")"

final_sha="${head_sha}"
if [[ "${edited}" == "true" ]]; then
  mapfile -t files < <(jq -r '.files[]' <<<"${result}")
  git -C "${head_dir}" add -- "${files[@]}"
  git -C "${head_dir}" \
    -c user.name="${COMMIT_NAME}" -c user.email="${COMMIT_EMAIL}" \
    commit --quiet \
    -m "chore(release): set version ${expected}" \
    -m "The release workflow keeps this version in step with the pull request title and the latest tag."
  # The parent already exists on GitHub (the old head, or main after a fast-forward) unless it is
  # a local merge commit, which is published first.
  parent="$(git -C "${head_dir}" rev-parse HEAD^)"
  if [[ "${merged}" == "true" ]]; then
    main_sha="$(git -C "${head_dir}" rev-parse origin/main)"
    parent="$(publish_commit HEAD^ origin/main "${head_sha}" "${main_sha}")"
  fi
  final_sha="$(publish_commit HEAD HEAD^ "${parent}")"
  # force=false makes GitHub refuse the update when someone pushed to the branch meanwhile.
  gh api --method PATCH "repos/${GITHUB_REPOSITORY}/git/refs/heads/${head_ref}" \
    -f sha="${final_sha}" -F force=false >/dev/null
  if ! gh workflow run "${CHECK_WORKFLOW}" --repo "${GITHUB_REPOSITORY}" --ref "${head_ref}"; then
    echo "::warning::The check workflow did not start on ${head_ref}. Its check.yml has no workflow_dispatch trigger yet."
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

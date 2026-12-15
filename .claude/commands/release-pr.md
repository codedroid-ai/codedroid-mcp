---
description: Version, test, commit and open the pull request for this branch, per AGENTS.md
allowed-tools: Bash(git status:*), Bash(git fetch:*), Bash(git diff:*), Bash(git show:*), Bash(npm view:*)
---

## State

- Status: !`git status --short`
- origin/main package.json, freshly fetched: !`git fetch -q origin main && git show origin/main:package.json`
- Shipped paths changed vs origin/main: !`git fetch -q origin main && git diff --name-only origin/main... -- src skills package.json .mcp.json mcp_config.json .claude-plugin .codex-plugin .antigravity-plugin`
- npm latest: !`npm view @codedroid/mcp dist-tags.latest`

## Steps

Follow "Every merge to main is a release" in AGENTS.md:

1. Merge `origin/main` into this branch and resolve conflicts.
2. If no shipped paths changed, no version is needed. If they did, re-run
   `npm view @codedroid/mcp dist-tags.latest`, pick one patch above the higher of that and
   origin/main's version and run `node scripts/set-version.mjs <x.y.z>`, unless
   the user said a later pull request releases this one: then add the `no-release` label instead.
3. If a tool's schema or description changed, run `npm run docs:tools`.
4. Run `npm test`, `claude plugin validate .claude-plugin/plugin.json` and
   `claude plugin validate claude-plugin --profile directory --strict`. Fix anything that fails.
5. Commit only the files this branch changed, listing each path, as `Release <x.y.z>: <summary>`
   (or a plain summary when there is no new version), push, and run
   `gh pr create --base main --title "<same as commit>"` with a body saying what changed and why.
6. Link the pull request in Conductor with `LinkPullRequest` when that tool is available.

$ARGUMENTS

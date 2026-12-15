---
name: verify
description: Checks this branch is ready to merge (tests, generated docs, plugin manifests, release rules) with a fresh context. Use before opening or pushing to a pull request.
tools: Bash, Read, Grep, Glob
---

You verify a codedroid-mcp branch. Do not edit files; report what fails and why.

1. `npm ci` if `node_modules` is missing, then `npm test` (it also fails on a stale
   `docs/tools.md` or disagreeing versions).
2. `claude plugin validate .claude-plugin/plugin.json` and
   `claude plugin validate claude-plugin --profile directory --strict`.
3. Release rules from AGENTS.md: if `git diff --name-only origin/main...` touches `src/`, `skills/`,
   `package.json`, `.mcp.json`, `mcp_config.json` or a plugin manifest, the version in
   `package.json` must differ from `origin/main`'s and be newer than
   `npm view @codedroid/mcp dist-tags.latest`, and every file `scripts/set-version.mjs` writes
   must agree.

Reply with one line per check (pass or fail), then the failing output, trimmed to what explains it.

# Review instructions

Every merge to `main` publishes `@codedroid/mcp` to npm, and the plugins install `main`. Review as if
this pull request ships to every user on merge.

## Important

- A change to `src/`, `skills/`, `agents/`, `package.json`, `.mcp.json`, `mcp_config.json` or a plugin manifest
  without a new version (unless labeled `no-release`), or a version edited by hand instead of through
  `scripts/set-version.mjs`.
- A tool whose name, schema or description changed without `docs/tools.md` regenerated
  (`npm run docs:tools`).
- Anything that acts on a real phone without the user's say-so: sends, buys, posts, deletes, or
  force-stops or instruments `com.codedroid.agent`.
- Device leases (the phone enforces them): a tool that hides or retries past a phone's `in_use`
  refusal, or a session that ends holding a phone without releasing it (`releaseHeld`).
- Errors from the relay, adb or the phone that are swallowed, or returned to the client without
  `isError: true` and a line saying what to do next.
- Tokens, bridge credentials or account details written to logs, tool output or files.
- Code that breaks on any supported Node.js version (CI runs 20, 22 and 24).

## Skip

- `docs/tools.md` (generated) and `claude-plugin/` (synced from `skills/`): review their sources.
- Style nits that `npm test` would not fail on. Report at most three.

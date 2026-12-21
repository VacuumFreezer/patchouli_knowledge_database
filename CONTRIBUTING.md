# Contributing to Patchouli

For Lite, edit only the portable files under `skills/patchouli-lite/`. Keep its references relative and include no required plugin tools. Test discovery from the repository root with `npx skills add . --list`. In a disposable project, install the absolute path of your checkout with `--skill patchouli-lite -a codex --copy` and check that the installed copy can be used on its own. Use a synthetic vault to exercise chat-only preview, confirmed saves, cited inquiry, cancellation and a conflicting edit. The plugin test suite also exercises the sample card against the full runtime.

For full plugin development use native macOS or Windows, Node.js 24 and the pnpm version in `package.json`. The [installation guide](README.md#-installation-and-updates) covers normal plugin use.

## Test a change

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm typecheck
pnpm validate:plugin
pnpm validate:skill
pnpm verify:bundle
pnpm inspect:mcp
```

`pnpm test` rebuilds the runtime first. Run `pnpm build` after changing source code, the badge or dependencies. Commit the four prebuilt files in `plugins/patchouli/dist` and the generated `THIRD_PARTY_NOTICES.txt`. The build reads the two esbuild dependency graphs. Review the font notice and any packages whose license lives outside the npm tarball when upgrading dependencies.

The tracked `.mcp.json` is the macOS development default. On Windows, build and test with the native configuration, then leave the generated change to this file out of your commit. The installer always generates the correct configuration for the host. Update `scripts/runtime-files.json` when adding runtime assets. Install from a trusted checkout only.

## Test data and privacy

Use synthetic conversations and disposable vaults. Keep local logs, screenshots, transcripts, private drafts and vault exports outside Git. The optional evaluation scripts and `pnpm inspect:hook` can invoke a signed-in Codex model and use quota. CI uses local fixtures for these paths.

Before committing, stage only the intended files, review `git diff --cached` and run `pnpm check:public`. The check scans the Git index for common local paths, generated files and credential patterns. Inspect new images, free text and commit metadata separately. A [GitHub private commit address](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address) can keep your personal email out of new commits.

## Prepare a release

Align the version in the plugin package, plugin manifest and MCP server. Run the checks above. From a clean commit run `pnpm package:zip`. The ZIP is built from the Git tree under `release/` alongside its SHA-256 checksum. Extract it and run `node install.mjs --check` on each target platform. Use a clean test account to verify install, update and removal. No release is published by the script.

Include a short description of the user-visible change and test results in your pull request. Use synthetic issue examples and redact local paths. Contributions to Patchouli are licensed under the [MIT License](LICENSE). Retain upstream notices.

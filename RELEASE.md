# Release checklist

This source archive targets 1.0.0 but is not a verified or published Marketplace release.

## Before installing over an earlier build

Restore any active custom theme using that build while its in-memory backup still exists. If it was lost, choose a native theme and inspect/remove only obsolete `[CHROMATIC Custom]` customizations you no longer want. Do not delete unrelated settings.

## Windows validation

```powershell
npm ci
npm run check:full
npm run benchmark:recovery
npm run benchmark:compiler
npm run benchmark:editor
npm run benchmark:applicator
npm run package:vsix
```

The CI workflow runs the full test suite on a Windows runner and packages only when a project LICENSE file is present. The VSIX package omits sources, tests, benchmarks, development dependencies and preview assets; README preview links point to the repository. The bundled Culori license is copied from the installed package into `THIRD_PARTY_NOTICES.txt` before packaging. Inspect the package using `npx @vscode/vsce ls --no-dependencies` and install it in a clean desktop profile before publishing. The publisher is deliberately unchanged (`chromatic-local`) to preserve extension identity and storage. Confirm the real Marketplace publisher and migration plan, choose the project's source license, and review third-party notices before release. Do not automatically publish or create a Marketplace account from CI.

## Required real-host checks

- Open Studio, create a palette, edit it from its library card, regenerate while locking a colour, undo/redo, save and apply. Verify assignments survive revision updates.
- Select a native theme, pin a custom theme, reload the window, confirm its saved name/variant and restore the original theme. Repeat in a workspace with its own theme override.
- Switch native → custom → custom → native, rapidly change editor languages and verify the final theme. Confirm missing assignments fall back to bundled themes.
- Open a second VS Code window while the first owns CHROMATIC. Verify dynamic operations are blocked in the second. Close the first, reload the second, verify ownership transfers. Repeat after forcibly terminating the owning extension host in an isolated test profile.
- While a custom theme is active, add an unrelated customization and verify restoration keeps it. Modify a managed scope externally; verify a new application refuses to overwrite it and restoration preserves the changed scope.
- Inspect Output → CHROMATIC and the running extensions view for activation time and memory. Record cold/warm measurements, not just synthetic averages. Check keyboard navigation, webview accessibility, high DPI, reduced motion and package size.
- Test the minimum supported VS Code version (declared 1.85) as well as the current stable version. Until this is verified, do not claim the minimum is validated.

## Recovery troubleshooting

`CHROMATIC: Recover Settings` retries journal recovery and preserves conflicting values when confirmed. Automatic switching is disabled before the reload. Normal active sessions use `CHROMATIC: Restore Previous Theme` instead. If another application owns port 47483, CHROMATIC will refuse dynamic activation; identify the owner rather than forcibly killing unrelated processes.

If a journal is corrupt or global/workspace sessions overlap, do not delete it blindly. Close the owning window, back up the affected settings and the journal files (paths are shown by the recovery command), and inspect their `committed`, `pending`, `before` and `after` fields. For overlap, first restore the global session from a workspace without a conflicting local session, then return to the original workspace. For corruption, manually restore only known managed settings, preserve external settings, archive the corrupt record outside extension storage, and reload. A pre-journal original theme cannot be reconstructed from a custom host label alone.

The local listener is an ownership gate only; it does not serve data or connect to the internet. It is held until extension-host process exit, including orderly deactivation, so a host that remains alive after disabling the extension may require a window reload or closure to release ownership. Ports, profiles and operating systems should be tested on the actual deployment platform.

## Deferred issue drafts

Open these manually if desired; no GitHub issues have been created by this archive:

- Theme portability: import/export, schema-versioned shareable palettes, library backup, assignment transfer and conflict handling.
- Multi-window UX: automatic safe handoff or genuinely independent dynamic theme state, without weakening single-writer guarantees.

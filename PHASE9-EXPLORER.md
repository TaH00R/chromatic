# CHROMATIC v1.1.0 — Studio explorer (Phase 9.2)

Source overlay for the existing Round 2 optimized v1.1.0 project. Extract into the repository root after committing or backing up current changes. This is not a precompiled VSIX or a complete repository.

## Changes
- Explore tab with 42 bundled palette families, Mist/Dusk/Deep selection, nine cards per page, search and lazy cached previews.
- Preview samples use the actual generated variant colors. Compare two selected family/variant combinations, including across pages.
- Apply selects the registered bundled VS Code theme, restores any active custom application first, and pauses automatic switching using the existing serialized transition mechanism. Re-enable switching through Assignments. The existing Restore Theme action is for custom-theme restoration, not a history of manual bundled selections.
- Customize creates an independent saved copy of the base family using the chosen preferred variant, then opens the existing advanced editor. The Command Palette Quick Pick remains available.
- Existing creator, personal library, assignments, import/export, advanced editor, file-rule and pin commands remain available. No engine, storage, ownership or journal files replaced. `custom-commands.ts` only adds the bundled application transition.
- Responsive theme-aware catalogue CSS, safe DOM text rendering, request ID filtering, bounded query inputs, bundled ID validation, and seven new catalog regression tests.

## Validate on Windows
```powershell
npm run typecheck
npm run typecheck:test
npx tsx --test tests/studio-catalog.test.ts
npm run check:full
```
Press F5 in VS Code, open CHROMATIC Studio, and verify:
1. Explore all three variants and the last page; search names and language IDs; clear search.
2. Compare two cards across different variants and pages; clear/remove selections.
3. Apply a bundled theme from an active custom theme, verify the custom session restores correctly and automatic switching is paused, then re-enable automatic switching in Assignments.
4. Customize a card, cancel once, then create a copy; verify the advanced editor and saved theme preferred variant. Confirm that the original family is unchanged.
5. Check the original creator/library/assignment tabs and narrow viewport; check keyboard navigation and VS Code console for CSP errors.

Optional packaging after validation: `npm run package:vsix`.

## Local validation and limitations
- New catalog/message/test dependency graph passed TypeScript strict subset check using a Culori declaration stub (not the real dependency).
- All six changed TypeScript files passed syntax transpilation; Studio JavaScript passed `node --check`; all statically referenced DOM IDs are present and unique.
- Full dependency-backed tests, real webview interaction and VSIX packaging have not been executed here. Run the commands above before packaging or publishing.
- The latest uploaded source archive did not include `media/`; Studio JavaScript was recovered from the prior v1.1.0 release overlay, CSS from the earlier project tree. If you made separate local frontend changes since that archive, merge them before replacing these files.
- This is the bundled explorer implementation, not the complete Phase 9 redesign. Full overview/sidebar redesign, expanded personal-library UI, full automation dashboard and full visual editor unification remain later steps.

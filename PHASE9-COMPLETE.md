# CHROMATIC v1.1.0 — Phase 9.1–9.7 source overlay

Apply to your validated Round 2 optimized source (also compatible with the Phase 9.2 explorer overlay). Back up your working tree first. Extract into the repository root, preserving paths. No package.json or optimized engine replacement is included.

Includes explorer, collection, creator/editor handoff, comparison, automation and UI hardening changes.

Validation on packaging: 122 TypeScript files transpiled without syntax errors; both webview JavaScript files passed node --check; isolated workspace tests passed 11/11. Full dependency-backed type checking, integration and real VS Code webview validation remain pending.

Run in the repository:

```powershell
npm run typecheck
npm run typecheck:test
npx tsx --test tests/studio-catalog.test.ts tests/studio-workspace.test.ts tests/studio-workspace-protocol.test.ts
npm run check:full
```

Open Studio in the Extension Development Host and exercise every view, including creation, save, compare, assignment and rule edits, favourites and pagination. This is a source overlay, not a compiled VSIX.

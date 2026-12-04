# CHROMATIC v1.1.0 optimization overlay

Apply to the current v1.1.0 working tree, not a clean v1.0.0 installation. The complete replacement files were derived from the archived v1.1.0 source overlay. Back up or commit local changes before copying. This archive intentionally does not replace package.json, extension.ts, existing tests, or existing benchmark files.

## Implemented

- Precompiled filename/extension maps, ordered glob rules, safe literal rejection, two-buffer dynamic programming, compiled exclusions; the original linear resolver remains available for one-shot use and differential comparison.
- Controller caches effective global/workspace configuration and normalized assignments, invalidates on CHROMATIC configuration and workspace-folder changes, and reuses a compiled rule index. Existing generation/freshness, focus, pinning and recovery guards remain.
- Compilation cache uses shape-specific copies of generated customization values while retaining palette deep equality, revision checks, LRU eviction and caller isolation.
- Theme library caches normalized search text and sorted internal views; invalidates sorted views after successful persistence, reload or invalidation. Optional offset/limit pagination returns independent copies. Existing full-list API remains unchanged by default. The Studio UI is not migrated to pagination in this patch.
- Bounded exact-result memoization of contrast ratios (4096) and lightness transforms (2048), preserving existing Culori calculations; editor contrast correction clones the draft once instead of once per corrected color.
- New regression suite and side-by-side indexed/linear benchmark with separate index build costs.

## Validation and limitations

All ten TypeScript files were syntax-transpiled with the installed TypeScript compiler. 30,000 randomized differential glob/rule cases plus explicit glob cases matched the original archived implementation in an isolated harness using the original assignment validator with a stubbed three-variant predicate. The full dependency tree and VS Code extension host were unavailable locally, so full type checking, unit/integration tests and real performance gains remain unverified. No measured speedup is claimed for the patch. The new regression tests are supplied for local execution.

Full-snapshot persistence redesign, journal shortcuts, asynchronous startup/lazy initialization, bundle tree-shaking redesign and a UI pagination migration are deliberately excluded: they need separate profiling and compatibility work. No durability or external-settings conflict protections were removed. The existing ownership isolation change should remain in your local extension.ts.

## Run from D:\chromatic

```powershell
npm run typecheck
npm run typecheck:test
npx tsx --test tests/optimization-regression.test.ts
npm test
npm run test:integration
New-Item -ItemType Directory -Force benchmarks/v1.1.0/optimized
npx tsx benchmarks/indexed-file-rules.bench.ts | Tee-Object benchmarks/v1.1.0/optimized/indexed-file-rules.txt
```

Rerun existing benchmark scripts using the same workloads. Compare warm and cold workloads separately: repeated colors intentionally benefit from bounded memoization. The original file-rules benchmark continues to exercise the linear wrapper; the new indexed benchmark measures the actual reused-index hot path alongside the linear path.

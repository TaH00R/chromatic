# CHROMATIC v1.1.0 — Profile-guided optimization, round 2

## Installation

This archive is an overlay containing complete replacement and new files relative to the root of the user's `chromatic-current.zip` source tree. It is not a complete extension distribution. Back up or commit your current changes before extracting it. It does not replace `package.json`, ownership tests, file-rule indexing, journal/recovery code, integration runner, or release scripts.

## Implemented changes

- `src/custom/clone.ts`: schema-aware copying of palettes, saved themes, lists, snapshots and query options. Plain schema-shaped data uses specialized copying. Extended nested metadata and shared object graphs fall back to structuredClone to preserve isolation and graph semantics.
- `src/custom/library.ts`, `schema.ts`, `storage.ts`: specialized copies at validated library read/write boundaries and trusted snapshot preparation. Validation of unknown input, revision checks, serialized mutation queue, persistence-before-commit behavior, and storage isolation remain in place. Unknown initial storage and load values still use generic defensive copying.
- `src/core/contrast.ts`: 256-entry sRGB linearization table, direct six-digit hexadecimal parsing, last foreground/background luminance reuse, and reuse of background luminance during contrast correction. Nonstandard or malformed colour inputs continue to delegate to Culori. Correction preserves the first passing 0.01 lightness step and the original thresholds.
- `src/core/colors.ts`: bounded FIFO eviction using a fixed-size ring rather than repeatedly iterating the oldest Map entry. Lightness conversion and the cache capacity remain unchanged.
- `src/core/theme-copy.ts`, `theme-compiler.ts`, `src/runtime/compilation-cache.ts`: independent copies of generated runtime customizations, including TextMate scope/settings and semantic token objects. Unusual public compiler inputs retain generic copying; cache entries still check palette equality and revisions.
- `src/studio/clone.ts`, `editor.ts`, `history.ts`, `advanced-panel.ts`: specialized editor state copying, one owned palette mutation per edit/reset/regeneration, optional typed history copier, and internal movement of owned history states rather than cloning them for undo/redo. Public history values and submitted states are still isolated. The default generic history copier remains available.
- `src/studio/preview.ts`, `panel.ts`: generate only the requested variant for Studio previews. All three generated variants are validated before saving, rather than doing that work on every preview. Advanced-editor save validation is unchanged.
- Three new benchmark/test support files and two existing test/benchmark extensions are included. The existing editor benchmark now passes the same specialized history copier used in the actual advanced panel.

## Local verification

Environment: Node 22.16.0 and TypeScript 5.8.3, Linux container. The user's installed dependencies were not present in the archive and registry DNS resolution was unavailable (`EAI_AGAIN`).

- Syntax transpilation: 130 TypeScript files, zero errors.
- Strict type checking of changed non-VS-Code modules, their dependencies, and new tests/benchmarks using temporary third-party declaration stubs: passed. This is not a substitute for the real project's TypeScript/dependency check. The two VS Code panel files were syntax-transpiled but were not included in this subset type check.
- Dependency-free clone/history tests: 13/13 passing under Node's test runner after transpilation.
- Isolated native contrast formula harness: 82,896 six-digit colour pairs (32,896 grayscale combinations plus 50,000 deterministic mixed pairs); zero difference against independently calculated WCAG formula; five malformed/non-six-digit fallback dispatch cases passed using a sentinel dependency stub. Actual Culori differential, colour conversion, correction, and Studio variant tests are included but must be executed against the real installed dependency.
- Five-round dependency-free clone microbenchmark, median latency:

| Operation | Generic clone | Specialized copy |
| --- | ---: | ---: |
| Saved theme | 5.0565 µs | 0.9051 µs |
| Editor state | 7.9840 µs | 1.7490 µs |
| List of 500 themes | 2.2014 ms | 0.6621 ms |
| List of 5,000 themes | 27.1660 ms | 7.5212 ms |
| Snapshot of 5,000 themes | 23.8669 ms | 7.4875 ms |

These are synthetic local measurements, not Windows end-to-end benchmark results. Actual Culori equivalence, full unit tests, integration tests, generated theme equality, production VSIX packaging, and Windows performance are pending.

## Validate on Windows

From `D:\chromatic` with the real project dependencies installed:

```powershell
npm pkg set 'scripts.benchmark:clone=tsx benchmarks/clone.bench.ts'
npm pkg set 'scripts.benchmark:contrast=tsx benchmarks/contrast.bench.ts'

npm run typecheck
npm run typecheck:test
npx tsx --test tests/clone.test.ts tests/contrast-equivalence.test.ts tests/optimization-regression.test.ts
npm run check:full
```

The previous successful full suite had 3,581 unit tests and 62 integration tests. This overlay adds 21 unit tests; if the rest of your tree is unchanged, expect 3,602 unit tests and 62 integration tests. Verify the actual counts and exit codes. Review the generated theme diffs (`git diff -- themes`) after running the generator. Manually verify the Studio save, preview, regenerate, lock, undo/redo and import/export flows.

## Measure the second optimization pass

Use a new output directory to preserve the original and first-pass benchmarks. Run three repeats without CPU profiling enabled; compare per-operation medians across runs rather than a single favorable result.

```powershell
New-Item -ItemType Directory -Force benchmarks/v1.1.0/round2 | Out-Null
$benchmarks = @(
    'benchmark:clone',
    'benchmark:contrast',
    'benchmark',
    'benchmark:compiler',
    'benchmark:library',
    'benchmark:library:scaling',
    'benchmark:assignments',
    'benchmark:editor',
    'benchmark:studio',
    'benchmark:applicator',
    'benchmark:recovery',
    'benchmark:file-rules:indexed',
    'benchmark:transfer'
)
foreach ($run in 1..3) {
    foreach ($benchmark in $benchmarks) {
        $name = $benchmark.Replace(':', '-')
        npm run $benchmark 2>&1 |
            Tee-Object "benchmarks/v1.1.0/round2/$name-run-$run.txt"
        if ($LASTEXITCODE -ne 0) {
            throw "Benchmark failed: $benchmark (run $run)"
        }
    }
}
```

The contrast benchmark compares direct Culori, the previous 4,096-entry pair-cache approach, and the new lookup-table approach on repeated and cache-churning workloads. The clone benchmark measures the current generic and specialized copiers side by side; the history move optimization is shared by both history workloads, so their undo/redo comparison is not a measurement of old versus new history implementation.

## Explicitly deferred

A persistence-format redesign, incremental per-role contrast validation, incremental sorted-list maintenance, further glob matcher changes, UI pagination, and a release bundle redesign are not included. Snapshot writes still scale with collection size. The profile identified cloning as the dominant cost, so the existing search-text and lazy sorted indexes are retained; the measured regressions should be reevaluated after these copy and colour changes. Do not weaken transactional durability or remove validation merely to hit a microbenchmark target.

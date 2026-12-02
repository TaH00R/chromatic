# Release candidate validation

## Source baseline

The uploaded `chromatic-main.zip` contains Phase 5.7, without the later journal files discussed in chat. This release candidate integrates a new file-backed journal and ownership gate into the actual uploaded source. Existing generated themes are unchanged (all 34 files are byte-identical to the input archive). The existing extension ID and locked dependency versions are preserved; the package version is set to 1.0.0 as the intended release version, not a published version.

## Executed in the build environment

- Global TypeScript compiler, strict mode, actual Node type definitions: compiled the dependency-free recovery, ownership and existing transaction tests, along with their dependencies.
- Node test runner: 27/27 passing, zero failures, including a separate-process ownership release test, real filesystem journal persistence, conflicts, partial failure recovery, and serialized stale plans.
- Disk journal benchmark: 200 measured apply/restore cycles after 10 warmup cycles, synthetic settings backend, Linux container. Mean 4.738 ms/cycle, P50 4.479 ms, P95 6.782 ms, P99 8.652 ms. Sample committed record 578 bytes (synthetic small payload). RSS 24.61 to 31.36 MiB and heap used 4.67 to 5.01 MiB; this is not evidence of leak freedom or real extension-host memory use.
- Both Studio JavaScript entry points pass Node syntax checking. All TypeScript source/test/benchmark/script files passed a syntax/transpile check; this is not a complete typecheck.
- Manifest paths, theme count, lockfile root version and original generated theme byte equality verified.

## Not executed

`npm ci --offline` failed because required packages were not cached. Online dependency resolution failed/timed out; direct registry DNS resolution also failed. The full repository typecheck, Culori-dependent unit tests (including the added persistent-applicator cases), native/custom VS Code integration suites, actual Windows multi-window and reload behaviour, compilation/editor performance comparison, VSIX creation/install and Marketplace publication could not be verified here. No VSIX is included. The project's source license and Marketplace publisher ownership require the maintainer's decision.

## Release gates

Run `npm ci`, `npm run check:full`, the benchmarks and the manual checks in RELEASE.md on Windows before publishing. Review the conservative single-owner policy and confirm its suitability; it does not provide simultaneous independent dynamic themes. No claim of production readiness, complete multi-window coordination, or guaranteed protection from external concurrent settings writes is made.

# CHROMATIC architecture

## Layers

- `src/palettes`: 42 canonical palettes and language identifiers.
- `src/core`: OKLCH colour operations, contrast rules, harmony generation, variant generation and VS Code theme compilation.
- `src/core/adaptive`: profile schema validation, schedules and the profile index. Pure, without VS Code imports.
- `src/core/motion`: transition catalog, frame planning and readable colours. Pure, without VS Code imports.
- `src/custom`: validated, revisioned saved themes, a serialized in-memory index and VS Code Memento storage.
- `src/runtime`: unified native/custom resolution, debounced switching, bounded compilation LRU, settings application, recovery journal and runtime ownership.
- `src/runtime/context`: Git, activity and host-appearance signals, combined by the adaptive coordinator.
- `src/runtime/motion`: plays transitions with text editor decorations.
- `src/studio` and `media/studio`: typed webview protocols, preview rendering, saved-theme management, advanced editing and bounded snapshot history.
- `src/generator.ts`: build-time generation of 126 bundled themes and one custom host contribution.

## Runtime invariants

The controller invalidates stale requests by generation and editor identity. A custom application is queued in the applicator. A single selected variant is compiled on a cache miss; the all-variant compiler remains available for generation/validation. A repeated identical application skips writes. Base editor colours remain authoritative; preview variants are derived, not stored as the base.

The runtime obtains a machine-wide conservative ownership gate using an OS-bound loopback port before registering mutating commands or reading journals. It is held for the extension host process lifetime to avoid another owner taking over while older callbacks are still completing. A second host is denied dynamic ownership. This is single-writer exclusion, not simultaneous multi-window rendering or focus handoff.

The production applicator writes a versioned journal to extension storage. Global and workspace records use separate storage paths. The record includes original theme metadata and original scoped customizations, the last applied scopes, and pending exact before/after mutations. The temporary journal is flushed and renamed within its own directory. Journal preparation happens before settings writes; planned settings are checked before preparation, before each write and before commit. On restart a pending transaction rolls back matching writes in reverse order. Conflicts are retained until explicit resolution. An ambiguous external modification cannot be distinguished if it happens to equal the recorded after-value.

The file journal is intentionally separate from the Memento library. No raw settings files are edited. The backend uses VS Code configuration APIs. External tools are not covered by CHROMATIC's ownership gate, and VS Code cannot perform atomic multi-key updates, so the recovery mechanism is conservative rather than a database-grade atomic transaction.

## Adaptive resolution

`resolveTarget` is the only place that decides a theme. Switching, "Why this theme?" and the simulator all call it. Its order is: exclusions and ignored languages, file rules, language eligibility, adaptive profiles, custom language assignment, language default. An unknown signal never matches. Signals are collected only while an enabled profile uses them, and schedules use one timer set for the next boundary (at most 15 minutes ahead, which also covers clock and daylight-saving changes).

## Motion

`ThemeController` and `ThemeApplicator` remain the only theme writers. `SwitchEvents` announces a change just before it is applied, then after it succeeds; nothing waits for a listener. For a full reveal, the motion coordinator paints the previous background over the visible lines on the first event, where it is invisible, and starts uncovering on the second. If the change never succeeds the cover is withdrawn, with a 1.5 second limit as a backstop. Effects use at most 8 decoration types, 120 lines, 20 updates per second and 600 ms.

See `docs/decisions/0001-adapt-and-motion.md` for the reasoning.

## Performance

The LRU contains at most 64 compiled variants. Advanced editing history holds at most 100 prior snapshots. Library lookup uses an indexed map and cloned boundaries; updates serialize complete library snapshots. Single-variant compilation avoids building and validating two unrequested themes. Advanced view evaluation generates the three variants once when validating a valid base. A write-ahead journal incurs filesystem I/O; unchanged applications do not write it. Measure the actual host before making latency or memory claims.

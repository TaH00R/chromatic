# Changelog

## 1.2.0 — ADAPT

### Added

- Adaptive profiles that select a theme or variant by project, Git branch, local time, activity, host appearance and language. Conditions combine, and the first matching profile wins.
- Studio page to create, edit, duplicate, disable, reorder and delete profiles, with warnings for profiles that can never apply or whose theme is missing.
- "Why this theme?" explanation in Studio, in the status bar tooltip and as a command, plus a simulator that tests profiles without applying them.
- Ten theme transitions for the text editor, plus Random, with speed, style, trigger and cooldown settings.
- Full reveal style: the previous theme covers the code and is wiped away. Tint and Subtle tint are the quieter alternatives.
- Studio page to preview transitions between any two themes, with a note on what VS Code allows extensions to animate.
- Seven commands and twelve settings.

### Behaviour

- Both features are off by default. All v1.1.0 commands, themes and settings are unchanged, and upgrading writes nothing to your settings.
- Order of precedence: exclusions, file rules, adaptive profiles, language assignments, language defaults.
- Transitions never delay a theme change and never write settings. Typing, scrolling, navigation, pinning and losing focus end them.
- VS Code's reduced-motion setting is respected. Editor transitions need explicit permission while the system preference cannot be read, and are off in high-contrast themes.

### Development

- Integration tests run in parallel groups on VS Code 1.151.1 and 1.85.0, and fail when a suite is not registered.
- Added adaptive and motion benchmarks, and migration tests against the published v1.1.0 manifest.

### Known limitations

- Only the code area can animate. The side bar, tabs, line numbers and status bar change at once, because VS Code offers extensions no way to animate them.
- Profile import and export is not included yet.

## 1.1.0

### Added

- Expanded the bundled registry from 11 to 42 palette families and from 33 to 126 dark themes, each family offering Mist, Dusk and Deep variants.
- Added a visual bundled-theme explorer with syntax previews, language/name search, variant selection, pagination, direct application and customization.
- Redesigned CHROMATIC Studio with an overview dashboard, personal collection, creator, comparison workspace, language assignments and file-rule management.
- Expanded multiple-custom-theme management with favourites, sorting, search, pagination, duplication and individual editing.
- Added independent editable copies of bundled palettes and a creator-to-advanced-editor workflow for unsaved drafts.
- Added side-by-side comparison of bundled and custom themes with independent variants and code preview samples.
- Added native `.chromatic.json` import/export and standard VS Code dark theme palette import/export.
- Added discovery of installed language IDs, group assignments, filename/extension/glob rules, file exclusions and session theme pinning.
- Added Studio controls for editing, reordering and removing file rules and managing exclusions.

### Changed

- JSX and TSX now use the dedicated Frost palette family by default.
- Replaced linear filename and extension rule scanning in the runtime with indexed lookups; preserved filename, glob and extension precedence and first-match ordering.
- Introduced a native hexadecimal contrast calculation with a precomputed RGB luminance lookup table and fallback for other supported colour inputs.
- Reduced unnecessary object cloning through schema-specific theme, editor-state and customization copies while retaining mutation isolation.
- Improved compilation caching, palette generation, library search/listing and history snapshot handling.
- Generate only the selected variant for Studio previews; retain all-variant validation when saving.
- Preserved the single dynamic custom host architecture, persistent restoration and exclusive runtime ownership.

### Fixed

- Reduced performance regressions observed during the initial optimization pass in Studio previews, complete editing operations, custom assignment resolution and large-library updates.
- Hardened the separate-process ownership test by using structured IPC instead of parsing child-process stdout.

### Validation

- 3,624 unit tests and 62 VS Code integration tests passed for the redesigned Studio build.
- All 1,651 core contrast checks passed across generated themes.
- Manual Studio walkthrough completed by the maintainer.
- Internal benchmarks exercised libraries containing up to 5,000 saved themes and file-rule indexes containing up to 10,000 rules.

## 1.0.0

- Introduced eleven language-specific palette families and thirty-three bundled dark themes, plus the dynamic custom host.
- Added optional language-aware automatic theme switching and per-language variant selection.
- Added procedural palette generation, saved custom themes, language assignments and the Advanced Editor.
- Added disk-backed restoration sessions and pending settings rollback, separate global/workspace recovery records, stale-write checks and a recovery command.
- Added exclusive runtime ownership with conservative secondary-window behaviour.
- Compiled only the requested variant on runtime cache misses and reused generated variants in editor validation.
- Added recovery, ownership, persistent applicator and real-host custom-switching tests, plus a disk-journal benchmark.
- Added minified release builds, packaging exclusions, third-party notice preparation and Windows CI verification.

## Future considerations

- Library backup workflows beyond individual theme export.
- Automatic ownership handoff and simultaneous independent dynamic themes across windows, if supported safely by VS Code's settings model.

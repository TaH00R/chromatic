## 1.1.0 (development)

- Expanded palette registry to 42 families.
- Added bundled palette cloning, native theme interchange and dark VS Code palette import/export.
- Added installed-language discovery, group assignments, file rules, exclusions and session pinning.
- Added Studio entry points for new features.

# Changelog

## 1.0.0 — release candidate

- Preserve eleven language families and thirty-three bundled themes, plus the custom host.
- Add disk-backed restoration sessions and pending settings rollback, separate global/workspace recovery records, stale-write checks and a recovery command.
- Add an exclusive runtime-owner gate with conservative secondary-window behaviour.
- Integrate Advanced Editor entry points into Studio and saved theme cards.
- Compile only the requested variant on runtime cache misses; reuse generated variants in editor validation.
- Add recovery, ownership, persistent applicator and real-host custom-switching tests; add disk-journal benchmark.
- Add minified release build, packaging exclusions, third-party notice preparation and Windows CI verification.

Full dependency-backed validation and real desktop reload/multi-window checks remain release gates. See RELEASE-VALIDATION.md.

## Post-release

- Theme import/export, library backups and theme sharing.
- Automatic ownership handoff and simultaneous independent dynamic themes across windows, if supported safely by VS Code's settings model.

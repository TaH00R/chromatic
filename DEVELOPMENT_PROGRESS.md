# CHROMATIC Studio v1.2.0 progress

- [x] Phase 0: audit and v1.1.0 baseline (`benchmarks/v1.2.0/baseline`)
- [x] Phase 1: adaptive engine
- [x] Phase 2: motion engine, ten presets plus Random
- [x] Phase 3: Studio pages, commands and settings
- [x] Phase 4: compatibility with v1.1.0 settings, themes and commands
- [x] Phase 5: performance budgets
- [x] Phase 6: unit, real VS Code, visual and upgrade checks
- [x] Phase 7: documentation, demo and package
- [ ] Marketplace publication (needs the maintainer's approval)

## Visual check of the presets

Checked on Linux with VS Code 1.151.1. "Editor" is a real text editor; "Studio" is the preview page.

| Preset | Editor | Studio |
| --- | --- | --- |
| Fade, Dissolve, Sweep, Reverse Sweep, Center Out | Pass | Pass |
| Converge, Cascade, Ripple, Prism, Aurora | Pass | Pass |

## Decisions

See `docs/decisions/0001-adapt-and-motion.md`.

## Deferred

- Profile import and export.
- Operating system appearance detection: VS Code offers no reliable signal.
- Manual checks on Windows, macOS and Wayland. Continuous integration runs the suites on Windows.

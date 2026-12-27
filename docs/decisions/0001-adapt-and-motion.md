# 1. Adaptive profiles and motion

Status: accepted for v1.2.0

## File rules stay above profiles

A file rule names specific files, so it is the most deliberate choice a user can make. Putting profiles above rules would also have changed what existing users see. Profiles therefore sit between file rules and language assignments.

## One resolver

Switching, explanations and the simulator share `resolveTarget`. A second implementation for explanations would eventually disagree with what is applied.

## Unknown never matches

Git may be missing, a HEAD detached, or the host appearance never observed. Guessing would switch themes for reasons a user cannot see, so an absent signal fails its condition.

## Host appearance is not the operating system's

`activeColorTheme.kind` describes the current theme, which CHROMATIC may have set itself. We record the kind of the last theme we did not apply and label it accordingly. Detecting the system setting is not offered.

## Motion uses decorations only

VS Code has no API for animating the window. The alternatives were rejected: modifying VS Code's files breaks updates and support, and writing theme settings repeatedly would flood settings and the recovery journal.

## Full reveal

The original plan was a low-opacity tint. The maintainer asked for transitions that look like the whole editor changing. The closest a public API allows is to hold the previous background over the code and remove it, so this became the default style and the tints remain available.

- The cover is painted just before the theme is applied. Painted afterwards, the new theme would flash first.
- Applying the theme never waits for the cover.
- The original limits still hold: 20 updates per second, 120 lines, 8 decoration types and 600 ms.
- Bundled themes are all dark, and syntax colours stay readable between every pair of them. Lighter custom themes fall back to one text colour while covered.

## Permission for an unreadable preference

With `workbench.reduceMotion: auto` the system preference is unknown to extensions. Animating anyway could harm someone who asked for less motion, so editor effects require explicit consent.

## Test tooling

Mocha 12 needs a newer Node than VS Code 1.85 contains. We kept Mocha 12, because version 11 brings a high-severity development advisory, and test 1.85 with a separate Mocha 11 through `CHROMATIC_MOCHA`.

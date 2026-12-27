# CHROMATIC Studio


CHROMATIC Studio is a user-driven theme system for desktop Visual Studio Code. Give each language its own visual identity, create and manage your own themes, and let your editor automatically adapt to the code you write.

**126 bundled dark themes · 42 palette families · Multiple custom themes · Automatic language-aware switching**

[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=tah00r.chromatic-studio) · [Source code](https://github.com/TaH00R/chromatic) · [Report an issue](https://github.com/TaH00R/chromatic/issues)

## See CHROMATIC in action

![CHROMATIC v1.2.0 revealing new themes while switching files, then following a Git branch with an adaptive profile](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/videos/demo-v1.2.0-preview.gif)

[Watch the v1.2.0 demo (37 seconds)](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/videos/demo-v1.2.0.mp4) · [Earlier demo of palette editing](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/videos/demo.mp4)

*Recorded with version 1.2.0. Adaptive profiles and motion are switched on in the recording; both are off by default. The earlier demo shows an older Studio interface.*

## What's new in v1.2.0?

- **ADAPT, adaptive profiles:** choose themes by project, Git branch, time of day, activity, host appearance or language, alone or combined.
- **"Why this theme?":** see which rule chose the current theme, and test your profiles against any file, branch or time without applying anything.
- **MOTION, ten transitions:** the previous theme is wiped, split or dissolved away from your code to reveal the new one. Prefer something quieter? Choose a tint instead.
- **Two new Studio pages:** Adaptive Profiles and Motion, with live previews.

Both features are off until you turn them on. Your themes, assignments, file rules and settings from earlier versions keep working unchanged.

## Quick start

1. Install CHROMATIC Studio and open the Command Palette (`Ctrl+Shift+P` on Windows/Linux, `Cmd+Shift+P` on macOS).
2. Run **Preferences: Color Theme** and search for **CHROMATIC** to try a bundled theme.
3. Run **CHROMATIC: Toggle Automatic Switching** to automatically change themes based on the active editor's language. Automatic switching is off by default.
4. Run **CHROMATIC: Open Studio** to explore, create, compare and manage themes.
5. Save a custom theme in **My Themes** and use **Assignments** to associate it with one or more languages.

## A complete theme workspace

| Workspace | What you can do |
| --- | --- |
| Overview | View the active theme, switching status and collection statistics. |
| Explore | Browse bundled palettes, search by language or name, select variants, apply or customize themes. |
| Create | Generate a palette from a seed colour using OKLCH, colour harmony, darkness and saturation. |
| My Themes | Manage multiple saved themes with favourites, search, sorting, pagination, duplication and import/export. |
| Advanced Editor | Refine 15 base colours, lock colours, regenerate, correct contrast and undo or redo edits. |
| Compare | Compare two bundled or custom themes with independently selected variants and code previews. |
| Assignments | Map individual languages or language groups to custom themes. |
| File rules & exclusions | Configure filename, glob and extension rules, exclusions and pinning. |
| Adaptive Profiles | Create, order and test profiles, and see why the current theme was chosen. |
| Motion | Choose, preview and tune theme transitions. |

### Your custom themes, your way

Create one palette for Go, another for Rust and a completely different one for your frontend projects. Each saved theme is independent and supports Mist, Dusk and Deep variants.

Custom themes are managed in Studio rather than registered as separate entries in VS Code's native theme picker. CHROMATIC uses a single dynamic custom host theme to apply the selected palette.

### Import and export

Use **CHROMATIC: Import Theme** and **CHROMATIC: Export Theme**, or the corresponding Studio controls.

- Native `.chromatic.json`: CHROMATIC's own theme interchange format.
- VS Code dark theme JSON: import supported colour information into an editable CHROMATIC palette, or export a standard VS Code colour theme. Importing is a palette conversion, not a guaranteed lossless reproduction of every third-party token rule.

## 42 palette families

Every family includes three dark variants: **Mist** (lighter), **Dusk** (balanced) and **Deep** (darker). Choose a default variant or override it per language.

| Language or file type | Palette |
| --- | --- |
| Go | Glacier |
| Rust | Oxide |
| C | Graphite |
| C++ | Amethyst |
| JavaScript | Solstice |
| TypeScript | Sapphire |
| Dart | Cirrus |
| Java | Ember |
| Python | Canopy |
| HTML | Terracotta |
| CSS | Wisteria |
| Markdown | Vellum |
| JSON / JSONC | Amber |
| YAML | Copper |
| TOML | Dune |
| XML | Lagoon |
| Plain text | Silver |
| CSV / TSV | Sage |
| C# | Violet |
| Kotlin | Orchid |
| Swift | Coral |
| Ruby | Crimson |
| PHP | Indigo |
| Lua | Cobalt |
| Zig | Aurum |
| Elixir | Amaranth |
| Haskell | Lilac |
| Shell script | Mint |
| PowerShell | Azure |
| Fish | Aquamarine |
| Dockerfile | Ocean |
| Terraform / HCL | Iris |
| Makefile | Slate |
| Dotenv | Olive |
| INI / Properties | Ash |
| SQL | Turquoise |
| JSX / TSX | Frost |
| Vue | Jade |
| Svelte | Salmon |
| SCSS / Sass / Less | Rose |
| GraphQL | Magenta |
| Prisma | Steel |

Additional language IDs registered by installed extensions can be assigned to saved custom themes.

## Automation that follows your workflow

Automatic switching can use language assignments or more specific file rules. For example, use a custom palette for `README.md`, a different palette for `**/tests/**`, and another for `.rs` files.

File exclusions take precedence over file rules. Filename rules take priority over glob rules, followed by extension rules; the first matching rule of each kind wins. File rules override language assignments when applicable. Use session pinning to keep the current theme while navigating between files.

### Adaptive profiles

A profile pairs conditions with a theme or a variant. For example: *Crimson Deep on `hotfix/*` branches*, *the Deep variant after 22:00*, or *a dedicated theme for one project*.

1. Turn on automatic switching, then run **CHROMATIC: Manage Adaptive Profiles** and enable **Adaptive switching**.
2. Choose **New profile**, fill in the conditions that matter and pick a theme.
3. Order your profiles. The first one whose conditions all match is used.

Exclusions and file rules always win over profiles, and profiles win over language assignments. Anything CHROMATIC cannot determine, such as the branch of a file outside a repository, never matches. See the [profile guide](https://github.com/TaH00R/chromatic/blob/main/docs/ADAPT.md) for every condition.

### Motion

Run **CHROMATIC: Open Motion Settings** to pick from Fade, Dissolve, Sweep, Reverse Sweep, Center Out, Converge, Cascade, Ripple, Prism, Aurora, or Random.

> **What can animate:** only the code in the text editor. VS Code does not let extensions animate the rest of the window, so the side bar, tabs, line numbers, status bar and the empty space below the last line always change at once.

The theme itself is never delayed, and typing, scrolling or switching files ends an effect immediately. VS Code's `workbench.reduceMotion` setting is respected. Extensions cannot read your operating system's reduced-motion preference, so while that setting is `auto`, CHROMATIC asks for your permission before it animates the editor. See the [motion guide](https://github.com/TaH00R/chromatic/blob/main/docs/MOTION.md).

### Frequently used commands

Open the Command Palette and search for `CHROMATIC`.

| Command | Purpose |
| --- | --- |
| CHROMATIC: Open Studio | Open the theme workspace. |
| CHROMATIC: Toggle Automatic Switching | Enable or disable language-aware switching. |
| CHROMATIC: Customize Bundled Theme | Create an editable copy of a bundled palette. |
| CHROMATIC: Open Advanced Editor | Open the advanced palette editor. |
| CHROMATIC: Manage Custom Themes | Manage saved custom themes. |
| CHROMATIC: Manage Language Assignments | Configure custom language mappings. |
| CHROMATIC: Assign Theme to Language Group | Assign a theme to multiple languages. |
| CHROMATIC: Import Theme | Import a supported theme file. |
| CHROMATIC: Export Theme | Export a theme for sharing. |
| CHROMATIC: Add File Theme Rule | Add a filename, extension or glob rule. |
| CHROMATIC: Exclude File Pattern | Exclude matching files from switching. |
| CHROMATIC: Manage Adaptive Profiles | Create, order and test profiles. |
| CHROMATIC: Toggle Adaptive Switching | Enable or disable adaptive profiles. |
| CHROMATIC: Explain Active Theme | Show why the current theme was chosen. |
| CHROMATIC: Open Motion Settings | Choose and preview transitions. |
| CHROMATIC: Select Theme Transition | Pick a transition from a list. |
| CHROMATIC: Preview Theme Transition | Play the selected transition in Studio. |
| CHROMATIC: Toggle Theme Motion | Enable or disable transitions. |
| CHROMATIC: Toggle Theme Pin | Pin or unpin the current theme. |
| CHROMATIC: Restore Previous Theme | Restore the previous theme and customizations. |
| CHROMATIC: Recover Settings | Recover settings after an interrupted session. |

### Settings

Search for **Chromatic** in VS Code Settings.

| Setting | Default | Purpose |
| --- | --- | --- |
| `chromatic.enabled` | `false` | Enable automatic switching. |
| `chromatic.defaultVariant` | `Dusk` | Default palette variant. |
| `chromatic.switchDelay` | `40` | Switching debounce in milliseconds. |
| `chromatic.enabledLanguages` | Supported language IDs | Languages eligible for automatic switching. |
| `chromatic.ignoreLanguages` | `[]` | Languages that should not trigger changes. |
| `chromatic.customAssignments` | `{}` | Saved custom theme assignments. |
| `chromatic.fileRules` | `[]` | File-specific custom theme rules. |
| `chromatic.excludeFiles` | `[]` | Workspace-relative, case-sensitive exclusion globs. |
| `chromatic.showStatusBar` | `true` | Show the status bar indicator. |
| `chromatic.adapt.enabled` | `false` | Let adaptive profiles choose themes. |
| `chromatic.adapt.profiles` | `[]` | Profiles in priority order. A workspace value replaces the user value. |
| `chromatic.adapt.idleMinutes` | `15` | Minutes without editor activity before you count as inactive. |
| `chromatic.adapt.projectLabel` | `""` | Portable name for a folder, matched as `label:<name>`. |
| `chromatic.motion.enabled` | `false` | Show transitions. |
| `chromatic.motion.preset` | `fade` | Transition, or `random`. |
| `chromatic.motion.duration` | `240` | Speed. 240 is each transition's designed length. |
| `chromatic.motion.intensity` | `full` | `full` reveals from under the old theme; `normal` and `subtle` are tints. |
| `chromatic.motion.triggers` | both | Animate `automatic` switches, `manual` changes, or both. |
| `chromatic.motion.reduceMotion` | `auto` | Follow VS Code, or `always` reduce. |
| `chromatic.motion.minimumInterval` | `400` | Minimum milliseconds between effects. |
| `chromatic.motion.allowUnknownPreference` | `false` | Animate the editor while the system preference is unreadable. |

## Built for performance

Adaptive profiles add very little work: with 100 profiles, choosing a theme takes about 7 µs at the 95th percentile when the branch changes every time. Transitions run after the theme is applied, so they do not hold it up. In VS Code, the median switch took 93.1 ms without motion and 96.7 ms with it. Both were measured on Linux with an Intel Core i5-13420H.

The engine uses an RGB luminance lookup table, schema-aware object copying, a compilation cache and indexed file-rule lookup.

Selected internal benchmark results on a Windows machine with an Intel Core i5-13420H:

| Operation | Before optimization | After optimization |
| --- | ---: | ---: |
| Contrast calculation | 861.71 ns | 32.46 ns |
| Complete theme compilation | 26.48 µs | 5.44 µs |
| Cached theme compilation | 45.576 µs | 3.571 µs |
| Studio preview generation (average) | 144.7 µs | 48.8 µs |
| Complete editing pipeline | 173.905 µs | 81.427 µs |
| Listing 5,000 saved themes | 25.017 ms | 4.980 ms |

These are internal engine benchmarks from the v1.1.0 optimization phase, not end-to-end UI latency or comparisons with other extensions. Results vary with hardware and workload.

## Requirements and recovery

- Desktop VS Code 1.85 or newer (as declared in the extension manifest).
- Studio and automatic switching operate in one desktop VS Code window at a time. Bundled themes remain available in other windows. To transfer control, close the active window and reload the intended window.
- Run **CHROMATIC: Restore Previous Theme** before disabling or uninstalling the extension after applying a custom theme. If recovery reports a conflict, use **CHROMATIC: Recover Settings**.

### Known limitations

- Transitions cover the text editor only. Diff views, notebooks, output panels and high-contrast themes change without an effect.
- Branch conditions need VS Code's built-in Git extension. VS Code notices a checkout made in an outside terminal only while its window has focus.
- Host appearance means the last VS Code theme CHROMATIC did not apply itself, not your operating system's light or dark setting. It is unknown until such a theme has been active.
- Automatic switching happens only while the VS Code window has focus.

## Feedback and contributions

Have a palette idea, a feature request or a bug report? Open an issue on GitHub. For bugs, include your operating system, VS Code version and steps to reproduce.

[GitHub Issues](https://github.com/TaH00R/chromatic/issues) · [Repository](https://github.com/TaH00R/chromatic)

**The theme is yours.**

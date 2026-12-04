# CHROMATIC Studio


CHROMATIC Studio is a user-driven theme system for desktop Visual Studio Code. Give each language its own visual identity, create and manage your own themes, and let your editor automatically adapt to the code you write.

**126 bundled dark themes · 42 palette families · Multiple custom themes · Automatic language-aware switching**

[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=tah00r.chromatic-studio) · [Source code](https://github.com/TaH00R/chromatic) · [Report an issue](https://github.com/TaH00R/chromatic/issues)

## See CHROMATIC in action

![CHROMATIC Studio automatically switching themes and editing a palette](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/videos/demo-preview.gif)

[Watch the full demo](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/videos/demo.mp4)

*This demo shows the earlier Studio interface and the core language-aware switching workflow. Version 1.1.0 introduces a redesigned Studio and many additional features.*

## What's new in v1.1.0?

- **126 bundled themes:** up from 33, with 31 additional palette families.
- **Redesigned Studio:** explore bundled palettes, organize your collection, create themes and manage automation in one workspace.
- **Multiple custom themes:** save independent designs, mark favourites, duplicate themes and assign different palettes to different languages.
- **Customize bundled themes:** use any bundled palette as a starting point without changing the original.
- **Theme comparison:** compare bundled and custom palettes side by side, including independent variant selection.
- **Theme sharing:** import and export native `.chromatic.json` files and standard VS Code dark colour themes.
- **More control:** language groups, filename rules, extension rules, glob patterns, exclusions and session pinning.
- **Faster engine:** optimized contrast calculations, palette compilation, theme library operations and live previews.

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

## Built for performance

Version 1.1.0 uses an RGB luminance lookup table, schema-aware object copying, a compilation cache and indexed file-rule lookup.

Selected internal benchmark results on a Windows machine with an Intel Core i5-13420H:

| Operation | Before optimization | After optimization |
| --- | ---: | ---: |
| Contrast calculation | 861.71 ns | 32.46 ns |
| Complete theme compilation | 26.48 µs | 5.44 µs |
| Cached theme compilation | 45.576 µs | 3.571 µs |
| Studio preview generation (average) | 144.7 µs | 48.8 µs |
| Complete editing pipeline | 173.905 µs | 81.427 µs |
| Listing 5,000 saved themes | 25.017 ms | 4.980 ms |

These are internal v1.1.0 engine benchmarks from the optimization phase, not end-to-end UI latency or comparisons with other extensions. Results vary with hardware and workload. The Studio redesign subsequently passed 3,624 unit tests and 62 integration tests, and the generator passed 1,651 core contrast checks.

## Requirements and recovery

- Desktop VS Code 1.85 or newer (as declared in the extension manifest).
- Studio and automatic switching operate in one desktop VS Code window at a time. Bundled themes remain available in other windows. To transfer control, close the active window and reload the intended window.
- Run **CHROMATIC: Restore Previous Theme** before disabling or uninstalling the extension after applying a custom theme. If recovery reports a conflict, use **CHROMATIC: Recover Settings**.

## Feedback and contributions

Have a palette idea, a feature request or a bug report? Open an issue on GitHub. For bugs, include your operating system, VS Code version and steps to reproduce.

[GitHub Issues](https://github.com/TaH00R/chromatic/issues) · [Repository](https://github.com/TaH00R/chromatic)

**The theme is yours.**

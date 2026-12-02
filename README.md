# CHROMATIC

**The theme is yours.** Create. Customize. Adapt.

CHROMATIC is a desktop VS Code theme extension with 33 language-inspired dark themes, a personal theme library, a visual theme studio and optional language-aware switching. Each bundled family comes in Mist, Dusk and Deep variants. The additional `CHROMATIC Custom` host is used internally for personal themes.

![CHROMATIC Glacier preview](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/previews/glacier.png)

## Features

- Eleven distinct language-inspired palettes, each with three variants.
- Optional automatic switching based on the active editor language, with a configurable debounce (40 ms by default).
- Studio: generate a palette from a seed colour, six colour harmonies, darkness and saturation; preview and save personal themes.
- Advanced Editor: edit 15 base colours, lock colours during regeneration, correct contrast, reset colours and use bounded undo/redo. The preview is a generated variant of the base palette, not an exact display of every base hex value.
- Assign saved themes and variants to individual supported languages; keep favourites, duplicate, rename and delete themes.
- Apply a custom theme manually to pin it, and restore the previous settings using a persistent recovery journal.

## Language families

| Language | Family | Preview |
|---|---|---|
| Go | Glacier | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/glacier.png) |
| Rust | Oxide | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/oxide.png) |
| C | Graphite | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/graphite.png) |
| C++ | Amethyst | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/amethyst.png) |
| JavaScript / JSX | Solstice | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/solstice.png) |
| TypeScript / TSX | Sapphire | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/sapphire.png) |
| Dart | Cirrus | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/cirrus.png) |
| Java | Ember | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/ember.png) |
| Python | Canopy | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/canopy.png) |
| HTML | Terracotta | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/terracotta.png) |
| CSS | Wisteria | [View](https://github.com/TaH00R/chromatic/blob/main/assets/previews/wisteria.png) |

Mist is lighter, Dusk is balanced and Deep is darker. All are dark themes.

## Getting started

1. Install the VSIX after building and verifying it (see below). Choose a bundled theme using **Preferences: Color Theme** if you prefer static themes.
2. Run **CHROMATIC: Open Studio** from the Command Palette (`Ctrl+Alt+Shift+T`, or `Cmd+Alt+Shift+T` on macOS).
3. Generate a palette, save it to My Themes, or select Edit to open the Advanced Editor.
4. Use Assignments to associate a saved theme with a language. Enable automatic switching when desired. Save & Apply pins a custom theme and disables automatic switching.
5. To end a custom session, run **CHROMATIC: Restore Previous Theme** before disabling or uninstalling the extension.

Automatic switching is off by default. Ignored languages do not trigger a switch; the last applied theme remains visible.

## Configuration

| Setting | Default |
|---|---|
| `chromatic.enabled` | `false` |
| `chromatic.defaultVariant` | `Dusk` |
| `chromatic.switchDelay` | `40` (milliseconds) |
| `chromatic.enabledLanguages` | The 13 supported language IDs |
| `chromatic.ignoreLanguages` | JSON, JSONC, Markdown, plaintext, YAML, TOML |
| `chromatic.languageThemes` | `{}` |
| `chromatic.languageVariants` | `{}` |
| `chromatic.customAssignments` | `{}` |
| `chromatic.showStatusBar` | `true` |

Example settings:

```json
{
    "chromatic.enabled": true,
    "chromatic.defaultVariant": "Dusk",
    "chromatic.switchDelay": 40,
    "chromatic.languageVariants": { "rust": "Deep", "go": "Mist" }
}
```

## Settings safety and limitations

Personal themes use VS Code's supported settings APIs with a bundled host theme; no VS Code installation files are patched. Custom applications use a disk-backed write-ahead journal. Recovery compares recorded before/after values and does not intentionally overwrite conflicting external changes. Original unrelated settings and pre-existing CHROMATIC-scoped settings are retained during normal restoration.

The dynamic runtime currently permits **one owning desktop extension host per machine/network namespace**, using an exclusive loopback-only listener on `127.0.0.1:47483`. It exchanges no data and immediately closes incoming connections. It is not a remote service. Other windows retain access to static bundled themes but dynamic commands and automatic switching are inactive. Close the owning window and reload the other window to transfer ownership. A process exit releases the OS resource; unrelated applications using the port also cause a safe refusal. This conservative restriction is intentional; simultaneous independent dynamic themes across windows are not supported.

If recovery reports a conflict, run **CHROMATIC: Recover Settings**. It retries identifiable rollback operations and, with confirmation, leaves conflicting settings unchanged and disables automatic switching before reloading. Invalid/corrupt records are not silently discarded. See [RELEASE.md](RELEASE.md) for troubleshooting. A custom theme applied by a pre-journal build cannot have its lost backup reconstructed; restore it using the old build before upgrading, or manually select a native theme and review any old customizations.

VS Code's settings API has no atomic compare-and-swap transaction across keys. External editors/extensions can still race a settings write. The journal is not a strict power-loss guarantee; do not edit or delete its recovery records while CHROMATIC is running. Workspace sessions are separated by workspace storage; overlapping global and workspace sessions are refused conservatively. Draft locks and editing history are session-local. Uncommitted regeneration controls must be applied with Regenerate before closing the editor. Theme import/export and collection portability are deferred.

## Build from source

Use desktop VS Code and Node.js 22 (the CI target).

```sh
npm ci
npm run check
npm run test:integration
npm run package:vsix
```

Press F5 from the repository to develop. Install a generated VSIX with `code --install-extension chromatic-1.0.0.vsix`. The existing extension identity is `chromatic-local.chromatic`; do not change the publisher without planning a settings/library migration. The archive is a release candidate until the full suite and manual desktop checks pass. See [ARCHITECTURE.md](ARCHITECTURE.md), [RELEASE.md](RELEASE.md) and [RELEASE-VALIDATION.md](RELEASE-VALIDATION.md).

## Benchmarks

`npm run benchmark`, `benchmark:compiler`, `benchmark:library`, `benchmark:applicator`, `benchmark:assignments`, `benchmark:studio`, `benchmark:editor`, and `benchmark:recovery` measure distinct components. `npm run test:integration` also measures real-host native switching. Synthetic results are not actual repaint latency, and the existing non-persistent applicator benchmark does not include disk persistence.

## Contributing

Open a GitHub issue with the OS, VS Code version, reproduction steps and relevant sanitized output. Keep changes scoped, add regression tests and run `npm run check:full` before submitting a pull request. The release's source license and publisher ownership must be confirmed by the maintainer before public distribution.

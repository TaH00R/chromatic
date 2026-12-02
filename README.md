# CHROMATIC Studio

Give Go, Rust, TypeScript, and the rest of your stack their own look. CHROMATIC Studio is a desktop VS Code extension with **33 dark themes**, a visual palette editor, and optional automatic switching based on the active editor's language.

![CHROMATIC Studio switching themes by language and editing a palette](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/videos/demo-preview.gif)

[Watch the full demo](https://raw.githubusercontent.com/TaH00R/chromatic/main/assets/videos/demo.mp4)

[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=tah00r.chromatic-studio)

## Quick start

1. Open the Command Palette and run **Preferences: Color Theme**. Search for **CHROMATIC** to try a bundled theme.
2. Run **CHROMATIC: Toggle Automatic Switching** to let the active editor's language pick the theme. Switching is off by default.
3. Run **CHROMATIC: Open Studio** to generate a palette, save it to **My Themes**, and assign it to a language. **Save & Apply** pins your custom theme and turns off automatic switching.

## Make a theme your own

Start with a seed color and choose a color harmony, darkness, and saturation. In the **Advanced Editor**, edit 15 base colors, lock your favorites before regenerating, adjust contrast, and undo or redo edits. Save the result to reuse it and choose a variant for each language you assign it to.

## Explore the bundled themes

Each family comes in **Mist** (lighter), **Dusk** (balanced), and **Deep** (darker). All three are dark themes.

| Language | Theme family |
| --- | --- |
| Go | [Glacier](https://github.com/TaH00R/chromatic/blob/main/assets/previews/glacier.png) |
| Rust | [Oxide](https://github.com/TaH00R/chromatic/blob/main/assets/previews/oxide.png) |
| C | [Graphite](https://github.com/TaH00R/chromatic/blob/main/assets/previews/graphite.png) |
| C++ | [Amethyst](https://github.com/TaH00R/chromatic/blob/main/assets/previews/amethyst.png) |
| JavaScript / JSX | [Solstice](https://github.com/TaH00R/chromatic/blob/main/assets/previews/solstice.png) |
| TypeScript / TSX | [Sapphire](https://github.com/TaH00R/chromatic/blob/main/assets/previews/sapphire.png) |
| Dart | [Cirrus](https://github.com/TaH00R/chromatic/blob/main/assets/previews/cirrus.png) |
| Java | [Ember](https://github.com/TaH00R/chromatic/blob/main/assets/previews/ember.png) |
| Python | [Canopy](https://github.com/TaH00R/chromatic/blob/main/assets/previews/canopy.png) |
| HTML | [Terracotta](https://github.com/TaH00R/chromatic/blob/main/assets/previews/terracotta.png) |
| CSS | [Wisteria](https://github.com/TaH00R/chromatic/blob/main/assets/previews/wisteria.png) |

## Settings and recovery

- Search for **Chromatic** in VS Code Settings to choose a default variant, manage languages, or adjust the switching delay.
- Studio and automatic switching operate in one desktop VS Code window at a time. The bundled themes are available in other windows. To transfer control, close the active window and reload the window you want to use.
- Run **CHROMATIC: Restore Previous Theme** before disabling or uninstalling after applying a custom theme. If recovery reports a conflict, use **CHROMATIC: Recover Settings**. [Troubleshooting](https://github.com/TaH00R/chromatic/blob/main/RELEASE.md)

## Feedback

Tell me which language should get the next palette. For bugs, include your OS, VS Code version, and steps to reproduce. [GitHub Issues](https://github.com/TaH00R/chromatic/issues) · [Source code](https://github.com/TaH00R/chromatic)

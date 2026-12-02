# CHROMATIC

CHROMATIC is a collection of VS Code themes inspired by the visual identity of programming languages. It combines soft colour palettes, distinct syntax highlighting, and perceptually consistent backgrounds to create a comfortable environment for extended coding sessions.

Every theme is generated programmatically from a unified colour engine rather than maintained manually.

## Theme Collection

| Theme | Language | Colour Identity | Status |
|---|---|---|---|
| Glacier | Go | Oceanic Cyan | Planned |
| Oxide | Rust | Copper Brown | Available |
| Graphite | C | Neutral Slate | Planned |
| Amethyst | C++ | Dusty Violet | Planned |
| Solstice | JavaScript | Muted Gold | Planned |
| Sapphire | TypeScript | Steel Blue | Planned |
| Cirrus | Dart / Flutter | Ice Blue | Planned |
| Ember | Java | Warm Amber | Planned |
| Canopy | Python | Forest Green | Planned |
| Terracotta | HTML | Dusty Coral | Planned |
| Wisteria | CSS | Soft Lavender | Planned |

Each theme comes in three variations:

- **Mist** — Soft, lighter backgrounds with muted colours.
- **Dusk** — Balanced contrast for everyday development.
- **Deep** — Richer, darker tones without pure black backgrounds.

The complete collection will feature **33 themes across 11 language families**.

## Features

- Language-inspired colour palettes.
- Soft, pastel syntax highlighting.
- Distinct function, method, type, and keyword colours.
- OKLCH-based colour generation.
- Automated WCAG contrast validation.
- TextMate and semantic syntax highlighting.
- Gradient-inspired workbench surfaces.
- Customized terminal colours, bracket pairs, and Git decorations.
- Automatic language-based theme switching *(planned)*.

## Design Philosophy

CHROMATIC is built around three principles:

**Readability.** Important syntax should be immediately recognizable without overwhelming the editor.

**Comfort.** Tinted backgrounds and controlled colour saturation avoid unnecessarily harsh visual contrast.

**Consistency.** Every theme follows a shared visual hierarchy while retaining its own language-inspired identity.

## Colour Engine

CHROMATIC uses the OKLCH colour space to generate perceptually consistent theme variations while preserving their underlying colour identity.

The generation pipeline consists of:

```text
Language Palette
       |
       v
OKLCH Colour Engine
       |
       v
Variant Generation
       |
       v
Contrast Validation
       |
       v
+-----------------------------+
| Workbench | TextMate | Semantic |
+-----------------------------+
       |
       v
VS Code Theme
```

All generated syntax palettes are checked against defined contrast requirements.

| Element | Minimum Contrast |
|---|---:|
| Foreground | 7:1 |
| Functions and methods | 7:1 |
| Variables | 7:1 |
| Syntax tokens | 5.5:1 |
| Comments | 4.5:1 |

These requirements serve as measurable readability targets rather than guarantees of visual comfort.

## Getting Started

### Prerequisites

- Node.js
- npm
- Visual Studio Code

### Installation

Clone the repository or download its source code, then run:

```bash
npm install
```

Generate the themes:

```bash
npm run generate
```

Check TypeScript types:

```bash
npm run typecheck
```

### Preview

1. Open the project in VS Code.
2. Press `F5` to launch the Extension Development Host.
3. Press `Ctrl + K`, followed by `Ctrl + T`.
4. Select a CHROMATIC theme.

Generated themes are stored in the `themes/` directory.

## Project Structure

```text
chromatic/
├── .vscode/
│   └── launch.json
├── src/
│   ├── core/
│   │   ├── colors.ts
│   │   ├── contrast.ts
│   │   ├── variants.ts
│   │   ├── workbench.ts
│   │   ├── textmate.ts
│   │   └── semantic.ts
│   ├── palettes/
│   │   └── rust.ts
│   ├── types.ts
│   └── generator.ts
├── themes/
├── samples/
├── tests/
├── package.json
├── tsconfig.json
└── README.md
```

## Theme Gallery

| Glacier — Go | Oxide — Rust |
|---|---|
| ![Glacier](assets/previews/glacier.png) | ![Oxide](assets/previews/oxide.png) |

| Graphite — C | Amethyst — C++ |
|---|---|
| ![Graphite](assets/previews/graphite.png) | ![Amethyst](assets/previews/amethyst.png) |

| Solstice — JavaScript | Sapphire — TypeScript |
|---|---|
| ![Solstice](assets/previews/solstice.png) | ![Sapphire](assets/previews/sapphire.png) |

| Cirrus — Flutter | Ember — Java |
|---|---|
| ![Cirrus](assets/previews/cirrus.png) | ![Ember](assets/previews/ember.png) |

| Canopy — Python | Terracotta — HTML |
|---|---|
| ![Canopy](assets/previews/canopy.png) | ![Terracotta](assets/previews/terracotta.png) |

### Wisteria — CSS

![Wisteria](assets/previews/wisteria.png)
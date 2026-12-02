import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { Palette } from "./types";

import { rust } from "./palettes/rust";

import { generateVariants } from "./core/variants";
import { validatePalette } from "./core/contrast";
import { generateWorkbench } from "./core/workbench";
import { generateTextMate } from "./core/textmate";
import { generateSemantic } from "./core/semantic";

export function generateTheme(palette: Palette) {
    return {
        "$schema": "vscode://schemas/color-theme",
        name: palette.name,
        type: "dark",
        semanticHighlighting: true,

        colors: generateWorkbench(palette),
        tokenColors: generateTextMate(palette),
        semanticTokenColors: generateSemantic(palette)
    };
}

const outputDirectory = join(process.cwd(), "themes");

mkdirSync(outputDirectory, { recursive: true });

const palettes = generateVariants(rust);

for (const palette of palettes) {
    const results = validatePalette(palette);

    if (results.some(result => !result.passed)) {
        throw new Error(
            `Contrast validation failed: ${palette.name}`
        );
    }

    const theme = generateTheme(palette);

    const filename = `${palette.id}-color-theme.json`;
    const path = join(outputDirectory, filename);

    writeFileSync(
        path,
        JSON.stringify(theme, null, 4),
        "utf8"
    );

    console.log(`Generated: ${filename}`);
}

console.log(`\nSuccessfully generated ${palettes.length} themes.`);
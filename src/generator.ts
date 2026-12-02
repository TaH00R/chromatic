import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { Palette } from "./types";

import { palettes } from "./palettes";

import { generateVariants } from "./core/variants";
import { validatePalette } from "./core/contrast";
import { generateWorkbench } from "./core/workbench";
import { generateTextMate } from "./core/textmate";
import { generateSemantic } from "./core/semantic";

import {
    generateContribution,
    updateManifest
} from "./core/manifest";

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

const generated = palettes.flatMap(
    palette => generateVariants(palette)
);

let totalChecks = 0;
let passedChecks = 0;

for (const palette of generated) {
    const results = validatePalette(palette);

    totalChecks += results.length;

    passedChecks += results.filter(
        result => result.passed
    ).length;

    if (results.some(result => !result.passed)) {
        throw new Error(
            `Contrast validation failed: ${palette.name}`
        );
    }
}

for (const palette of generated) {
    const theme = generateTheme(palette);

    const filename = `${palette.id}-color-theme.json`;

    writeFileSync(
        join(outputDirectory, filename),
        JSON.stringify(theme, null, 4),
        "utf8"
    );

    console.log(`Generated: ${filename}`);
}

updateManifest(
    generated.map(generateContribution)
);

console.log("\n========== CHROMATIC ==========");
console.log(`Language families: ${palettes.length}`);
console.log(`Themes generated: ${generated.length}`);
console.log(`Contrast checks: ${passedChecks}/${totalChecks}`);
console.log("Manifest updated: Yes");
console.log("================================");
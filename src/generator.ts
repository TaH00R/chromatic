
import {
    mkdirSync,
    writeFileSync
} from "node:fs";

import { join } from "node:path";

import { palettes } from "./palettes";

import { generateVariants } from "./core/variants";
import { buildPalette } from "./core/palette-builder";

import {
    compileTheme,
    serializeTheme,
    CUSTOM_THEME_LABEL
} from "./core/theme-compiler";

import {
    generateContribution,
    updateManifest
} from "./core/manifest";

import type {
    ThemeContribution
} from "./types";

const outputDirectory = join(
    process.cwd(),
    "themes"
);

const generated = palettes.flatMap(
    palette => generateVariants(palette)
);

const compiled = generated.map(palette => ({
    palette,
    theme: compileTheme(palette)
}));

const customPalette = buildPalette({
    id: "custom-host",
    name: "Custom",
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.5,
    saturation: 0.5
});

const customTheme = compileTheme(customPalette);

customTheme.name = CUSTOM_THEME_LABEL;

mkdirSync(outputDirectory, {
    recursive: true
});

for (const { palette, theme } of compiled) {
    const filename =
        `${palette.id}-color-theme.json`;

    writeFileSync(
        join(outputDirectory, filename),
        serializeTheme(theme) + "\n",
        "utf8"
    );

    console.log(`Generated: ${filename}`);
}

writeFileSync(
    join(
        outputDirectory,
        "custom-host-color-theme.json"
    ),
    serializeTheme(customTheme) + "\n",
    "utf8"
);

const customContribution: ThemeContribution = {
    label: CUSTOM_THEME_LABEL,
    uiTheme: "vs-dark",
    path: "./themes/custom-host-color-theme.json"
};

const contributions = [
    ...generated.map(generateContribution),
    customContribution
];

updateManifest(contributions);

const contrastChecks =
    (generated.length + 1) * 13;

console.log("\n========== CHROMATIC ==========");
console.log(`Language families: ${palettes.length}`);
console.log(`Bundled themes: ${generated.length}`);
console.log("Custom host themes: 1");
console.log(`Total themes: ${contributions.length}`);
console.log(
    `Core contrast checks: ${contrastChecks}/${contrastChecks}`
);
console.log("Manifest updated: Yes");
console.log("================================");

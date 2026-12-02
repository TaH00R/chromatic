
import {
    mkdirSync,
    writeFileSync
} from "node:fs";

import { join } from "node:path";

import { buildPalette } from "../src/core/palette-builder";

import {
    compileVariants,
    serializeTheme,
    createRuntimeCustomizations
} from "../src/core/theme-compiler";

const palette = buildPalette({
    name: "Lavender Night",
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.7,
    saturation: 0.6,
    languages: ["rust", "go"]
});

const directory = join(
    process.cwd(),
    "exports",
    palette.id
);

mkdirSync(directory, {
    recursive: true
});

writeFileSync(
    join(directory, "palette.json"),
    JSON.stringify(palette, null, 4) + "\n",
    "utf8"
);

for (
    const entry of compileVariants(palette)
) {
    const variant = entry.variant.toLowerCase();

    const filename =
        `${variant}-color-theme.json`;

    writeFileSync(
        join(directory, filename),
        serializeTheme(entry.theme) + "\n",
        "utf8"
    );

    const customizations =
        createRuntimeCustomizations(entry.theme);

    writeFileSync(
        join(
            directory,
            `${variant}-customizations.json`
        ),
        JSON.stringify(
            customizations,
            null,
            4
        ) + "\n",
        "utf8"
    );

    console.log(`Exported: ${filename}`);
}

console.log(`\nOutput: ${directory}`);

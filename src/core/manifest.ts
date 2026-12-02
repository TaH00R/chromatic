import { readFileSync, writeFileSync } from "node:fs";

import type {
    Palette,
    ThemeContribution
} from "../types";

export function generateContribution(
    palette: Palette
): ThemeContribution {
    return {
        label: `CHROMATIC ${palette.name}`,
        uiTheme: "vs-dark",
        path: `./themes/${palette.id}-color-theme.json`
    };
}

export function updateManifest(
    contributions: ThemeContribution[]
): void {
    const manifest = JSON.parse(
        readFileSync("package.json", "utf8")
    );

    manifest.contributes = {
        ...manifest.contributes,
        themes: contributions
    };

    writeFileSync(
        "package.json",
        JSON.stringify(manifest, null, 4) + "\n",
        "utf8"
    );
}
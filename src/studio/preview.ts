
import type { Variant } from "../types";

import type {
    PaletteOptions
} from "../custom/types";

import type {
    StudioPreview,
    ContrastEntry
} from "./messages";

import {
    buildPalette
} from "../core/palette-builder";

import {
    generateVariants
} from "../core/variants";

import {
    contrastRatio,
    requiredContrast
} from "../core/contrast";

import {
    syntaxRoles
} from "../custom/validator";

const variants: Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

export function createStudioPreview(
    options: PaletteOptions,
    variant: Variant
): StudioPreview {
    const base = buildPalette(options);

    const index = variants.indexOf(variant);

    if (index === -1) {
        throw new Error(
            `Unknown variant: ${variant}`
        );
    }

    const palette =
        generateVariants(base)[index];

    const contrast: ContrastEntry[] = [];

    function addContrast(
        role: string,
        color: string,
        ratio: number,
        required: number
    ): void {
        contrast.push({
            role,
            color,
            ratio,
            required,
            passed: ratio >= required
        });
    }

    addContrast(
        "foreground",
        palette.foreground,
        contrastRatio(
            palette.foreground,
            palette.background
        ),
        requiredContrast("foreground")
    );

    addContrast(
        "accent",
        palette.accent,
        contrastRatio(
            palette.accent,
            palette.background
        ),
        4.5
    );

    for (const role of syntaxRoles) {
        const color = palette.syntax[role];

        addContrast(
            role,
            color,
            contrastRatio(
                color,
                palette.background
            ),
            requiredContrast(role)
        );
    }

    return {
        palette,
        variant,
        contrast,
        valid: contrast.every(
            entry => entry.passed
        )
    };
}

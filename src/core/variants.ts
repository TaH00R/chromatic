import type {
    Palette,
    ThemeVariant,
    SyntaxPalette
} from "../types";

import {
    adjustLightness,
    adjustChroma
} from "./colors";

import {
    ensureContrast,
    requiredContrast
} from "./contrast";

export const variants: ThemeVariant[] = [
    {
        name: "Mist",
        lightnessOffset: 0.035,
        chromaMultiplier: 0.9
    },
    {
        name: "Dusk",
        lightnessOffset: 0,
        chromaMultiplier: 1
    },
    {
        name: "Deep",
        lightnessOffset: -0.035,
        chromaMultiplier: 1.05
    }
];

export function generateVariant(
    palette: Palette,
    variant: ThemeVariant
): Palette {
    const background = adjustChroma(
        adjustLightness(
            palette.background,
            variant.lightnessOffset
        ),
        variant.chromaMultiplier
    );

    const syntax = Object.fromEntries(
        Object.entries(palette.syntax).map(([token, color]) => {
            const adjusted = adjustChroma(
                color,
                variant.chromaMultiplier
            );

            return [
                token,
                ensureContrast(
                    adjusted,
                    background,
                    requiredContrast(token)
                )
            ];
        })
    ) as unknown as SyntaxPalette;

    return {
        ...palette,
        id: `${palette.id}-${variant.name.toLowerCase()}`,
        name: `${palette.name} ${variant.name}`,
        background,
        foreground: ensureContrast(
            palette.foreground,
            background,
            7
        ),
        accent: ensureContrast(
            palette.accent,
            background,
            4.5
        ),
        syntax
    };
}

export function generateVariants(
    palette: Palette
): Palette[] {
    return variants.map(variant =>
        generateVariant(palette, variant)
    );
}
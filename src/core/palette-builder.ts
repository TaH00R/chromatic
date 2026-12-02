
import type {
    HexColor,
    Palette,
    SyntaxPalette
} from "../types";

import type {
    PaletteOptions
} from "../custom/types";

import {
    clamp,
    createColor,
    getSeedHue,
    getHarmonyHues
} from "./harmony";

import {
    ensureContrast,
    requiredContrast,
    contrastRatio
} from "./contrast";

function createId(name: string): string {
    const slug = name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    if (!slug) {
        throw new Error("A valid palette ID is required");
    }

    return `custom-${slug}`;
}

export function buildPalette(
    options: PaletteOptions
): Palette {
    const name = options.name.trim();

    if (!name) {
        throw new Error("Palette name cannot be empty");
    }

    const id = options.id ?? createId(name);

    if (!/^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
        throw new Error(`Invalid custom palette ID: ${id}`);
    }

    const darkness = clamp(
        options.darkness ?? 0.5,
        0,
        1
    );

    const saturation = clamp(
        options.saturation ?? 0.5,
        0,
        1
    );

    const harmony = options.harmony ?? "analogous";

    const hue = getSeedHue(options.seed);

    const hues = getHarmonyHues(hue, harmony);

    const getHue = (index: number): number =>
        hues[index % hues.length];

    const backgroundLightness =
        0.32 + (0.5 - darkness) * 0.16;

    const backgroundChroma =
        0.008 + saturation * 0.035;

    const syntaxChroma =
        0.025 + saturation * 0.13;

    const background = createColor(
        backgroundLightness,
        backgroundChroma,
        hue
    );

    function correct(
        color: HexColor,
        minimum: number
    ): HexColor {
        const corrected = ensureContrast(
            color,
            background,
            minimum
        );

        if (
            contrastRatio(corrected, background) < minimum
        ) {
            throw new Error(
                `Unable to achieve contrast ratio ${minimum}`
            );
        }

        return corrected;
    }

    const foreground = correct(
        createColor(
            0.90,
            syntaxChroma * 0.18,
            hue
        ),
        requiredContrast("foreground")
    );

    function token(
        role: keyof SyntaxPalette,
        lightness: number,
        chromaMultiplier: number,
        hueIndex: number
    ): HexColor {
        const color = createColor(
            lightness,
            syntaxChroma * chromaMultiplier,
            getHue(hueIndex)
        );

        return correct(
            color,
            requiredContrast(role)
        );
    }

    const syntax: SyntaxPalette = {
        keyword: token("keyword", 0.80, 1.00, 0),

        function: token("function", 0.88, 0.85, 1),

        type: token("type", 0.83, 0.80, 2),

        string: token("string", 0.81, 0.70, 2),

        number: token("number", 0.85, 0.90, 3),

        variable: foreground,

        parameter: token("parameter", 0.82, 0.60, 3),

        property: token("property", 0.84, 0.55, 1),

        constant: token("constant", 0.85, 0.75, 2),

        comment: token("comment", 0.66, 0.20, 0),

        operator: token("operator", 0.82, 0.35, 0),

        namespace: token("namespace", 0.78, 0.55, 1)
    };

    return {
        id,
        name,
        languages: [
            ...new Set(
                (options.languages ?? [])
                    .map(language => language.trim())
                    .filter(Boolean)
            )
        ],
        background,
        foreground,
        accent: syntax.keyword,
        syntax
    };
}

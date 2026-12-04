import { copyWorkbenchColors, copyTextMateRules, copySemanticRules } from "./theme-copy";

import type {
    Palette,
    Variant
} from "../types";

import type {
    CompiledTheme,
    CompiledVariant,
    RuntimeCustomizations
} from "./theme-types";

import { generateWorkbench } from "./workbench";
import { generateTextMate } from "./textmate";
import { generateSemantic } from "./semantic";
import { generateVariants, generateVariant, variants as variantDefinitions } from "./variants";

import {
    assertValidPalette
} from "../custom/validator";

const variantNames: readonly Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

export const CUSTOM_THEME_LABEL =
    "CHROMATIC Custom";

export function compileTheme(
    palette: Palette
): CompiledTheme {
    assertValidPalette(palette);

    return {
        $schema: "vscode://schemas/color-theme",
        name: palette.name,
        type: "dark",
        semanticHighlighting: true,
        colors: generateWorkbench(palette),
        tokenColors: generateTextMate(palette),
        semanticTokenColors: generateSemantic(palette)
    };
}

export function compileVariants(
    palette: Palette
): CompiledVariant[] {
    assertValidPalette(palette);

    const variants = generateVariants(palette);

    return variants.map((generated, index) => ({
        variant: variantNames[index],
        palette: generated,
        theme: compileTheme(generated)
    }));
}

export function compileVariant(
    palette: Palette,
    variant: Variant
): CompiledVariant {
    const definition = variantDefinitions.find(entry => entry.name === variant);
    if (!definition) throw new Error(`Unknown theme variant: ${variant}`);
    assertValidPalette(palette);
    const generated = generateVariant(palette, definition);
    return { variant, palette: generated, theme: compileTheme(generated) };
}

export function createRuntimeCustomizations(
    theme: CompiledTheme,
    target = CUSTOM_THEME_LABEL
): RuntimeCustomizations {
    if (
        !target.trim() ||
        /[\[\]*]/.test(target)
    ) {
        throw new Error("Invalid target theme name");
    }

    const scope = `[${target}]`;

    return {
        "workbench.colorCustomizations": {
            [scope]: copyWorkbenchColors(theme.colors)
        },

        "editor.tokenColorCustomizations": {
            [scope]: {
                textMateRules:
                    copyTextMateRules(theme.tokenColors)
            }
        },

        "editor.semanticTokenColorCustomizations": {
            [scope]: {
                enabled: theme.semanticHighlighting,
                rules: copySemanticRules(theme.semanticTokenColors)
            }
        }
    };
}

export function serializeTheme(
    theme: CompiledTheme,
    pretty = true
): string {
    return JSON.stringify(
        theme,
        null,
        pretty ? 4 : undefined
    );
}

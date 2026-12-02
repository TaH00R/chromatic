import { wcagContrast } from "culori";
import type { HexColor, Palette } from "../types";
import { adjustLightness } from "./colors";

export interface ContrastResult {
    token: string;
    foreground: HexColor;
    background: HexColor;
    ratio: number;
    minimum: number;
    passed: boolean;
}

export function contrastRatio(
    foreground: HexColor,
    background: HexColor
): number {
    return wcagContrast(foreground, background);
}

export function meetsContrast(
    foreground: HexColor,
    background: HexColor,
    minimum: number = 4.5
): boolean {
    return contrastRatio(foreground, background) >= minimum;
}

export function ensureContrast(
    foreground: HexColor,
    background: HexColor,
    minimum: number = 4.5
): HexColor {
    if (meetsContrast(foreground, background, minimum)) {
        return foreground;
    }

    for (let i = 1; i <= 100; i++) {
        const adjusted = adjustLightness(
            foreground,
            i * 0.01
        );

        if (meetsContrast(adjusted, background, minimum)) {
            return adjusted;
        }
    }

    throw new Error(
        `Cannot achieve contrast ${minimum}:1 for ${foreground} on ${background}`
    );
}

export function requiredContrast(token: string): number {
    switch (token) {
        case "foreground":
        case "function":
        case "variable":
            return 7;

        case "comment":
            return 4.5;

        default:
            return 5.5;
    }
}

export function validatePalette(
    palette: Palette
): ContrastResult[] {
    const colors = {
        foreground: palette.foreground,
        ...palette.syntax
    };

    return Object.entries(colors).map(([token, foreground]) => {
        const minimum = requiredContrast(token);
        const ratio = contrastRatio(
            foreground,
            palette.background
        );

        return {
            token,
            foreground,
            background: palette.background,
            ratio,
            minimum,
            passed: ratio >= minimum
        };
    });
}
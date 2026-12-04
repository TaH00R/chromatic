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

const linear = new Float64Array(256);

for (let channel = 0; channel < linear.length; channel++) {
    const srgb = channel / 255;
    linear[channel] = srgb <= 0.04045
        ? srgb / 12.92
        : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

function nibble(code: number): number {
    const digit = code - 48;
    if (digit >= 0 && digit <= 9) return digit;
    const letter = (code | 32) - 97;
    return letter >= 0 && letter <= 5 ? letter + 10 : -1;
}

function channel(color: string, offset: number): number {
    return (nibble(color.charCodeAt(offset)) << 4) | nibble(color.charCodeAt(offset + 1));
}

function hexLuminance(color: HexColor): number {
    if (typeof color !== "string" || color.length !== 7 || color.charCodeAt(0) !== 35) return NaN;
    const r = channel(color, 1);
    const g = channel(color, 3);
    const b = channel(color, 5);
    if ((r | g | b) < 0) return NaN;
    return 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
}

let previousForeground: HexColor | undefined;
let previousForegroundLuminance = NaN;
let previousBackground: HexColor | undefined;
let previousBackgroundLuminance = NaN;

function foregroundLuminance(color: HexColor): number {
    if (color === previousForeground) return previousForegroundLuminance;
    const value = hexLuminance(color);
    if (!Number.isNaN(value)) {
        previousForeground = color;
        previousForegroundLuminance = value;
    }
    return value;
}

function backgroundLuminance(color: HexColor): number {
    if (color === previousBackground) return previousBackgroundLuminance;
    const value = hexLuminance(color);
    if (!Number.isNaN(value)) {
        previousBackground = color;
        previousBackgroundLuminance = value;
    }
    return value;
}

function contrastAgainst(foreground: HexColor, background: HexColor, luminance: number): number {
    const foregroundValue = foregroundLuminance(foreground);
    if (Number.isNaN(foregroundValue) || Number.isNaN(luminance)) return wcagContrast(foreground, background);
    return foregroundValue >= luminance
        ? (foregroundValue + 0.05) / (luminance + 0.05)
        : (luminance + 0.05) / (foregroundValue + 0.05);
}

export function contrastRatio(foreground: HexColor, background: HexColor): number {
    return contrastAgainst(foreground, background, backgroundLuminance(background));
}

export function meetsContrast(foreground: HexColor, background: HexColor, minimum = 4.5): boolean {
    return contrastRatio(foreground, background) >= minimum;
}

export function ensureContrast(foreground: HexColor, background: HexColor, minimum = 4.5): HexColor {
    const luminance = backgroundLuminance(background);
    if (contrastAgainst(foreground, background, luminance) >= minimum) return foreground;

    for (let i = 1; i <= 100; i++) {
        const adjusted = adjustLightness(foreground, i * 0.01);
        if (contrastAgainst(adjusted, background, luminance) >= minimum) return adjusted;
    }

    throw new Error(`Cannot achieve contrast ${minimum}:1 for ${foreground} on ${background}`);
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

export function validatePalette(palette: Palette): ContrastResult[] {
    const colors = {
        foreground: palette.foreground,
        ...palette.syntax
    };

    return Object.entries(colors).map(([token, foreground]) => {
        const minimum = requiredContrast(token);
        const ratio = contrastRatio(foreground, palette.background);
        return { token, foreground, background: palette.background, ratio, minimum, passed: ratio >= minimum };
    });
}

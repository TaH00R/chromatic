
import {
    converter,
    formatHex,
    clampChroma
} from "culori";

import type { HexColor } from "../types";
import type { Harmony } from "../custom/types";

const toOklch = converter("oklch");

const harmonyOffsets: Record<Harmony, readonly number[]> = {
    monochromatic: [0],
    analogous: [0, -30, 30],
    complementary: [0, 180],
    "split-complementary": [0, 150, 210],
    triadic: [0, 120, 240],
    tetradic: [0, 60, 180, 240]
};

export function normalizeHue(hue: number): number {
    if (!Number.isFinite(hue)) {
        throw new Error("Hue must be finite");
    }

    return ((hue % 360) + 360) % 360;
}

export function clamp(
    value: number,
    minimum: number,
    maximum: number
): number {
    if (!Number.isFinite(value)) {
        throw new Error("Colour component must be finite");
    }

    return Math.max(
        minimum,
        Math.min(maximum, value)
    );
}

export function getSeedHue(seed: HexColor): number {
    if (!/^#[0-9a-f]{6}$/i.test(seed)) {
        throw new Error(`Invalid seed colour: ${seed}`);
    }

    const color = toOklch(seed);

    if (!color) {
        throw new Error(`Invalid seed colour: ${seed}`);
    }

    if (color.c < 0.00001) {
        return 0;
    }

    return normalizeHue(color.h ?? 0);
}

export function getHarmonyHues(
    hue: number,
    harmony: Harmony
): number[] {
    const offsets = harmonyOffsets[harmony];

    if (!offsets) {
        throw new Error(`Unknown harmony: ${harmony}`);
    }

    return offsets.map(
        offset => normalizeHue(hue + offset)
    );
}

export function createColor(
    lightness: number,
    chroma: number,
    hue: number
): HexColor {
    const l = clamp(lightness, 0, 1);
    const c = clamp(chroma, 0, 0.4);
    const h = normalizeHue(hue);

    if (l === 0) {
        return "#000000";
    }

    if (l === 1) {
        return "#ffffff";
    }

    const color = clampChroma(
        {
            mode: "oklch",
            l,
            c,
            h
        },
        "oklch",
        "rgb"
    );

    const hex = formatHex(color);

    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) {
        throw new Error("Colour generation failed");
    }

    return hex as HexColor;
}

export function generateHarmony(
    seed: HexColor,
    harmony: Harmony,
    lightness = 0.78,
    chroma = 0.12
): HexColor[] {
    const hue = getSeedHue(seed);

    return getHarmonyHues(hue, harmony).map(
        value => createColor(
            lightness,
            chroma,
            value
        )
    );
}

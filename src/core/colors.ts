import {
    converter,
    formatHex,
    clampChroma
} from "culori";

import type { HexColor } from "../types";

const toOklch = converter("oklch");

export function parseColor(color: HexColor) {
    const result = toOklch(color);

    if (!result) {
        throw new Error(`Invalid colour: ${color}`);
    }

    return result;
}

export function adjustLightness(
    color: HexColor,
    amount: number
): HexColor {
    const parsed = parseColor(color);

    const adjusted = {
        ...parsed,
        l: Math.max(0, Math.min(1, parsed.l + amount))
    };

    return formatHex(
        clampChroma(adjusted, "oklch")
    ) as HexColor;
}

export function adjustChroma(
    color: HexColor,
    multiplier: number
): HexColor {
    const parsed = parseColor(color);

    const adjusted = {
        ...parsed,
        c: Math.max(0, parsed.c * multiplier)
    };

    return formatHex(
        clampChroma(adjusted, "oklch")
    ) as HexColor;
}

export function createShades(
    color: HexColor,
    offsets: number[]
): HexColor[] {
    return offsets.map(offset =>
        adjustLightness(color, offset)
    );
}
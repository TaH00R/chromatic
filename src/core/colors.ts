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

const lightnessCache = new Map<string, HexColor>();
const lightnessCapacity = 2048;
const lightnessOrder: (string | undefined)[] = new Array(lightnessCapacity);
let lightnessCursor = 0;

export function adjustLightness(
    color: HexColor,
    amount: number
): HexColor {
    const cacheable = typeof color === "string" && color.length === 7 && Number.isFinite(amount);
    const key = cacheable ? `${color}:${amount}` : undefined;
    if (key !== undefined) {
        const cached = lightnessCache.get(key);
        if (cached !== undefined) return cached;
    }
    const parsed = parseColor(color);

    const adjusted = {
        ...parsed,
        l: Math.max(0, Math.min(1, parsed.l + amount))
    };

    const result = formatHex(clampChroma(adjusted, "oklch")) as HexColor;
    if (key !== undefined) {
        const oldest = lightnessOrder[lightnessCursor];
        if (oldest !== undefined) lightnessCache.delete(oldest);
        lightnessOrder[lightnessCursor] = key;
        lightnessCursor = (lightnessCursor + 1) % lightnessCapacity;
        lightnessCache.set(key, result);
    }
    return result;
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
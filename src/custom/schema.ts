import { copySavedTheme } from "./clone";

import type { Variant } from "../types";

import type {
    SavedTheme,
    ThemeLibrarySnapshot,
    GenerationPreferences
} from "./types";

import {
    assertValidPalette,
    isHexColor
} from "./validator";

export const SCHEMA_VERSION = 1 as const;

const variants = [
    "Mist",
    "Dusk",
    "Deep"
] as const;

const harmonies = [
    "monochromatic",
    "analogous",
    "complementary",
    "split-complementary",
    "triadic",
    "tetradic"
];

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function isVariant(
    value: unknown
): value is Variant {
    return variants.some(
        variant => variant === value
    );
}

function isTimestamp(
    value: unknown
): value is string {
    if (typeof value !== "string") {
        return false;
    }

    const timestamp = Date.parse(value);

    return (
        Number.isFinite(timestamp) &&
        new Date(timestamp).toISOString() === value
    );
}

function isUnitNumber(value: unknown): boolean {
    return (
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 1
    );
}

export function isGenerationPreferences(
    value: unknown
): value is GenerationPreferences {
    if (!isRecord(value)) {
        return false;
    }

    if (!isHexColor(value.seed)) {
        return false;
    }

    if (
        value.harmony !== undefined &&
        (
            typeof value.harmony !== "string" ||
            !harmonies.includes(value.harmony)
        )
    ) {
        return false;
    }

    if (
        value.darkness !== undefined &&
        !isUnitNumber(value.darkness)
    ) {
        return false;
    }

    if (
        value.saturation !== undefined &&
        !isUnitNumber(value.saturation)
    ) {
        return false;
    }

    return true;
}

export function createEmptySnapshot():
    ThemeLibrarySnapshot {
    return {
        version: SCHEMA_VERSION,
        themes: []
    };
}

export function assertSavedTheme(
    value: unknown
): asserts value is SavedTheme {
    if (!isRecord(value)) {
        throw new Error("Invalid saved theme");
    }

    if (
        typeof value.id !== "string" ||
        !/^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.id)
    ) {
        throw new Error("Invalid saved theme ID");
    }

    assertValidPalette(value.palette);

    if (value.palette.id !== value.id) {
        throw new Error("Theme and palette IDs differ");
    }

    if (!isVariant(value.preferredVariant)) {
        throw new Error("Invalid preferred variant");
    }

    if (typeof value.favorite !== "boolean") {
        throw new Error("Invalid favorite flag");
    }

    if (
        !isTimestamp(value.createdAt) ||
        !isTimestamp(value.updatedAt)
    ) {
        throw new Error("Invalid theme timestamps");
    }

    if (
        Date.parse(value.updatedAt) <
        Date.parse(value.createdAt)
    ) {
        throw new Error("Invalid timestamp ordering");
    }

    if (
        typeof value.revision !== "number" ||
        !Number.isSafeInteger(value.revision) ||
        value.revision < 1
    ) {
        throw new Error("Invalid theme revision");
    }

    if (
        value.generation !== undefined &&
        !isGenerationPreferences(value.generation)
    ) {
        throw new Error("Invalid generation preferences");
    }
}

export function decodeSnapshot(
    value: unknown
): ThemeLibrarySnapshot {
    if (value === undefined) {
        return createEmptySnapshot();
    }

    if (!isRecord(value)) {
        throw new Error("Invalid theme library");
    }

    if (value.version !== SCHEMA_VERSION) {
        throw new Error(
            `Unsupported library schema: ${String(value.version)}`
        );
    }

    if (!Array.isArray(value.themes)) {
        throw new Error("Invalid theme collection");
    }

    const ids = new Set<string>();
    const themes: SavedTheme[] = [];

    for (const theme of value.themes) {
        assertSavedTheme(theme);

        if (ids.has(theme.id)) {
            throw new Error(
                `Duplicate theme ID: ${theme.id}`
            );
        }

        ids.add(theme.id);
        themes.push(copySavedTheme(theme));
    }

    return {
        version: SCHEMA_VERSION,
        themes
    };
}

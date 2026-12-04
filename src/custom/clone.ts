import type { Palette } from "../types";
import type { PaletteOptions, SavedTheme, ThemeLibrarySnapshot, ThemeQuery } from "./types";

export function isFlatRecord(value: unknown, nestedA?: string, nestedB?: string): boolean {
    if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return false;
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
        if (key === nestedA || key === nestedB) continue;
        const item = record[key];
        if ((item !== null && typeof item === "object") || typeof item === "function" || typeof item === "symbol") return false;
    }
    return Object.getOwnPropertySymbols(value).length === 0;
}

export function isDenseStringArray(value: unknown): value is string[] {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || Object.getOwnPropertySymbols(value).length !== 0) return false;
    const keys = Object.keys(value);
    if (keys.length !== value.length) return false;
    for (let index = 0; index < value.length; index++) {
        if (keys[index] !== String(index) || typeof value[index] !== "string") return false;
    }
    return true;
}

export function canCopyPalette(value: Palette): boolean {
    return isFlatRecord(value, "languages", "syntax") && isDenseStringArray(value.languages) && isFlatRecord(value.syntax);
}

export function copyKnownPalette(value: Palette): Palette {
    return { ...value, languages: value.languages.slice(), syntax: { ...value.syntax } };
}

export function copyPalette(value: Palette): Palette {
    return canCopyPalette(value) ? copyKnownPalette(value) : structuredClone(value);
}

export function canCopyPaletteOptions(value: PaletteOptions): boolean {
    return isFlatRecord(value, "languages") && (value.languages === undefined || isDenseStringArray(value.languages));
}

export function copyKnownPaletteOptions(value: PaletteOptions): PaletteOptions {
    const result = { ...value };
    if (value.languages !== undefined) result.languages = value.languages.slice();
    return result;
}

export function copyPaletteOptions(value: PaletteOptions): PaletteOptions {
    return canCopyPaletteOptions(value) ? copyKnownPaletteOptions(value) : structuredClone(value);
}

function canCopySavedTheme(value: SavedTheme): boolean {
    return isFlatRecord(value, "palette", "generation") && canCopyPalette(value.palette) && (value.generation === undefined || (isFlatRecord(value.generation) && !Object.is(value.generation, value.palette.syntax)));
}

function copyKnownSavedTheme(value: SavedTheme): SavedTheme {
    const result = { ...value, palette: copyKnownPalette(value.palette) };
    if (value.generation !== undefined) result.generation = { ...value.generation };
    return result;
}

export function copySavedTheme(value: SavedTheme): SavedTheme {
    return canCopySavedTheme(value) ? copyKnownSavedTheme(value) : structuredClone(value);
}

function tryCopyThemeList(values: SavedTheme[]): SavedTheme[] | undefined {
    if (!Array.isArray(values) || Object.getPrototypeOf(values) !== Array.prototype || Object.getOwnPropertySymbols(values).length !== 0 || Object.keys(values).length !== values.length) return undefined;
    const seen = new Set<object>();
    const result: SavedTheme[] = [];
    for (const value of values) {
        if (!canCopySavedTheme(value)) return undefined;
        const parts = [value, value.palette, value.palette.languages, value.palette.syntax, value.generation];
        for (const part of parts) {
            if (part === undefined) continue;
            if (seen.has(part)) return undefined;
            seen.add(part);
        }
        result.push(copyKnownSavedTheme(value));
    }
    return result;
}

export function copyThemeList(values: SavedTheme[]): SavedTheme[] {
    return tryCopyThemeList(values) ?? structuredClone(values);
}

export function copyThemeSnapshot(value: ThemeLibrarySnapshot): ThemeLibrarySnapshot {
    if (!isFlatRecord(value, "themes")) return structuredClone(value);
    const themes = tryCopyThemeList(value.themes);
    return themes === undefined ? structuredClone(value) : { ...value, themes };
}

export function copyThemeQuery(value: ThemeQuery): ThemeQuery {
    return isFlatRecord(value) ? { ...value } : structuredClone(value);
}

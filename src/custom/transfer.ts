import { assertSavedTheme, isVariant } from "./schema";
import { assertValidPalette, isHexColor, syntaxRoles } from "./validator";
import { buildPalette } from "../core/palette-builder";
import { ensureContrast, requiredContrast } from "../core/contrast";
import type { CreateThemeOptions, SavedTheme } from "./types";
import type { HexColor } from "../types";

export function encodeTheme(theme: SavedTheme): string {
    assertSavedTheme(theme);
    return JSON.stringify({ format: "chromatic-theme", version: 1, theme }, null, 2);
}

function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a JSON object");
    return value as Record<string, unknown>;
}

export function decodeTheme(text: string): CreateThemeOptions {
    if (text.length > 2_000_000) throw new Error("Theme exceeds size limit");
    const data = record(JSON.parse(text.replace(/^\uFEFF/, "")));
    if (data.format === "chromatic-theme") {
        if (data.version !== 1) throw new Error("Unsupported theme version");
        const theme = data.theme;
        assertSavedTheme(theme);
        return { palette: theme.palette, generation: theme.generation, preferredVariant: theme.preferredVariant, favorite: theme.favorite };
    }
    if (data.include !== undefined || data.type === "light") throw new Error("Only standalone dark VS Code themes are supported");
    const colors = record(data.colors);
    const bg = colors["editor.background"];
    if (!isHexColor(bg)) throw new Error("Theme needs a six-digit editor.background");
    const seed = colors["editor.foreground"];
    const palette = buildPalette({ id: "custom-imported", name: typeof data.name === "string" ? data.name.slice(0, 100) : "Imported theme", seed: isHexColor(seed) ? seed : "#A78BFA" });
    palette.background = bg;
    const semantic = data.semanticTokenColors && typeof data.semanticTokenColors === "object" && !Array.isArray(data.semanticTokenColors) ? record(data.semanticTokenColors) : {};
    const tokenRules = Array.isArray(data.tokenColors) ? data.tokenColors : [];
    const scopes: Record<string, string> = { keyword: "keyword", function: "entity.name.function", type: "entity.name.type", string: "string", number: "constant.numeric", variable: "variable", parameter: "variable.parameter", property: "variable.other.property", constant: "constant.language", comment: "comment", operator: "keyword.operator", namespace: "entity.name.namespace" };
    function color(value: unknown): HexColor | undefined {
        if (isHexColor(value)) return value;
        if (value && typeof value === "object" && !Array.isArray(value)) {
            const fg = record(value).foreground;
            if (isHexColor(fg)) return fg;
        }
        return undefined;
    }
    for (const role of syntaxRoles) {
        let found = color(semantic[role]);
        if (!found) for (const raw of tokenRules) {
            if (!raw || typeof raw !== "object") continue;
            const rule = record(raw);
            const list = Array.isArray(rule.scope) ? rule.scope : typeof rule.scope === "string" ? rule.scope.split(",").map(s => s.trim()) : [];
            if (list.includes(scopes[role])) found = color(rule.settings) ?? found;
        }
        palette.syntax[role] = ensureContrast(found ?? palette.syntax[role], bg, requiredContrast(role));
    }
    palette.foreground = ensureContrast(isHexColor(seed) ? seed : palette.foreground, bg, 7);
    palette.accent = ensureContrast(palette.syntax.keyword, bg, 4.5);
    assertValidPalette(palette);
    return { palette, preferredVariant: isVariant(data.variant) ? data.variant : "Dusk" };
}

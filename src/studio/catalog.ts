import { palettes } from "../palettes";
import { generateVariant, variants } from "../core/variants";
import { copyKnownPalette } from "../custom/clone";
import type { Palette, Variant } from "../types";

export const CATALOG_PAGE_SIZE = 9;

export interface CatalogEntry {
    id: string;
    name: string;
    variant: Variant;
    preview: Palette;
}

export interface CatalogPage {
    entries: CatalogEntry[];
    page: number;
    pages: number;
    total: number;
}

const families = new Map(palettes.map(palette => [palette.id, palette]));
const previews = new Map<string, Palette>();

export function isBundledId(value: unknown): value is string {
    return typeof value === "string" && families.has(value);
}

export function getBundledPalette(id: string): Palette {
    const palette = families.get(id);
    if (!palette) throw new Error("Unknown bundled theme");
    return copyKnownPalette(palette);
}

export function getCatalogPage(query: string, variant: Variant, page: number): CatalogPage {
    const definition = variants.find(item => item.name === variant);
    if (!definition) throw new Error("Unknown variant");
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const matching = palettes.filter(palette => {
        const text = [palette.name, palette.id, ...palette.languages, variant].join(" ").toLowerCase();
        return terms.every(term => text.includes(term));
    });
    const pages = Math.max(1, Math.ceil(matching.length / CATALOG_PAGE_SIZE));
    const current = Math.max(0, Math.min(pages - 1, Number.isSafeInteger(page) ? page : 0));
    const entries = matching.slice(current * CATALOG_PAGE_SIZE, (current + 1) * CATALOG_PAGE_SIZE).map(palette => {
        const key = `${palette.id}:${variant}`;
        let preview = previews.get(key);
        if (!preview) {
            preview = generateVariant(palette, definition);
            previews.set(key, preview);
        }
        return { id: palette.id, name: palette.name, variant, preview: copyKnownPalette(preview) };
    });
    return { entries, page: current, pages, total: matching.length };
}

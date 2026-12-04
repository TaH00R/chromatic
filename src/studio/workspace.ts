import type { SavedTheme } from "../custom/types";
import type { LanguageAssignmentRow } from "../runtime/assignment-types";
import type { Palette, Variant } from "../types";

export const COLLECTION_PAGE_SIZE = 12;
export type CollectionSort = "name" | "created" | "updated";
export interface CollectionQuery {
    query: string;
    favorites: boolean;
    sort: CollectionSort;
    descending: boolean;
    page: number;
}
export interface CollectionPage {
    themes: SavedTheme[];
    page: number;
    pages: number;
    total: number;
    count: number;
}
export interface ComparisonTarget {
    source: "bundled" | "saved";
    id: string;
    variant: Variant;
}
export interface ComparisonEntry extends ComparisonTarget {
    name: string;
    preview: Palette;
    contrast: { role: string; ratio: number; required: number; passed: boolean }[];
}
export type AutomationKey = "fileRules" | "excludeFiles" | "ignoreLanguages";
export interface AutomationRow {
    index: number;
    identity: string;
    label: string;
    detail: string;
}
export interface AutomationSection {
    key: AutomationKey;
    rows: AutomationRow[];
    overridden: boolean;
}
export function isCollectionQuery(value: Record<string, unknown>): value is Record<string, unknown> & CollectionQuery {
    return typeof value.query === "string" && value.query.length <= 200 && typeof value.favorites === "boolean" && (value.sort === "name" || value.sort === "created" || value.sort === "updated") && typeof value.descending === "boolean" && typeof value.page === "number" && Number.isSafeInteger(value.page) && value.page >= 0;
}
export function collectionPage(themes: SavedTheme[], rows: LanguageAssignmentRow[], query: CollectionQuery): CollectionPage {
    const assigned = new Map<string, string[]>();
    for (const row of rows) {
        if (!row.themeId) continue;
        const list = assigned.get(row.themeId) ?? [];
        list.push(row.language, row.name);
        assigned.set(row.themeId, list);
    }
    const terms = query.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matching = themes.filter(theme => {
        if (query.favorites && !theme.favorite) return false;
        const text = [theme.palette.name, theme.preferredVariant, ...theme.palette.languages, ...(assigned.get(theme.id) ?? [])].join(" ").toLowerCase();
        return terms.every(term => text.includes(term));
    });
    matching.sort((a, b) => {
        const order = query.sort === "name" ? a.palette.name.localeCompare(b.palette.name) : query.sort === "created" ? a.createdAt.localeCompare(b.createdAt) : a.updatedAt.localeCompare(b.updatedAt);
        return (order || a.id.localeCompare(b.id)) * (query.descending ? -1 : 1);
    });
    const pages = Math.max(1, Math.ceil(matching.length / COLLECTION_PAGE_SIZE));
    const page = Math.max(0, Math.min(query.page, pages - 1));
    return { themes: matching.slice(page * COLLECTION_PAGE_SIZE, (page + 1) * COLLECTION_PAGE_SIZE), page, pages, total: matching.length, count: themes.length };
}
export function isAutomationKey(value: unknown): value is AutomationKey {
    return value === "fileRules" || value === "excludeFiles" || value === "ignoreLanguages";
}
export function automationRows(key: AutomationKey, values: unknown[]): AutomationRow[] {
    return values.flatMap((value, index) => {
        const identity = JSON.stringify(value);
        if (typeof identity !== "string" || identity.length > 4096) return [];
        if (key !== "fileRules") return typeof value === "string" ? [{ index, identity, label: value, detail: "Excluded" }] : [{ index, identity, label: "Invalid entry", detail: identity }];
        if (value && typeof value === "object" && !Array.isArray(value)) {
            const item = value as Record<string, unknown>;
            if (typeof item.pattern === "string" && typeof item.kind === "string" && typeof item.themeId === "string") return [{ index, identity, label: item.pattern, detail: `${item.kind} · ${item.themeId}${typeof item.variant === "string" ? ` · ${item.variant}` : ""}` }];
        }
        return [{ index, identity, label: "Invalid rule", detail: identity }];
    });
}
export function assertAutomationEntry(values: unknown[], index: number, identity: string): void {
    if (!Number.isSafeInteger(index) || index < 0 || index >= values.length || JSON.stringify(values[index]) !== identity) throw new Error("Settings changed. Refresh and try again.");
}
export function removeAutomationEntry(values: unknown[], index: number, identity: string): unknown[] {
    assertAutomationEntry(values, index, identity);
    return values.filter((_, current) => current !== index);
}
export function moveAutomationEntry(values: unknown[], index: number, identity: string, direction: -1 | 1): unknown[] {
    assertAutomationEntry(values, index, identity);
    if (direction !== -1 && direction !== 1) throw new Error("Invalid direction");
    const next = index + direction;
    if (next < 0 || next >= values.length) return [...values];
    const copy = [...values];
    [copy[index], copy[next]] = [copy[next], copy[index]];
    return copy;
}
export function replaceAutomationEntry(values: unknown[], index: number, identity: string, value: unknown): unknown[] {
    assertAutomationEntry(values, index, identity);
    return values.map((item, current) => current === index ? value : item);
}


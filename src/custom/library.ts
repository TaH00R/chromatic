import { copyPalette, copySavedTheme, copyThemeList, copyThemeSnapshot, copyThemeQuery } from "./clone";

import { randomUUID } from "node:crypto";

import { buildPalette } from "../core/palette-builder";

import type { Palette } from "../types";

import type {
    SavedTheme,
    ThemeLibrarySnapshot,
    PaletteOptions,
    CreateThemeOptions,
    UpdateThemeOptions,
    ThemeQuery
} from "./types";

import type { ThemeStorage } from "./storage";

import {
    assertSavedTheme,
    decodeSnapshot,
    SCHEMA_VERSION
} from "./schema";

export class ThemeConflictError extends Error {
    public constructor(
        public readonly themeId: string,
        public readonly expectedRevision: number,
        public readonly actualRevision: number
    ) {
        super(
            `Theme ${themeId} has changed: expected revision ${expectedRevision}, found ${actualRevision}`
        );

        this.name = "ThemeConflictError";
    }
}

export class ThemeLibrary {
    private themes = new Map<string, SavedTheme>();

    private initialized = false;
    private readonly searchable = new WeakMap<SavedTheme, string>();
    private readonly ordered = new Map<string, SavedTheme[]>();

    private searchText(theme: SavedTheme): string {
        let value = this.searchable.get(theme);
        if (value === undefined) {
            value = [theme.palette.name, ...theme.palette.languages].join(" ").toLowerCase();
            this.searchable.set(theme, value);
        }
        return value;
    }

    private queue: Promise<void> =
        Promise.resolve();

    public constructor(
        private readonly storage: ThemeStorage
    ) {}

    public get isInitialized(): boolean {
        return this.initialized;
    }

    private enqueue<T>(
        operation: () => Promise<T>
    ): Promise<T> {
        const result = this.queue.then(operation);

        this.queue = result.then(
            () => undefined,
            () => undefined
        );

        return result;
    }

    private async loadIndex():
        Promise<Map<string, SavedTheme>> {
        const snapshot = decodeSnapshot(
            await this.storage.load()
        );

        return new Map(
            snapshot.themes.map(theme => [
                theme.id,
                theme
            ])
        );
    }

    private async ensureInitialized():
        Promise<void> {
        if (this.initialized) {
            return;
        }

        const index = await this.loadIndex();

        this.themes = index;
        this.ordered.clear();
        this.initialized = true;
    }

    public initialize(): Promise<void> {
        return this.enqueue(
            () => this.ensureInitialized()
        );
    }

    public reload(): Promise<void> {
        return this.enqueue(async () => {
            try {
                const index = await this.loadIndex();

                this.themes = index;
                this.ordered.clear();
                this.initialized = true;
            } catch (error) {
                this.initialized = false;

                throw error;
            }
        });
    }

    public invalidate(): Promise<void> {
        return this.enqueue(async () => {
            this.themes.clear();
            this.ordered.clear();
            this.initialized = false;
        });
    }

    private toSnapshot(
        index = this.themes
    ): ThemeLibrarySnapshot {
        return {
            version: SCHEMA_VERSION,
            themes: Array.from(index.values())
        };
    }

    private async commit(
        candidate: Map<string, SavedTheme>
    ): Promise<void> {
        const snapshot = this.toSnapshot(candidate);

        await this.storage.save(snapshot, {
            trusted: true
        });

        this.themes = candidate;
        this.ordered.clear();
    }

    private requireTheme(id: string): SavedTheme {
        const theme = this.themes.get(id);

        if (!theme) {
            throw new Error(`Theme not found: ${id}`);
        }

        return theme;
    }

    private createIdentity(): string {
        let id: string;

        do {
            id = `custom-${randomUUID()}`;
        } while (this.themes.has(id));

        return id;
    }

    private createEntry(
        options: CreateThemeOptions
    ): SavedTheme {
        const id = this.createIdentity();
        const now = new Date().toISOString();

        const palette: Palette = {
            ...structuredClone(options.palette),
            id
        };

        const theme: SavedTheme = {
            id,
            palette,
            preferredVariant:
                options.preferredVariant ?? "Dusk",
            favorite: options.favorite ?? false,
            createdAt: now,
            updatedAt: now,
            revision: 1
        };

        if (options.generation !== undefined) {
            theme.generation =
                structuredClone(options.generation);
        }

        assertSavedTheme(theme);

        return theme;
    }

    public snapshot():
        Promise<ThemeLibrarySnapshot> {
        return this.enqueue(async () => {
            await this.ensureInitialized();

            return copyThemeSnapshot(this.toSnapshot());
        });
    }

    public count(): Promise<number> {
        return this.enqueue(async () => {
            await this.ensureInitialized();

            return this.themes.size;
        });
    }

    public has(id: string): Promise<boolean> {
        return this.enqueue(async () => {
            await this.ensureInitialized();

            return this.themes.has(id);
        });
    }

    public list(
        query: ThemeQuery = {}
    ): Promise<SavedTheme[]> {
        const options = copyThemeQuery(query);

        return this.enqueue(async () => {
            await this.ensureInitialized();

            const search = options.search?.trim().toLowerCase();
            const offset = options.offset ?? 0;
            const limit = options.limit;
            if (!Number.isSafeInteger(offset) || offset < 0 || (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0))) throw new Error("Invalid pagination");
            if (limit === 0) return [];
            const sortBy = options.sortBy === "name" || options.sortBy === "created" ? options.sortBy : "updated";
            const descending = options.descending ?? (sortBy !== "name");
            const key = `${sortBy}:${descending}`;
            let ordered = this.ordered.get(key);
            if (!ordered) {
                ordered = Array.from(this.themes.values());
                ordered.sort((a, b) => {
                    let comparison = sortBy === "name" ? a.palette.name.localeCompare(b.palette.name) : sortBy === "created" ? a.createdAt.localeCompare(b.createdAt) : a.updatedAt.localeCompare(b.updatedAt);
                    if (comparison === 0) comparison = a.id.localeCompare(b.id);
                    return descending ? -comparison : comparison;
                });
                this.ordered.set(key, ordered);
            }
            if (!search && !options.language && !options.favoritesOnly) {
                return copyThemeList(offset === 0 && limit === undefined ? ordered : ordered.slice(offset, limit === undefined ? undefined : offset + limit));
            }
            const themes: SavedTheme[] = [];
            let skipped = 0;
            for (const theme of ordered) {
                if (options.favoritesOnly && !theme.favorite) continue;
                if (options.language && !theme.palette.languages.includes(options.language)) continue;
                if (search && !this.searchText(theme).includes(search)) continue;
                if (skipped < offset) { skipped++; continue; }
                themes.push(theme);
                if (limit !== undefined && themes.length >= limit) break;
            }
            return copyThemeList(themes);
        });
    }

    public get(
        id: string
    ): Promise<SavedTheme | undefined> {
        return this.enqueue(async () => {
            await this.ensureInitialized();

            const theme = this.themes.get(id);
            return theme === undefined ? undefined : copySavedTheme(theme);
        });
    }

    public create(
        options: CreateThemeOptions
    ): Promise<SavedTheme> {
        const input = structuredClone(options);

        return this.enqueue(async () => {
            await this.ensureInitialized();

            const theme = this.createEntry(input);

            const candidate = new Map(this.themes);

            candidate.set(theme.id, theme);

            await this.commit(candidate);

            return copySavedTheme(theme);
        });
    }

    public async generate(
        options: PaletteOptions
    ): Promise<SavedTheme> {
        const {
            id,
            name,
            languages,
            ...generation
        } = structuredClone(options);

        const palette = buildPalette({
            id,
            name,
            languages,
            ...generation
        });

        const normalizedGeneration = {
            seed: generation.seed,
            harmony:
                generation.harmony ?? "analogous",
            darkness: Math.max(
                0,
                Math.min(
                    1,
                    generation.darkness ?? 0.5
                )
            ),
            saturation: Math.max(
                0,
                Math.min(
                    1,
                    generation.saturation ?? 0.5
                )
            )
        } as const;

        return this.create({
            palette,
            generation: normalizedGeneration
        });
    }

    public update(
        id: string,
        changes: UpdateThemeOptions
    ): Promise<SavedTheme> {
        const input = structuredClone(changes);

        return this.enqueue(async () => {
            await this.ensureInitialized();

            const existing = this.requireTheme(id);

            if (
                input.expectedRevision !== undefined &&
                input.expectedRevision !== existing.revision
            ) {
                throw new ThemeConflictError(
                    id,
                    input.expectedRevision,
                    existing.revision
                );
            }

            const palette = copyPalette(input.palette ?? existing.palette);

            palette.id = existing.id;

            if (input.name !== undefined) {
                palette.name = input.name.trim();
            }

            const updated: SavedTheme = {
                ...existing,
                palette,
                preferredVariant:
                    input.preferredVariant ??
                    existing.preferredVariant,
                favorite:
                    input.favorite ??
                    existing.favorite,
                updatedAt: new Date(
                    Math.max(
                        Date.now(),
                        Date.parse(existing.updatedAt)
                    )
                ).toISOString(),
                revision: existing.revision + 1
            };

            if (input.generation === null) {
                delete updated.generation;
            } else if (
                input.generation !== undefined
            ) {
                updated.generation =
                    input.generation;
            }

            assertSavedTheme(updated);

            const candidate = new Map(this.themes);

            candidate.set(id, updated);

            await this.commit(candidate);

            return copySavedTheme(updated);
        });
    }

    public rename(
        id: string,
        name: string
    ): Promise<SavedTheme> {
        return this.update(id, { name });
    }

    public setFavorite(
        id: string,
        favorite: boolean
    ): Promise<SavedTheme> {
        return this.update(id, { favorite });
    }

    public duplicate(
        id: string,
        name?: string
    ): Promise<SavedTheme> {
        return this.enqueue(async () => {
            await this.ensureInitialized();

            const original = this.requireTheme(id);

            const palette: Palette = {
                ...copyPalette(original.palette),
                name:
                    name?.trim() ??
                    `${original.palette.name} Copy`,
                languages: []
            };

            const duplicate = this.createEntry({
                palette,
                generation: original.generation,
                preferredVariant:
                    original.preferredVariant,
                favorite: false
            });

            const candidate = new Map(this.themes);

            candidate.set(
                duplicate.id,
                duplicate
            );

            await this.commit(candidate);

            return copySavedTheme(duplicate);
        });
    }

    public remove(
        id: string
    ): Promise<boolean> {
        return this.enqueue(async () => {
            await this.ensureInitialized();

            if (!this.themes.has(id)) {
                return false;
            }

            const candidate = new Map(this.themes);

            candidate.delete(id);

            await this.commit(candidate);

            return true;
        });
    }
}

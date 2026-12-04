import { copyThemeSnapshot } from "./clone";

import type {
    ThemeLibrarySnapshot
} from "./types";

import {
    decodeSnapshot,
    SCHEMA_VERSION
} from "./schema";

export const LIBRARY_STORAGE_KEY =
    "chromatic.themeLibrary";

export interface SaveOptions {
    trusted?: boolean;
}

export interface ThemeStorage {
    load(): Promise<unknown>;

    save(
        snapshot: ThemeLibrarySnapshot,
        options?: SaveOptions
    ): Promise<void>;
}

export interface MementoLike {
    get<T>(key: string): T | undefined;

    update(
        key: string,
        value: unknown
    ): Thenable<void>;
}

function prepareSnapshot(
    snapshot: ThemeLibrarySnapshot,
    options?: SaveOptions
): ThemeLibrarySnapshot {
    if (!options?.trusted) {
        return decodeSnapshot(snapshot);
    }

    if (
        snapshot.version !== SCHEMA_VERSION ||
        !Array.isArray(snapshot.themes)
    ) {
        throw new Error("Invalid trusted snapshot");
    }

    return copyThemeSnapshot(snapshot);
}

export class MementoStorage implements ThemeStorage {
    public constructor(
        private readonly memento: MementoLike,
        private readonly key = LIBRARY_STORAGE_KEY
    ) {}

    public async load(): Promise<unknown> {
        return structuredClone(
            this.memento.get<unknown>(this.key)
        );
    }

    public async save(
        snapshot: ThemeLibrarySnapshot,
        options?: SaveOptions
    ): Promise<void> {
        const prepared = prepareSnapshot(
            snapshot,
            options
        );

        await this.memento.update(
            this.key,
            prepared
        );
    }
}

export class MemoryStorage implements ThemeStorage {
    private value: unknown;

    public constructor(initial?: unknown) {
        this.value = structuredClone(initial);
    }

    public async load(): Promise<unknown> {
        return structuredClone(this.value);
    }

    public async save(
        snapshot: ThemeLibrarySnapshot,
        options?: SaveOptions
    ): Promise<void> {
        this.value = prepareSnapshot(
            snapshot,
            options
        );
    }
}

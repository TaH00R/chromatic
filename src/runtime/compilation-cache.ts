import { copyRuntimeCustomizations } from "../core/theme-copy";
import { copyPalette } from "../custom/clone";
import { isDeepStrictEqual } from "node:util";

import type {
    Palette,
    Variant
} from "../types";

import type {
    SavedTheme
} from "../custom/types";

import type {
    RuntimeCustomizations
} from "../core/theme-types";

import {
    compileVariant,
    createRuntimeCustomizations
} from "../core/theme-compiler";

interface CacheEntry {
    palette: Palette;
    customizations: RuntimeCustomizations;
}

export class CompilationCache {
    private readonly entries =
        new Map<string, CacheEntry>();

    public constructor(
        private readonly capacity = 64
    ) {
        if (
            !Number.isSafeInteger(capacity) ||
            capacity < 1
        ) {
            throw new Error(
                "Cache capacity must be a positive integer"
            );
        }
    }

    public get size(): number {
        return this.entries.size;
    }

    public get(
        theme: SavedTheme,
        variant: Variant
    ): RuntimeCustomizations {
        const key = JSON.stringify([
            theme.id,
            theme.revision,
            variant
        ]);

        const cached = this.entries.get(key);

        if (
            cached &&
            isDeepStrictEqual(
                cached.palette,
                theme.palette
            )
        ) {
            this.entries.delete(key);
            this.entries.set(key, cached);

            return copyRuntimeCustomizations(cached.customizations);
        }

        const compiled =
            compileVariant(theme.palette, variant);

        const customizations =
            createRuntimeCustomizations(
                compiled.theme
            );

        this.entries.delete(key);

        this.entries.set(key, {
            palette:
                copyPalette(theme.palette),
            customizations:
                copyRuntimeCustomizations(customizations)
        });

        while (
            this.entries.size > this.capacity
        ) {
            const oldest =
                this.entries.keys().next();

            if (oldest.done) {
                break;
            }

            this.entries.delete(oldest.value);
        }

        return customizations;
    }

    public clear(): void {
        this.entries.clear();
    }
}
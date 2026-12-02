import { test } from "node:test";
import assert from "node:assert/strict";

import {
    CompilationCache
} from "../src/runtime/compilation-cache";

import {
    ThemeLibrary
} from "../src/custom/library";

import {
    MemoryStorage
} from "../src/custom/storage";

import {
    buildPalette
} from "../src/core/palette-builder";

import {
    compileVariant,
    createRuntimeCustomizations
} from "../src/core/theme-compiler";

async function setup() {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const theme =
        await library.generate({
            name: "Cache Test",
            seed: "#A78BFA"
        });

    return {
        library,
        theme
    };
}

test("starts with an empty cache", () => {
    const cache =
        new CompilationCache();

    assert.equal(
        cache.size,
        0
    );
});

test("rejects invalid cache capacities", () => {
    for (
        const capacity of [
            0,
            -1,
            1.5,
            NaN,
            Infinity
        ]
    ) {
        assert.throws(() => {
            new CompilationCache(capacity);
        });
    }
});

test("compiles themes correctly", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache();

    const expected =
        createRuntimeCustomizations(
            compileVariant(
                theme.palette,
                "Dusk"
            ).theme
        );

    assert.deepEqual(
        cache.get(theme, "Dusk"),
        expected
    );
});

test("caches repeated theme requests", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache();

    const first =
        cache.get(theme, "Dusk");

    const second =
        cache.get(theme, "Dusk");

    assert.deepEqual(
        first,
        second
    );

    assert.equal(
        cache.size,
        1
    );
});

test("separates theme variants", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache();

    const mist =
        cache.get(theme, "Mist");

    const deep =
        cache.get(theme, "Deep");

    assert.notDeepEqual(
        mist,
        deep
    );

    assert.equal(
        cache.size,
        2
    );
});

test("separates different saved themes", async () => {
    const {
        library,
        theme
    } = await setup();

    const second =
        await library.generate({
            name: "Second",
            seed: "#79C9D5"
        });

    const cache =
        new CompilationCache();

    assert.notDeepEqual(
        cache.get(theme, "Dusk"),
        cache.get(second, "Dusk")
    );

    assert.equal(
        cache.size,
        2
    );
});

test("handles new theme revisions", async () => {
    const {
        library,
        theme
    } = await setup();

    const cache =
        new CompilationCache();

    cache.get(theme, "Dusk");

    const updated =
        await library.update(
            theme.id,
            {
                palette: buildPalette({
                    name: "Updated",
                    seed: "#EBA987"
                })
            }
        );

    const expected =
        createRuntimeCustomizations(
            compileVariant(
                updated.palette,
                "Dusk"
            ).theme
        );

    assert.deepEqual(
        cache.get(updated, "Dusk"),
        expected
    );

    assert.equal(
        cache.size,
        2
    );
});

test("does not reuse stale palettes with matching revisions", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache();

    const first =
        cache.get(theme, "Dusk");

    const modified =
        structuredClone(theme);

    modified.palette =
        buildPalette({
            id: theme.id,
            name: theme.palette.name,
            seed: "#79C9D5"
        });

    const second =
        cache.get(modified, "Dusk");

    assert.notDeepEqual(
        first,
        second
    );

    assert.equal(
        cache.size,
        1
    );
});

test("enforces cache capacity", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache(2);

    cache.get(theme, "Mist");
    cache.get(theme, "Dusk");
    cache.get(theme, "Deep");

    assert.equal(
        cache.size,
        2
    );
});

test("isolates cached output from external mutation", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache();

    const result =
        cache.get(theme, "Dusk");

    const original =
        structuredClone(result);

    const scope =
        "[CHROMATIC Custom]";

    result[
        "workbench.colorCustomizations"
    ][scope]["editor.background"] =
        "#000000";

    assert.deepEqual(
        cache.get(theme, "Dusk"),
        original
    );
});

test("supports cache clearing", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache();

    cache.get(theme, "Dusk");
    cache.clear();

    assert.equal(
        cache.size,
        0
    );
});

test("supports capacity of one", async () => {
    const { theme } =
        await setup();

    const cache =
        new CompilationCache(1);

    cache.get(theme, "Mist");
    cache.get(theme, "Dusk");
    cache.get(theme, "Deep");

    assert.equal(
        cache.size,
        1
    );

    assert.deepEqual(
        cache.get(theme, "Mist"),
        createRuntimeCustomizations(
            compileVariant(
                theme.palette,
                "Mist"
            ).theme
        )
    );
});
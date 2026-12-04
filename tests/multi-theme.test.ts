import { test } from "node:test";
import assert from "node:assert/strict";

import {
    ThemeLibrary,
    ThemeConflictError
} from "../src/custom/library";

import { MemoryStorage } from "../src/custom/storage";
import { buildPalette } from "../src/core/palette-builder";
import { encodeTheme, decodeTheme } from "../src/custom/transfer";

function createLibrary() {
    return new ThemeLibrary(new MemoryStorage());
}

function createPalette(name = "Custom Theme") {
    return buildPalette({
        name,
        seed: "#A78BFA",
        languages: ["go", "rust"]
    });
}

test("stores multiple independent custom themes", async () => {
    const library = createLibrary();

    const themes = await Promise.all(
        Array.from({ length: 10 }, (_, index) =>
            library.create({
                palette: createPalette(`Theme ${index}`)
            })
        )
    );

    assert.equal(await library.count(), 10);
    assert.equal(new Set(themes.map(t => t.id)).size, 10);
});

test("allows independent themes with identical names", async () => {
    const library = createLibrary();

    const first = await library.create({
        palette: createPalette("Shared Name")
    });

    const second = await library.create({
        palette: createPalette("Shared Name")
    });

    assert.notEqual(first.id, second.id);
    assert.equal(await library.count(), 2);
});

test("editing one theme does not modify another", async () => {
    const library = createLibrary();

    const first = await library.create({
        palette: createPalette("First")
    });

    const second = await library.create({
        palette: createPalette("Second")
    });

    await library.update(first.id, {
        name: "Modified",
        preferredVariant: "Deep"
    });

    assert.deepEqual(await library.get(second.id), second);
});

test("returned themes do not expose mutable library state", async () => {
    const library = createLibrary();

    const saved = await library.create({
        palette: createPalette()
    });

    saved.palette.name = "External Modification";

    const restored = await library.get(saved.id);

    assert.equal(restored?.palette.name, "Custom Theme");
});

test("duplicates remain independent from their source", async () => {
    const library = createLibrary();

    const original = await library.create({
        palette: createPalette("Original")
    });

    const duplicate = await library.duplicate(
        original.id,
        "Duplicate"
    );

    await library.update(duplicate.id, {
        name: "Modified Duplicate",
        preferredVariant: "Deep"
    });

    assert.notEqual(original.id, duplicate.id);
    assert.deepEqual(await library.get(original.id), original);
});

test("deleting a theme does not remove other themes", async () => {
    const library = createLibrary();

    const first = await library.create({
        palette: createPalette("First")
    });

    const second = await library.create({
        palette: createPalette("Second")
    });

    await library.remove(first.id);

    assert.equal(await library.get(first.id), undefined);
    assert.deepEqual(await library.get(second.id), second);
    assert.equal(await library.count(), 1);
});

test("favorite status is independent across themes", async () => {
    const library = createLibrary();

    const first = await library.create({
        palette: createPalette("First")
    });

    const second = await library.create({
        palette: createPalette("Second")
    });

    await library.update(first.id, {
        favorite: true
    });

    assert.equal((await library.get(first.id))?.favorite, true);
    assert.equal((await library.get(second.id))?.favorite, false);
});

test("themes preserve independent variant preferences", async () => {
    const library = createLibrary();

    for (const variant of ["Mist", "Dusk", "Deep"] as const) {
        const saved = await library.create({
            palette: createPalette(variant),
            preferredVariant: variant
        });

        const loaded = await library.get(saved.id);

        assert.equal(loaded?.preferredVariant, variant);
    }
});

test("multiple themes survive library recreation", async () => {
    const storage = new MemoryStorage();
    const library = new ThemeLibrary(storage);

    const themes = await Promise.all(
        Array.from({ length: 20 }, (_, index) =>
            library.create({
                palette: createPalette(`Theme ${index}`)
            })
        )
    );

    const recreated = new ThemeLibrary(storage);

    assert.equal(await recreated.count(), 20);

    for (const theme of themes) {
        assert.deepEqual(await recreated.get(theme.id), theme);
    }
});

test("concurrent creation preserves all theme identities", async () => {
    const library = createLibrary();

    const themes = await Promise.all(
        Array.from({ length: 100 }, (_, index) =>
            library.create({
                palette: createPalette(`Concurrent ${index}`)
            })
        )
    );

    assert.equal(await library.count(), 100);
    assert.equal(new Set(themes.map(t => t.id)).size, 100);
});

test("concurrent edits to independent themes succeed", async () => {
    const library = createLibrary();

    const themes = await Promise.all(
        Array.from({ length: 20 }, (_, index) =>
            library.create({
                palette: createPalette(`Theme ${index}`)
            })
        )
    );

    await Promise.all(
        themes.map(theme =>
            library.update(theme.id, {
                preferredVariant: "Deep",
                expectedRevision: theme.revision
            })
        )
    );

    for (const theme of themes) {
        const updated = await library.get(theme.id);

        assert.equal(updated?.preferredVariant, "Deep");
        assert.equal(updated?.revision, theme.revision + 1);
    }
});

test("concurrent edits reject stale revisions", async () => {
    const library = createLibrary();

    const saved = await library.create({
        palette: createPalette()
    });

    const results = await Promise.allSettled([
        library.update(saved.id, {
            name: "First Edit",
            expectedRevision: saved.revision
        }),
        library.update(saved.id, {
            name: "Second Edit",
            expectedRevision: saved.revision
        })
    ]);

    assert.equal(
        results.filter(r => r.status === "fulfilled").length,
        1
    );

    const rejected = results.find(
        r => r.status === "rejected"
    );

    assert.ok(rejected?.status === "rejected");
    assert.ok(rejected.reason instanceof ThemeConflictError);
});

test("importing a theme does not replace its existing source", async () => {
    const library = createLibrary();

    const original = await library.create({
        palette: createPalette("Original")
    });

    const imported = await library.create(
        decodeTheme(encodeTheme(original))
    );

    assert.notEqual(original.id, imported.id);
    assert.equal(await library.count(), 2);
    assert.deepEqual(await library.get(original.id), original);
});

test("failed edits do not corrupt other themes", async () => {
    const library = createLibrary();

    const first = await library.create({
        palette: createPalette("First")
    });

    const second = await library.create({
        palette: createPalette("Second")
    });

    await assert.rejects(
        library.update(first.id, {
            expectedRevision: 999,
            name: "Invalid Update"
        }),
        ThemeConflictError
    );

    assert.deepEqual(await library.get(first.id), first);
    assert.deepEqual(await library.get(second.id), second);
});

test("library supports five hundred independent themes", async () => {
    const library = createLibrary();
    const palette = createPalette();

    const themes = await Promise.all(
        Array.from({ length: 500 }, (_, index) =>
            library.create({
                palette: {
                    ...structuredClone(palette),
                    name: `Stress Theme ${index}`
                }
            })
        )
    );

    assert.equal(await library.count(), 500);
    assert.equal(new Set(themes.map(t => t.id)).size, 500);

    const first = await library.get(themes[0].id);
    const last = await library.get(themes[499].id);

    assert.equal(first?.palette.name, "Stress Theme 0");
    assert.equal(last?.palette.name, "Stress Theme 499");
});
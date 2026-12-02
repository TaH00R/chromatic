
import { test } from "node:test";
import assert from "node:assert/strict";

import { setTimeout as sleep } from "node:timers/promises";

import {
    ThemeLibrary,
    ThemeConflictError
} from "../src/custom/library";

import {
    MemoryStorage
} from "../src/custom/storage";

import type {
    SaveOptions
} from "../src/custom/storage";

import { buildPalette } from "../src/core/palette-builder";

import type {
    ThemeLibrarySnapshot
} from "../src/custom/types";

function createLibrary() {
    return new ThemeLibrary(
        new MemoryStorage()
    );
}

function createPalette(name = "Lavender Night") {
    return buildPalette({
        name,
        seed: "#A78BFA",
        languages: ["go", "rust"]
    });
}

class CountingStorage extends MemoryStorage {
    public reads = 0;
    public writes = 0;

    public override async load():
        Promise<unknown> {
        this.reads++;

        return super.load();
    }

    public override async save(
        snapshot: ThemeLibrarySnapshot,
        options?: SaveOptions
    ): Promise<void> {
        this.writes++;

        await super.save(snapshot, options);
    }
}

class FailingStorage extends CountingStorage {
    public failNextWrite = false;

    public override async save(
        snapshot: ThemeLibrarySnapshot,
        options?: SaveOptions
    ): Promise<void> {
        if (this.failNextWrite) {
            this.failNextWrite = false;

            throw new Error(
                "Simulated storage failure"
            );
        }

        await super.save(snapshot, options);
    }
}

class DelayedStorage extends MemoryStorage {
    public override async save(
        snapshot: ThemeLibrarySnapshot,
        options?: SaveOptions
    ): Promise<void> {
        await sleep(1);

        await super.save(snapshot, options);
    }
}

test("new libraries are empty", async () => {
    const library = createLibrary();

    assert.equal(await library.count(), 0);
    assert.deepEqual(await library.list(), []);
});

test("creates a saved theme", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    assert.equal(
        theme.palette.name,
        "Lavender Night"
    );

    assert.equal(theme.revision, 1);
    assert.equal(theme.favorite, false);
    assert.equal(theme.preferredVariant, "Dusk");
    assert.equal(await library.count(), 1);
});

test("assigns a stable UUID identifier", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    assert.match(
        theme.id,
        /^custom-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
    );

    assert.equal(theme.palette.id, theme.id);
});

test("supports duplicate theme names", async () => {
    const library = createLibrary();

    const first = await library.create({
        palette: createPalette()
    });

    const second = await library.create({
        palette: createPalette()
    });

    assert.notEqual(first.id, second.id);
    assert.equal(await library.count(), 2);
});

test("generates and saves procedural themes", async () => {
    const library = createLibrary();

    const theme = await library.generate({
        name: "Generated",
        seed: "#79C9D5",
        harmony: "triadic",
        darkness: 0.7,
        saturation: 0.5
    });

    assert.equal(
        theme.generation?.seed,
        "#79C9D5"
    );

    assert.equal(
        theme.generation?.harmony,
        "triadic"
    );
});

test("retrieves themes by ID", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    assert.deepEqual(
        await library.get(theme.id),
        theme
    );
});

test("missing theme IDs return undefined", async () => {
    const library = createLibrary();

    assert.equal(
        await library.get("missing"),
        undefined
    );
});

test("renaming preserves identity", async () => {
    const library = createLibrary();

    const original = await library.create({
        palette: createPalette()
    });

    const renamed = await library.rename(
        original.id,
        "Lavender Rain"
    );

    assert.equal(renamed.id, original.id);

    assert.equal(
        renamed.palette.name,
        "Lavender Rain"
    );

    assert.equal(
        renamed.createdAt,
        original.createdAt
    );

    assert.equal(renamed.revision, 2);
});

test("updates saved palette colours", async () => {
    const library = createLibrary();

    const original = await library.create({
        palette: createPalette()
    });

    const replacement = buildPalette({
        name: "Replacement",
        seed: "#EBA987"
    });

    const updated = await library.update(
        original.id,
        {
            palette: replacement
        }
    );

    assert.equal(updated.id, original.id);

    assert.equal(
        updated.palette.background,
        replacement.background
    );

    assert.equal(updated.revision, 2);
});

test("updates preferred variants", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    const updated = await library.update(
        theme.id,
        {
            preferredVariant: "Deep"
        }
    );

    assert.equal(
        updated.preferredVariant,
        "Deep"
    );
});

test("marks themes as favorites", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    const updated = await library.setFavorite(
        theme.id,
        true
    );

    assert.equal(updated.favorite, true);
});

test("removes favorite status", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette(),
        favorite: true
    });

    const updated = await library.setFavorite(
        theme.id,
        false
    );

    assert.equal(updated.favorite, false);
});

test("duplicates themes independently", async () => {
    const library = createLibrary();

    const original = await library.create({
        palette: createPalette(),
        favorite: true,
        preferredVariant: "Deep"
    });

    const duplicate = await library.duplicate(
        original.id
    );

    assert.notEqual(duplicate.id, original.id);

    assert.deepEqual(
        duplicate.palette.syntax,
        original.palette.syntax
    );

    assert.equal(
        duplicate.preferredVariant,
        "Deep"
    );

    assert.equal(duplicate.favorite, false);
    assert.equal(duplicate.revision, 1);

    assert.deepEqual(
        duplicate.palette.languages,
        []
    );

    assert.equal(await library.count(), 2);
});

test("duplicates themes with custom names", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    const duplicate = await library.duplicate(
        theme.id,
        "Custom Copy"
    );

    assert.equal(
        duplicate.palette.name,
        "Custom Copy"
    );
});

test("deletes existing themes", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    assert.equal(
        await library.remove(theme.id),
        true
    );

    assert.equal(await library.count(), 0);
});

test("deleting missing themes is harmless", async () => {
    const library = createLibrary();

    assert.equal(
        await library.remove("missing"),
        false
    );
});

test("rejects updates to missing themes", async () => {
    const library = createLibrary();

    await assert.rejects(
        library.rename("missing", "New Name")
    );
});

test("rejects invalid theme updates", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    await assert.rejects(
        library.rename(theme.id, " ")
    );

    assert.deepEqual(
        await library.get(theme.id),
        theme
    );
});

test("searches theme names case insensitively", async () => {
    const library = createLibrary();

    await library.create({
        palette: createPalette("Lavender Night")
    });

    await library.create({
        palette: createPalette("Forest")
    });

    const results = await library.list({
        search: "LAVENDER"
    });

    assert.equal(results.length, 1);

    assert.equal(
        results[0].palette.name,
        "Lavender Night"
    );
});

test("filters themes by language", async () => {
    const library = createLibrary();

    await library.create({
        palette: createPalette()
    });

    await library.generate({
        name: "Python Theme",
        seed: "#A8C99C",
        languages: ["python"]
    });

    const results = await library.list({
        language: "python"
    });

    assert.equal(results.length, 1);

    assert.equal(
        results[0].palette.name,
        "Python Theme"
    );
});

test("filters favorite themes", async () => {
    const library = createLibrary();

    await library.create({
        palette: createPalette("Favorite"),
        favorite: true
    });

    await library.create({
        palette: createPalette("Normal")
    });

    const results = await library.list({
        favoritesOnly: true
    });

    assert.equal(results.length, 1);
    assert.equal(results[0].favorite, true);
});

test("sorts themes by name", async () => {
    const library = createLibrary();

    for (const name of ["Zulu", "Alpha", "Beta"]) {
        await library.create({
            palette: createPalette(name)
        });
    }

    const themes = await library.list({
        sortBy: "name"
    });

    assert.deepEqual(
        themes.map(theme => theme.palette.name),
        ["Alpha", "Beta", "Zulu"]
    );
});

test("supports descending sorting", async () => {
    const library = createLibrary();

    for (const name of ["Alpha", "Beta", "Zulu"]) {
        await library.create({
            palette: createPalette(name)
        });
    }

    const themes = await library.list({
        sortBy: "name",
        descending: true
    });

    assert.deepEqual(
        themes.map(theme => theme.palette.name),
        ["Zulu", "Beta", "Alpha"]
    );
});

test("returns independent theme objects", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    theme.palette.name = "External Modification";

    const stored = await library.get(theme.id);

    assert.equal(
        stored?.palette.name,
        "Lavender Night"
    );
});

test("persists themes across library recreation", async () => {
    const storage = new MemoryStorage();

    const first = new ThemeLibrary(storage);

    const theme = await first.create({
        palette: createPalette()
    });

    const second = new ThemeLibrary(storage);

    assert.deepEqual(
        await second.get(theme.id),
        theme
    );
});

test("serializes concurrent theme creation", async () => {
    const library = new ThemeLibrary(
        new DelayedStorage()
    );

    const themes = await Promise.all(
        Array.from(
            { length: 100 },
            (_, index) => library.create({
                palette: createPalette(
                    `Theme ${index}`
                )
            })
        )
    );

    assert.equal(await library.count(), 100);

    assert.equal(
        new Set(
            themes.map(theme => theme.id)
        ).size,
        100
    );
});

test("serializes concurrent theme updates", async () => {
    const library = new ThemeLibrary(
        new DelayedStorage()
    );

    const theme = await library.create({
        palette: createPalette()
    });

    await Promise.all(
        Array.from(
            { length: 50 },
            (_, index) => library.rename(
                theme.id,
                `Revision ${index}`
            )
        )
    );

    const updated = await library.get(theme.id);

    assert.equal(updated?.revision, 51);

    assert.equal(
        updated?.palette.name,
        "Revision 49"
    );
});

test("preserves independent concurrent updates", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    await Promise.all([
        library.rename(theme.id, "Renamed"),
        library.setFavorite(theme.id, true),
        library.update(theme.id, {
            preferredVariant: "Deep"
        })
    ]);

    const updated = await library.get(theme.id);

    assert.equal(updated?.palette.name, "Renamed");
    assert.equal(updated?.favorite, true);
    assert.equal(updated?.preferredVariant, "Deep");
    assert.equal(updated?.revision, 4);
});

test("recovers after failed storage writes", async () => {
    const storage = new FailingStorage();

    const library = new ThemeLibrary(storage);

    storage.failNextWrite = true;

    await assert.rejects(
        library.create({
            palette: createPalette()
        })
    );

    assert.equal(await library.count(), 0);

    await library.create({
        palette: createPalette()
    });

    assert.equal(await library.count(), 1);
});

test("does not overwrite corrupted storage", async () => {
    const corrupted = {
        version: 1,
        themes: null
    };

    const storage = new MemoryStorage(corrupted);

    const library = new ThemeLibrary(storage);

    await assert.rejects(
        library.create({
            palette: createPalette()
        })
    );

    assert.deepEqual(
        await storage.load(),
        corrupted
    );
});

test("can remove generation preferences", async () => {
    const library = createLibrary();

    const theme = await library.generate({
        name: "Generated",
        seed: "#A78BFA"
    });

    const updated = await library.update(
        theme.id,
        {
            generation: null
        }
    );

    assert.equal(
        updated.generation,
        undefined
    );
});

test("initializes lazily", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    assert.equal(storage.reads, 0);
    assert.equal(library.isInitialized, false);

    await library.count();

    assert.equal(storage.reads, 1);
    assert.equal(library.isInitialized, true);
});

test("explicit initialization is idempotent", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    await library.initialize();
    await library.initialize();
    await library.initialize();

    assert.equal(storage.reads, 1);
});

test("retrieval does not reload storage", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    const theme = await library.create({
        palette: createPalette()
    });

    for (let i = 0; i < 100; i++) {
        await library.get(theme.id);
    }

    assert.equal(storage.reads, 1);
});

test("cached reads do not write storage", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    const theme = await library.create({
        palette: createPalette()
    });

    await library.get(theme.id);
    await library.list();
    await library.count();
    await library.snapshot();
    await library.has(theme.id);

    assert.equal(storage.writes, 1);
});

test("concurrent initialization loads once", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    await Promise.all(
        Array.from(
            { length: 100 },
            () => library.initialize()
        )
    );

    assert.equal(storage.reads, 1);
});

test("supports indexed existence checks", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    assert.equal(
        await library.has(theme.id),
        true
    );

    assert.equal(
        await library.has("missing"),
        false
    );
});

test("index is updated after successful writes", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    const theme = await library.create({
        palette: createPalette()
    });

    await library.rename(theme.id, "Updated");

    assert.equal(
        (await library.get(theme.id))?.palette.name,
        "Updated"
    );

    assert.equal(storage.reads, 1);
    assert.equal(storage.writes, 2);
});

test("failed updates preserve the previous index", async () => {
    const storage = new FailingStorage();
    const library = new ThemeLibrary(storage);

    const original = await library.create({
        palette: createPalette()
    });

    storage.failNextWrite = true;

    await assert.rejects(
        library.rename(original.id, "Failed")
    );

    assert.deepEqual(
        await library.get(original.id),
        original
    );

    assert.deepEqual(
        await storage.load(),
        {
            version: 1,
            themes: [original]
        }
    );
});

test("failed deletions preserve existing themes", async () => {
    const storage = new FailingStorage();
    const library = new ThemeLibrary(storage);

    const theme = await library.create({
        palette: createPalette()
    });

    storage.failNextWrite = true;

    await assert.rejects(
        library.remove(theme.id)
    );

    assert.equal(
        await library.has(theme.id),
        true
    );
});

test("failed duplication does not add a theme", async () => {
    const storage = new FailingStorage();
    const library = new ThemeLibrary(storage);

    const theme = await library.create({
        palette: createPalette()
    });

    storage.failNextWrite = true;

    await assert.rejects(
        library.duplicate(theme.id)
    );

    assert.equal(await library.count(), 1);
});

test("reload discovers externally added themes", async () => {
    const storage = new MemoryStorage();

    const first = new ThemeLibrary(storage);
    const second = new ThemeLibrary(storage);

    await first.initialize();

    const theme = await second.create({
        palette: createPalette()
    });

    assert.equal(await first.count(), 0);

    await first.reload();

    assert.deepEqual(
        await first.get(theme.id),
        theme
    );
});

test("reload discovers externally modified themes", async () => {
    const storage = new MemoryStorage();

    const first = new ThemeLibrary(storage);

    const theme = await first.create({
        palette: createPalette()
    });

    const second = new ThemeLibrary(storage);

    await second.rename(
        theme.id,
        "External Update"
    );

    await first.reload();

    assert.equal(
        (await first.get(theme.id))?.palette.name,
        "External Update"
    );
});

test("invalidation forces a new storage load", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    const theme = await library.create({
        palette: createPalette()
    });

    await library.invalidate();

    assert.equal(library.isInitialized, false);

    assert.deepEqual(
        await library.get(theme.id),
        theme
    );

    assert.equal(storage.reads, 2);
});

test("reload does not silently accept corrupted data", async () => {
    const storage = new MemoryStorage();

    const library = new ThemeLibrary(storage);

    await library.initialize();

    const replacement = new MemoryStorage({
        version: 2,
        themes: []
    });

    const originalLoad = storage.load.bind(storage);

    storage.load = () => replacement.load();

    await assert.rejects(library.reload());

    assert.equal(library.isInitialized, false);

    await assert.rejects(library.count());

    storage.load = originalLoad;

    assert.equal(await library.count(), 0);
});

test("accepts matching expected revisions", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    const updated = await library.update(
        theme.id,
        {
            name: "Updated",
            expectedRevision: 1
        }
    );

    assert.equal(updated.revision, 2);
});

test("rejects stale expected revisions", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    await library.rename(theme.id, "Updated");

    await assert.rejects(
        library.update(theme.id, {
            name: "Stale Edit",
            expectedRevision: 1
        }),
        ThemeConflictError
    );

    const current = await library.get(theme.id);

    assert.equal(current?.palette.name, "Updated");
    assert.equal(current?.revision, 2);
});

test("only one competing revision update succeeds", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    const results = await Promise.allSettled([
        library.update(theme.id, {
            name: "First",
            expectedRevision: 1
        }),
        library.update(theme.id, {
            name: "Second",
            expectedRevision: 1
        })
    ]);

    assert.equal(
        results.filter(
            result => result.status === "fulfilled"
        ).length,
        1
    );

    assert.equal(
        results.filter(
            result => result.status === "rejected"
        ).length,
        1
    );

    assert.equal(
        (await library.get(theme.id))?.revision,
        2
    );
});

test("snapshot returns independent objects", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    const snapshot = await library.snapshot();

    snapshot.themes[0].palette.name = "Modified";
    snapshot.themes.length = 0;

    assert.equal(await library.count(), 1);

    assert.equal(
        (await library.get(theme.id))?.palette.name,
        "Lavender Night"
    );
});

test("list returns independent objects", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    const themes = await library.list();

    themes[0].palette.name = "Modified";

    assert.equal(
        (await library.get(theme.id))?.palette.name,
        "Lavender Night"
    );
});

test("generation preferences are normalized", async () => {
    const library = createLibrary();

    const theme = await library.generate({
        name: "Normalized",
        seed: "#A78BFA",
        darkness: 2,
        saturation: -1
    });

    assert.equal(theme.generation?.darkness, 1);
    assert.equal(theme.generation?.saturation, 0);
    assert.equal(
        theme.generation?.harmony,
        "analogous"
    );
});

test("invalid updates do not write storage", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    const theme = await library.create({
        palette: createPalette()
    });

    await assert.rejects(
        library.rename(theme.id, "")
    );

    assert.equal(storage.writes, 1);
});

test("missing deletions do not write storage", async () => {
    const storage = new CountingStorage();
    const library = new ThemeLibrary(storage);

    await library.remove("missing");

    assert.equal(storage.writes, 0);
});

test("reloading preserves persisted revisions", async () => {
    const library = createLibrary();

    const theme = await library.create({
        palette: createPalette()
    });

    await library.rename(theme.id, "Updated");

    await library.reload();

    assert.equal(
        (await library.get(theme.id))?.revision,
        2
    );
});

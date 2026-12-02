
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    MemoryStorage,
    MementoStorage,
    LIBRARY_STORAGE_KEY
} from "../src/custom/storage";

import type {
    MementoLike
} from "../src/custom/storage";

import {
    createEmptySnapshot
} from "../src/custom/schema";

import { buildPalette } from "../src/core/palette-builder";

import type {
    ThemeLibrarySnapshot
} from "../src/custom/types";

class FakeMemento implements MementoLike {
    private readonly values =
        new Map<string, unknown>();

    public writes = 0;
    public reads = 0;

    public get<T>(
        key: string
    ): T | undefined {
        this.reads++;

        return this.values.get(key) as T | undefined;
    }

    public async update(
        key: string,
        value: unknown
    ): Promise<void> {
        this.writes++;

        this.values.set(
            key,
            structuredClone(value)
        );
    }
}

function createSnapshot(): ThemeLibrarySnapshot {
    const palette = buildPalette({
        name: "Storage Test",
        seed: "#A78BFA"
    });

    const now = new Date().toISOString();

    return {
        version: 1,
        themes: [
            {
                id: palette.id,
                palette,
                preferredVariant: "Dusk",
                favorite: false,
                createdAt: now,
                updatedAt: now,
                revision: 1
            }
        ]
    };
}

test("memory storage starts empty", async () => {
    const storage = new MemoryStorage();

    assert.equal(await storage.load(), undefined);
});

test("memory storage persists snapshots", async () => {
    const storage = new MemoryStorage();
    const snapshot = createEmptySnapshot();

    await storage.save(snapshot);

    assert.deepEqual(
        await storage.load(),
        snapshot
    );
});

test("memory storage isolates saved objects", async () => {
    const storage = new MemoryStorage();
    const snapshot = createSnapshot();

    await storage.save(snapshot);

    snapshot.themes[0].palette.name = "Modified";

    const loaded =
        await storage.load() as ThemeLibrarySnapshot;

    assert.equal(
        loaded.themes[0].palette.name,
        "Storage Test"
    );
});

test("memory storage isolates loaded objects", async () => {
    const storage = new MemoryStorage(
        createSnapshot()
    );

    const loaded =
        await storage.load() as ThemeLibrarySnapshot;

    loaded.themes[0].palette.name = "Modified";

    const second =
        await storage.load() as ThemeLibrarySnapshot;

    assert.equal(
        second.themes[0].palette.name,
        "Storage Test"
    );
});

test("memento storage uses the correct key", async () => {
    const memento = new FakeMemento();
    const storage = new MementoStorage(memento);

    const snapshot = createEmptySnapshot();

    await storage.save(snapshot);

    assert.deepEqual(
        memento.get(LIBRARY_STORAGE_KEY),
        snapshot
    );

    assert.equal(memento.writes, 1);
});

test("memento storage supports custom keys", async () => {
    const memento = new FakeMemento();

    const storage = new MementoStorage(
        memento,
        "custom-key"
    );

    await storage.save(createEmptySnapshot());

    assert.ok(memento.get("custom-key"));

    assert.equal(
        memento.get(LIBRARY_STORAGE_KEY),
        undefined
    );
});

test("memento storage survives adapter recreation", async () => {
    const memento = new FakeMemento();
    const first = new MementoStorage(memento);

    const snapshot = createSnapshot();

    await first.save(snapshot);

    const second = new MementoStorage(memento);

    assert.deepEqual(
        await second.load(),
        snapshot
    );
});

test("invalid snapshots are not persisted", async () => {
    const memento = new FakeMemento();
    const storage = new MementoStorage(memento);

    await assert.rejects(
        storage.save({
            version: 2 as 1,
            themes: []
        })
    );

    assert.equal(memento.writes, 0);
});

test("normal writes reject invalid palette data", async () => {
    const storage = new MemoryStorage();
    const snapshot = createSnapshot();

    snapshot.themes[0].palette.foreground =
        snapshot.themes[0].palette.background;

    await assert.rejects(
        storage.save(snapshot)
    );

    assert.equal(await storage.load(), undefined);
});

test("trusted writes persist valid snapshots", async () => {
    const storage = new MemoryStorage();
    const snapshot = createSnapshot();

    await storage.save(snapshot, {
        trusted: true
    });

    assert.deepEqual(
        await storage.load(),
        snapshot
    );
});

test("trusted writes isolate input objects", async () => {
    const storage = new MemoryStorage();
    const snapshot = createSnapshot();

    await storage.save(snapshot, {
        trusted: true
    });

    snapshot.themes[0].palette.name = "Modified";

    const loaded =
        await storage.load() as ThemeLibrarySnapshot;

    assert.equal(
        loaded.themes[0].palette.name,
        "Storage Test"
    );
});

test("trusted writes reject unsupported versions", async () => {
    const storage = new MemoryStorage();

    await assert.rejects(
        storage.save(
            {
                version: 2 as 1,
                themes: []
            },
            {
                trusted: true
            }
        )
    );
});

test("memento supports trusted writes", async () => {
    const memento = new FakeMemento();
    const storage = new MementoStorage(memento);

    const snapshot = createSnapshot();

    await storage.save(snapshot, {
        trusted: true
    });

    assert.deepEqual(
        await storage.load(),
        snapshot
    );

    assert.equal(memento.writes, 1);
});

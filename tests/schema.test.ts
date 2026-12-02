
import { test } from "node:test";
import assert from "node:assert/strict";

import { buildPalette } from "../src/core/palette-builder";

import {
    createEmptySnapshot,
    decodeSnapshot,
    assertSavedTheme,
    isVariant,
    isGenerationPreferences
} from "../src/custom/schema";

import type {
    SavedTheme
} from "../src/custom/types";

import type { Variant } from "../src/types";

function createTheme(): SavedTheme {
    const palette = buildPalette({
        name: "Schema Test",
        seed: "#A78BFA"
    });

    const now = new Date().toISOString();

    return {
        id: palette.id,
        palette,
        generation: {
            seed: "#A78BFA",
            harmony: "analogous"
        },
        preferredVariant: "Dusk",
        favorite: false,
        createdAt: now,
        updatedAt: now,
        revision: 1
    };
}

test("creates an empty versioned snapshot", () => {
    assert.deepEqual(
        createEmptySnapshot(),
        {
            version: 1,
            themes: []
        }
    );
});

test("missing storage initializes an empty library", () => {
    assert.deepEqual(
        decodeSnapshot(undefined),
        createEmptySnapshot()
    );
});

test("rejects invalid library objects", () => {
    for (const value of [null, [], 42, "invalid"]) {
        assert.throws(
            () => decodeSnapshot(value)
        );
    }
});

test("rejects unsupported schema versions", () => {
    assert.throws(() => {
        decodeSnapshot({
            version: 2,
            themes: []
        });
    });
});

test("rejects missing theme collections", () => {
    assert.throws(() => {
        decodeSnapshot({ version: 1 });
    });
});

test("accepts a valid saved theme", () => {
    assert.doesNotThrow(() => {
        assertSavedTheme(createTheme());
    });
});

test("rejects duplicate theme identifiers", () => {
    const theme = createTheme();

    assert.throws(() => {
        decodeSnapshot({
            version: 1,
            themes: [theme, theme]
        });
    });
});

test("rejects mismatched palette identifiers", () => {
    const theme = createTheme();

    theme.palette.id = "custom-other";

    assert.throws(
        () => assertSavedTheme(theme)
    );
});

test("rejects invalid timestamps", () => {
    const theme = createTheme();

    theme.createdAt = "invalid";

    assert.throws(
        () => assertSavedTheme(theme)
    );
});

test("rejects reversed timestamps", () => {
    const theme = createTheme();

    theme.createdAt = "2026-01-02T00:00:00.000Z";
    theme.updatedAt = "2026-01-01T00:00:00.000Z";

    assert.throws(
        () => assertSavedTheme(theme)
    );
});

test("rejects invalid revisions", () => {
    for (
        const revision of [
            0,
            -1,
            1.5,
            Infinity,
            NaN,
            Number.MAX_SAFE_INTEGER + 1
        ]
    ) {
        const theme = createTheme();

        theme.revision = revision;

        assert.throws(
            () => assertSavedTheme(theme)
        );
    }
});

test("recognizes supported variants", () => {
    assert.equal(isVariant("Mist"), true);
    assert.equal(isVariant("Dusk"), true);
    assert.equal(isVariant("Deep"), true);
    assert.equal(isVariant("Invalid"), false);
});

test("rejects invalid preferred variants", () => {
    const theme = createTheme();

    theme.preferredVariant = "Invalid" as Variant;

    assert.throws(
        () => assertSavedTheme(theme)
    );
});

test("rejects invalid favorite flags", () => {
    const theme = {
        ...createTheme(),
        favorite: "true"
    };

    assert.throws(
        () => assertSavedTheme(theme)
    );
});

test("validates generation preferences", () => {
    assert.equal(
        isGenerationPreferences({
            seed: "#A78BFA",
            harmony: "triadic",
            darkness: 0.5,
            saturation: 1
        }),
        true
    );
});

test("rejects invalid generation preferences", () => {
    for (const value of [
        null,
        {},
        { seed: "#invalid" },
        { seed: "#A78BFA", darkness: -1 },
        { seed: "#A78BFA", saturation: 2 },
        { seed: "#A78BFA", darkness: NaN },
        { seed: "#A78BFA", harmony: "invalid" }
    ]) {
        assert.equal(
            isGenerationPreferences(value),
            false
        );
    }
});

test("decoding creates independent theme copies", () => {
    const theme = createTheme();

    const decoded = decodeSnapshot({
        version: 1,
        themes: [theme]
    });

    decoded.themes[0].palette.name = "Modified";

    assert.equal(
        theme.palette.name,
        "Schema Test"
    );
});

test("snapshot survives JSON serialization", () => {
    const snapshot = {
        version: 1,
        themes: [createTheme()]
    };

    assert.deepEqual(
        decodeSnapshot(
            JSON.parse(JSON.stringify(snapshot))
        ),
        snapshot
    );
});

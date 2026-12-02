
import { test } from "node:test";
import assert from "node:assert/strict";

import { buildPalette } from "../src/core/palette-builder";

import {
    isHexColor,
    validateCustomPalette,
    assertValidPalette
} from "../src/custom/validator";

import { palettes } from "../src/palettes";

function createPalette() {
    return buildPalette({
        name: "Validator Test",
        seed: "#A78BFA"
    });
}

test("accepts valid hexadecimal colours", () => {
    for (
        const color of [
            "#123456",
            "#abcdef",
            "#ABCDEF",
            "#000000",
            "#ffffff"
        ]
    ) {
        assert.equal(isHexColor(color), true);
    }
});

test("rejects invalid hexadecimal colours", () => {
    for (
        const color of [
            "#abc",
            "#12345678",
            "#invalid",
            "red",
            "",
            null,
            undefined,
            123
        ]
    ) {
        assert.equal(isHexColor(color), false);
    }
});

test("accepts valid procedural palettes", () => {
    const result = validateCustomPalette(
        createPalette()
    );

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
});

test("rejects non-object palettes", () => {
    for (
        const value of [
            null,
            undefined,
            [],
            123,
            "palette"
        ]
    ) {
        assert.equal(
            validateCustomPalette(value).valid,
            false
        );
    }
});

test("rejects missing required fields", () => {
    const result = validateCustomPalette({});

    assert.equal(result.valid, false);
    assert.ok(result.errors.length > 1);
});

test("rejects invalid identifiers", () => {
    const palette = createPalette();

    palette.id = "../unsafe";

    assert.equal(
        validateCustomPalette(palette).valid,
        false
    );
});

test("rejects empty names", () => {
    const palette = createPalette();

    palette.name = " ";

    assert.equal(
        validateCustomPalette(palette).valid,
        false
    );
});

test("rejects invalid language assignments", () => {
    const palette = createPalette();

    palette.languages = [""];

    assert.equal(
        validateCustomPalette(palette).valid,
        false
    );
});

test("rejects missing syntax roles", () => {
    const palette = createPalette();

    const syntax = {
        ...palette.syntax
    } as Record<string, unknown>;

    delete syntax.keyword;

    const result = validateCustomPalette({
        ...palette,
        syntax
    });

    assert.equal(result.valid, false);

    assert.ok(
        result.errors.some(
            error => error.field === "syntax.keyword"
        )
    );
});

test("rejects invalid background colours", () => {
    const palette = createPalette();

    const result = validateCustomPalette({
        ...palette,
        background: "invalid"
    });

    assert.equal(result.valid, false);
});

test("rejects insufficient foreground contrast", () => {
    const palette = createPalette();

    palette.foreground = palette.background;

    assert.equal(
        validateCustomPalette(palette).valid,
        false
    );
});

test("rejects insufficient syntax contrast", () => {
    const palette = createPalette();

    palette.syntax.keyword = palette.background;

    const result = validateCustomPalette(palette);

    assert.equal(result.valid, false);

    assert.ok(
        result.errors.some(
            error => error.field === "syntax.keyword"
        )
    );
});

test("rejects insufficient accent contrast", () => {
    const palette = createPalette();

    palette.accent = palette.background;

    assert.equal(
        validateCustomPalette(palette).valid,
        false
    );
});

test("reports multiple structural errors", () => {
    const result = validateCustomPalette({
        id: "../invalid",
        name: "",
        languages: null,
        background: "red"
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.length >= 4);
});

test("assertion accepts valid palettes", () => {
    assert.doesNotThrow(() => {
        assertValidPalette(createPalette());
    });
});

test("assertion rejects invalid palettes", () => {
    assert.throws(() => {
        assertValidPalette({});
    });
});

test("validation does not mutate palettes", () => {
    const palette = createPalette();

    const original = structuredClone(palette);

    validateCustomPalette(palette);

    assert.deepEqual(palette, original);
});

for (const palette of palettes) {
    test(`validates bundled ${palette.name}`, () => {
        const result = validateCustomPalette(palette);

        assert.equal(
            result.valid,
            true,
            JSON.stringify(result.errors)
        );
    });
}

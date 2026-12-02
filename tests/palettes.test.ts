import { test } from "node:test";
import assert from "node:assert/strict";

import { palettes } from "../src/palettes";
import { generateVariants } from "../src/core/variants";

import {
    contrastRatio,
    requiredContrast
} from "../src/core/contrast";

const generated = palettes.flatMap(generateVariants);

const requiredTokens = [
    "keyword",
    "function",
    "type",
    "string",
    "number",
    "variable",
    "parameter",
    "property",
    "constant",
    "comment",
    "operator",
    "namespace"
];

test("registry contains eleven language families", () => {
    assert.equal(palettes.length, 11);
});

test("all palette IDs are unique", () => {
    assert.equal(
        new Set(palettes.map(item => item.id)).size,
        palettes.length
    );
});

test("all palette names are unique", () => {
    assert.equal(
        new Set(palettes.map(item => item.name)).size,
        palettes.length
    );
});

test("language mappings do not overlap", () => {
    const languages = palettes.flatMap(
        palette => palette.languages
    );

    assert.equal(
        new Set(languages).size,
        languages.length
    );
});

test("registry generates exactly 33 themes", () => {
    assert.equal(generated.length, 33);
});

test("all generated theme IDs are unique", () => {
    assert.equal(
        new Set(generated.map(item => item.id)).size,
        33
    );
});

for (const palette of palettes) {
    test(`${palette.name} contains every syntax role`, () => {
        assert.deepEqual(
            Object.keys(palette.syntax).sort(),
            [...requiredTokens].sort()
        );
    });
}

for (const palette of generated) {
    test(`${palette.name} contains valid colours`, () => {
        const colors = [
            palette.background,
            palette.foreground,
            palette.accent,
            ...Object.values(palette.syntax)
        ];

        for (const color of colors) {
            assert.match(color, /^#[0-9a-f]{6}$/i);
        }
    });

    test(`${palette.name} passes foreground contrast`, () => {
        assert.ok(
            contrastRatio(
                palette.foreground,
                palette.background
            ) >= requiredContrast("foreground")
        );
    });

    for (const [token, color] of Object.entries(palette.syntax)) {
        test(`${palette.name}: ${token} contrast`, () => {
            const ratio = contrastRatio(
                color,
                palette.background
            );

            assert.ok(
                ratio >= requiredContrast(token),
                `${token}: ${ratio.toFixed(2)}`
            );
        });
    }
}
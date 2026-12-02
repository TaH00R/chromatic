
import { test } from "node:test";
import assert from "node:assert/strict";

import { converter } from "culori";

import { buildPalette } from "../src/core/palette-builder";
import { generateVariants } from "../src/core/variants";

import {
    contrastRatio,
    requiredContrast
} from "../src/core/contrast";

import type {
    HexColor,
    Palette
} from "../src/types";

import type {
    Harmony
} from "../src/custom/types";

const toOklch = converter("oklch");

const seeds: HexColor[] = [
    "#FF0000",
    "#00FF00",
    "#0000FF",
    "#A78BFA",
    "#E6C677",
    "#79C9D5",
    "#000000",
    "#FFFFFF"
];

const harmonies: Harmony[] = [
    "monochromatic",
    "analogous",
    "complementary",
    "split-complementary",
    "triadic",
    "tetradic"
];

function verifyPalette(palette: Palette): void {
    const colors = [
        palette.background,
        palette.foreground,
        palette.accent,
        ...Object.values(palette.syntax)
    ];

    for (const color of colors) {
        assert.match(color, /^#[0-9a-f]{6}$/i);
    }

    assert.equal(
        Object.keys(palette.syntax).length,
        12
    );

    assert.ok(
        contrastRatio(
            palette.foreground,
            palette.background
        ) >= requiredContrast("foreground")
    );

    for (
        const [role, color]
        of Object.entries(palette.syntax)
    ) {
        const ratio = contrastRatio(
            color,
            palette.background
        );

        assert.ok(
            ratio >= requiredContrast(role),
            `${palette.name}: ${role} contrast ${ratio}`
        );
    }
}

test("generates a complete custom palette", () => {
    const palette = buildPalette({
        name: "Lavender Night",
        seed: "#A78BFA"
    });

    assert.equal(palette.name, "Lavender Night");
    assert.equal(palette.id, "custom-lavender-night");

    verifyPalette(palette);
});

test("uses deterministic generation", () => {
    const options = {
        name: "Deterministic",
        seed: "#79C9D5" as HexColor,
        harmony: "triadic" as Harmony
    };

    assert.deepEqual(
        buildPalette(options),
        buildPalette(options)
    );
});

test("preserves explicit palette IDs", () => {
    const palette = buildPalette({
        id: "custom-personal-theme",
        name: "Personal Theme",
        seed: "#A78BFA"
    });

    assert.equal(
        palette.id,
        "custom-personal-theme"
    );
});

test("rejects empty names", () => {
    assert.throws(() => {
        buildPalette({
            name: " ",
            seed: "#A78BFA"
        });
    });
});

test("rejects unsafe palette identifiers", () => {
    assert.throws(() => {
        buildPalette({
            id: "../unsafe",
            name: "Unsafe",
            seed: "#A78BFA"
        });
    });
});

test("rejects invalid seed colours", () => {
    assert.throws(() => {
        buildPalette({
            name: "Invalid",
            seed: "#invalid"
        });
    });
});

test("rejects non-finite generation preferences", () => {
    assert.throws(() => {
        buildPalette({
            name: "Invalid",
            seed: "#A78BFA",
            darkness: NaN
        });
    });

    assert.throws(() => {
        buildPalette({
            name: "Invalid",
            seed: "#A78BFA",
            saturation: Infinity
        });
    });
});

test("removes duplicate language assignments", () => {
    const palette = buildPalette({
        name: "Language Test",
        seed: "#A78BFA",
        languages: [
            "go",
            "rust",
            "go",
            " python ",
            ""
        ]
    });

    assert.deepEqual(
        palette.languages,
        ["go", "rust", "python"]
    );
});

test("higher darkness produces a darker background", () => {
    const light = buildPalette({
        name: "Light",
        seed: "#A78BFA",
        darkness: 0
    });

    const dark = buildPalette({
        name: "Dark",
        seed: "#A78BFA",
        darkness: 1
    });

    const lightColor = toOklch(light.background);
    const darkColor = toOklch(dark.background);

    assert.ok(lightColor && darkColor);
    assert.ok(lightColor.l > darkColor.l);
});

test("different seeds produce different palettes", () => {
    const first = buildPalette({
        name: "First",
        seed: "#FF0000"
    });

    const second = buildPalette({
        name: "Second",
        seed: "#0000FF"
    });

    assert.notEqual(
        first.syntax.keyword,
        second.syntax.keyword
    );
});

test("custom palettes support all three variants", () => {
    const palette = buildPalette({
        name: "Variant Test",
        seed: "#A78BFA"
    });

    const variants = generateVariants(palette);

    assert.equal(variants.length, 3);

    for (const variant of variants) {
        verifyPalette(variant);
    }
});

for (const seed of seeds) {
    for (const harmony of harmonies) {
        for (const darkness of [0, 0.5, 1]) {
            for (const saturation of [0, 0.5, 1]) {
                test(
                    `${seed} ${harmony} D:${darkness} S:${saturation}`,
                    () => {
                        const palette = buildPalette({
                            name: "Generated Test",
                            seed,
                            harmony,
                            darkness,
                            saturation
                        });

                        verifyPalette(palette);

                        const variants =
                            generateVariants(palette);

                        assert.equal(variants.length, 3);

                        for (const variant of variants) {
                            verifyPalette(variant);
                        }
                    }
                );
            }
        }
    }
}

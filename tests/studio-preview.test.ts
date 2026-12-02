
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    createStudioPreview
} from "../src/studio/preview";

import {
    buildPalette
} from "../src/core/palette-builder";

import {
    generateVariants
} from "../src/core/variants";

import type {
    PaletteOptions,
    Harmony
} from "../src/custom/types";

import type {
    HexColor,
    Variant
} from "../src/types";

const options: PaletteOptions = {
    name: "Lavender Night",
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.7,
    saturation: 0.6
};

const variants: Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

test("generates a complete Studio preview", () => {
    const preview = createStudioPreview(
        options,
        "Dusk"
    );

    assert.ok(preview.palette);
    assert.equal(preview.variant, "Dusk");
    assert.equal(preview.valid, true);
});

test("includes all fourteen contrast entries", () => {
    const preview = createStudioPreview(
        options,
        "Dusk"
    );

    assert.equal(
        preview.contrast.length,
        14
    );
});

test("all preview entries pass contrast validation", () => {
    const preview = createStudioPreview(
        options,
        "Mist"
    );

    for (const entry of preview.contrast) {
        assert.ok(
            entry.ratio >= entry.required
        );

        assert.equal(entry.passed, true);
    }
});

test("preview generation is deterministic", () => {
    assert.deepEqual(
        createStudioPreview(options, "Dusk"),
        createStudioPreview(options, "Dusk")
    );
});

test("preview does not mutate generation options", () => {
    const original = structuredClone(options);

    createStudioPreview(options, "Deep");

    assert.deepEqual(options, original);
});

test("rejects unknown variants", () => {
    assert.throws(() => {
        createStudioPreview(
            options,
            "Invalid" as Variant
        );
    });
});

test("rejects malformed seed colors", () => {
    assert.throws(() => {
        createStudioPreview(
            {
                ...options,
                seed: "#invalid" as HexColor
            },
            "Dusk"
        );
    });
});

test("changing the seed changes generated colours", () => {
    const first = createStudioPreview(
        options,
        "Dusk"
    );

    const second = createStudioPreview(
        {
            ...options,
            seed: "#79C9D5"
        },
        "Dusk"
    );

    assert.notEqual(
        first.palette.background,
        second.palette.background
    );
});

test("changing darkness changes the background", () => {
    const first = createStudioPreview(
        {
            ...options,
            darkness: 0
        },
        "Dusk"
    );

    const second = createStudioPreview(
        {
            ...options,
            darkness: 1
        },
        "Dusk"
    );

    assert.notEqual(
        first.palette.background,
        second.palette.background
    );
});

test("changing saturation changes syntax colours", () => {
    const first = createStudioPreview(
        {
            ...options,
            saturation: 0
        },
        "Dusk"
    );

    const second = createStudioPreview(
        {
            ...options,
            saturation: 1
        },
        "Dusk"
    );

    assert.notDeepEqual(
        first.palette.syntax,
        second.palette.syntax
    );
});

for (
    const [index, variant]
    of variants.entries()
) {
    test(
        `${variant} preview matches the core engine`,
        () => {
            const palette =
                buildPalette(options);

            const expected =
                generateVariants(palette)[index];

            const preview =
                createStudioPreview(
                    options,
                    variant
                );

            assert.deepEqual(
                preview.palette,
                expected
            );
        }
    );
}

const harmonies: Harmony[] = [
    "monochromatic",
    "analogous",
    "complementary",
    "split-complementary",
    "triadic",
    "tetradic"
];

const seeds: HexColor[] = [
    "#A78BFA",
    "#79C9D5",
    "#EBA987",
    "#A8C99C",
    "#000000",
    "#FFFFFF"
];

for (const harmony of harmonies) {
    for (const seed of seeds) {
        for (const variant of variants) {
            test(
                `${harmony} ${seed} ${variant} preview`,
                () => {
                    const preview =
                        createStudioPreview(
                            {
                                ...options,
                                harmony,
                                seed
                            },
                            variant
                        );

                    assert.equal(
                        preview.valid,
                        true
                    );

                    assert.equal(
                        preview.contrast.length,
                        14
                    );
                }
            );
        }
    }
}

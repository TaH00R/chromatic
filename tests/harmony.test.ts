
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    normalizeHue,
    clamp,
    getSeedHue,
    getHarmonyHues,
    createColor,
    generateHarmony
} from "../src/core/harmony";

import type { Harmony } from "../src/custom/types";

test("normalizes positive hue overflow", () => {
    assert.equal(normalizeHue(380), 20);
    assert.equal(normalizeHue(720), 0);
});

test("normalizes negative hues", () => {
    assert.equal(normalizeHue(-30), 330);
    assert.equal(normalizeHue(-720), 0);
});

test("preserves valid hue angles", () => {
    assert.equal(normalizeHue(120), 120);
    assert.equal(normalizeHue(0), 0);
});

test("rejects non-finite hues", () => {
    assert.throws(() => normalizeHue(NaN));
    assert.throws(() => normalizeHue(Infinity));
});

test("clamps values correctly", () => {
    assert.equal(clamp(-1, 0, 1), 0);
    assert.equal(clamp(2, 0, 1), 1);
    assert.equal(clamp(0.5, 0, 1), 0.5);
});

test("rejects non-finite colour components", () => {
    assert.throws(() => clamp(NaN, 0, 1));
    assert.throws(() => clamp(Infinity, 0, 1));
});

test("extracts a valid seed hue", () => {
    const hue = getSeedHue("#A78BFA");

    assert.ok(hue >= 0 && hue < 360);
});

test("handles neutral seed colours", () => {
    assert.equal(getSeedHue("#808080"), 0);
    assert.equal(getSeedHue("#000000"), 0);
    assert.equal(getSeedHue("#FFFFFF"), 0);
});

test("rejects invalid seed colours", () => {
    assert.throws(() => getSeedHue("#invalid"));
});

const cases: [Harmony, number[]][] = [
    ["monochromatic", [0]],
    ["analogous", [0, 330, 30]],
    ["complementary", [0, 180]],
    ["split-complementary", [0, 150, 210]],
    ["triadic", [0, 120, 240]],
    ["tetradic", [0, 60, 180, 240]]
];

for (const [harmony, expected] of cases) {
    test(`${harmony} produces correct hue angles`, () => {
        assert.deepEqual(
            getHarmonyHues(0, harmony),
            expected
        );
    });

    test(`${harmony} generates valid colours`, () => {
        const colors = generateHarmony(
            "#A78BFA",
            harmony
        );

        assert.equal(colors.length, expected.length);

        for (const color of colors) {
            assert.match(color, /^#[0-9a-f]{6}$/i);
        }
    });
}

test("handles harmony angles crossing zero", () => {
    assert.deepEqual(
        getHarmonyHues(350, "analogous"),
        [350, 320, 20]
    );
});

test("creates valid colours across all hue angles", () => {
    for (let hue = 0; hue < 360; hue += 5) {
        const color = createColor(0.75, 0.3, hue);

        assert.match(color, /^#[0-9a-f]{6}$/i);
    }
});

test("zero lightness produces black", () => {
    assert.equal(
        createColor(0, 0.4, 120),
        "#000000"
    );
});

test("maximum lightness produces white", () => {
    assert.equal(
        createColor(1, 0.4, 120),
        "#ffffff"
    );
});

test("harmony generation is deterministic", () => {
    assert.deepEqual(
        generateHarmony("#A78BFA", "triadic"),
        generateHarmony("#A78BFA", "triadic")
    );
});

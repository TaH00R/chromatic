import { test } from "node:test";
import assert from "node:assert/strict";
import { wcagContrast } from "culori";
import { contrastRatio, ensureContrast } from "../src/core/contrast";
import { adjustLightness } from "../src/core/colors";
import { buildPalette } from "../src/core/palette-builder";
import { generateVariants, variants } from "../src/core/variants";
import { createStudioPreview, assertStudioVariants } from "../src/studio/preview";
import type { HexColor } from "../src/types";

function hex(value: number): HexColor {
    return `#${(value & 0xFFFFFF).toString(16).padStart(6, "0")}`;
}

function compare(foreground: HexColor, background: HexColor): void {
    const expected = wcagContrast(foreground, background);
    const actual = contrastRatio(foreground, background);
    assert.ok(Math.abs(actual - expected) <= 1e-12, `${foreground} on ${background}: ${actual} != ${expected}`);
    assert.equal(contrastRatio(background, foreground), actual);
    for (const minimum of [4.5, 5.5, 7]) assert.equal(actual >= minimum, expected >= minimum);
}

test("native contrast agrees with Culori for all grayscale pairs", () => {
    for (let a = 0; a < 256; a++) {
        for (let b = a; b < 256; b++) compare(hex(a * 0x010101), hex(b * 0x010101));
    }
});

test("native contrast agrees with Culori for 50000 deterministic colour pairs", () => {
    let seed = 0xC0FFEE;
    const next = (): number => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed >>> 8;
    };
    for (let i = 0; i < 50000; i++) {
        const foreground = hex(next());
        const background = hex(next());
        compare(i % 2 === 0 ? foreground : foreground.toUpperCase() as HexColor, background);
    }
});

test("native contrast retains Culori fallback for shorthand and alpha colours", () => {
    for (const color of ["#abc", "#ABCD", "#abcdef80", "#1234", "#FFFFFF00"] as const) {
        compare(color, "#111111");
        compare("#EEEEEE", color);
    }
});

test("malformed colours retain reference error or nonfinite result behavior", () => {
    for (const color of ["#gggggg", "#12345z", "#１２３４５６", "#", "#ffffffx"] as const) {
        let expected: number;
        try {
            expected = wcagContrast(color, "#111111");
        } catch {
            assert.throws(() => contrastRatio(color, "#111111"));
            continue;
        }
        assert.ok(Object.is(contrastRatio(color, "#111111"), expected));
    }
});

function referenceCorrection(foreground: HexColor, background: HexColor, minimum: number): HexColor {
    if (wcagContrast(foreground, background) >= minimum) return foreground;
    for (let i = 1; i <= 100; i++) {
        const adjusted = adjustLightness(foreground, i * 0.01);
        if (wcagContrast(adjusted, background) >= minimum) return adjusted;
    }
    throw new Error("Cannot achieve contrast");
}

test("contrast correction selects the same first passing lightness step", () => {
    for (const foreground of ["#000000", "#555555", "#A78BFA", "#1A4040", "#FFFFFF", "#999999"] as const) {
        for (const background of ["#101010", "#303030", "#242D40", "#FFFFFF"] as const) {
            for (const minimum of [4.5, 5.5, 7]) {
                let expected: HexColor;
                try {
                    expected = referenceCorrection(foreground, background, minimum);
                } catch {
                    assert.throws(() => ensureContrast(foreground, background, minimum));
                    continue;
                }
                assert.equal(ensureContrast(foreground, background, minimum), expected);
            }
        }
    }
});

test("selected Studio preview matches the full variant generator", () => {
    for (const seed of ["#A78BFA", "#79C9D5", "#EBA987", "#A8C99C", "#000000", "#FFFFFF"] as const) {
        for (const harmony of ["monochromatic", "analogous", "complementary", "split-complementary", "triadic", "tetradic"] as const) {
            const options = { name: "Variant Test", seed, harmony, darkness: 0.7, saturation: 0.6 };
            const base = buildPalette(options);
            assert.doesNotThrow(() => assertStudioVariants(base));
            const all = generateVariants(base);
            for (const [index, definition] of variants.entries()) {
                const preview = createStudioPreview(options, definition.name);
                assert.deepEqual(preview.palette, all[index]);
                assert.ok(preview.valid);
            }
        }
    }
});

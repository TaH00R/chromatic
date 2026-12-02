
import { test } from "node:test";
import assert from "node:assert/strict";

import { converter } from "culori";

import {
    adjustLightness,
    adjustChroma
} from "../src/core/colors";

const toOklch = converter("oklch");

const background = "#263438";
const accent = "#79C9D5";
const epsilon = 1e-7;

test("lightness adjustment returns valid hexadecimal", () => {
    const result = adjustLightness(background, 0.05);

    assert.match(result, /^#[0-9a-f]{6}$/i);
});

test("positive adjustment increases lightness", () => {
    const before = toOklch(background);
    const after = toOklch(
        adjustLightness(background, 0.05)
    );

    assert.ok(before && after);
    assert.ok(after.l > before.l);
});

test("negative adjustment decreases lightness", () => {
    const before = toOklch(background);
    const after = toOklch(
        adjustLightness(background, -0.05)
    );

    assert.ok(before && after);
    assert.ok(after.l < before.l);
});

test("lightness remains within valid boundaries", () => {
    for (const amount of [-10, -1, 0, 1, 10]) {
        const result = adjustLightness(background, amount);
        const color = toOklch(result);

        assert.match(result, /^#[0-9a-f]{6}$/i);
        assert.ok(color);

        assert.ok(
            Number.isFinite(color.l) &&
            color.l >= -epsilon &&
            color.l <= 1 + epsilon,
            `Amount: ${amount}, Hex: ${result}, Lightness: ${color.l}`
        );
    }
});

test("reducing chroma reduces saturation", () => {
    const before = toOklch(accent);
    const after = toOklch(
        adjustChroma(accent, 0.5)
    );

    assert.ok(before && after);
    assert.ok(after.c < before.c);
});

test("zero chroma produces an approximately neutral colour", () => {
    const result = toOklch(
        adjustChroma(accent, 0)
    );

    assert.ok(result);
    assert.ok(result.c < 0.005);
});

test("colour transformations are deterministic", () => {
    assert.equal(
        adjustLightness(background, 0.05),
        adjustLightness(background, 0.05)
    );

    assert.equal(
        adjustChroma(accent, 0.8),
        adjustChroma(accent, 0.8)
    );
});

test("extreme positive lightness produces white", () => {
    assert.equal(
        adjustLightness(background, 10).toLowerCase(),
        "#ffffff"
    );
});

test("extreme negative lightness produces black", () => {
    assert.equal(
        adjustLightness(background, -10).toLowerCase(),
        "#000000"
    );
});

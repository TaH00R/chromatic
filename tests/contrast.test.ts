import { test } from "node:test";
import assert from "node:assert/strict";

import {
    contrastRatio,
    meetsContrast,
    ensureContrast,
    requiredContrast
} from "../src/core/contrast";

test("black and white produce maximum contrast", () => {
    assert.ok(
        Math.abs(
            contrastRatio("#000000", "#FFFFFF") - 21
        ) < 0.001
    );
});

test("identical colours produce minimum contrast", () => {
    assert.equal(
        contrastRatio("#263438", "#263438"),
        1
    );
});

test("contrast ratio is symmetric", () => {
    assert.equal(
        contrastRatio("#263438", "#D6E3E2"),
        contrastRatio("#D6E3E2", "#263438")
    );
});

test("high contrast colours pass validation", () => {
    assert.ok(
        meetsContrast("#FFFFFF", "#000000", 7)
    );
});

test("identical colours fail validation", () => {
    assert.equal(
        meetsContrast("#333333", "#333333", 4.5),
        false
    );
});

test("insufficient contrast is automatically corrected", () => {
    const result = ensureContrast(
        "#555555",
        "#303030",
        7
    );

    assert.ok(
        contrastRatio(result, "#303030") >= 7
    );
});

test("already compliant colours remain unchanged", () => {
    assert.equal(
        ensureContrast("#FFFFFF", "#000000", 7).toLowerCase(),
        "#ffffff"
    );
});

test("foreground requires enhanced contrast", () => {
    assert.equal(requiredContrast("foreground"), 7);
});

test("functions require enhanced contrast", () => {
    assert.equal(requiredContrast("function"), 7);
});

test("variables require enhanced contrast", () => {
    assert.equal(requiredContrast("variable"), 7);
});

test("comments require minimum readable contrast", () => {
    assert.equal(requiredContrast("comment"), 4.5);
});

test("standard syntax tokens require sufficient contrast", () => {
    for (const token of [
        "keyword",
        "type",
        "string",
        "number",
        "parameter",
        "property",
        "constant",
        "operator",
        "namespace"
    ]) {
        assert.equal(requiredContrast(token), 5.5);
    }
});
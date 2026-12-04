import { test } from "node:test";
import assert from "node:assert/strict";
import { getCatalogPage, getBundledPalette, CATALOG_PAGE_SIZE } from "../src/studio/catalog";
import { isStudioRequest } from "../src/studio/messages";
import { palettes } from "../src/palettes";
import { generateVariant, variants } from "../src/core/variants";
import type { Variant } from "../src/types";

test("catalog pagination covers every bundled family once", () => {
    const first = getCatalogPage("", "Dusk", 0);
    const ids = Array.from({ length: first.pages }, (_, page) => getCatalogPage("", "Dusk", page).entries).flat().map(entry => entry.id);
    assert.equal(first.entries.length, CATALOG_PAGE_SIZE);
    assert.equal(first.total, palettes.length);
    assert.deepEqual(ids, palettes.map(palette => palette.id));
    assert.equal(new Set(ids).size, palettes.length);
});

test("catalog search matches names and languages and clamps pages", () => {
    assert.equal(getCatalogPage("  GLACIER go  ", "Mist", 900).entries[0]?.name, "Glacier");
    assert.equal(getCatalogPage("no-such-theme-0123", "Deep", 5).total, 0);
    assert.equal(getCatalogPage("", "Dusk", -10).page, 0);
});

for (const variant of ["Mist", "Dusk", "Deep"] as Variant[]) {
    test(`catalog ${variant} previews match the generated variants`, () => {
        const definition = variants.find(item => item.name === variant)!;
        const first = getCatalogPage("", variant, 0);
        for (let page = 0; page < first.pages; page++) {
            for (const entry of getCatalogPage("", variant, page).entries) {
                assert.deepEqual(entry.preview, generateVariant(getBundledPalette(entry.id), definition));
            }
        }
    });
}

test("catalog preview and customization copies are mutation isolated", () => {
    const entry = getCatalogPage("", "Dusk", 0).entries[0];
    const original = structuredClone(entry);
    entry.preview.syntax.keyword = "#000000";
    entry.preview.languages.push("fake");
    assert.deepEqual(getCatalogPage("", "Dusk", 0).entries[0], original);
    const palette = getBundledPalette(entry.id);
    palette.languages.length = 0;
    assert.notEqual(getBundledPalette(entry.id).languages.length, 0);
    assert.throws(() => getBundledPalette("invalid"));
});

test("catalog protocol validates IDs, variants, pagination and request identifiers", () => {
    const valid = { type: "catalog", requestId: 1, query: "go", page: 0, variant: "Dusk" };
    assert.equal(isStudioRequest(valid), true);
    for (const patch of [{ requestId: -1 }, { requestId: NaN }, { page: -1 }, { page: 1.5 }, { variant: "invalid" }, { query: "x".repeat(201) }, { query: {} }]) assert.equal(isStudioRequest({ ...valid, ...patch }), false);
    for (const type of ["catalogApply", "catalogCustomize"]) {
        assert.equal(isStudioRequest({ type, id: palettes[0].id, variant: "Mist" }), true);
        assert.equal(isStudioRequest({ type, id: "custom-fake", variant: "Mist" }), false);
        assert.equal(isStudioRequest({ type, id: palettes[0].id, variant: "fake" }), false);
    }
});

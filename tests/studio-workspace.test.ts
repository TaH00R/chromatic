import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionPage, COLLECTION_PAGE_SIZE, isCollectionQuery, automationRows, removeAutomationEntry, moveAutomationEntry, replaceAutomationEntry } from "../src/studio/workspace";
import type { CollectionQuery } from "../src/studio/workspace";
import type { SavedTheme } from "../src/custom/types";
import type { LanguageAssignmentRow } from "../src/runtime/assignment-types";
import type { Palette } from "../src/types";

const palette: Palette = { id: "custom-test", name: "Test", languages: ["go"], background: "#101010", foreground: "#ffffff", accent: "#aaaaaa", syntax: { keyword: "#ffffff", function: "#ffffff", type: "#ffffff", string: "#ffffff", number: "#ffffff", variable: "#ffffff", parameter: "#ffffff", property: "#ffffff", constant: "#ffffff", comment: "#ffffff", operator: "#ffffff", namespace: "#ffffff" } };
const theme = (index: number): SavedTheme => ({ id: `custom-test-${index}`, palette: { ...palette, id: `custom-test-${index}`, name: `Theme ${String(index).padStart(2, "0")}` }, preferredVariant: index % 2 ? "Deep" : "Mist", favorite: index % 2 === 0, createdAt: new Date(index * 1000).toISOString(), updatedAt: new Date((100 - index) * 1000).toISOString(), revision: 1 });
const query: CollectionQuery = { query: "", favorites: false, sort: "name", descending: false, page: 0 };

test("collection pages contain each theme once and do not change source order", () => {
    const themes = Array.from({ length: 31 }, (_, i) => theme(i)).reverse();
    const original = themes.map(item => item.id);
    const first = collectionPage(themes, [], query);
    assert.equal(first.pages, 3);
    assert.equal(first.themes.length, COLLECTION_PAGE_SIZE);
    const ids = Array.from({ length: first.pages }, (_, page) => collectionPage(themes, [], { ...query, page }).themes.map(item => item.id)).flat();
    assert.equal(new Set(ids).size, themes.length);
    assert.deepEqual(ids, [...original].reverse());
    assert.deepEqual(themes.map(item => item.id), original);
});

test("collection favorites and multi-term query include assigned language names", () => {
    const themes = [theme(0), theme(1), theme(2)];
    const rows: LanguageAssignmentRow[] = [{ language: "rust", name: "Rust", themeId: themes[0].id, themeName: themes[0].palette.name, kind: "custom", enabled: true }];
    const result = collectionPage(themes, rows, { ...query, query: "RUST mist", favorites: true });
    assert.deepEqual(result.themes.map(item => item.id), [themes[0].id]);
    assert.equal(result.total, 1);
    assert.equal(result.count, 3);
});

test("collection handles empty results and clamps pages after deleting the last card", () => {
    const empty = collectionPage([], [], { ...query, page: 30 });
    assert.deepEqual(empty, { themes: [], page: 0, pages: 1, total: 0, count: 0 });
    const themes = Array.from({ length: 12 }, (_, i) => theme(i));
    assert.equal(collectionPage(themes, [], { ...query, page: 1 }).page, 0);
});

test("collection sorts by name, creation and update date deterministically", () => {
    const themes = [theme(2), theme(1), theme(0)];
    assert.deepEqual(collectionPage(themes, [], { ...query, sort: "created", descending: true }).themes.map(item => item.id), ["custom-test-2", "custom-test-1", "custom-test-0"]);
    assert.deepEqual(collectionPage(themes, [], { ...query, sort: "updated", descending: true }).themes.map(item => item.id), ["custom-test-0", "custom-test-1", "custom-test-2"]);
    assert.deepEqual(collectionPage(themes, [], { ...query, sort: "name", descending: true }).themes.map(item => item.id), ["custom-test-2", "custom-test-1", "custom-test-0"]);
});

test("collection limits outgoing page length for 5000 themes", () => {
    const themes = Array.from({ length: 5000 }, (_, i) => theme(i));
    const page = collectionPage(themes, [], { ...query, page: 100 });
    assert.equal(page.themes.length, 12);
    assert.equal(page.pages, 417);
    assert.equal(page.total, 5000);
});

test("collection request rejects malformed pagination, sorting and searches", () => {
    assert.equal(isCollectionQuery({ ...query }), true);
    for (const invalid of [{ page: -1 }, { page: Infinity }, { page: 0.5 }, { page: 2 ** 53 }, { sort: "constructor" }, { favorites: "true" }, { descending: 1 }, { query: "x".repeat(201) }]) assert.equal(isCollectionQuery({ ...query, ...invalid }), false);
});

test("automation rows retain exact settings identity and index", () => {
    const rules = [{ kind: "glob", pattern: "**/*.go", themeId: "custom-test", variant: "Mist" }, null, { kind: "extension", pattern: "rs", themeId: "custom-rust" }];
    const rows = automationRows("fileRules", rules);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].identity, JSON.stringify(rules[0]));
    assert.equal(rows[2].index, 2);
    assert.equal(rows[1].label, "Invalid rule");
});

test("automation removal does not remove other identical rules or mutate input", () => {
    const settings = ["*.go", "*.rs", "*.go"];
    assert.deepEqual(removeAutomationEntry(settings, 2, JSON.stringify("*.go")), ["*.go", "*.rs"]);
    assert.deepEqual(settings, ["*.go", "*.rs", "*.go"]);
});

test("automation removal, editing and reorder reject stale entries", () => {
    const settings = ["*.go", "*.rs"];
    const stale = JSON.stringify("*.js");
    assert.throws(() => removeAutomationEntry(settings, 0, stale), /Settings changed/);
    assert.throws(() => moveAutomationEntry(settings, 0, stale, 1), /Settings changed/);
    assert.throws(() => replaceAutomationEntry(settings, 0, stale, "*.ts"), /Settings changed/);
    assert.throws(() => removeAutomationEntry(settings, -1, stale), /Settings changed/);
});

test("automation rule moves preserve all items and boundary behavior", () => {
    const settings = ["a", "b", "c"];
    assert.deepEqual(moveAutomationEntry(settings, 1, '"b"', -1), ["b", "a", "c"]);
    assert.deepEqual(moveAutomationEntry(settings, 1, '"b"', 1), ["a", "c", "b"]);
    assert.deepEqual(moveAutomationEntry(settings, 0, '"a"', -1), settings);
    assert.deepEqual(settings, ["a", "b", "c"]);
});

test("automation edit replaces only the selected item", () => {
    const settings = ["a", "b", "c"];
    assert.deepEqual(replaceAutomationEntry(settings, 1, '"b"', "d"), ["a", "d", "c"]);
    assert.deepEqual(settings, ["a", "b", "c"]);
});

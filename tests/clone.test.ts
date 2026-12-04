import { test } from "node:test";
import assert from "node:assert/strict";
import { copyPalette, copyPaletteOptions, copySavedTheme, copyThemeList, copyThemeSnapshot } from "../src/custom/clone";
import { copyEditorState, copyEditorStateForPaletteEdit } from "../src/studio/clone";
import { EditorHistory } from "../src/studio/history";
import type { Palette } from "../src/types";
import type { SavedTheme, ThemeLibrarySnapshot, PaletteOptions } from "../src/custom/types";
import type { EditorState } from "../src/studio/editor-types";

function palette(): Palette {
    return {
        id: "custom-copy-test", name: "Copy Test", languages: ["go", "rust"],
        background: "#161616", foreground: "#FFFFFF", accent: "#EEEEEE",
        syntax: { keyword: "#EEEEEE", function: "#FFFFFF", type: "#EEEEEE", string: "#EEEEEE", number: "#EEEEEE", variable: "#FFFFFF", parameter: "#EEEEEE", property: "#EEEEEE", constant: "#EEEEEE", comment: "#AAAAAA", operator: "#EEEEEE", namespace: "#EEEEEE" }
    };
}

function theme(): SavedTheme {
    const p = palette();
    return { id: p.id, palette: p, generation: { seed: "#A78BFA", harmony: "analogous", darkness: 0.7 }, preferredVariant: "Dusk", favorite: false, revision: 1, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
}

function editor(): EditorState {
    return { palette: palette(), baseline: palette(), options: { name: "Copy Test", seed: "#A78BFA", languages: ["go"] }, locks: ["keyword"], variant: "Dusk" };
}

test("palette copies isolate languages and syntax", () => {
    const input = palette();
    const output = copyPalette(input);
    assert.deepEqual(output, structuredClone(input));
    output.languages.push("python");
    output.syntax.keyword = "#000000";
    assert.deepEqual(input, palette());
});

test("palette options preserve optional property presence", () => {
    const omitted: PaletteOptions = { name: "Options", seed: "#A78BFA" };
    const explicit: PaletteOptions = { ...omitted, languages: undefined };
    assert.deepEqual(copyPaletteOptions(omitted), omitted);
    assert.deepEqual(copyPaletteOptions(explicit), explicit);
    assert.equal(Object.hasOwn(copyPaletteOptions(omitted), "languages"), false);
    assert.equal(Object.hasOwn(copyPaletteOptions(explicit), "languages"), true);
});

test("saved theme copies isolate all nested fields", () => {
    const input = theme();
    const output = copySavedTheme(input);
    assert.deepEqual(output, structuredClone(input));
    output.palette.syntax.keyword = "#000000";
    output.palette.languages.push("python");
    output.generation!.darkness = 0.1;
    output.favorite = true;
    assert.deepEqual(input, theme());
});

test("saved theme copy preserves omitted and explicit generation", () => {
    const input = theme();
    delete input.generation;
    assert.equal(Object.hasOwn(copySavedTheme(input), "generation"), false);
    input.generation = undefined;
    assert.equal(Object.hasOwn(copySavedTheme(input), "generation"), true);
});

test("extended palette metadata falls back to independent deep copies", () => {
    const input = Object.assign(palette(), { metadata: { tags: ["original"] } });
    const output = copyPalette(input) as typeof input;
    assert.deepEqual(output, input);
    output.metadata.tags.push("external");
    assert.deepEqual(input.metadata.tags, ["original"]);
});

test("extended saved theme graphs retain cyclic metadata", () => {
    const input = Object.assign(theme(), { metadata: {} as { owner?: unknown } });
    input.metadata.owner = input;
    const output = copySavedTheme(input) as typeof input;
    assert.notEqual(output, input);
    assert.equal(output.metadata.owner, output);
});

test("snapshot and list copies do not expose stored theme objects", () => {
    const input: ThemeLibrarySnapshot = { version: 1, themes: [theme()] };
    const snapshot = copyThemeSnapshot(input);
    const list = copyThemeList(input.themes);
    snapshot.themes[0].palette.languages.push("python");
    list[0].palette.syntax.string = "#000000";
    assert.deepEqual(input.themes[0], theme());
});

test("snapshot fallback preserves extended collection metadata", () => {
    const input = Object.assign({ version: 1 as const, themes: [theme()] }, { metadata: { value: [1, 2] } });
    const output = copyThemeSnapshot(input) as typeof input;
    output.metadata.value.push(3);
    assert.deepEqual(input.metadata.value, [1, 2]);
});

test("editor copies isolate palette, baseline, options and locks", () => {
    const input = editor();
    const output = copyEditorState(input);
    assert.deepEqual(output, structuredClone(input));
    output.palette.syntax.keyword = "#000000";
    output.baseline.languages.push("python");
    output.options.languages!.push("typescript");
    output.locks.push("background");
    assert.deepEqual(input, editor());
});

test("editor palette edits isolate a shared baseline", () => {
    const input = editor();
    input.baseline = input.palette;
    const output = copyEditorStateForPaletteEdit(input);
    output.palette.syntax.keyword = "#000000";
    assert.equal(output.baseline.syntax.keyword, "#EEEEEE");
    assert.equal(input.palette.syntax.keyword, "#EEEEEE");
});

test("optimized history preserves state isolation and capacity", () => {
    const original = editor();
    const history = new EditorHistory(original, 2, copyEditorState);
    original.palette.syntax.keyword = "#000000";
    const next = history.value;
    next.palette.syntax.keyword = "#BBBBBB";
    assert.equal(history.commit(next), true);
    next.palette.syntax.keyword = "#000000";
    assert.equal(history.value.palette.syntax.keyword, "#BBBBBB");
    assert.equal(history.undo(), true);
    assert.equal(history.value.palette.syntax.keyword, "#EEEEEE");
    const returned = history.value;
    returned.locks.push("background");
    assert.deepEqual(history.value.locks, ["keyword"]);
    assert.equal(history.redo(), true);
    assert.equal(history.value.palette.syntax.keyword, "#BBBBBB");
    for (const color of ["#AAAAAA", "#CCCCCC", "#DDDDDD"] as const) {
        const value = history.value;
        value.palette.syntax.keyword = color;
        history.commit(value);
    }
    assert.equal(history.undoCount, 2);
    history.undo();
    const branch = history.value;
    branch.variant = "Mist";
    history.commit(branch);
    assert.equal(history.canRedo, false);
});

test("a failed history clone does not corrupt the undo stack", () => {
    const history = new EditorHistory({ value: 1 }, 3, value => {
        if (value.value === 2) throw new Error("Copy failed");
        return structuredClone(value);
    });
    assert.throws(() => history.commit({ value: 2 }), /Copy failed/);
    assert.equal(history.undoCount, 0);
    assert.deepEqual(history.value, { value: 1 });
});

test("snapshot copying preserves shared references without exposing the originals", () => {
    const first = theme();
    const second = theme();
    second.palette.languages = first.palette.languages;
    const input: ThemeLibrarySnapshot = { version: 1, themes: [first, second] };
    const output = copyThemeSnapshot(input);
    assert.equal(output.themes[0].palette.languages, output.themes[1].palette.languages);
    assert.notEqual(output.themes[0].palette.languages, first.palette.languages);
});

import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { copySavedTheme, copyThemeList, copyThemeSnapshot } from "../src/custom/clone";
import { copyEditorState } from "../src/studio/clone";
import { EditorHistory } from "../src/studio/history";
import type { Palette, HexColor } from "../src/types";
import type { SavedTheme, ThemeLibrarySnapshot } from "../src/custom/types";
import type { EditorState } from "../src/studio/editor-types";

const palette: Palette = {
    id: "custom-benchmark", name: "Benchmark", languages: ["go", "rust"],
    background: "#161616", foreground: "#FFFFFF", accent: "#EEEEEE",
    syntax: { keyword: "#EEEEEE", function: "#FFFFFF", type: "#EEEEEE", string: "#EEEEEE", number: "#EEEEEE", variable: "#FFFFFF", parameter: "#EEEEEE", property: "#EEEEEE", constant: "#EEEEEE", comment: "#AAAAAA", operator: "#EEEEEE", namespace: "#EEEEEE" }
};
const theme: SavedTheme = { id: palette.id, palette, generation: { seed: "#A78BFA", harmony: "analogous", darkness: 0.7, saturation: 0.6 }, preferredVariant: "Dusk", favorite: false, revision: 1, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
const editor: EditorState = { palette: structuredClone(palette), baseline: structuredClone(palette), options: { name: palette.name, seed: "#A78BFA", languages: [...palette.languages] }, locks: ["keyword"], variant: "Dusk" };

function snapshot(size: number): ThemeLibrarySnapshot {
    return { version: 1, themes: Array.from({ length: size }, (_, i) => {
        const copy = structuredClone(theme);
        copy.id = `custom-benchmark-${i}`;
        copy.palette.id = copy.id;
        copy.palette.name = `Benchmark ${i}`;
        return copy;
    }) };
}

function measure(name: string, iterations: number, operation: (index: number) => unknown) {
    const samples: number[] = [];
    let sink: unknown;
    for (let round = 0; round < 5; round++) {
        for (let i = 0; i < Math.min(500, iterations); i++) sink = operation(i);
        const start = performance.now();
        for (let i = 0; i < iterations; i++) sink = operation(i);
        samples.push((performance.now() - start) * 1000 / iterations);
    }
    assert.notEqual(sink, undefined);
    samples.sort((a, b) => a - b);
    return { name, iterations, medianUs: samples[2].toFixed(4), minUs: samples[0].toFixed(4), maxUs: samples[4].toFixed(4) };
}

const results = [
    measure("Saved theme structuredClone", 50000, () => structuredClone(theme)),
    measure("Saved theme specialized copy", 50000, () => copySavedTheme(theme)),
    measure("Editor state structuredClone", 50000, () => structuredClone(editor)),
    measure("Editor state specialized copy", 50000, () => copyEditorState(editor))
];

for (const size of [500, 5000]) {
    const data = snapshot(size);
    assert.deepEqual(copyThemeSnapshot(data), data);
    assert.deepEqual(copyThemeList(data.themes), data.themes);
    const iterations = size === 500 ? 100 : 15;
    results.push(
        measure(`List ${size} structuredClone`, iterations, () => structuredClone(data.themes)),
        measure(`List ${size} specialized copy`, iterations, () => copyThemeList(data.themes)),
        measure(`Snapshot ${size} structuredClone`, iterations, () => structuredClone(data)),
        measure(`Snapshot ${size} specialized copy`, iterations, () => copyThemeSnapshot(data))
    );
}

for (const [name, copy] of [["Generic copier", structuredClone], ["Specialized copier", copyEditorState]] as const) {
    const history = new EditorHistory<EditorState>(editor, 100, copy);
    const colors: HexColor[] = ["#CCCCCC", "#DDDDDD", "#EEEEEE"];
    results.push(measure(`History commit ${name}`, 20000, i => {
        const state = history.value;
        state.palette.syntax.string = colors[i % colors.length];
        return history.commit(state);
    }));
    results.push(measure(`History undo + redo ${name}`, 20000, () => {
        assert.ok(history.undo());
        return history.redo();
    }));
}

console.log("\n========== CHROMATIC CLONE BENCHMARK ==========");
console.table(results);

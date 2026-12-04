import { test } from "node:test";
import assert from "node:assert/strict";
import { FileRuleIndex, resolveFileRule, globMatches } from "../src/runtime/file-rules";
import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";
import { CompilationCache } from "../src/runtime/compilation-cache";
import { compileVariant, createRuntimeCustomizations } from "../src/core/theme-compiler";

function rule(kind: string, pattern: string, themeId = "custom-example") {
    return { kind, pattern, themeId };
}

test("indexed rules preserve precedence and compound extension order", () => {
    const rules = [rule("extension", ".ts", "custom-first"), rule("extension", ".test.ts", "custom-second"), rule("glob", "**/docs/**/*.ts", "custom-docs"), rule("filename", "README.ts", "custom-readme")];
    const index = new FileRuleIndex(rules);
    for (const path of ["README.ts", "docs/README.ts", "docs/a.ts", "src/a.test.ts", "src\\a.ts", "missing.md"]) {
        assert.deepEqual(index.resolve(path), resolveFileRule(rules, path));
    }
});

test("indexed rules are isolated from input and output mutations", () => {
    const rules = [rule("filename", "README.md")];
    const index = new FileRuleIndex(rules);
    rules[0].themeId = "custom-changed";
    const first = index.resolve("README.md");
    assert.ok(first);
    first.themeId = "custom-other";
    assert.equal(index.resolve("README.md")?.themeId, "custom-example");
});

test("compiled exclusions match standalone glob semantics", () => {
    const patterns = ["**/README.md", "docs/**/index.md", "**/*.json", "a**/b"];
    const index = new FileRuleIndex([], patterns);
    for (const path of ["README.md", "docs/index.md", "docs\\api\\index.md", "a.json", "ab", "a/b", "other.txt"]) {
        assert.equal(index.isExcluded(path), patterns.some(pattern => globMatches(pattern, path)));
    }
});

test("indexed glob matches agree with linear rule resolution", () => {
    let seed = 391;
    const next = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 8) % n; };
    const random = (alphabet: string, length: number) => Array.from({ length: next(length) }, () => alphabet[next(alphabet.length)]).join("");
    for (let i = 0; i < 5000; i++) {
        const rules = [rule("glob", random("ab./\\*?", 18)), rule("extension", ".a", "custom-extension")];
        const path = random("ab./\\", 25);
        assert.deepEqual(new FileRuleIndex(rules).resolve(path), resolveFileRule(rules, path));
    }
});

test("library pagination preserves ordering, filtering and mutation isolation", async () => {
    const library = new ThemeLibrary(new MemoryStorage());
    for (const name of ["Delta", "Alpha", "Charlie", "Bravo"]) await library.generate({ name, seed: "#A78BFA" });
    const all = await library.list({ sortBy: "name" });
    const page = await library.list({ sortBy: "name", offset: 1, limit: 2 });
    assert.deepEqual(page, all.slice(1, 3));
    page[0].palette.name = "External";
    assert.deepEqual(await library.list({ sortBy: "name" }), all);
    assert.deepEqual(await library.list({ sortBy: "name", search: "a", offset: 1, limit: 2 }), all.filter(theme => theme.palette.name.toLowerCase().includes("a")).slice(1, 3));
    await library.rename(all[0].id, "Zulu");
    assert.equal((await library.list({ sortBy: "name" })).at(-1)?.palette.name, "Zulu");
    await library.remove(all[1].id);
    assert.equal((await library.list()).length, 3);
    await assert.rejects(library.list({ offset: -1 }));
    assert.deepEqual(await library.list({ limit: 0 }), []);
});

test("optimized compilation cache isolates every nested customization", async () => {
    const library = new ThemeLibrary(new MemoryStorage());
    const theme = await library.generate({ name: "Cache", seed: "#A78BFA" });
    const cache = new CompilationCache();
    const expected = createRuntimeCustomizations(compileVariant(theme.palette, "Dusk").theme);
    const first = cache.get(theme, "Dusk");
    first["editor.tokenColorCustomizations"]["[CHROMATIC Custom]"].textMateRules[0].scope.push("modified");
    first["editor.semanticTokenColorCustomizations"]["[CHROMATIC Custom]"].rules["function.declaration"].bold = false;
    first["workbench.colorCustomizations"]["[CHROMATIC Custom]"]["editor.background"] = "#FFFFFF";
    assert.deepEqual(cache.get(theme, "Dusk"), expected);
});

test("library save, retrieval and snapshot retain nested copy isolation", async () => {
    const storage = new MemoryStorage();
    const library = new ThemeLibrary(storage);
    const original = await library.generate({ name: "Round Two", seed: "#A78BFA", languages: ["go"] });
    const expected = structuredClone(original);
    original.palette.syntax.keyword = "#000000";
    original.palette.languages.push("rust");
    original.generation!.darkness = 0;
    const read = await library.get(expected.id);
    assert.deepEqual(read, expected);
    read!.palette.languages.push("python");
    const snapshot = await library.snapshot();
    snapshot.themes[0].palette.syntax.keyword = "#000000";
    const saved = await storage.load() as typeof snapshot;
    saved.themes[0].palette.name = "External";
    assert.deepEqual(await library.get(expected.id), expected);
    const reloaded = new ThemeLibrary(storage);
    assert.deepEqual(await reloaded.get(expected.id), expected);
});

test("runtime compiler copies all nested theme customizations", async () => {
    const library = new ThemeLibrary(new MemoryStorage());
    const saved = await library.generate({ name: "Runtime Copies", seed: "#79C9D5" });
    const compiled = compileVariant(saved.palette, "Dusk").theme;
    const original = structuredClone(compiled);
    const target = "[CHROMATIC Custom]";
    const result = createRuntimeCustomizations(compiled);
    result["workbench.colorCustomizations"][target]["editor.background"] = "#FFFFFF";
    result["editor.tokenColorCustomizations"][target].textMateRules[0].scope.push("external");
    result["editor.tokenColorCustomizations"][target].textMateRules[0].settings.foreground = "#FFFFFF";
    result["editor.semanticTokenColorCustomizations"][target].rules["function.declaration"].bold = false;
    result["editor.semanticTokenColorCustomizations"][target].rules["method.declaration"].bold = false;
    result["editor.semanticTokenColorCustomizations"][target].rules.comment.italic = false;
    result["editor.semanticTokenColorCustomizations"][target].rules["*.deprecated"].strikethrough = false;
    assert.deepEqual(compiled, original);
});

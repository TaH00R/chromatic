import { test } from "node:test";
import assert from "node:assert/strict";

import { palettes } from "../src/palettes";
import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";
import { compileVariant } from "../src/core/theme-compiler";

for (const palette of palettes) {
    test(`customizes ${palette.name} independently`, async () => {
        const library = new ThemeLibrary(new MemoryStorage());
        const original = structuredClone(palette);

        const saved = await library.create({
            palette: {
                ...structuredClone(palette),
                name: `${palette.name} Custom`
            },
            preferredVariant: "Dusk"
        });

        assert.notEqual(saved.id, palette.id);
        assert.equal(saved.palette.id, saved.id);
        assert.deepEqual(saved.palette.syntax, palette.syntax);
        assert.deepEqual(palette, original);
    });

    test(`edits ${palette.name} without changing the original`, async () => {
        const library = new ThemeLibrary(new MemoryStorage());
        const original = structuredClone(palette);

        const saved = await library.create({
            palette: structuredClone(palette)
        });

        const updated = await library.update(saved.id, {
            name: `${palette.name} Modified`,
            preferredVariant: "Deep",
            expectedRevision: saved.revision
        });

        assert.equal(updated.palette.name, `${palette.name} Modified`);
        assert.equal(updated.preferredVariant, "Deep");
        assert.equal(updated.revision, saved.revision + 1);
        assert.deepEqual(palette, original);
    });

    test(`persists customized ${palette.name}`, async () => {
        const storage = new MemoryStorage();
        const library = new ThemeLibrary(storage);

        const saved = await library.create({
            palette: structuredClone(palette),
            preferredVariant: "Mist"
        });

        const restored = await new ThemeLibrary(storage).get(saved.id);

        assert.deepEqual(restored, saved);
    });

    test(`compiles customized ${palette.name}`, async () => {
        const library = new ThemeLibrary(new MemoryStorage());

        const saved = await library.create({
            palette: {
                ...structuredClone(palette),
                name: `${palette.name} Custom`
            }
        });

        for (const variant of ["Mist", "Dusk", "Deep"] as const) {
            const compiled = compileVariant(saved.palette, variant);

            assert.ok(compiled.theme.colors);
            assert.ok(compiled.theme.tokenColors.length > 0);
            assert.ok(compiled.theme.semanticTokenColors);
        }
    });

    test(`removing customized ${palette.name} preserves the bundled palette`, async () => {
        const library = new ThemeLibrary(new MemoryStorage());
        const original = structuredClone(palette);

        const saved = await library.create({
            palette: structuredClone(palette)
        });

        assert.equal(await library.remove(saved.id), true);
        assert.equal(await library.count(), 0);
        assert.deepEqual(palette, original);
    });
}
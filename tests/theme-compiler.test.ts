
import { test } from "node:test";
import assert from "node:assert/strict";

import { buildPalette } from "../src/core/palette-builder";
import { palettes } from "../src/palettes";

import {
    compileTheme,
    compileVariant,
    compileVariants,
    createRuntimeCustomizations,
    serializeTheme,
    CUSTOM_THEME_LABEL
} from "../src/core/theme-compiler";

import { generateWorkbench } from "../src/core/workbench";
import { generateTextMate } from "../src/core/textmate";
import { generateSemantic } from "../src/core/semantic";

import type {
    Palette,
    Variant
} from "../src/types";

function createPalette() {
    return buildPalette({
        name: "Compiler Test",
        seed: "#A78BFA",
        harmony: "triadic"
    });
}

test("compiles a complete VS Code theme", () => {
    const palette = createPalette();

    const theme = compileTheme(palette);

    assert.equal(theme.name, palette.name);
    assert.equal(theme.type, "dark");
    assert.equal(theme.semanticHighlighting, true);

    assert.equal(
        theme.$schema,
        "vscode://schemas/color-theme"
    );
});

test("compiles correct editor colours", () => {
    const palette = createPalette();

    const theme = compileTheme(palette);

    assert.equal(
        theme.colors["editor.background"],
        palette.background
    );

    assert.equal(
        theme.colors["editor.foreground"],
        palette.foreground
    );
});

test("generates workbench colours", () => {
    const palette = createPalette();

    assert.deepEqual(
        compileTheme(palette).colors,
        generateWorkbench(palette)
    );
});

test("generates TextMate rules", () => {
    const palette = createPalette();

    assert.deepEqual(
        compileTheme(palette).tokenColors,
        generateTextMate(palette)
    );
});

test("generates semantic token rules", () => {
    const palette = createPalette();

    assert.deepEqual(
        compileTheme(palette).semanticTokenColors,
        generateSemantic(palette)
    );
});

test("compiles all three variants", () => {
    const variants = compileVariants(
        createPalette()
    );

    assert.equal(variants.length, 3);

    assert.deepEqual(
        variants.map(entry => entry.variant),
        ["Mist", "Dusk", "Deep"]
    );
});

test("compiles an individual variant", () => {
    const result = compileVariant(
        createPalette(),
        "Deep"
    );

    assert.equal(result.variant, "Deep");

    assert.ok(
        result.theme.name.endsWith("Deep")
    );
});

test("rejects invalid variants", () => {
    assert.throws(() => {
        compileVariant(
            createPalette(),
            "Invalid" as Variant
        );
    });
});

test("serializes a theme as valid JSON", () => {
    const theme = compileTheme(
        createPalette()
    );

    assert.deepEqual(
        JSON.parse(serializeTheme(theme)),
        theme
    );
});

test("supports compact serialization", () => {
    const theme = compileTheme(
        createPalette()
    );

    const pretty = serializeTheme(theme);
    const compact = serializeTheme(theme, false);

    assert.ok(compact.length < pretty.length);

    assert.deepEqual(
        JSON.parse(compact),
        theme
    );
});

test("creates all three runtime settings", () => {
    const theme = compileTheme(
        createPalette()
    );

    const settings =
        createRuntimeCustomizations(theme);

    assert.equal(
        Object.keys(settings).length,
        3
    );

    assert.ok(
        settings["workbench.colorCustomizations"]
    );

    assert.ok(
        settings["editor.tokenColorCustomizations"]
    );

    assert.ok(
        settings[
            "editor.semanticTokenColorCustomizations"
        ]
    );
});

test("scopes workbench customizations correctly", () => {
    const theme = compileTheme(
        createPalette()
    );

    const settings =
        createRuntimeCustomizations(theme);

    const scope = `[${CUSTOM_THEME_LABEL}]`;

    assert.deepEqual(
        settings["workbench.colorCustomizations"][scope],
        theme.colors
    );
});

test("scopes TextMate rules correctly", () => {
    const theme = compileTheme(
        createPalette()
    );

    const settings =
        createRuntimeCustomizations(theme);

    const scope = `[${CUSTOM_THEME_LABEL}]`;

    assert.deepEqual(
        settings["editor.tokenColorCustomizations"][scope]
            .textMateRules,
        theme.tokenColors
    );
});

test("scopes semantic rules correctly", () => {
    const theme = compileTheme(
        createPalette()
    );

    const settings =
        createRuntimeCustomizations(theme);

    const scope = `[${CUSTOM_THEME_LABEL}]`;

    const semantic =
        settings[
            "editor.semanticTokenColorCustomizations"
        ][scope];

    assert.equal(semantic.enabled, true);

    assert.deepEqual(
        semantic.rules,
        theme.semanticTokenColors
    );
});

test("supports a different runtime theme target", () => {
    const theme = compileTheme(
        createPalette()
    );

    const settings =
        createRuntimeCustomizations(
            theme,
            "Personal Theme"
        );

    assert.ok(
        settings["workbench.colorCustomizations"][
            "[Personal Theme]"
        ]
    );
});

test("rejects unsafe runtime theme targets", () => {
    const theme = compileTheme(
        createPalette()
    );

    for (const target of ["", " ", "*", "[Other]"]) {
        assert.throws(() => {
            createRuntimeCustomizations(
                theme,
                target
            );
        });
    }
});

test("runtime customizations use independent copies", () => {
    const theme = compileTheme(
        createPalette()
    );

    const settings =
        createRuntimeCustomizations(theme);

    const scope = `[${CUSTOM_THEME_LABEL}]`;

    assert.notStrictEqual(
        settings["workbench.colorCustomizations"][scope],
        theme.colors
    );

    assert.notStrictEqual(
        settings["editor.tokenColorCustomizations"][scope]
            .textMateRules,
        theme.tokenColors
    );

    assert.notStrictEqual(
        settings[
            "editor.semanticTokenColorCustomizations"
        ][scope].rules,
        theme.semanticTokenColors
    );
});

test("compilation does not mutate input palettes", () => {
    const palette = createPalette();

    const original = structuredClone(palette);

    compileTheme(palette);
    compileVariants(palette);

    assert.deepEqual(palette, original);
});

test("theme compilation is deterministic", () => {
    const palette = createPalette();

    assert.deepEqual(
        compileTheme(palette),
        compileTheme(palette)
    );
});

test("rejects malformed palettes", () => {
    assert.throws(() => {
        compileTheme({} as Palette);
    });
});

for (const palette of palettes) {
    test(`compiles all ${palette.name} variants`, () => {
        const variants = compileVariants(palette);

        assert.equal(variants.length, 3);

        for (const entry of variants) {
            assert.ok(
                Object.keys(entry.theme.colors).length > 0
            );

            assert.ok(
                entry.theme.tokenColors.length > 0
            );

            assert.ok(
                Object.keys(
                    entry.theme.semanticTokenColors
                ).length > 0
            );

            assert.deepEqual(
                JSON.parse(
                    serializeTheme(entry.theme)
                ),
                entry.theme
            );
        }
    });
}

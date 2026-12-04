import { test } from "node:test";
import assert from "node:assert/strict";

import { encodeTheme, decodeTheme } from "../src/custom/transfer";
import { buildPalette } from "../src/core/palette-builder";
import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";
import { contrastRatio, requiredContrast } from "../src/core/contrast";
import { syntaxRoles } from "../src/custom/validator";
import { compileVariant, serializeTheme } from "../src/core/theme-compiler";

import type { SavedTheme } from "../src/custom/types";
import type { Variant } from "../src/types";

function createTheme(
    variant: Variant = "Dusk"
): SavedTheme {
    const palette = buildPalette({
        id: "custom-transfer-test",
        name: "Transfer Test",
        seed: "#A78BFA",
        languages: ["go", "rust", "markdown"]
    });

    return {
        id: palette.id,
        palette,
        generation: {
            seed: "#A78BFA",
            harmony: "analogous",
            darkness: 0.5,
            saturation: 0.6
        },
        preferredVariant: variant,
        favorite: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        revision: 1
    };
}

function nativePayload(theme = createTheme()) {
    return {
        format: "chromatic-theme",
        version: 1,
        theme
    };
}

function vscodePayload() {
    return {
        name: "Imported Dark Theme",
        type: "dark",
        colors: {
            "editor.background": "#101018",
            "editor.foreground": "#E0E0E0"
        },
        semanticTokenColors: {
            keyword: "#C4B5FD",
            function: "#A5D8FF"
        },
        tokenColors: [
            {
                scope: "string",
                settings: {
                    foreground: "#A8E6A3"
                }
            }
        ]
    };
}

test("exports the native format identifier", () => {
    const payload = JSON.parse(encodeTheme(createTheme()));

    assert.equal(payload.format, "chromatic-theme");
});

test("exports schema version one", () => {
    const payload = JSON.parse(encodeTheme(createTheme()));

    assert.equal(payload.version, 1);
});

test("exports the complete saved theme", () => {
    const theme = createTheme();
    const payload = JSON.parse(encodeTheme(theme));

    assert.deepEqual(payload.theme, theme);
});

test("native round trip preserves the palette", () => {
    const theme = createTheme();

    const imported = decodeTheme(encodeTheme(theme));

    assert.deepEqual(imported.palette, theme.palette);
});

test("native round trip preserves generation preferences", () => {
    const theme = createTheme();

    const imported = decodeTheme(encodeTheme(theme));

    assert.deepEqual(imported.generation, theme.generation);
});

test("native round trip preserves favorite status", () => {
    const theme = createTheme();

    const imported = decodeTheme(encodeTheme(theme));

    assert.equal(imported.favorite, true);
});

for (const variant of ["Mist", "Dusk", "Deep"] as const) {
    test(`native round trip preserves ${variant}`, () => {
        const theme = createTheme(variant);

        const imported = decodeTheme(encodeTheme(theme));

        assert.equal(imported.preferredVariant, variant);
    });
}

test("export does not mutate the original theme", () => {
    const theme = createTheme();
    const original = structuredClone(theme);

    encodeTheme(theme);

    assert.deepEqual(theme, original);
});

test("imports create independent palette objects", () => {
    const theme = createTheme();
    const imported = decodeTheme(encodeTheme(theme));

    imported.palette.name = "Modified";

    assert.equal(theme.palette.name, "Transfer Test");
});

test("repeated imports create independent objects", () => {
    const encoded = encodeTheme(createTheme());

    const first = decodeTheme(encoded);
    const second = decodeTheme(encoded);

    first.palette.name = "Modified";

    assert.equal(second.palette.name, "Transfer Test");
});

test("native import accepts a UTF-8 BOM", () => {
    const encoded = "\uFEFF" + encodeTheme(createTheme());

    const imported = decodeTheme(encoded);

    assert.equal(imported.palette.name, "Transfer Test");
});

test("rejects malformed JSON", () => {
    assert.throws(() => decodeTheme("{invalid"));
});

test("rejects empty input", () => {
    assert.throws(() => decodeTheme(""));
});

for (const value of [null, [], 42, true, "theme"]) {
    test(`rejects non-object input: ${JSON.stringify(value)}`, () => {
        assert.throws(() => decodeTheme(JSON.stringify(value)));
    });
}

test("rejects oversized input", () => {
    assert.throws(
        () => decodeTheme(" ".repeat(2_000_001)),
        /size limit/i
    );
});

test("rejects unsupported native versions", () => {
    const payload = {
        ...nativePayload(),
        version: 2
    };

    assert.throws(
        () => decodeTheme(JSON.stringify(payload)),
        /unsupported theme version/i
    );
});

test("rejects missing native theme data", () => {
    assert.throws(() => decodeTheme(JSON.stringify({
        format: "chromatic-theme",
        version: 1
    })));
});

test("rejects invalid saved identifiers", () => {
    const payload = nativePayload();

    payload.theme.id = "../invalid";

    assert.throws(() => decodeTheme(JSON.stringify(payload)));
});

test("rejects mismatched palette identifiers", () => {
    const payload = nativePayload();

    payload.theme.palette.id = "custom-different";

    assert.throws(() => decodeTheme(JSON.stringify(payload)));
});

test("rejects malformed native palette colors", () => {
    const payload = nativePayload();

    const invalid = {
        ...payload,
        theme: {
            ...payload.theme,
            palette: {
                ...payload.theme.palette,
                background: "invalid"
            }
        }
    };

    assert.throws(() => decodeTheme(JSON.stringify(invalid)));
});

test("rejects invalid native variants", () => {
    const payload = nativePayload();

    const invalid = {
        ...payload,
        theme: {
            ...payload.theme,
            preferredVariant: "Invalid"
        }
    };

    assert.throws(() => decodeTheme(JSON.stringify(invalid)));
});

test("rejects invalid generation preferences", () => {
    const payload = nativePayload();

    const invalid = {
        ...payload,
        theme: {
            ...payload.theme,
            generation: {
                seed: "invalid"
            }
        }
    };

    assert.throws(() => decodeTheme(JSON.stringify(invalid)));
});

test("rejects invalid saved themes during export", () => {
    const theme = createTheme();

    theme.id = "invalid";

    assert.throws(() => encodeTheme(theme));
});

test("imports a standalone dark VS Code theme", () => {
    const imported = decodeTheme(
        JSON.stringify(vscodePayload())
    );

    assert.equal(imported.palette.name, "Imported Dark Theme");
    assert.equal(imported.palette.background, "#101018");
});

test("VS Code import defaults to Dusk", () => {
    const imported = decodeTheme(
        JSON.stringify(vscodePayload())
    );

    assert.equal(imported.preferredVariant, "Dusk");
});

test("imports semantic keyword colors", () => {
    const imported = decodeTheme(
        JSON.stringify(vscodePayload())
    );

    assert.equal(
        imported.palette.syntax.keyword,
        "#C4B5FD"
    );
});

test("imports TextMate string colors", () => {
    const imported = decodeTheme(
        JSON.stringify(vscodePayload())
    );

    assert.equal(
        imported.palette.syntax.string,
        "#A8E6A3"
    );
});

test("semantic colors take precedence over TextMate colors", () => {
    const payload = vscodePayload();

    const imported = decodeTheme(JSON.stringify({
        ...payload,
        tokenColors: [
            {
                scope: "keyword",
                settings: {
                    foreground: "#FFAAAA"
                }
            }
        ]
    }));

    assert.equal(
        imported.palette.syntax.keyword,
        "#C4B5FD"
    );
});

test("imports object-based semantic colors", () => {
    const imported = decodeTheme(JSON.stringify({
        ...vscodePayload(),
        semanticTokenColors: {
            keyword: {
                foreground: "#C4B5FD",
                bold: true
            }
        }
    }));

    assert.equal(
        imported.palette.syntax.keyword,
        "#C4B5FD"
    );
});

test("imports array-based TextMate scopes", () => {
    const imported = decodeTheme(JSON.stringify({
        ...vscodePayload(),
        tokenColors: [
            {
                scope: ["string", "string.quoted"],
                settings: {
                    foreground: "#A8E6A3"
                }
            }
        ]
    }));

    assert.equal(
        imported.palette.syntax.string,
        "#A8E6A3"
    );
});

test("imports comma-separated TextMate scopes", () => {
    const imported = decodeTheme(JSON.stringify({
        ...vscodePayload(),
        tokenColors: [
            {
                scope: "string, string.quoted",
                settings: {
                    foreground: "#A8E6A3"
                }
            }
        ]
    }));

    assert.equal(
        imported.palette.syntax.string,
        "#A8E6A3"
    );
});

test("rejects unsupported light themes", () => {
    assert.throws(() => decodeTheme(JSON.stringify({
        ...vscodePayload(),
        type: "light"
    })));
});

test("rejects themes requiring external includes", () => {
    assert.throws(() => decodeTheme(JSON.stringify({
        ...vscodePayload(),
        include: "./base-theme.json"
    })));
});

test("rejects missing editor backgrounds", () => {
    assert.throws(() => decodeTheme(JSON.stringify({
        name: "Invalid",
        colors: {}
    })));
});

test("rejects malformed editor backgrounds", () => {
    assert.throws(() => decodeTheme(JSON.stringify({
        ...vscodePayload(),
        colors: {
            "editor.background": "invalid"
        }
    })));
});

test("provides a fallback theme name", () => {
    const imported = decodeTheme(JSON.stringify({
        colors: {
            "editor.background": "#101018"
        }
    }));

    assert.equal(imported.palette.name, "Imported theme");
});

test("limits imported theme names", () => {
    const imported = decodeTheme(JSON.stringify({
        ...vscodePayload(),
        name: "A".repeat(200)
    }));

    assert.equal(imported.palette.name.length, 100);
});

test("corrects unreadable imported syntax colors", () => {
    const imported = decodeTheme(JSON.stringify({
        ...vscodePayload(),
        semanticTokenColors: {
            keyword: "#111119",
            function: "#101018",
            comment: "#12121A"
        }
    }));

    for (const role of syntaxRoles) {
        assert.ok(
            contrastRatio(
                imported.palette.syntax[role],
                imported.palette.background
            ) >= requiredContrast(role),
            `Insufficient contrast for ${role}`
        );
    }
});

test("corrects unreadable editor foregrounds", () => {
    const imported = decodeTheme(JSON.stringify({
        ...vscodePayload(),
        colors: {
            "editor.background": "#101018",
            "editor.foreground": "#111119"
        }
    }));

    assert.ok(
        contrastRatio(
            imported.palette.foreground,
            imported.palette.background
        ) >= 7
    );
});

test("VS Code export produces valid JSON", () => {
    const theme = createTheme();

    const exported = serializeTheme(
        compileVariant(
            theme.palette,
            theme.preferredVariant
        ).theme
    );

    const parsed = JSON.parse(exported);

    assert.ok(parsed.colors);
    assert.ok(Array.isArray(parsed.tokenColors));
});

test("exported VS Code themes can be imported", () => {
    const theme = createTheme();

    const exported = serializeTheme(
        compileVariant(
            theme.palette,
            theme.preferredVariant
        ).theme
    );

    const imported = decodeTheme(exported);

    assert.ok(imported.palette.name);
    assert.ok(imported.palette.background);
});

test("imported themes can be saved in the library", async () => {
    const library = new ThemeLibrary(new MemoryStorage());

    const imported = decodeTheme(
        encodeTheme(createTheme())
    );

    const saved = await library.create(imported);

    assert.equal(saved.palette.name, "Transfer Test");
    assert.equal(saved.preferredVariant, "Dusk");
    assert.equal(saved.favorite, true);
});

test("importing the same theme twice creates unique identities", async () => {
    const library = new ThemeLibrary(new MemoryStorage());
    const encoded = encodeTheme(createTheme());

    const first = await library.create(decodeTheme(encoded));
    const second = await library.create(decodeTheme(encoded));

    assert.notEqual(first.id, second.id);

    const themes = await library.list();

    assert.equal(themes.length, 2);
});

test("imported themes survive library recreation", async () => {
    const storage = new MemoryStorage();
    const library = new ThemeLibrary(storage);

    const saved = await library.create(
        decodeTheme(encodeTheme(createTheme()))
    );

    const recreated = new ThemeLibrary(storage);
    const restored = await recreated.get(saved.id);

    assert.deepEqual(restored, saved);
});
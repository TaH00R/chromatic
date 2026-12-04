import { test } from "node:test";
import assert from "node:assert/strict";

import { palettes } from "../src/palettes";

import {
    resolveTheme,
    resolveFamily,
    resolveVariant,
    isLanguageEnabled
} from "../src/runtime/resolver";

import type {
    ChromaticConfiguration
} from "../src/runtime/types";

function createConfig(
    overrides: Partial<ChromaticConfiguration> = {}
): ChromaticConfiguration {
    return {
        enabled: true,
        defaultVariant: "Dusk",
        switchDelay: 80,
        enabledLanguages: palettes.flatMap(
            palette => palette.languages
        ),
        languageThemes: {},
        languageVariants: {},
        ignoreLanguages: [],
        showStatusBar: true,
        ...overrides
    };
}

for (const palette of palettes) {
    for (const language of palette.languages) {
        test(`${language} resolves to ${palette.name}`, () => {
            const theme = resolveTheme(
                language,
                createConfig()
            );

            assert.equal(
                theme?.label,
                `CHROMATIC ${palette.name} Dusk`
            );
        });
    }
}

test("unsupported languages do not resolve", () => {
    assert.equal(
        resolveTheme("unknown", createConfig()),
        undefined
    );
});

test("ignored languages do not resolve", () => {
    const config = createConfig({
        ignoreLanguages: ["rust"]
    });

    assert.equal(
        resolveTheme("rust", config),
        undefined
    );
});

test("excluded languages do not trigger switching", () => {
    const config = createConfig({
        enabledLanguages: ["go", "rust"]
    });

    assert.equal(
        resolveTheme("python", config),
        undefined
    );
});

test("empty allowlist disables all language resolution", () => {
    const config = createConfig({
        enabledLanguages: []
    });

    assert.equal(
        resolveTheme("go", config),
        undefined
    );
});

test("selected languages remain enabled", () => {
    const config = createConfig({
        enabledLanguages: ["go"]
    });

    assert.ok(isLanguageEnabled("go", config));
    assert.equal(isLanguageEnabled("rust", config), false);
});

test("custom family mappings override defaults", () => {
    const config = createConfig({
        languageThemes: {
            rust: "Canopy"
        }
    });

    assert.equal(
        resolveFamily("rust", config),
        "Canopy"
    );
});

test("invalid family mappings fall back safely", () => {
    const config = createConfig({
        languageThemes: {
            rust: "Unknown"
        }
    });

    assert.equal(
        resolveFamily("rust", config),
        "Oxide"
    );
});

test("family mappings are case insensitive", () => {
    const config = createConfig({
        languageThemes: {
            rust: "glacier"
        }
    });

    assert.equal(
        resolveFamily("rust", config),
        "Glacier"
    );
});

test("language variant overrides the default variant", () => {
    const config = createConfig({
        defaultVariant: "Mist",
        languageVariants: {
            rust: "Deep"
        }
    });

    assert.equal(
        resolveVariant("rust", config),
        "Deep"
    );
});

test("languages without overrides inherit the default", () => {
    const config = createConfig({
        defaultVariant: "Deep"
    });

    assert.equal(
        resolveVariant("go", config),
        "Deep"
    );
});

test("changing default variant preserves language overrides", () => {
    const config = createConfig({
        languageVariants: {
            rust: "Deep"
        }
    });

    config.defaultVariant = "Mist";

    assert.equal(
        resolveTheme("rust", config)?.label,
        "CHROMATIC Oxide Deep"
    );

    assert.equal(
        resolveTheme("go", config)?.label,
        "CHROMATIC Glacier Mist"
    );
});

test("changing default variant preserves enabled state", () => {
    const config = createConfig();

    config.defaultVariant = "Deep";

    resolveTheme("rust", config);

    assert.equal(config.enabled, true);
});

test("variant preferences survive configuration toggles", () => {
    const config = createConfig({
        languageVariants: {
            rust: "Deep"
        }
    });

    config.enabled = false;
    config.enabled = true;

    assert.equal(
        resolveTheme("rust", config)?.label,
        "CHROMATIC Oxide Deep"
    );
});

test("resetting a language variant restores the default", () => {
    const config = createConfig({
        defaultVariant: "Mist",
        languageVariants: {
            rust: "Deep"
        }
    });

    delete config.languageVariants.rust;

    assert.equal(
        resolveTheme("rust", config)?.label,
        "CHROMATIC Oxide Mist"
    );
});

test("theme resolution does not mutate configuration", () => {
    const config = createConfig();
    const original = JSON.stringify(config);

    resolveTheme("go", config);
    resolveTheme("rust", config);
    resolveTheme("python", config);

    assert.equal(
        JSON.stringify(config),
        original
    );
});

test("React language modes can be enabled independently", () => {
    const config = createConfig({
        enabledLanguages: ["javascriptreact"]
    });

    assert.equal(
        resolveTheme("javascript", config),
        undefined
    );

    assert.equal(
        resolveTheme("javascriptreact", config)?.label,
        "CHROMATIC Frost Dusk"
    );
});

for (const language of [
    "markdown",
    "json",
    "jsonc",
    "yaml",
    "toml",
    "plaintext"
]) {
    test(`${language} respects explicit exclusions`, () => {
        const config = createConfig({
            ignoreLanguages: [language]
        });

        assert.equal(
            isLanguageEnabled(language, config),
            false
        );

        assert.equal(
            resolveTheme(language, config),
            undefined
        );
    });
}
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    resolveThemeSelection
} from "../src/runtime/unified-resolver";

import {
    normalizeAssignments
} from "../src/runtime/assignments";

import {
    ThemeLibrary
} from "../src/custom/library";

import {
    MemoryStorage
} from "../src/custom/storage";

import type {
    ChromaticConfiguration
} from "../src/runtime/types";

const config: ChromaticConfiguration = {
    enabled: true,
    defaultVariant: "Dusk",
    switchDelay: 40,
    enabledLanguages: [
        "go",
        "rust",
        "python",
        "typescript",
        "cpp"
    ],
    languageThemes: {},
    languageVariants: {},
    ignoreLanguages: [
        "json",
        "markdown",
        "plaintext"
    ],
    showStatusBar: true
};

async function setup() {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const theme =
        await library.generate({
            name: "Nordic Ocean",
            seed: "#79C9D5"
        });

    return {
        library,
        theme
    };
}

test("resolves an assigned custom theme", async () => {
    const {
        library,
        theme
    } = await setup();

    const result =
        await resolveThemeSelection(
            "go",
            config,
            {
                go: {
                    themeId: theme.id,
                    variant: "Deep"
                }
            },
            library
        );

    assert.equal(
        result?.kind,
        "custom"
    );

    if (result?.kind === "custom") {
        assert.equal(
            result.theme.id,
            theme.id
        );

        assert.equal(
            result.variant,
            "Deep"
        );
    }
});

test("uses saved preferred variants", async () => {
    const {
        library,
        theme
    } = await setup();

    await library.update(
        theme.id,
        {
            preferredVariant: "Mist"
        }
    );

    const result =
        await resolveThemeSelection(
            "go",
            config,
            {
                go: {
                    themeId: theme.id
                }
            },
            library
        );

    assert.equal(
        result?.variant,
        "Mist"
    );
});

test("custom assignment overrides built-in mapping", async () => {
    const {
        library,
        theme
    } = await setup();

    const result =
        await resolveThemeSelection(
            "go",
            {
                ...config,
                languageThemes: {
                    go: "Oxide"
                }
            },
            {
                go: {
                    themeId: theme.id
                }
            },
            library
        );

    assert.equal(
        result?.kind,
        "custom"
    );
});

test("falls back to native themes", async () => {
    const result =
        await resolveThemeSelection(
            "go",
            config,
            {}
        );

    assert.equal(
        result?.kind,
        "native"
    );

    if (result?.kind === "native") {
        assert.equal(
            result.label,
            "CHROMATIC Glacier Dusk"
        );
    }
});

test("falls back when the assigned theme is missing", async () => {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const result =
        await resolveThemeSelection(
            "rust",
            config,
            {
                rust: {
                    themeId: "custom-missing"
                }
            },
            library
        );

    assert.equal(
        result?.kind,
        "native"
    );

    if (result?.kind === "native") {
        assert.equal(
            result.label,
            "CHROMATIC Oxide Dusk"
        );
    }
});

test("falls back when a saved theme is deleted", async () => {
    const {
        library,
        theme
    } = await setup();

    await library.remove(theme.id);

    const result =
        await resolveThemeSelection(
            "python",
            config,
            {
                python: {
                    themeId: theme.id
                }
            },
            library
        );

    assert.equal(
        result?.kind,
        "native"
    );
});

test("renaming does not invalidate assignments", async () => {
    const {
        library,
        theme
    } = await setup();

    await library.rename(
        theme.id,
        "Ocean Renamed"
    );

    const result =
        await resolveThemeSelection(
            "go",
            config,
            {
                go: {
                    themeId: theme.id
                }
            },
            library
        );

    assert.equal(
        result?.kind,
        "custom"
    );

    if (result?.kind === "custom") {
        assert.equal(
            result.theme.palette.name,
            "Ocean Renamed"
        );
    }
});

test("disabling automatic switching prevents resolution", async () => {
    const result =
        await resolveThemeSelection(
            "go",
            {
                ...config,
                enabled: false
            },
            {}
        );

    assert.equal(
        result,
        undefined
    );
});

test("disabled languages cannot resolve custom themes", async () => {
    const {
        library,
        theme
    } = await setup();

    const result =
        await resolveThemeSelection(
            "go",
            {
                ...config,
                enabledLanguages: []
            },
            {
                go: {
                    themeId: theme.id
                }
            },
            library
        );

    assert.equal(
        result,
        undefined
    );
});

test("ignored languages cannot resolve custom themes", async () => {
    const {
        library,
        theme
    } = await setup();

    const result =
        await resolveThemeSelection(
            "go",
            {
                ...config,
                ignoreLanguages: ["go"]
            },
            {
                go: {
                    themeId: theme.id
                }
            },
            library
        );

    assert.equal(
        result,
        undefined
    );
});

test("unsupported languages remain unchanged", async () => {
    const result =
        await resolveThemeSelection(
            "unknown-language",
            config,
            {}
        );

    assert.equal(
        result,
        undefined
    );
});

test("supports different variants for the same saved theme", async () => {
    const {
        library,
        theme
    } = await setup();

    const assignments = {
        go: {
            themeId: theme.id,
            variant: "Deep" as const
        },
        rust: {
            themeId: theme.id,
            variant: "Mist" as const
        }
    };

    const go =
        await resolveThemeSelection(
            "go",
            config,
            assignments,
            library
        );

    const rust =
        await resolveThemeSelection(
            "rust",
            config,
            assignments,
            library
        );

    assert.equal(
        go?.variant,
        "Deep"
    );

    assert.equal(
        rust?.variant,
        "Mist"
    );
});

test("preserves built-in language variant preferences", async () => {
    const result =
        await resolveThemeSelection(
            "go",
            {
                ...config,
                languageVariants: {
                    go: "Mist"
                }
            },
            {}
        );

    assert.equal(
        result?.variant,
        "Mist"
    );
});

test("ignores invalid normalized assignments", async () => {
    const result =
        await resolveThemeSelection(
            "go",
            config,
            normalizeAssignments({
                go: {
                    themeId: "invalid"
                }
            })
        );

    assert.equal(
        result?.kind,
        "native"
    );
});

test("does not load the library for native themes", async () => {
    let reads = 0;

    const library = {
        async get() {
            reads++;
            return undefined;
        }
    };

    await resolveThemeSelection(
        "go",
        config,
        {},
        library
    );

    assert.equal(
        reads,
        0
    );
});

test("propagates storage failures", async () => {
    const library = {
        async get(): Promise<never> {
            throw new Error(
                "Storage unavailable"
            );
        }
    };

    await assert.rejects(
        resolveThemeSelection(
            "go",
            config,
            {
                go: {
                    themeId: "custom-ocean"
                }
            },
            library
        ),
        /Storage unavailable/
    );
});

test("falls back without an available library", async () => {
    const result =
        await resolveThemeSelection(
            "go",
            config,
            {
                go: {
                    themeId: "custom-ocean"
                }
            }
        );

    assert.equal(
        result?.kind,
        "native"
    );
});
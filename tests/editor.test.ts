import { test } from "node:test";

import assert from "node:assert/strict";

import {
    createEditorState,
    editSavedTheme,
    isColorRole,
    getColor,
    setColor,
    updateColor,
    toggleColorLock,
    resetColor,
    resetColors,
    renameDraft,
    regenerateColors,
    randomizeColors,
    correctContrast,
    changeEditorVariant,
    measurePalette,
    previewEditor,
    canSaveEditor
} from "../src/studio/editor";

import {
    colorRoles
} from "../src/studio/editor-types";

import {
    ThemeLibrary
} from "../src/custom/library";

import {
    MemoryStorage
} from "../src/custom/storage";

import type {
    PaletteOptions
} from "../src/custom/types";

import type {
    HexColor,
    Variant
} from "../src/types";

const options: PaletteOptions = {
    name: "Advanced Theme",
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.7,
    saturation: 0.6
};

function setup() {
    return createEditorState(
        options
    );
}

test("creates an editor state", () => {
    const state = setup();

    assert.equal(
        state.palette.name,
        "Advanced Theme"
    );

    assert.equal(
        state.variant,
        "Dusk"
    );

    assert.deepEqual(
        state.locks,
        []
    );
});

test("supports fifteen editable colours", () => {
    assert.equal(
        colorRoles.length,
        15
    );
});

test("recognizes all valid colour roles", () => {
    for (const role of colorRoles) {
        assert.equal(
            isColorRole(role),
            true
        );
    }
});

test("rejects invalid colour roles", () => {
    for (
        const role of [
            "",
            null,
            42,
            "invalid",
            "__proto__"
        ]
    ) {
        assert.equal(
            isColorRole(role),
            false
        );
    }
});

test("initial palette and baseline are isolated", () => {
    const state = setup();

    state.palette.background =
        "#111111";

    assert.notEqual(
        state.palette.background,
        state.baseline.background
    );
});

test("rejects invalid hexadecimal colours", () => {
    assert.throws(() => {
        setColor(
            setup().palette,
            "keyword",
            "#invalid" as HexColor
        );
    });
});

test("supports colour locking", () => {
    const state =
        toggleColorLock(
            setup(),
            "keyword"
        );

    assert.deepEqual(
        state.locks,
        ["keyword"]
    );
});

test("supports unlocking colours", () => {
    const locked =
        toggleColorLock(
            setup(),
            "keyword"
        );

    const unlocked =
        toggleColorLock(
            locked,
            "keyword"
        );

    assert.deepEqual(
        unlocked.locks,
        []
    );
});

test("rejects edits to locked colours", () => {
    const locked =
        toggleColorLock(
            setup(),
            "keyword"
        );

    assert.throws(() => {
        updateColor(
            locked,
            "keyword",
            "#FFFFFF"
        );
    });
});

test("preserves locked colours during regeneration", () => {
    const original =
        updateColor(
            setup(),
            "keyword",
            "#FFFFFF"
        );

    const locked =
        toggleColorLock(
            original,
            "keyword"
        );

    const regenerated =
        regenerateColors(
            locked,
            {
                ...options,
                seed: "#79C9D5"
            }
        );

    assert.equal(
        regenerated.palette.syntax.keyword,
        "#FFFFFF"
    );

    assert.notEqual(
        regenerated.palette.background,
        original.palette.background
    );
});

test("preserves theme identity during regeneration", () => {
    const state = setup();

    const regenerated =
        regenerateColors(
            state,
            {
                ...options,
                name: "Other Name",
                seed: "#79C9D5"
            }
        );

    assert.equal(
        regenerated.palette.id,
        state.palette.id
    );

    assert.equal(
        regenerated.palette.name,
        state.palette.name
    );
});

test("preserves language metadata during regeneration", () => {
    const state =
        createEditorState({
            ...options,
            languages: [
                "go",
                "rust"
            ]
        });

    const regenerated =
        regenerateColors(
            state,
            {
                ...options,
                seed: "#EBA987"
            }
        );

    assert.deepEqual(
        regenerated.palette.languages,
        ["go", "rust"]
    );
});

test("regeneration refreshes the baseline", () => {
    const state =
        regenerateColors(
            setup(),
            {
                ...options,
                seed: "#79C9D5"
            }
        );

    assert.deepEqual(
        state.palette,
        state.baseline
    );
});

test("regeneration is deterministic", () => {
    const state = setup();

    const next = {
        ...options,
        seed: "#79C9D5" as HexColor
    };

    assert.deepEqual(
        regenerateColors(state, next),
        regenerateColors(state, next)
    );
});

test("resets individual colours", () => {
    const original = setup();

    const edited =
        updateColor(
            original,
            "keyword",
            "#FFFFFF"
        );

    const reset =
        resetColor(
            edited,
            "keyword"
        );

    assert.equal(
        reset.palette.syntax.keyword,
        original.palette.syntax.keyword
    );
});

test("resets all unlocked colours", () => {
    const original = setup();

    let edited =
        updateColor(
            original,
            "keyword",
            "#FFFFFF"
        );

    edited =
        updateColor(
            edited,
            "function",
            "#EEEEEE"
        );

    const reset =
        resetColors(edited);

    assert.deepEqual(
        reset.palette,
        original.palette
    );
});

test("reset preserves locked colours", () => {
    let state =
        updateColor(
            setup(),
            "keyword",
            "#FFFFFF"
        );

    state =
        toggleColorLock(
            state,
            "keyword"
        );

    assert.equal(
        resetColors(state)
            .palette.syntax.keyword,
        "#FFFFFF"
    );
});

test("renaming preserves theme identity", () => {
    const state = setup();

    const renamed =
        renameDraft(
            state,
            "Renamed Theme"
        );

    assert.equal(
        renamed.palette.name,
        "Renamed Theme"
    );

    assert.equal(
        renamed.palette.id,
        state.palette.id
    );

    assert.equal(
        renamed.options.name,
        "Renamed Theme"
    );
});

test("rejects empty theme names", () => {
    assert.throws(() => {
        renameDraft(
            setup(),
            " "
        );
    });
});

test("rejects oversized names", () => {
    assert.throws(() => {
        renameDraft(
            setup(),
            "A".repeat(101)
        );
    });
});

test("reports fourteen contrast measurements", () => {
    assert.equal(
        measurePalette(
            setup().palette
        ).length,
        14
    );
});

test("generated palettes can be saved", () => {
    assert.equal(
        canSaveEditor(setup()),
        true
    );
});

test("detects insufficient contrast", () => {
    const original = setup();

    const edited =
        updateColor(
            original,
            "keyword",
            original.palette.background
        );

    const entry =
        measurePalette(
            edited.palette
        ).find(
            item =>
                item.role === "keyword"
        );

    assert.equal(
        entry?.passed,
        false
    );

    assert.equal(
        canSaveEditor(edited),
        false
    );
});

test("corrects insufficient contrast", () => {
    const original = setup();

    const edited =
        updateColor(
            original,
            "keyword",
            original.palette.background
        );

    const result =
        correctContrast(edited);

    assert.ok(
        result.corrected.includes(
            "keyword"
        )
    );

    assert.equal(
        canSaveEditor(
            result.state
        ),
        true
    );
});

test("contrast correction preserves locked colours", () => {
    const original = setup();

    const edited =
        updateColor(
            original,
            "keyword",
            original.palette.background
        );

    const locked =
        toggleColorLock(
            edited,
            "keyword"
        );

    const result =
        correctContrast(locked);

    assert.ok(
        result.unresolved.includes(
            "keyword"
        )
    );

    assert.equal(
        result.state.palette.syntax.keyword,
        locked.palette.syntax.keyword
    );
});

test("contrast correction preserves the background", () => {
    const state = setup();

    const result =
        correctContrast(state);

    assert.equal(
        result.state.palette.background,
        state.palette.background
    );
});

test("valid colours are not unnecessarily corrected", () => {
    const state = setup();

    const result =
        correctContrast(state);

    assert.deepEqual(
        result.corrected,
        []
    );

    assert.deepEqual(
        result.state.palette,
        state.palette
    );
});

test("randomization produces valid seed colours", () => {
    const state =
        randomizeColors(
            setup()
        );

    assert.match(
        state.options.seed,
        /^#[0-9a-f]{6}$/i
    );
});

test("randomization preserves locked colours", () => {
    const state =
        toggleColorLock(
            setup(),
            "background"
        );

    const randomized =
        randomizeColors(state);

    assert.equal(
        randomized.palette.background,
        state.palette.background
    );
});

test("supports locking every colour", () => {
    let state = setup();

    for (const role of colorRoles) {
        state =
            toggleColorLock(
                state,
                role
            );
    }

    const randomized =
        randomizeColors(state);

    assert.deepEqual(
        randomized.palette,
        state.palette
    );
});

test("preview generation preserves base colours", () => {
    const state = setup();

    const original =
        structuredClone(state);

    previewEditor(state);

    assert.deepEqual(
        state,
        original
    );
});

test("rejects invalid variants", () => {
    assert.throws(() => {
        changeEditorVariant(
            setup(),
            "Invalid" as Variant
        );
    });
});

test("loads saved themes without regenerating colours", async () => {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const theme =
        await library.generate(
            options
        );

    const state =
        editSavedTheme(theme);

    assert.deepEqual(
        state.palette,
        theme.palette
    );

    assert.equal(
        state.variant,
        theme.preferredVariant
    );
});

test("saved theme editing does not mutate the original", async () => {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const theme =
        await library.generate(
            options
        );

    const original =
        structuredClone(theme);

    const state =
        editSavedTheme(theme);

    state.palette.background =
        "#111111";

    assert.deepEqual(
        theme,
        original
    );
});

test("saving edited palettes preserves saved theme identity", async () => {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const theme =
        await library.generate(
            options
        );

    const edited =
        updateColor(
            editSavedTheme(theme),
            "keyword",
            "#FFFFFF"
        );

    const updated =
        await library.update(
            theme.id,
            {
                palette: edited.palette,
                expectedRevision:
                    theme.revision
            }
        );

    assert.equal(
        updated.id,
        theme.id
    );

    assert.equal(
        updated.revision,
        theme.revision + 1
    );

    assert.equal(
        updated.palette.syntax.keyword,
        "#FFFFFF"
    );
});

for (const role of colorRoles) {
    test(
        `supports editing ${role}`,
        () => {
            const original = setup();

            const edited =
                updateColor(
                    original,
                    role,
                    "#123456"
                );

            assert.equal(
                getColor(
                    edited.palette,
                    role
                ),
                "#123456"
            );

            assert.notEqual(
                getColor(
                    original.palette,
                    role
                ),
                "#123456"
            );
        }
    );
}

const variants: Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

for (const variant of variants) {
    test(
        `generates ${variant} editor previews`,
        () => {
            const state =
                changeEditorVariant(
                    setup(),
                    variant
                );

            const preview =
                previewEditor(state);

            assert.equal(
                state.variant,
                variant
            );

            assert.equal(
                preview.valid,
                true
            );

            assert.equal(
                preview.contrast.length,
                14
            );
        }
    );
}
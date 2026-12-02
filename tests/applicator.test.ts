
import { test } from "node:test";
import assert from "node:assert/strict";

import { ThemeApplicator } from "../src/runtime/applicator";

import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";

import {
    CUSTOM_THEME_LABEL,
    compileVariant,
    createRuntimeCustomizations
} from "../src/core/theme-compiler";

import {
    customizationKeys
} from "../src/runtime/application-types";

import {
    MemorySettingsBackend
} from "./helpers/memory-settings";

const scope = `[${CUSTOM_THEME_LABEL}]`;

async function setup(
    initial: Record<string, unknown> = {},
    workspace: Record<string, unknown> = {}
) {
    const backend =
        new MemorySettingsBackend(
            {
                "workbench.colorTheme":
                    "CHROMATIC Glacier Dusk",
                ...initial
            },
            workspace
        );

    const applicator =
        new ThemeApplicator(backend);

    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const theme = await library.generate({
        name: "Lavender Night",
        seed: "#A78BFA",
        harmony: "analogous"
    });

    return {
        backend,
        applicator,
        library,
        theme
    };
}

test("applies a saved custom theme", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    const result =
        await applicator.apply(theme);

    assert.equal(
        backend.effective(
            "workbench.colorTheme"
        ),
        CUSTOM_THEME_LABEL
    );

    assert.equal(result.theme.id, theme.id);
    assert.equal(result.theme.variant, "Dusk");
    assert.equal(result.writes, 4);
});

test("applies all three customization settings", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);

    const compiled =
        compileVariant(
            theme.palette,
            "Dusk"
        );

    const expected =
        createRuntimeCustomizations(
            compiled.theme
        );

    for (const key of customizationKeys) {
        assert.deepEqual(
            backend.read(key, "global"),
            expected[key]
        );
    }
});

test("preserves unrelated global settings", async () => {
    const existing = {
        "editor.foreground": "#FFFFFF",
        "[Other Theme]": {
            "editor.background": "#202020"
        }
    };

    const {
        backend,
        applicator,
        theme
    } = await setup({
        "workbench.colorCustomizations":
            existing
    });

    await applicator.apply(theme);

    const result = backend.read<
        Record<string, unknown>
    >(
        "workbench.colorCustomizations",
        "global"
    );

    assert.deepEqual(
        result?.["[Other Theme]"],
        existing["[Other Theme]"]
    );

    assert.equal(
        result?.["editor.foreground"],
        "#FFFFFF"
    );
});

test("applies a preferred variant", async () => {
    const {
        applicator,
        library,
        theme
    } = await setup();

    const updated = await library.update(
        theme.id,
        {
            preferredVariant: "Deep"
        }
    );

    const result =
        await applicator.apply(updated);

    assert.equal(
        result.theme.variant,
        "Deep"
    );
});

test("supports explicit variant overrides", async () => {
    const {
        applicator,
        theme
    } = await setup();

    const result =
        await applicator.apply(
            theme,
            "Mist"
        );

    assert.equal(
        result.theme.variant,
        "Mist"
    );
});

test("avoids redundant settings writes", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);

    const previousWrites =
        backend.writes;

    const second =
        await applicator.apply(theme);

    assert.equal(second.writes, 0);

    assert.equal(
        backend.writes,
        previousWrites
    );
});

test("reapplies updated theme revisions", async () => {
    const {
        applicator,
        library,
        theme
    } = await setup();

    await applicator.apply(theme);

    const replacement =
        await library.generate({
            name: "Copper",
            seed: "#EBA987"
        });

    const updated =
        await library.update(
            theme.id,
            {
                palette: replacement.palette
            }
        );

    const result =
        await applicator.apply(updated);

    assert.ok(result.writes > 0);

    assert.equal(
        result.theme.revision,
        updated.revision
    );
});

test("switches variants without selecting a different native theme", async () => {
    const {
        applicator,
        theme
    } = await setup();

    await applicator.apply(
        theme,
        "Dusk"
    );

    const result =
        await applicator.apply(
            theme,
            "Deep"
        );

    assert.ok(result.writes > 0);
    assert.ok(result.skipped >= 1);
});

test("switches between saved custom themes", async () => {
    const {
        applicator,
        library,
        theme
    } = await setup();

    const second =
        await library.generate({
            name: "Forest",
            seed: "#A8C99C"
        });

    await applicator.apply(theme);
    await applicator.apply(second);

    assert.equal(
        applicator.activeTheme?.id,
        second.id
    );
});

test("restores the previous native theme", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);

    assert.equal(
        await applicator.restore(),
        true
    );

    assert.equal(
        backend.effective(
            "workbench.colorTheme"
        ),
        "CHROMATIC Glacier Dusk"
    );
});

test("removes managed settings during restoration", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);
    await applicator.restore();

    for (const key of customizationKeys) {
        assert.equal(
            backend.read(key, "global"),
            undefined
        );
    }
});

test("restores existing custom host overrides", async () => {
    const existing = {
        [scope]: {
            "editor.background": "#222222"
        }
    };

    const {
        backend,
        applicator,
        theme
    } = await setup({
        "workbench.colorCustomizations":
            existing
    });

    await applicator.apply(theme);
    await applicator.restore();

    assert.deepEqual(
        backend.read(
            "workbench.colorCustomizations",
            "global"
        ),
        existing
    );
});

test("restoration preserves unrelated settings", async () => {
    const existing = {
        "[Other Theme]": {
            "editor.background": "#202020"
        }
    };

    const {
        backend,
        applicator,
        theme
    } = await setup({
        "workbench.colorCustomizations":
            existing
    });

    await applicator.apply(theme);
    await applicator.restore();

    assert.deepEqual(
        backend.read(
            "workbench.colorCustomizations",
            "global"
        ),
        existing
    );
});

test("retains the original session across custom theme switches", async () => {
    const {
        backend,
        applicator,
        library,
        theme
    } = await setup();

    const second =
        await library.generate({
            name: "Second",
            seed: "#79C9D5"
        });

    await applicator.apply(theme);
    await applicator.apply(second);
    await applicator.restore();

    assert.equal(
        backend.effective(
            "workbench.colorTheme"
        ),
        "CHROMATIC Glacier Dusk"
    );
});

test("restoring without a session is harmless", async () => {
    const {
        applicator
    } = await setup();

    assert.equal(
        await applicator.restore(),
        false
    );
});

test("failed applications restore previous settings", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    const before =
        backend.snapshot("global");

    backend.failAtAttempt = 3;

    await assert.rejects(
        applicator.apply(theme)
    );

    assert.deepEqual(
        backend.snapshot("global"),
        before
    );

    assert.equal(
        applicator.activeTheme,
        undefined
    );
});

test("recovers after a failed application", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    backend.failAtAttempt = 2;

    await assert.rejects(
        applicator.apply(theme)
    );

    const result =
        await applicator.apply(theme);

    assert.equal(
        result.theme.id,
        theme.id
    );
});

test("failed switching preserves the active theme", async () => {
    const {
        backend,
        applicator,
        library,
        theme
    } = await setup();

    await applicator.apply(theme);

    const previous =
        backend.snapshot("global");

    const second =
        await library.generate({
            name: "Second",
            seed: "#FF9955"
        });

    backend.failAtAttempt =
        backend.attempts + 2;

    await assert.rejects(
        applicator.apply(second)
    );

    assert.equal(
        applicator.activeTheme?.id,
        theme.id
    );

    assert.deepEqual(
        backend.snapshot("global"),
        previous
    );
});

test("serializes concurrent application requests", async () => {
    const {
        applicator,
        library,
        theme
    } = await setup();

    const second =
        await library.generate({
            name: "Second",
            seed: "#E6C677"
        });

    await Promise.all([
        applicator.apply(theme),
        applicator.apply(second, "Deep")
    ]);

    assert.equal(
        applicator.activeTheme?.id,
        second.id
    );

    assert.equal(
        applicator.activeTheme?.variant,
        "Deep"
    );
});

test("selects workspace scope when appropriate", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup(
        {},
        {
            "workbench.colorTheme":
                "Workspace Theme"
        }
    );

    const result =
        await applicator.apply(theme);

    assert.equal(
        result.theme.scope,
        "workspace"
    );

    assert.equal(
        backend.read(
            "workbench.colorTheme",
            "global"
        ),
        "CHROMATIC Glacier Dusk"
    );

    assert.equal(
        backend.effective(
            "workbench.colorTheme"
        ),
        CUSTOM_THEME_LABEL
    );
});

test("does not restore over manual native theme changes", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);

    await backend.write(
        "workbench.colorTheme",
        "Manual Theme",
        "global"
    );

    await applicator.restore();

    assert.equal(
        backend.effective(
            "workbench.colorTheme"
        ),
        "Manual Theme"
    );
});

test("does not overwrite externally changed customizations during restore", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);

    const modified = {
        [scope]: {
            "editor.background": "#112233"
        }
    };

    await backend.write(
        "workbench.colorCustomizations",
        modified,
        "global"
    );

    await applicator.restore();

    assert.deepEqual(
        backend.read(
            "workbench.colorCustomizations",
            "global"
        ),
        modified
    );
});

test("reapplies customizations changed externally", async () => {
    const {
        backend,
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);

    await backend.write(
        "workbench.colorCustomizations",
        {},
        "global"
    );

    const result =
        await applicator.apply(theme);

    assert.ok(result.writes > 0);
});

test("active theme metadata is isolated", async () => {
    const {
        applicator,
        theme
    } = await setup();

    await applicator.apply(theme);

    const active =
        applicator.activeTheme!;

    active.name = "Modified";

    assert.equal(
        applicator.activeTheme?.name,
        "Lavender Night"
    );
});

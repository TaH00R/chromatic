
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    executeTransaction,
    SettingsTransactionError
} from "../src/runtime/transaction";

import {
    mergeThemeScope,
    removeThemeScope
} from "../src/runtime/settings";

import {
    MemorySettingsBackend
} from "./helpers/memory-settings";

test("preserves unrelated customization settings", () => {
    const existing = {
        "editor.foreground": "#FFFFFF",
        "[Other Theme]": {
            "editor.background": "#202020"
        }
    };

    const result = mergeThemeScope(
        existing,
        "[CHROMATIC Custom]",
        {
            "editor.background": "#302D3B"
        }
    );

    assert.deepEqual(
        result["[Other Theme]"],
        existing["[Other Theme]"]
    );

    assert.equal(
        result["editor.foreground"],
        "#FFFFFF"
    );
});

test("does not mutate existing settings", () => {
    const existing = {
        "[Other Theme]": {
            "editor.background": "#202020"
        }
    };

    const original = structuredClone(existing);

    mergeThemeScope(
        existing,
        "[CHROMATIC Custom]",
        {}
    );

    assert.deepEqual(existing, original);
});

test("removes only the managed theme scope", () => {
    const result = removeThemeScope(
        {
            "[Other Theme]": {},
            "[CHROMATIC Custom]": {}
        },
        "[CHROMATIC Custom]"
    );

    assert.deepEqual(result, {
        "[Other Theme]": {}
    });
});

test("removes empty customization settings", () => {
    assert.equal(
        removeThemeScope(
            {
                "[CHROMATIC Custom]": {}
            },
            "[CHROMATIC Custom]"
        ),
        undefined
    );
});

test("rejects malformed customization objects", () => {
    assert.throws(() => {
        mergeThemeScope(
            "invalid",
            "[CHROMATIC Custom]",
            {}
        );
    });
});

test("executes multiple settings writes", async () => {
    const backend =
        new MemorySettingsBackend();

    const result = await executeTransaction(
        backend,
        [
            {
                key: "first",
                value: 1,
                scope: "global"
            },
            {
                key: "second",
                value: 2,
                scope: "global"
            }
        ]
    );

    assert.equal(result.writes, 2);
    assert.equal(result.skipped, 0);

    assert.deepEqual(
        backend.snapshot("global"),
        {
            first: 1,
            second: 2
        }
    );
});

test("skips identical values", async () => {
    const backend =
        new MemorySettingsBackend({
            first: 1
        });

    const result = await executeTransaction(
        backend,
        [
            {
                key: "first",
                value: 1,
                scope: "global"
            }
        ]
    );

    assert.equal(result.writes, 0);
    assert.equal(result.skipped, 1);
    assert.equal(backend.writes, 0);
});

test("rolls back failed transactions", async () => {
    const backend =
        new MemorySettingsBackend({
            first: 1,
            second: 2
        });

    backend.failAtAttempt = 2;

    await assert.rejects(
        executeTransaction(
            backend,
            [
                {
                    key: "first",
                    value: 10,
                    scope: "global"
                },
                {
                    key: "second",
                    value: 20,
                    scope: "global"
                }
            ]
        ),
        SettingsTransactionError
    );

    assert.deepEqual(
        backend.snapshot("global"),
        {
            first: 1,
            second: 2
        }
    );
});

test("rollback removes newly introduced values", async () => {
    const backend =
        new MemorySettingsBackend();

    backend.failAtAttempt = 2;

    await assert.rejects(
        executeTransaction(
            backend,
            [
                {
                    key: "first",
                    value: 1,
                    scope: "global"
                },
                {
                    key: "second",
                    value: 2,
                    scope: "global"
                }
            ]
        )
    );

    assert.deepEqual(
        backend.snapshot("global"),
        {}
    );
});

test("supports workspace transactions", async () => {
    const backend =
        new MemorySettingsBackend({
            theme: "Global Theme"
        });

    await executeTransaction(
        backend,
        [
            {
                key: "theme",
                value: "Workspace Theme",
                scope: "workspace"
            }
        ]
    );

    assert.equal(
        backend.read("theme", "global"),
        "Global Theme"
    );

    assert.equal(
        backend.effective("theme"),
        "Workspace Theme"
    );
});

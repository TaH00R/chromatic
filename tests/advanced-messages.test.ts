import { test } from "node:test";

import assert from "node:assert/strict";

import {
    isAdvancedRequest,
    isRegenerationOptions
} from "../src/studio/advanced-messages";

const options = {
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.7,
    saturation: 0.6
};

test("accepts valid regeneration options", () => {
    assert.equal(
        isRegenerationOptions(options),
        true
    );
});

test("rejects invalid seeds", () => {
    for (
        const seed of [
            "red",
            "#ABC",
            "#12345678",
            null,
            42
        ]
    ) {
        assert.equal(
            isRegenerationOptions({
                ...options,
                seed
            }),
            false
        );
    }
});

test("rejects invalid harmony values", () => {
    assert.equal(
        isRegenerationOptions({
            ...options,
            harmony: "unknown"
        }),
        false
    );
});

test("rejects invalid darkness values", () => {
    for (
        const darkness of [
            -1,
            2,
            NaN,
            Infinity,
            "0.5"
        ]
    ) {
        assert.equal(
            isRegenerationOptions({
                ...options,
                darkness
            }),
            false
        );
    }
});

test("rejects invalid saturation values", () => {
    assert.equal(
        isRegenerationOptions({
            ...options,
            saturation: 2
        }),
        false
    );
});

test("accepts colour editing messages", () => {
    assert.equal(
        isAdvancedRequest({
            type: "setColor",
            role: "keyword",
            color: "#FFFFFF"
        }),
        true
    );
});

test("rejects invalid colour roles", () => {
    assert.equal(
        isAdvancedRequest({
            type: "setColor",
            role: "__proto__",
            color: "#FFFFFF"
        }),
        false
    );
});

test("rejects malformed colours", () => {
    assert.equal(
        isAdvancedRequest({
            type: "setColor",
            role: "keyword",
            color: "invalid"
        }),
        false
    );
});

test("accepts valid locking messages", () => {
    assert.equal(
        isAdvancedRequest({
            type: "toggleLock",
            role: "background"
        }),
        true
    );
});

test("rejects invalid locking messages", () => {
    assert.equal(
        isAdvancedRequest({
            type: "toggleLock",
            role: "invalid"
        }),
        false
    );
});

test("accepts individual colour resets", () => {
    assert.equal(
        isAdvancedRequest({
            type: "resetColor",
            role: "function"
        }),
        true
    );
});

test("accepts valid theme names", () => {
    assert.equal(
        isAdvancedRequest({
            type: "rename",
            name: "New Theme"
        }),
        true
    );
});

test("rejects invalid theme names", () => {
    for (
        const name of [
            "",
            " ",
            "A".repeat(101),
            null,
            42
        ]
    ) {
        assert.equal(
            isAdvancedRequest({
                type: "rename",
                name
            }),
            false
        );
    }
});

test("accepts valid variant changes", () => {
    assert.equal(
        isAdvancedRequest({
            type: "variant",
            variant: "Deep"
        }),
        true
    );
});

test("rejects invalid variants", () => {
    assert.equal(
        isAdvancedRequest({
            type: "variant",
            variant: "Invalid"
        }),
        false
    );
});

test("accepts valid regeneration requests", () => {
    assert.equal(
        isAdvancedRequest({
            type: "regenerate",
            options
        }),
        true
    );
});

test("rejects malformed regeneration requests", () => {
    assert.equal(
        isAdvancedRequest({
            type: "regenerate",
            options: null
        }),
        false
    );
});

test("accepts save without applying", () => {
    assert.equal(
        isAdvancedRequest({
            type: "save",
            apply: false
        }),
        true
    );
});

test("accepts save and apply", () => {
    assert.equal(
        isAdvancedRequest({
            type: "save",
            apply: true
        }),
        true
    );
});

test("rejects invalid save flags", () => {
    for (
        const apply of [
            undefined,
            null,
            1,
            "true"
        ]
    ) {
        assert.equal(
            isAdvancedRequest({
                type: "save",
                apply
            }),
            false
        );
    }
});

test("rejects unknown messages", () => {
    assert.equal(
        isAdvancedRequest({
            type: "unknown"
        }),
        false
    );
});

test("rejects non-object messages", () => {
    for (
        const value of [
            undefined,
            null,
            42,
            [],
            "ready"
        ]
    ) {
        assert.equal(
            isAdvancedRequest(value),
            false
        );
    }
});

for (
    const type of [
        "ready",
        "undo",
        "redo",
        "randomize",
        "correct",
        "resetColors",
        "discard",
        "openStudio"
    ]
) {
    test(
        `accepts ${type} requests`,
        () => {
            assert.equal(
                isAdvancedRequest({
                    type
                }),
                true
            );
        }
    );
}
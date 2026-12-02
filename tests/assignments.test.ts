import { test } from "node:test";
import assert from "node:assert/strict";

import {
    isLanguageId,
    isCustomAssignment,
    normalizeAssignments,
    getAssignment
} from "../src/runtime/assignments";

test("accepts standard language identifiers", () => {
    for (
        const language of [
            "go",
            "rust",
            "cpp",
            "python",
            "typescript",
            "typescriptreact",
            "objective-c"
        ]
    ) {
        assert.equal(
            isLanguageId(language),
            true
        );
    }
});

test("rejects invalid language identifiers", () => {
    for (
        const language of [
            "",
            " ",
            "../go",
            "a/b",
            "__proto__",
            "constructor",
            "prototype",
            "a".repeat(101),
            null,
            42
        ]
    ) {
        assert.equal(
            isLanguageId(language),
            false
        );
    }
});

test("accepts custom assignments without variants", () => {
    assert.equal(
        isCustomAssignment({
            themeId: "custom-lavender"
        }),
        true
    );
});

test("accepts custom assignments with variants", () => {
    for (
        const variant of [
            "Mist",
            "Dusk",
            "Deep"
        ]
    ) {
        assert.equal(
            isCustomAssignment({
                themeId: "custom-lavender",
                variant
            }),
            true
        );
    }
});

test("rejects invalid variants", () => {
    assert.equal(
        isCustomAssignment({
            themeId: "custom-lavender",
            variant: "Invalid"
        }),
        false
    );
});

test("rejects malformed theme identifiers", () => {
    for (
        const themeId of [
            "",
            "lavender",
            "../custom",
            "custom-",
            "custom-Invalid",
            "custom--invalid",
            "custom-" + "a".repeat(129),
            null
        ]
    ) {
        assert.equal(
            isCustomAssignment({
                themeId
            }),
            false
        );
    }
});

test("rejects non-object assignments", () => {
    for (
        const value of [
            undefined,
            null,
            [],
            42,
            "custom-lavender"
        ]
    ) {
        assert.equal(
            isCustomAssignment(value),
            false
        );
    }
});

test("normalizes valid assignments", () => {
    const result =
        normalizeAssignments({
            go: {
                themeId: "custom-ocean",
                variant: "Deep"
            },
            rust: {
                themeId: "custom-copper"
            }
        });

    assert.equal(
        result.go.themeId,
        "custom-ocean"
    );

    assert.equal(
        result.go.variant,
        "Deep"
    );

    assert.equal(
        result.rust.themeId,
        "custom-copper"
    );
});

test("ignores invalid entries independently", () => {
    const result =
        normalizeAssignments({
            go: {
                themeId: "custom-ocean"
            },
            rust: {
                themeId: "invalid"
            },
            python: {
                themeId: "custom-forest",
                variant: "Invalid"
            }
        });

    assert.deepEqual(
        Object.keys(result),
        ["go"]
    );
});

test("normalizes missing configuration", () => {
    assert.equal(
        Object.keys(
            normalizeAssignments(undefined)
        ).length,
        0
    );
});

test("prevents prototype property assignments", () => {
    const result =
        normalizeAssignments(
            JSON.parse(
                '{"__proto__":{"themeId":"custom-test"},"constructor":{"themeId":"custom-test"}}'
            )
        );

    assert.equal(
        Object.keys(result).length,
        0
    );
});

test("strips unrelated assignment properties", () => {
    const result =
        normalizeAssignments({
            go: {
                themeId: "custom-ocean",
                variant: "Deep",
                extra: true
            }
        });

    assert.deepEqual(
        result.go,
        {
            themeId: "custom-ocean",
            variant: "Deep"
        }
    );
});

test("retrieves assignments by language", () => {
    const assignments =
        normalizeAssignments({
            go: {
                themeId: "custom-ocean"
            }
        });

    assert.equal(
        getAssignment(
            assignments,
            "go"
        )?.themeId,
        "custom-ocean"
    );

    assert.equal(
        getAssignment(
            assignments,
            "rust"
        ),
        undefined
    );
});

test("normalization isolates source objects", () => {
    const original = {
        go: {
            themeId: "custom-original"
        }
    };

    const normalized =
        normalizeAssignments(original);

    normalized.go.themeId =
        "custom-modified";

    assert.equal(
        original.go.themeId,
        "custom-original"
    );
});

test("does not resolve inherited properties", () => {
    assert.equal(
        getAssignment(
            {},
            "constructor"
        ),
        undefined
    );
});
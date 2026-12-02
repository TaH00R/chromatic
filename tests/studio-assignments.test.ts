import { test } from "node:test";
import assert from "node:assert/strict";

import {
    isStudioRequest
} from "../src/studio/messages";

test("accepts valid assignment requests", () => {
    assert.equal(
        isStudioRequest({
            type: "assign",
            id: "custom-ocean"
        }),
        true
    );
});

test("rejects invalid assignment identifiers", () => {
    for (
        const id of [
            "",
            "../theme",
            "invalid",
            null,
            42
        ]
    ) {
        assert.equal(
            isStudioRequest({
                type: "assign",
                id
            }),
            false
        );
    }
});

test("accepts assignment management requests", () => {
    assert.equal(
        isStudioRequest({
            type: "manageAssignment",
            language: "rust"
        }),
        true
    );
});

test("rejects malformed language identifiers", () => {
    for (
        const language of [
            "../rust",
            "",
            "__proto__",
            null,
            42
        ]
    ) {
        assert.equal(
            isStudioRequest({
                type: "manageAssignment",
                language
            }),
            false
        );
    }
});

test("accepts automatic switching activation", () => {
    assert.equal(
        isStudioRequest({
            type: "setAutomatic",
            enabled: true
        }),
        true
    );
});

test("accepts automatic switching deactivation", () => {
    assert.equal(
        isStudioRequest({
            type: "setAutomatic",
            enabled: false
        }),
        true
    );
});

test("rejects invalid automatic switching values", () => {
    for (
        const enabled of [
            undefined,
            null,
            "true",
            1,
            {}
        ]
    ) {
        assert.equal(
            isStudioRequest({
                type: "setAutomatic",
                enabled
            }),
            false
        );
    }
});
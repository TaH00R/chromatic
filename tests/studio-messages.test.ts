
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    isStudioRequest,
    isPaletteOptions
} from "../src/studio/messages";

const options = {
    name: "Lavender Night",
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.7,
    saturation: 0.6
};

test("accepts valid palette options", () => {
    assert.equal(
        isPaletteOptions(options),
        true
    );
});

test("accepts a ready message", () => {
    assert.equal(
        isStudioRequest({ type: "ready" }),
        true
    );
});

test("accepts a list message", () => {
    assert.equal(
        isStudioRequest({ type: "list" }),
        true
    );
});

test("accepts a restore message", () => {
    assert.equal(
        isStudioRequest({ type: "restore" }),
        true
    );
});

test("accepts a valid preview request", () => {
    assert.equal(
        isStudioRequest({
            type: "preview",
            requestId: 1,
            options,
            variant: "Dusk"
        }),
        true
    );
});

test("rejects invalid preview request identifiers", () => {
    for (
        const requestId of [
            -1,
            1.5,
            NaN,
            Infinity,
            "1"
        ]
    ) {
        assert.equal(
            isStudioRequest({
                type: "preview",
                requestId,
                options,
                variant: "Dusk"
            }),
            false
        );
    }
});

test("rejects invalid seed colours", () => {
    for (
        const seed of [
            "red",
            "#ABC",
            "#invalid",
            "#12345678"
        ]
    ) {
        assert.equal(
            isPaletteOptions({
                ...options,
                seed
            }),
            false
        );
    }
});

test("rejects empty theme names", () => {
    assert.equal(
        isPaletteOptions({
            ...options,
            name: " "
        }),
        false
    );
});

test("rejects oversized names", () => {
    assert.equal(
        isPaletteOptions({
            ...options,
            name: "A".repeat(101)
        }),
        false
    );
});

test("rejects invalid harmony algorithms", () => {
    assert.equal(
        isPaletteOptions({
            ...options,
            harmony: "invalid"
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
            Infinity
        ]
    ) {
        assert.equal(
            isPaletteOptions({
                ...options,
                darkness
            }),
            false
        );
    }
});

test("rejects invalid saturation values", () => {
    assert.equal(
        isPaletteOptions({
            ...options,
            saturation: 5
        }),
        false
    );
});

test("rejects supplied palette identifiers", () => {
    assert.equal(
        isPaletteOptions({
            ...options,
            id: "custom-supplied"
        }),
        false
    );
});

test("rejects invalid language arrays", () => {
    for (
        const languages of [
            "go",
            [""],
            [123],
            Array(101).fill("go")
        ]
    ) {
        assert.equal(
            isPaletteOptions({
                ...options,
                languages
            }),
            false
        );
    }
});

test("accepts a save request", () => {
    assert.equal(
        isStudioRequest({
            type: "save",
            options,
            variant: "Deep",
            apply: true
        }),
        true
    );
});

test("rejects invalid save flags", () => {
    assert.equal(
        isStudioRequest({
            type: "save",
            options,
            variant: "Dusk",
            apply: "true"
        }),
        false
    );
});

test("rejects invalid variants", () => {
    assert.equal(
        isStudioRequest({
            type: "preview",
            requestId: 1,
            options,
            variant: "Invalid"
        }),
        false
    );
});

test("accepts valid theme application requests", () => {
    assert.equal(
        isStudioRequest({
            type: "apply",
            id: "custom-example",
            variant: "Mist"
        }),
        true
    );
});

test("accepts application without an explicit variant", () => {
    assert.equal(
        isStudioRequest({
            type: "apply",
            id: "custom-example"
        }),
        true
    );
});

test("rejects unsafe theme identifiers", () => {
    assert.equal(
        isStudioRequest({
            type: "delete",
            id: "../invalid"
        }),
        false
    );
});

test("accepts theme duplication requests", () => {
    assert.equal(
        isStudioRequest({
            type: "duplicate",
            id: "custom-example"
        }),
        true
    );
});

test("accepts valid favorite requests", () => {
    assert.equal(
        isStudioRequest({
            type: "favorite",
            id: "custom-example",
            value: true
        }),
        true
    );
});

test("rejects invalid favorite values", () => {
    assert.equal(
        isStudioRequest({
            type: "favorite",
            id: "custom-example",
            value: 1
        }),
        false
    );
});

test("accepts valid rename requests", () => {
    assert.equal(
        isStudioRequest({
            type: "rename",
            id: "custom-example",
            name: "New Name"
        }),
        true
    );
});

test("rejects invalid rename requests", () => {
    assert.equal(
        isStudioRequest({
            type: "rename",
            id: "custom-example",
            name: ""
        }),
        false
    );
});

test("rejects unknown request types", () => {
    assert.equal(
        isStudioRequest({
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
            [],
            "ready",
            42
        ]
    ) {
        assert.equal(
            isStudioRequest(value),
            false
        );
    }
});

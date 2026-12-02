import { test } from "node:test";

import assert from "node:assert/strict";

import {
    EditorHistory
} from "../src/studio/history";

import {
    createEditorState,
    updateColor,
    toggleColorLock
} from "../src/studio/editor";

test("initializes history with its initial state", () => {
    const history =
        new EditorHistory({
            value: 1
        });

    assert.deepEqual(
        history.value,
        { value: 1 }
    );
});

test("starts with no undo or redo entries", () => {
    const history =
        new EditorHistory(0);

    assert.equal(
        history.canUndo,
        false
    );

    assert.equal(
        history.canRedo,
        false
    );
});

test("rejects invalid history capacities", () => {
    for (
        const capacity of [
            0,
            -1,
            1.5,
            NaN,
            Infinity
        ]
    ) {
        assert.throws(() => {
            new EditorHistory(
                0,
                capacity
            );
        });
    }
});

test("commits new states", () => {
    const history =
        new EditorHistory(0);

    assert.equal(
        history.commit(1),
        true
    );

    assert.equal(
        history.value,
        1
    );
});

test("ignores identical state commits", () => {
    const history =
        new EditorHistory({
            value: 1
        });

    assert.equal(
        history.commit({
            value: 1
        }),
        false
    );

    assert.equal(
        history.undoCount,
        0
    );
});

test("supports undo", () => {
    const history =
        new EditorHistory(0);

    history.commit(1);

    assert.equal(
        history.undo(),
        true
    );

    assert.equal(
        history.value,
        0
    );
});

test("supports redo", () => {
    const history =
        new EditorHistory(0);

    history.commit(1);
    history.undo();

    assert.equal(
        history.redo(),
        true
    );

    assert.equal(
        history.value,
        1
    );
});

test("undo without history is harmless", () => {
    const history =
        new EditorHistory(0);

    assert.equal(
        history.undo(),
        false
    );
});

test("redo without history is harmless", () => {
    const history =
        new EditorHistory(0);

    assert.equal(
        history.redo(),
        false
    );
});

test("supports multiple undo and redo operations", () => {
    const history =
        new EditorHistory(0);

    history.commit(1);
    history.commit(2);
    history.commit(3);

    history.undo();
    history.undo();

    assert.equal(
        history.value,
        1
    );

    history.redo();

    assert.equal(
        history.value,
        2
    );

    history.redo();

    assert.equal(
        history.value,
        3
    );
});

test("new edits discard the redo branch", () => {
    const history =
        new EditorHistory(0);

    history.commit(1);
    history.commit(2);

    history.undo();

    history.commit(3);

    assert.equal(
        history.canRedo,
        false
    );

    assert.equal(
        history.value,
        3
    );
});

test("enforces bounded history capacity", () => {
    const history =
        new EditorHistory(0, 2);

    history.commit(1);
    history.commit(2);
    history.commit(3);

    assert.equal(
        history.undoCount,
        2
    );

    history.undo();
    history.undo();

    assert.equal(
        history.value,
        1
    );

    assert.equal(
        history.canUndo,
        false
    );
});

test("supports history reset", () => {
    const history =
        new EditorHistory(0);

    history.commit(1);
    history.commit(2);
    history.undo();

    history.reset(10);

    assert.equal(
        history.value,
        10
    );

    assert.equal(
        history.canUndo,
        false
    );

    assert.equal(
        history.canRedo,
        false
    );
});

test("isolates initial state from mutations", () => {
    const initial = {
        value: 1
    };

    const history =
        new EditorHistory(initial);

    initial.value = 100;

    assert.equal(
        history.value.value,
        1
    );
});

test("isolates committed states from mutations", () => {
    const history =
        new EditorHistory({
            value: 1
        });

    const next = {
        value: 2
    };

    history.commit(next);

    next.value = 100;

    assert.equal(
        history.value.value,
        2
    );
});

test("isolates returned history states", () => {
    const history =
        new EditorHistory({
            value: 1
        });

    const current =
        history.value;

    current.value = 100;

    assert.equal(
        history.value.value,
        1
    );
});

test("restores palette colour changes", () => {
    const state =
        createEditorState({
            name: "History Theme",
            seed: "#A78BFA"
        });

    const history =
        new EditorHistory(state);

    history.commit(
        updateColor(
            state,
            "keyword",
            "#FFFFFF"
        )
    );

    history.undo();

    assert.deepEqual(
        history.value,
        state
    );
});

test("restores colour locks through undo and redo", () => {
    const state =
        createEditorState({
            name: "History Theme",
            seed: "#A78BFA"
        });

    const history =
        new EditorHistory(state);

    history.commit(
        toggleColorLock(
            state,
            "keyword"
        )
    );

    history.undo();

    assert.deepEqual(
        history.value.locks,
        []
    );

    history.redo();

    assert.deepEqual(
        history.value.locks,
        ["keyword"]
    );
});
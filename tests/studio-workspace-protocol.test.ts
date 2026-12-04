import { test } from "node:test";
import assert from "node:assert/strict";
import { isStudioRequest } from "../src/studio/messages";
import { palettes } from "../src/palettes";

const query = { type: "collection", requestId: 1, query: "go", favorites: true, sort: "updated", descending: true, page: 0 };
const draft = { type: "editDraft", options: { name: "Draft", seed: "#A78BFA", harmony: "analogous", darkness: 0.7, saturation: 0.5 }, variant: "Mist" };

test("collection protocol rejects malformed requests and accepts valid page queries", () => {
    assert.equal(isStudioRequest(query), true);
    for (const value of [{ requestId: -1 }, { requestId: NaN }, { page: -1 }, { page: 1.5 }, { sort: "__proto__" }, { query: "x".repeat(201) }]) assert.equal(isStudioRequest({ ...query, ...value }), false);
});

test("comparison protocol validates source, slot, variant and identifier", () => {
    const request = { type: "compare", requestId: 1, slot: 0, target: { source: "bundled", id: palettes[0].id, variant: "Deep" } };
    assert.equal(isStudioRequest(request), true);
    assert.equal(isStudioRequest({ ...request, target: { ...request.target, source: "saved", id: "custom-test" } }), true);
    assert.equal(isStudioRequest({ ...request, slot: 2 }), false);
    assert.equal(isStudioRequest({ ...request, target: { ...request.target, id: "../theme" } }), false);
    assert.equal(isStudioRequest({ ...request, target: { ...request.target, source: "file" } }), false);
    assert.equal(isStudioRequest({ ...request, target: { ...request.target, variant: "invalid" } }), false);
});

test("draft handoff validates options and cannot target an existing ID", () => {
    assert.equal(isStudioRequest(draft), true);
    assert.equal(isStudioRequest({ ...draft, options: { ...draft.options, id: "custom-existing" } }), false);
    assert.equal(isStudioRequest({ ...draft, options: { ...draft.options, seed: "red" } }), false);
    assert.equal(isStudioRequest({ ...draft, options: { ...draft.options, darkness: 3 } }), false);
});

test("automation protocol permits only supported setting keys and bounded identities", () => {
    const request = { type: "removeAutomation", key: "fileRules", index: 1, identity: '"test"' };
    assert.equal(isStudioRequest(request), true);
    assert.equal(isStudioRequest({ ...request, type: "editAutomation" }), true);
    assert.equal(isStudioRequest({ ...request, key: "workbench.colorTheme" }), false);
    assert.equal(isStudioRequest({ ...request, key: "__proto__" }), false);
    assert.equal(isStudioRequest({ ...request, index: -1 }), false);
    assert.equal(isStudioRequest({ ...request, identity: "x".repeat(4097) }), false);
    assert.equal(isStudioRequest({ type: "moveAutomation", key: "fileRules", index: 1, identity: '"test"', direction: 1 }), true);
    assert.equal(isStudioRequest({ type: "moveAutomation", key: "ignoreLanguages", index: 1, identity: '"test"', direction: 1 }), false);
    assert.equal(isStudioRequest({ type: "moveAutomation", key: "fileRules", index: 1, identity: '"test"', direction: 2 }), false);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { isStudioRequest } from "../src/studio/messages";

const draft = { name: "Night", enabled: true, conditions: { languages: ["go"] }, action: { type: "variant", variant: "Deep" } };
const entry = { index: 0, identity: "{}" };
const context = { language: "go", path: "main.go", weekday: 1, minute: 0 };
const target = { source: "bundled", id: "glacier", variant: "Dusk" };

test("accepts well-formed adaptive and motion requests", () => {
    for (const message of [
        { type: "adaptiveState" }, { type: "motionState" }, { type: "resetMotion" }, { type: "setAdaptive", enabled: true }, { type: "setIdleMinutes", minutes: 5 },
        { type: "createProfile", profile: draft }, { type: "updateProfile", profile: draft, ...entry }, { type: "deleteProfile", ...entry }, { type: "duplicateProfile", ...entry },
        { type: "toggleProfile", ...entry }, { type: "moveProfile", ...entry, direction: -1 }, { type: "simulate", requestId: 1, context },
        { type: "simulate", requestId: 1, context: { ...context, project: "file:///a", branch: "main", activity: "inactive", appearance: "light" } },
        { type: "setMotion", key: "preset", value: "random" }, { type: "setMotion", key: "triggers", value: [] }, { type: "setMotion", key: "duration", value: 120 },
        { type: "motionPreview", requestId: 1, targets: [target, { source: "saved", id: "custom-a", variant: "Mist" }] }, { type: "motionPreference", reduced: true }
    ]) assert.ok(isStudioRequest(message), JSON.stringify(message));
});

test("rejects malformed and unsafe requests", () => {
    for (const message of [
        { type: "setAdaptive", enabled: 1 }, { type: "setIdleMinutes", minutes: 0 }, { type: "setIdleMinutes", minutes: 241 },
        { type: "createProfile", profile: { ...draft, id: "x" } }, { type: "createProfile", profile: { ...draft, conditions: {} } }, { type: "createProfile" },
        { type: "updateProfile", profile: draft }, { type: "deleteProfile", index: -1, identity: "" }, { type: "moveProfile", ...entry, direction: 2 },
        { type: "simulate", requestId: 1, context: { ...context, minute: 1440 } }, { type: "simulate", requestId: 1, context: { ...context, weekday: 7 } }, { type: "simulate", requestId: "1", context },
        { type: "setMotion", key: "enabled", value: "true" }, { type: "setMotion", key: "preset", value: "fade; background: url(x)" }, { type: "setMotion", key: "duration", value: 601 },
        { type: "setMotion", key: "duration", value: 240.5 }, { type: "setMotion", key: "__proto__", value: {} }, { type: "setMotion", key: "triggers", value: ["automatic", "automatic"] },
        { type: "motionPreview", requestId: 1, targets: [target] }, { type: "motionPreview", requestId: 1, targets: [target, { ...target, id: "<img>" }] }, { type: "motionPreference" }
    ]) assert.ok(!isStudioRequest(message), JSON.stringify(message));
});

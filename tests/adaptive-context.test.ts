import assert from "node:assert/strict";
import { test } from "node:test";
import { ActivityTracker } from "../src/runtime/context/activity";
import { FakeClock } from "./helpers/fake-clock";

test("inactivity is reported once and any activity ends it", () => {
    const clock = new FakeClock();
    const changes: string[] = [];
    const tracker = new ActivityTracker(1000, () => changes.push(tracker.activity), clock);
    clock.advance(900);
    tracker.touch();
    clock.advance(900);
    assert.deepEqual(changes, []);
    clock.advance(100);
    assert.deepEqual(changes, ["inactive"]);
    assert.equal(clock.pending, 0);
    clock.advance(100_000);
    tracker.touch();
    tracker.touch();
    assert.deepEqual(changes, ["inactive", "focused"]);
    tracker.dispose();
    assert.equal(clock.pending, 0);
});

test("bursts of activity never create more than one timer", () => {
    const clock = new FakeClock();
    const tracker = new ActivityTracker(1000, () => {}, clock);
    for (let index = 0; index < 1000; index++) tracker.touch();
    assert.equal(clock.pending, 1);
    assert.equal(clock.created, 1);
    tracker.dispose();
});

test("changing the threshold applies immediately", () => {
    const clock = new FakeClock();
    let changes = 0;
    const tracker = new ActivityTracker(10_000, () => changes++, clock);
    clock.advance(2000);
    tracker.setIdle(1000);
    assert.equal(tracker.activity, "inactive");
    assert.equal(changes, 1);
    tracker.dispose();
});

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { MAX_WAKE_MS, nextWake, scheduleBoundaries, scheduleMatches } from "../src/core/adaptive/schedule";

const night = { days: [5], startMinute: 1320, endMinute: 120 };

test("overnight windows belong to their start day and exclude the end", () => {
    assert.equal(scheduleMatches(night, 5, 1319), false);
    assert.equal(scheduleMatches(night, 5, 1320), true);
    assert.equal(scheduleMatches(night, 6, 0), true);
    assert.equal(scheduleMatches(night, 6, 119), true);
    assert.equal(scheduleMatches(night, 6, 120), false);
    assert.equal(scheduleMatches(night, 6, 1320), false);
    assert.equal(scheduleMatches(night, 5, 60), false);
});

test("Saturday night continues into Sunday", () => {
    assert.equal(scheduleMatches({ days: [6], startMinute: 1380, endMinute: 60 }, 0, 30), true);
});

test("daytime, all-day and until-midnight windows", () => {
    assert.equal(scheduleMatches({ days: [1], startMinute: 540, endMinute: 1020 }, 1, 540), true);
    assert.equal(scheduleMatches({ days: [1], startMinute: 540, endMinute: 1020 }, 1, 1020), false);
    assert.equal(scheduleMatches({ days: [1], startMinute: 0, endMinute: 1440 }, 1, 1439), true);
    assert.equal(scheduleMatches({ days: [1], startMinute: 0, endMinute: 1440 }, 2, 0), false);
    assert.equal(scheduleMatches({ days: [1], startMinute: 1320, endMinute: 0 }, 1, 1439), true);
    assert.equal(scheduleMatches({ days: [1], startMinute: 1320, endMinute: 0 }, 2, 0), false);
});

test("wakes exactly at the next boundary, wrapping past midnight", () => {
    const boundaries = scheduleBoundaries([night, { days: [1], startMinute: 0, endMinute: 1440 }]);
    assert.deepEqual(boundaries, [0, 120, 1320]);
    assert.equal(nextWake(boundaries, new Date(2026, 0, 9, 21, 55, 30)), 4.5 * 60_000);
    assert.equal(nextWake([5], new Date(2026, 0, 9, 23, 58)), 7 * 60_000);
    assert.equal(nextWake(boundaries, new Date(2026, 0, 9, 12, 0)), MAX_WAKE_MS);
    assert.equal(nextWake([], new Date()), undefined);
    // Standing exactly on a boundary must not spin.
    assert.ok(nextWake([1320], new Date(2026, 0, 9, 22, 0))! > 0);
});

/** Timezone is fixed at process start, so each zone runs in its own process. */
function inZone(zone: string, code: string): unknown {
    const script = `import { nextWake, scheduleMatches } from "./src/core/adaptive/schedule"; const run = () => { ${code} }; console.log(JSON.stringify(run()));`;
    const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module-typescript", "-e", script], { env: { ...process.env, TZ: zone }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
}

const simulate = (start: string, hours: number, boundary: number) => `
    let now = Date.parse("${start}"); const end = now + ${hours} * 3600000; const seen = []; let last;
    const s = { days: [0,1,2,3,4,5,6], startMinute: ${boundary}, endMinute: ${boundary + 30} };
    let steps = 0;
    while (now < end) {
        const d = new Date(now); const on = scheduleMatches(s, d.getDay(), d.getHours() * 60 + d.getMinutes());
        if (on !== last) { seen.push([d.toISOString(), on]); last = on; }
        now += nextWake([${boundary}, ${boundary + 30}], d); steps++;
    }
    return { seen, steps };`;

test("skipped DST hour: re-plans at the transition", () => {
    // New York, 8 March 2026: 02:00 EST jumps to 03:00 EDT (07:00Z). A 03:00 window starts at once.
    const { seen, steps } = inZone("America/New_York", simulate("2026-03-08T06:20:00Z", 3, 180)) as { seen: [string, boolean][]; steps: number };
    assert.deepEqual(seen, [["2026-03-08T06:20:00.000Z", false], ["2026-03-08T07:00:00.000Z", true], ["2026-03-08T07:30:00.000Z", false]]);
    assert.ok(steps < 30);
});

test("repeated DST hour: the window applies in both passes of wall-clock time", () => {
    // New York, 1 November 2026: 01:00-02:00 happens twice (05:00Z and 06:00Z).
    const { seen } = inZone("America/New_York", simulate("2026-11-01T04:50:00Z", 3, 60)) as { seen: [string, boolean][] };
    assert.deepEqual(seen, [
        ["2026-11-01T04:50:00.000Z", false], ["2026-11-01T05:00:00.000Z", true], ["2026-11-01T05:30:00.000Z", false],
        ["2026-11-01T06:00:00.000Z", true], ["2026-11-01T06:30:00.000Z", false]
    ]);
});

test("half-hour offsets use local wall-clock time", () => {
    const { seen } = inZone("Asia/Kolkata", simulate("2026-05-01T16:20:00Z", 1, 1320)) as { seen: [string, boolean][] };
    assert.deepEqual(seen[1], ["2026-05-01T16:30:00.000Z", true]);
});

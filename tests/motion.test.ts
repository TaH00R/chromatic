import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { effectiveDuration, motionBlock, motionDefaults, motionPresets, normalizeMotion, pickPreset } from "../src/core/motion/catalog";
import { MAX_LINES, MAX_STYLES, coverLevels, frameRanges, planCover, planFrame, visibleLines } from "../src/core/motion/planner";
import type { LineRange } from "../src/core/motion/planner";
import { blend, coverStyles, safeAlpha, tintAccents, tintStyles } from "../src/core/motion/tint";
import { contrastRatio } from "../src/core/contrast";
import { generateVariant, variants } from "../src/core/variants";
import { palettes } from "../src/palettes";
import { EditorTransition } from "../src/runtime/motion/editor-renderer";
import type { DecorationHandle, MotionSurface } from "../src/runtime/motion/editor-renderer";
import { SwitchEvents, nativeIdentity } from "../src/runtime/switch-events";
import { FakeClock } from "./helpers/fake-clock";

const ids = motionPresets.map(preset => preset.id);

test("ten unique presets, matching the settings schema", () => {
    assert.equal(new Set(ids).size, 10);
    const schema = JSON.parse(readFileSync("package.json", "utf8")).contributes.configuration.properties["chromatic.motion.preset"];
    assert.deepEqual(schema.enum, [...ids, "random"]);
});

for (const preset of ids) {
    test(`${preset}: frames are deterministic, bounded, visible and finish empty`, () => {
        for (const rows of [1, 2, 7, 40, MAX_LINES]) {
            let peak = 0;
            for (let step = 0; step < 20; step++) {
                const frame = planFrame(preset, rows, step / 20, 3);
                assert.deepEqual(frame, planFrame(preset, rows, step / 20, 3));
                assert.equal(frame.length, rows);
                for (const style of frame) assert.ok(style >= -1 && style < MAX_STYLES);
                peak = Math.max(peak, ...frame);
            }
            assert.ok(peak >= 0, `${rows} rows never lit`);
            for (const t of [1, 1.5, NaN, -1]) assert.ok(planFrame(preset, rows, t).every(style => style === -1));
        }
        assert.equal(planFrame(preset, 0, 0.5).length, 0);
        assert.equal(planFrame(preset, 5000, 0.5).length, MAX_LINES);
    });
}

const centre = (preset: typeof ids[number], t: number, cursor?: number) => {
    const frame = planFrame(preset, 60, t, cursor);
    const lit = [...frame.keys()].filter(row => frame[row] >= 0);
    return { mean: lit.reduce((sum, row) => sum + row, 0) / lit.length, first: lit[0], last: lit[lit.length - 1], spread: lit[lit.length - 1] - lit[0] };
};

test("directions match their names", () => {
    assert.ok(centre("sweep", 0.7).mean > centre("sweep", 0.3).mean + 10);
    assert.ok(centre("reverse-sweep", 0.7).mean < centre("reverse-sweep", 0.3).mean - 10);
    assert.ok(centre("center-out", 0.6).spread > centre("center-out", 0.1).spread + 10);
    assert.ok(centre("converge", 0.9).spread < centre("converge", 0.4).spread - 10);
    assert.ok(centre("cascade", 0.8).mean > centre("cascade", 0.2).mean + 10);
    assert.ok(centre("prism", 0.7).mean > centre("prism", 0.2).mean + 5);
    assert.ok(centre("ripple", 0.05, 10).mean < 20);
    assert.ok(Math.abs(centre("ripple", 0.05).mean - 29.5) < 2);
    assert.equal(new Set([...planFrame("prism", 60, 0.5)].filter(style => style >= 0).map(style => Math.floor(style / 2))).size, 3);
});

test("visible lines are merged, deduplicated and capped", () => {
    assert.deepEqual(visibleLines([{ start: 5, end: 7 }, { start: 0, end: 1 }, { start: 6, end: 9 }], 9), [0, 1, 5, 6, 7, 8]);
    assert.deepEqual(visibleLines([], 10), []);
    assert.deepEqual(visibleLines([{ start: 0, end: 5 }], 0), []);
    assert.equal(visibleLines([{ start: 0, end: 5000 }], 6000).length, MAX_LINES);
});

test("a range never spans folded lines", () => {
    const lines = visibleLines([{ start: 0, end: 2 }, { start: 50, end: 52 }], 100);
    assert.deepEqual(frameRanges(Int8Array.from([0, 0, 0, 0, 1, 1]), lines).slice(0, 2), [[{ start: 0, end: 2 }, { start: 50, end: 50 }], [{ start: 51, end: 52 }]]);
});

test("every bundled theme stays readable under the strongest tint", () => {
    for (const base of palettes) {
        for (const variant of variants) {
            const palette = generateVariant(base, variant);
            for (const accent of tintAccents(palette)) {
                const alpha = safeAlpha(accent, palette, 0.2);
                assert.ok(alpha > 0, `${palette.name} has no readable tint`);
                const surface = blend(accent, palette.background, alpha);
                assert.ok(contrastRatio(palette.foreground, surface) >= 4.5);
                for (const role of Object.values(palette.syntax)) assert.ok(contrastRatio(role, surface) >= 3);
            }
            for (const id of ids) assert.ok(tintStyles(id, base, variant.name, "normal")!.length <= MAX_STYLES);
        }
    }
});

test("a palette without readable headroom gets no tint", () => {
    const grey = { ...palettes[0], background: "#777777", foreground: "#808080" } as typeof palettes[0];
    assert.equal(safeAlpha("#ffffff", grey, 0.2), 0);
});

test("settings are normalized towards the calmer choice", () => {
    assert.deepEqual(normalizeMotion({}), motionDefaults);
    const odd = normalizeMotion({ enabled: "true", preset: "strobe", duration: 9999, intensity: "max", triggers: ["x"], reduceMotion: "never", minimumInterval: -5, allowUnknownPreference: 1 });
    assert.deepEqual(odd, { enabled: false, preset: "fade", duration: 600, intensity: "subtle", triggers: [], reduceMotion: "always", minimumInterval: 0, allowUnknownPreference: false });
    for (const id of ids) for (const requested of [120, 240, 600]) assert.ok(effectiveDuration(id, requested) >= 120 && effectiveDuration(id, requested) <= 600);
    assert.equal(effectiveDuration("aurora", 240), 350);
    assert.equal(effectiveDuration("fade", 240, "full"), 360);
    assert.equal(effectiveDuration("aurora", 600, "full"), 600);
    assert.equal(normalizeMotion({ intensity: "normal" }).intensity, "normal");
});

test("random covers every preset and never repeats immediately", () => {
    const seen = new Set<string>();
    let last: typeof ids[number] | undefined;
    for (let index = 0; index < 500; index++) {
        const next = pickPreset("random", last);
        assert.notEqual(next, last);
        seen.add(last = next);
    }
    assert.equal(seen.size, 10);
    assert.ok(ids.includes(pickPreset("random", undefined, () => 1)));
});

test("accessibility policy", () => {
    const on = { ...motionDefaults, enabled: true };
    const host = { hostReduceMotion: "auto" as unknown, highContrast: false, systemReduced: false };
    assert.equal(motionBlock(motionDefaults, host), "disabled");
    assert.equal(motionBlock(on, host), "preference-unknown");
    assert.equal(motionBlock(on, { ...host, hostReduceMotion: "off" }), undefined);
    const allowed = { ...on, allowUnknownPreference: true };
    assert.equal(motionBlock(allowed, host), undefined);
    assert.equal(motionBlock(allowed, { ...host, hostReduceMotion: "on" }), "reduced-motion");
    assert.equal(motionBlock(allowed, { ...host, systemReduced: true }), "reduced-motion");
    assert.equal(motionBlock(allowed, { ...host, highContrast: true }), "high-contrast");
    assert.equal(motionBlock({ ...allowed, reduceMotion: "always" }, { ...host, hostReduceMotion: "off" }), "reduced-motion");
});

class FakeSurface implements MotionSurface {
    public readonly live = new Set<DecorationHandle>();
    public readonly shown = new Map<DecorationHandle, readonly LineRange[]>();
    public paints = 0;
    public created = 0;
    /** Checked by the tests, because the renderer contains errors thrown from paint(). */
    public overlaps = 0;
    public failPaint = false;
    public failCreate = Infinity;
    public constructor(public lineCount = 100, private readonly ranges: LineRange[] = [{ start: 0, end: 39 }]) {}
    public visibleRanges() { return this.ranges; }
    public cursorLine() { return 3; }
    public createStyle(): DecorationHandle {
        if (++this.created > this.failCreate) throw new Error("create failed");
        const handle = { dispose: () => { this.live.delete(handle); this.shown.delete(handle); } };
        this.live.add(handle);
        return handle;
    }
    public paint(style: DecorationHandle, ranges: readonly LineRange[]) {
        if (this.failPaint) throw new Error("paint failed");
        assert.ok(this.live.has(style), "painted a disposed style");
        this.paints++;
        this.shown.set(style, ranges);
        const lines = [...this.shown.values()].flat().flatMap(range => Array.from({ length: range.end - range.start + 1 }, (_, index) => range.start + index));
        if (new Set(lines).size !== lines.length) this.overlaps++;
    }
}

function transition(surface: FakeSurface, clock: FakeClock, preset: typeof ids[number] = "sweep", duration = 240) {
    let finished = 0;
    const result = new EditorTransition(surface, preset, tintStyles(preset, palettes[0], "Dusk", "subtle")!, duration, clock, () => finished++);
    return { result, finished: () => finished };
}

for (const preset of ids) {
    test(`${preset}: renders at 20 Hz or less and cleans up`, () => {
        const clock = new FakeClock();
        const surface = new FakeSurface();
        const { result, finished } = transition(surface, clock, preset, 600);
        result.start();
        clock.advance(599);
        assert.ok(surface.paints > 0);
        assert.equal(surface.overlaps, 0, "a line carries two tints");
        assert.ok(result.active, "stopped early");
        clock.advance(1);
        assert.ok(clock.created <= 13, `${clock.created} frames`);
        assert.equal(surface.live.size, 0);
        assert.equal(clock.pending, 0);
        assert.equal(finished(), 1);
        assert.equal(result.active, false);
    });
}

test("cancelling mid-way leaves nothing behind and is idempotent", () => {
    const clock = new FakeClock();
    const surface = new FakeSurface();
    const { result, finished } = transition(surface, clock);
    result.start();
    clock.advance(100);
    result.dispose();
    result.dispose();
    const { paints } = surface;
    clock.advance(10_000);
    assert.deepEqual([surface.paints, surface.live.size, clock.pending, finished()], [paints, 0, 0, 1]);
});

test("late frames are dropped, not replayed", () => {
    const clock = new FakeClock(300);
    const surface = new FakeSurface();
    transition(surface, clock).result.start();
    clock.advance(1000);
    assert.equal(clock.created, 1);
    assert.equal(surface.live.size, 0);
});

test("editor failures are contained and cleaned up", () => {
    const original = console.warn;
    console.warn = () => {};
    try {
        for (const prepare of [(surface: FakeSurface) => { surface.failPaint = true; }, (surface: FakeSurface) => { surface.failCreate = 3; }]) {
            const clock = new FakeClock();
            const surface = new FakeSurface();
            prepare(surface);
            const { result, finished } = transition(surface, clock, "fade");
            result.start();
            assert.deepEqual([surface.live.size, clock.pending, finished()], [0, 0, 1]);
        }
    } finally { console.warn = original; }
});

test("an empty viewport creates no decorations", () => {
    const surface = new FakeSurface(0, []);
    const { result, finished } = transition(surface, new FakeClock());
    result.start();
    assert.deepEqual([surface.created, finished()], [0, 1]);
});

for (const preset of ids) {
    test(`${preset}: a full reveal starts covered, only ever uncovers, and ends clear`, () => {
        const levels = coverLevels(preset);
        for (const rows of [1, 2, 7, 40, MAX_LINES]) {
            const covered = (t: number) => [...planCover(preset, rows, t, 3)].map(style => style >= 0 && style < levels ? style + 1 : 0);
            assert.ok(covered(0).every(level => level === levels), `${rows} rows: the new theme would flash`);
            let previous = covered(0);
            for (let step = 1; step < 40; step++) {
                const frame = planCover(preset, rows, step / 40, 3);
                assert.ok(frame.every(style => style >= -1 && style < MAX_STYLES));
                const current = covered(step / 40);
                current.forEach((level, row) => assert.ok(level <= previous[row], `row ${row} was covered again`));
                previous = current;
            }
            assert.ok(planCover(preset, rows, 1, 3).every(style => style === -1));
        }
    });
}

test("full reveals move in the direction of their names", () => {
    const hidden = (preset: typeof ids[number], t: number, row: number, cursor?: number) => {
        const style = planCover(preset, 60, t, cursor)[row];
        return style >= 0 && style < coverLevels(preset);
    };
    for (const preset of ["sweep", "prism", "aurora", "cascade"] as const) assert.deepEqual([hidden(preset, 0.65, 0), hidden(preset, 0.65, 59)], [false, true], preset);
    assert.deepEqual([hidden("reverse-sweep", 0.5, 0), hidden("reverse-sweep", 0.5, 59)], [true, false]);
    assert.deepEqual([hidden("center-out", 0.5, 30), hidden("center-out", 0.5, 0)], [false, true]);
    assert.deepEqual([hidden("converge", 0.5, 30), hidden("converge", 0.5, 0)], [true, false]);
    assert.deepEqual([hidden("ripple", 0.4, 5, 5), hidden("ripple", 0.4, 59, 5)], [false, true]);
});

test("text stays readable in a full reveal between every pair of bundled themes", () => {
    const all = palettes.flatMap(base => variants.map(variant => generateVariant(base, variant)));
    for (const before of all) {
        for (const after of all) {
            const styles = coverStyles("fade", before, after);
            // No replacement colour means the check inside coverStyles found every role readable.
            assert.ok(styles.length === MAX_STYLES && styles.every(style => !style.color), `${before.name} -> ${after.name}`);
        }
    }
    for (const id of ids) assert.equal(coverStyles(id, all[0], all[1]).length, MAX_STYLES);
});

test("light and dark themes swap syntax colours for one readable colour while covered", () => {
    const dark = generateVariant(palettes[0], variants[1]);
    const light = { ...dark, background: "#fafafa", foreground: "#202428" } as typeof dark;
    for (const [before, after] of [[light, dark], [dark, light]]) {
        coverStyles("fade", before, after).forEach(({ color }, index) => {
            const surface = blend(before.background, after.background, (index + 1) / MAX_STYLES);
            assert.ok(color && contrastRatio(color as `#${string}`, surface) >= 3, `level ${index + 1}`);
        });
    }
});

/** Records the lines a viewer would see uncovered, allowing the overlap a cover uses. */
class CoverSurface extends FakeSurface {
    public override paint(style: DecorationHandle, ranges: readonly LineRange[]) {
        assert.ok(this.live.has(style));
        this.paints++;
        this.shown.set(style, ranges);
    }
}

test("a held cover waits for its theme, then runs or removes itself", () => {
    for (const commit of [true, false]) {
        const clock = new FakeClock();
        const surface = new CoverSurface();
        let finished = 0;
        const styles = coverStyles("sweep", palettes[0], palettes[1]);
        const result = new EditorTransition(surface, "sweep", styles, 480, clock, () => finished++, true);
        result.hold(1500);
        assert.deepEqual([...surface.shown.values()].flat(), [{ start: 0, end: 39 }]);
        clock.advance(200);
        assert.equal(surface.paints, 1);
        if (commit) result.start();
        clock.advance(commit ? 480 : 1300);
        assert.ok(clock.created <= 12, "more than 20 updates per second");
        assert.deepEqual([surface.created, surface.live.size, clock.pending, finished], [MAX_STYLES, 0, 0, 1]);
    }
});

test("an announced switch that is not committed is withdrawn", () => {
    const events = new SwitchEvents();
    const log: string[] = [];
    events.onWillCommit(event => log.push(`will ${event.previous?.name} -> ${event.next.name}`));
    events.onDidCommit(event => log.push(`did ${event.next.name}`));
    events.onDidInterrupt(() => log.push("stop"));
    events.observe(nativeIdentity("A"));
    events.prepare(nativeIdentity("A"), "manual")();
    assert.deepEqual(log, [], "nothing changes, so nothing is announced");
    const first = events.prepare(nativeIdentity("B"), "manual");
    first();
    first();
    const second = events.prepare(nativeIdentity("C"), "manual");
    first();
    events.commit(nativeIdentity("C"), "manual");
    second();
    assert.deepEqual(log, ["will A -> B", "stop", "will A -> C", "did C"]);
});

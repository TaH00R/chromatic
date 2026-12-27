import { frameRanges, planCover, planFrame, visibleLines } from "../../core/motion/planner";
import type { LineRange } from "../../core/motion/planner";
import type { MotionPresetId } from "../../core/motion/catalog";
import type { MotionStyle } from "../../core/motion/tint";
import type { Clock } from "../context/activity";

/** At most 20 updates per second. */
export const FRAME_MS = 50;

export interface DecorationHandle { dispose(): void }

/** The few editor operations an effect needs, so it can be tested without VS Code. */
export interface MotionSurface<Handle extends DecorationHandle = DecorationHandle> {
    readonly lineCount: number;
    visibleRanges(): readonly LineRange[];
    cursorLine(): number;
    createStyle(style: MotionStyle): Handle;
    paint(style: Handle, ranges: readonly LineRange[]): void;
}

/** One transition on one editor. Disposing it, at any point, removes every trace. */
export class EditorTransition<Handle extends DecorationHandle = DecorationHandle> {
    private styles: Handle[] = [];
    private painted: string[] = [];
    private lines: number[] = [];
    private cursor = -1;
    private timer: unknown;
    private done = false;

    public constructor(
        private readonly surface: MotionSurface<Handle>,
        private readonly preset: MotionPresetId,
        private readonly definitions: readonly MotionStyle[],
        private readonly duration: number,
        private readonly clock: Clock,
        private readonly finished: () => void,
        /** Reveals the new theme from under the previous one instead of tinting it. */
        private readonly covers = false
    ) {}

    public get active(): boolean { return !this.done; }

    /** Paints the first frame and waits for start(). Removes itself if start() never comes. */
    public hold(limit: number): void {
        if (!this.prepare()) return;
        try {
            this.paint(this.plan(0), this.lines);
            this.timer = this.clock.setTimeout(() => this.dispose(), limit);
        } catch (error) {
            console.warn("CHROMATIC: transition unavailable", error);
            this.dispose();
        }
    }

    public start(): void {
        if (this.done || !this.prepare()) return;
        this.clock.clearTimeout(this.timer);
        const started = this.clock.now();
        const frame = () => {
            if (this.done) return;
            try {
                // Progress comes from elapsed time: a late frame is dropped, never replayed.
                const progress = (this.clock.now() - started) / this.duration;
                if (progress >= 1) {
                    this.dispose();
                    return;
                }
                this.paint(this.plan(progress), this.lines);
                this.timer = this.clock.setTimeout(frame, Math.min(FRAME_MS, Math.max(1, started + this.duration - this.clock.now())));
            } catch (error) {
                console.warn("CHROMATIC: transition stopped", error);
                this.dispose();
            }
        };
        frame();
    }

    private plan(progress: number): Int8Array {
        const cursor = this.cursor < 0 ? undefined : this.cursor;
        return (this.covers ? planCover : planFrame)(this.preset, this.lines.length, progress, cursor);
    }

    private prepare(): boolean {
        if (this.styles.length) return true;
        this.lines = visibleLines(this.surface.visibleRanges(), this.surface.lineCount);
        this.cursor = this.lines.indexOf(this.surface.cursorLine());
        try {
            if (this.lines.length) for (const definition of this.definitions) this.styles.push(this.surface.createStyle(definition));
        } catch (error) {
            console.warn("CHROMATIC: transition unavailable", error);
            this.dispose();
            return false;
        }
        if (!this.styles.length) this.dispose();
        return !this.done;
    }

    private paint(frame: Int8Array, lines: readonly number[]): void {
        const ranges = frameRanges(frame, lines);
        const keys = this.styles.map((_, index) => ranges[index].map(range => `${range.start}-${range.end}`).join());
        const changed = this.styles.map((_, index) => index).filter(index => keys[index] !== (this.painted[index] ?? ""));
        const clear = (indexes: number[]) => { for (const index of indexes) if (this.painted[index]) this.surface.paint(this.styles[index], []); };
        const draw = () => { for (const index of changed) if (keys[index]) this.surface.paint(this.styles[index], ranges[index]); };
        if (this.covers) {
            // Draw first, so the new theme never flashes between two updates.
            draw();
            clear(changed.filter(index => !keys[index]));
        } else {
            // Clear first, so a line never carries two tints.
            clear(changed);
            draw();
        }
        this.painted = keys;
    }

    public dispose(): void {
        if (this.done) return;
        this.done = true;
        this.clock.clearTimeout(this.timer);
        for (const style of this.styles) {
            try { style.dispose(); } catch (error) { console.warn("CHROMATIC: decoration cleanup failed", error); }
        }
        this.styles = [];
        this.painted = [];
        this.finished();
    }
}

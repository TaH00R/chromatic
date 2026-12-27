import type { Activity } from "../../core/adaptive/types";

export interface Clock {
    now(): number;
    setTimeout(callback: () => void, delay: number): unknown;
    clearTimeout(handle: unknown): void;
}

export const systemClock: Clock = {
    now: () => performance.now(),
    setTimeout: (callback, delay) => setTimeout(callback, delay),
    clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>)
};

/** Tracks inactivity with one timer that re-arms itself, not one timer per event. */
export class ActivityTracker {
    private last: number;
    private timer: unknown;
    private state: Activity = "focused";
    private disposed = false;

    public constructor(private idleMs: number, private readonly changed: () => void, private readonly clock: Clock = systemClock) {
        this.last = clock.now();
        this.arm(idleMs);
    }

    public get activity(): Activity { return this.state; }

    /** Records that something happened. What happened is neither inspected nor kept. */
    public touch(): void {
        if (this.disposed) return;
        this.last = this.clock.now();
        if (this.state !== "inactive") return;
        this.state = "focused";
        this.arm(this.idleMs);
        this.changed();
    }

    public setIdle(idleMs: number): void {
        if (idleMs === this.idleMs || this.disposed) return;
        this.idleMs = idleMs;
        if (this.state === "focused") this.check();
    }

    private arm(delay: number): void {
        this.clock.clearTimeout(this.timer);
        this.timer = this.clock.setTimeout(() => this.check(), delay);
    }

    private check(): void {
        if (this.disposed) return;
        const remaining = this.last + this.idleMs - this.clock.now();
        if (remaining > 0) {
            this.arm(remaining);
            return;
        }
        this.clock.clearTimeout(this.timer);
        this.state = "inactive";
        this.changed();
    }

    public dispose(): void {
        this.disposed = true;
        this.clock.clearTimeout(this.timer);
    }
}

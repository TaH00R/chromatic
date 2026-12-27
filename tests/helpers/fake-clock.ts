import type { Clock } from "../../src/runtime/context/activity";

/** Deterministic timers. `latency` delays every callback, as a busy event loop would. */
export class FakeClock implements Clock {
    private time = 0;
    private next = 1;
    private readonly timers = new Map<number, { at: number; callback: () => void }>();
    public created = 0;

    public constructor(private readonly latency = 0) {}

    public get pending(): number { return this.timers.size; }
    public now(): number { return this.time; }

    public setTimeout(callback: () => void, delay: number): unknown {
        this.created++;
        const handle = this.next++;
        this.timers.set(handle, { at: this.time + delay + this.latency, callback });
        return handle;
    }

    public clearTimeout(handle: unknown): void { this.timers.delete(handle as number); }

    public advance(duration: number): void {
        const end = this.time + duration;
        for (;;) {
            const due = [...this.timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
            if (!due) break;
            this.timers.delete(due[0]);
            this.time = due[1].at;
            due[1].callback();
        }
        this.time = end;
    }
}

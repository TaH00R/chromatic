import type { Schedule } from "./types";

export const DAY_MINUTES = 1440;
/** Upper bound on a sleep, so clock, timezone and resume changes are noticed without polling. */
export const MAX_WAKE_MS = 15 * 60_000;

export function scheduleMatches(schedule: Schedule, weekday: number, minute: number): boolean {
    const { days, startMinute, endMinute } = schedule;
    if (startMinute < endMinute) return minute >= startMinute && minute < endMinute && days.includes(weekday);
    // Overnight windows belong to the day they start on.
    return (minute >= startMinute && days.includes(weekday)) || (minute < endMinute && days.includes((weekday + 6) % 7));
}

/** Distinct minutes of the day at which any schedule can start or stop matching, ascending. */
export function scheduleBoundaries(schedules: Iterable<Schedule>): number[] {
    const minutes = new Set<number>();
    for (const { startMinute, endMinute } of schedules) {
        minutes.add(startMinute % DAY_MINUTES);
        minutes.add(endMinute % DAY_MINUTES);
    }
    return [...minutes].sort((a, b) => a - b);
}

export function nextWake(boundaries: readonly number[], now: Date): number | undefined {
    if (!boundaries.length) return undefined;
    const minute = now.getHours() * 60 + now.getMinutes();
    const intoMinute = now.getSeconds() * 1000 + now.getMilliseconds();
    const next = boundaries.find(value => value > minute) ?? boundaries[0] + DAY_MINUTES;
    let delay = (next - minute) * 60_000 - intoMinute;
    if (new Date(now.getTime() + delay).getTimezoneOffset() !== now.getTimezoneOffset()) {
        // A DST transition lies before the boundary; transitions fall on the hour, so re-plan there.
        delay = Math.min(delay, (60 - now.getMinutes()) * 60_000 - intoMinute);
    }
    return Math.max(1, Math.min(delay, MAX_WAKE_MS));
}

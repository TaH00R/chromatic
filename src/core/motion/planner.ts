import type { MotionPresetId } from "./catalog";

export const MAX_LINES = 120;
export const MAX_STYLES = 8;

const ACCENTS: Partial<Record<MotionPresetId, number>> = { prism: 3, aurora: 2 };

export function accentCount(preset: MotionPresetId): number { return ACCENTS[preset] ?? 1; }

/** Opacity steps per accent, so that accents x steps never exceeds MAX_STYLES. */
export function levelCount(preset: MotionPresetId): number { return Math.floor(MAX_STYLES / accentCount(preset)); }

const band = (distance: number, width: number) => Math.max(0, 1 - Math.abs(distance) / width);

function hash(value: number): number {
    const mixed = Math.imul(value + 1, 0x9e3779b1);
    return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
}

interface Cell { accent: number; strength: number }

function cell(preset: MotionPresetId, row: number, rows: number, t: number, cursor: number): Cell {
    const x = (row + 0.5) / rows;
    const middle = Math.abs(x - 0.5);
    const width = 0.22;
    let strength: number;
    switch (preset) {
        case "fade":
            strength = 1 - t;
            break;
        case "dissolve": {
            const end = 0.25 + 0.75 * hash(Math.floor(row / 2));
            strength = t < end ? 0.8 * (1 - t / end * 0.5) : 0;
            break;
        }
        case "sweep":
            strength = band(x - (-width + t * (1 + 2 * width)), width);
            break;
        case "reverse-sweep":
            strength = band(x - (1 + width - t * (1 + 2 * width)), width);
            break;
        case "center-out":
            strength = band(middle - t * (0.5 + width), width);
            break;
        case "converge":
            strength = band(middle - (0.5 + width) * (1 - t) + width * t, width);
            break;
        case "cascade": {
            const groups = Math.ceil(rows / 3);
            const start = 0.6 * Math.floor(row / 3) / groups;
            const local = (t - start) / 0.4;
            strength = local < 0 || local > 1 ? 0 : Math.min(1, local * 4) * (1 - local);
            break;
        }
        case "ripple": {
            const origin = (cursor + 0.5) / rows;
            const reach = Math.max(origin, 1 - origin) + width;
            strength = band(Math.abs(x - origin) - t * reach, width) * (1 - 0.5 * t);
            break;
        }
        case "prism": {
            const gap = 0.2;
            const lead = -width + t * (1 + 2 * width + 2 * gap);
            let best: Cell = { accent: 0, strength: 0 };
            for (let accent = 0; accent < 3; accent++) {
                const value = band(x - (lead - accent * gap), width);
                if (value > best.strength) best = { accent, strength: value };
            }
            return best;
        }
        case "aurora": {
            const centre = 0.3 + 0.4 * t;
            return { accent: x < centre ? 0 : 1, strength: Math.sin(Math.PI * t) * band(x - centre, 0.65) };
        }
    }
    return { accent: 0, strength: Math.max(0, Math.min(1, strength)) };
}

/**
 * Style index per row at progress t, or -1 for no tint. Index = accent * levels + level.
 * Deterministic: the same inputs always give the same frame.
 */
export function planFrame(preset: MotionPresetId, rows: number, t: number, cursor?: number): Int8Array {
    const count = Math.max(0, Math.min(MAX_LINES, Math.floor(rows)));
    const frame = new Int8Array(count).fill(-1);
    if (!(t >= 0) || t >= 1) return frame;
    const origin = cursor !== undefined && cursor >= 0 && cursor < count ? cursor : (count - 1) / 2;
    const levels = levelCount(preset);
    for (let row = 0; row < count; row++) {
        const { accent, strength } = cell(preset, row, count, t, origin);
        const level = Math.min(levels, Math.round(strength * levels));
        if (level > 0) frame[row] = accent * levels + level - 1;
    }
    return frame;
}

/** Cover opacity steps used by a full reveal. The remaining styles are accents on its edge. */
export function coverLevels(preset: MotionPresetId): number { return MAX_STYLES - (ACCENTS[preset] ?? 0); }

/** How much of the previous theme still covers a row: 1 hides the new theme, 0 shows it. */
function cover(preset: MotionPresetId, row: number, rows: number, t: number, cursor: number): number {
    const x = (row + 0.5) / rows;
    const middle = Math.abs(x - 0.5) * 2;
    // An edge crosses the rows as t runs from 0 to 1, with a soft trailing width.
    const edge = (position: number, width: number) => (position - t * (1 + width) + width) / width;
    switch (preset) {
        case "fade": return 1 - t;
        case "dissolve": return (0.7 * hash(Math.floor(row / 2)) + 0.3 - t) / 0.3;
        case "sweep":
        case "prism": return edge(x, 0.12);
        case "reverse-sweep": return edge(1 - x, 0.12);
        case "center-out": return edge(middle, 0.16);
        case "converge": return edge(1 - middle, 0.16);
        case "cascade": return edge(Math.floor(row / 3) * 3 / rows, 0.3);
        case "ripple": {
            const origin = (cursor + 0.5) / rows;
            return edge(Math.abs(x - origin) / Math.max(origin, 1 - origin), 0.2);
        }
        case "aurora": return edge(x, 0.6);
    }
}

/**
 * Style index per row for a full reveal, or -1 where the new theme shows. Indexes below
 * coverLevels() are cover opacities, the rest are accents just behind the moving edge.
 */
export function planCover(preset: MotionPresetId, rows: number, t: number, cursor?: number): Int8Array {
    const count = Math.max(0, Math.min(MAX_LINES, Math.floor(rows)));
    const frame = new Int8Array(count).fill(-1);
    if (!(t >= 0) || t >= 1) return frame;
    const origin = cursor !== undefined && cursor >= 0 && cursor < count ? cursor : (count - 1) / 2;
    const levels = coverLevels(preset);
    const accents = MAX_STYLES - levels;
    const depth = preset === "aurora" ? 0.5 : 1.5;
    for (let row = 0; row < count; row++) {
        const amount = cover(preset, row, count, t, origin);
        const level = Math.min(levels, Math.ceil(amount * levels));
        if (level > 0) frame[row] = level - 1;
        // Uncovered rows have a negative amount that grows with distance from the edge.
        else if (accents && amount > -depth * accents && t < 0.92) frame[row] = levels + Math.min(accents - 1, Math.floor(-amount / depth));
    }
    return frame;
}

export interface LineRange { start: number; end: number }

/** Merges overlapping visible ranges and returns at most MAX_LINES distinct line numbers. */
export function visibleLines(ranges: readonly LineRange[], lineCount: number): number[] {
    const lines: number[] = [];
    let last = -1;
    for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
        for (let line = Math.max(range.start, last + 1, 0); line <= Math.min(range.end, lineCount - 1); line++) {
            if (lines.length === MAX_LINES) return lines;
            lines.push(line);
            last = line;
        }
    }
    return lines;
}

/** Contiguous line ranges for each style in a frame. */
export function frameRanges(frame: Int8Array, lines: readonly number[]): LineRange[][] {
    const result: LineRange[][] = Array.from({ length: MAX_STYLES }, () => []);
    for (let row = 0; row < frame.length; row++) {
        const style = frame[row];
        if (style < 0) continue;
        const ranges = result[style];
        const previous = ranges[ranges.length - 1];
        if (previous && previous.end === lines[row] - 1 && frame[row - 1] === style) previous.end = lines[row];
        else ranges.push({ start: lines[row], end: lines[row] });
    }
    return result;
}

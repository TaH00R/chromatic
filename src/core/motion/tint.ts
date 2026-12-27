import type { HexColor, Palette, Variant } from "../../types";
import { contrastRatio } from "../contrast";
import { generateVariant, variants } from "../variants";
import { MAX_STYLES, accentCount, coverLevels, levelCount } from "./planner";
import type { MotionIntensity, MotionPresetId } from "./catalog";

export interface MotionStyle {
    background: string;
    /** Replaces the syntax colours of a line that would otherwise be hard to read. */
    color?: string;
}

const MAX_ALPHA: Record<Exclude<MotionIntensity, "full">, number> = { subtle: 0.12, normal: 0.2 };
const MIN_ALPHA = 0.04;
/** Text must keep these ratios on top of the strongest tint. */
const FOREGROUND_FLOOR = 4.5;
const SYNTAX_FLOOR = 3;

export function blend(color: HexColor, background: HexColor, alpha: number): HexColor {
    let result = "#";
    for (let offset = 1; offset < 7; offset += 2) {
        const top = parseInt(color.slice(offset, offset + 2), 16);
        const bottom = parseInt(background.slice(offset, offset + 2), 16);
        result += Math.round(bottom + (top - bottom) * alpha).toString(16).padStart(2, "0");
    }
    return result as HexColor;
}

/** Strongest opacity up to the limit that keeps every text colour readable, or 0. */
export function safeAlpha(color: HexColor, palette: Palette, limit: number): number {
    for (let alpha = limit; alpha >= MIN_ALPHA - 1e-9; alpha -= 0.02) {
        if (readable(palette, blend(color, palette.background, alpha))) return alpha;
    }
    return 0;
}

function rgba(color: HexColor, alpha: number): string {
    return `rgba(${[1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16)).join(", ")}, ${alpha.toFixed(4)})`;
}

function readable(palette: Palette, surface: HexColor): boolean {
    return contrastRatio(palette.foreground, surface) >= FOREGROUND_FLOOR
        && Object.values(palette.syntax).every(role => contrastRatio(role, surface) >= SYNTAX_FLOOR);
}

export function tintAccents(palette: Palette): HexColor[] {
    return [palette.accent, palette.syntax.function, palette.syntax.string];
}

/**
 * CSS colours for each style index of a preset, or undefined when the palette leaves no
 * readable tint.
 */
export function tintStyles(preset: MotionPresetId, base: Palette, variant: Variant, intensity: Exclude<MotionIntensity, "full">): MotionStyle[] | undefined {
    const definition = variants.find(item => item.name === variant);
    if (!definition) return undefined;
    const palette = generateVariant(base, definition);
    const levels = levelCount(preset);
    const styles: MotionStyle[] = [];
    for (const color of tintAccents(palette).slice(0, accentCount(preset))) {
        const alpha = safeAlpha(color, palette, MAX_ALPHA[intensity]);
        if (alpha === 0) return undefined;
        for (let level = 1; level <= levels; level++) styles.push({ background: rgba(color, alpha * level / levels) });
    }
    return styles;
}

/**
 * Styles for a full reveal: the previous background at each opacity, then edge accents.
 * Both palettes must already be generated for their variant.
 */
export function coverStyles(preset: MotionPresetId, before: Palette, after: Palette): MotionStyle[] {
    const levels = coverLevels(preset);
    const styles: MotionStyle[] = [];
    for (let level = 1; level <= levels; level++) {
        const alpha = level / levels;
        const surface = blend(before.background, after.background, alpha);
        // Light to dark leaves the new syntax colours unreadable on the old background.
        const color = readable(after, surface) && readable(before, surface) ? undefined
            : contrastRatio(before.foreground, surface) >= contrastRatio(after.foreground, surface) ? before.foreground : after.foreground;
        styles.push({ background: rgba(before.background, alpha), ...(color && { color }) });
    }
    for (const accent of tintAccents(after).slice(0, MAX_STYLES - levels)) {
        styles.push({ background: rgba(accent, safeAlpha(accent, after, MAX_ALPHA.normal)) });
    }
    return styles;
}

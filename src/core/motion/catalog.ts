export const motionPresets = [
    { id: "fade", name: "Fade", duration: 180, description: "The previous theme fades out evenly." },
    { id: "dissolve", name: "Dissolve", duration: 280, description: "Small groups of lines change one after another." },
    { id: "sweep", name: "Sweep", duration: 240, description: "Wipes from top to bottom." },
    { id: "reverse-sweep", name: "Reverse Sweep", duration: 240, description: "Wipes from bottom to top." },
    { id: "center-out", name: "Center Out", duration: 260, description: "Splits open from the middle." },
    { id: "converge", name: "Converge", duration: 260, description: "Closes in on the middle." },
    { id: "cascade", name: "Cascade", duration: 280, description: "Blocks of lines change in reading order." },
    { id: "ripple", name: "Ripple", duration: 300, description: "Spreads outward from the cursor." },
    { id: "prism", name: "Prism", duration: 320, description: "Wipes down behind three palette accents." },
    { id: "aurora", name: "Aurora", duration: 350, description: "A slow, wide wipe with a two-colour glow." }
] as const;

export type MotionPresetId = typeof motionPresets[number]["id"];
/** "full" holds the previous theme over the code and reveals the new one; the others are tints. */
export type MotionIntensity = "full" | "normal" | "subtle";
export type MotionTrigger = "automatic" | "manual";

export interface MotionSettings {
    enabled: boolean;
    preset: MotionPresetId | "random";
    duration: number;
    intensity: MotionIntensity;
    triggers: MotionTrigger[];
    reduceMotion: "auto" | "always";
    minimumInterval: number;
    /** Allows editor effects while the operating system's motion preference is unreadable. */
    allowUnknownPreference: boolean;
}

export const motionDefaults: Readonly<MotionSettings> = Object.freeze({
    enabled: false, preset: "fade", duration: 240, intensity: "full", triggers: ["automatic", "manual"],
    reduceMotion: "auto", minimumInterval: 400, allowUnknownPreference: false
}) as MotionSettings;

export const DURATION_MIN = 120;
export const DURATION_MAX = 600;
/** A full reveal needs longer than a tint to read as one movement. It keeps the same maximum. */
const FULL_SCALE = 2;

const presets = new Map<string, typeof motionPresets[number]>(motionPresets.map(preset => [preset.id, preset]));

export function isMotionPreset(value: unknown): value is MotionPresetId {
    return typeof value === "string" && presets.has(value);
}

function bounded(value: unknown, minimum: number, maximum: number, fallback: number): number {
    return typeof value === "number" && Number.isFinite(value) ? Math.max(minimum, Math.min(maximum, Math.round(value))) : fallback;
}

/** Turns raw settings into safe ones. Anything unrecognised falls back to the calmer choice. */
export function normalizeMotion(raw: Partial<Record<keyof MotionSettings, unknown>>): MotionSettings {
    const triggers = Array.isArray(raw.triggers)
        ? (["automatic", "manual"] as const).filter(item => (raw.triggers as unknown[]).includes(item))
        : [...motionDefaults.triggers];
    return {
        enabled: raw.enabled === true,
        preset: raw.preset === "random" || isMotionPreset(raw.preset) ? raw.preset : motionDefaults.preset,
        duration: bounded(raw.duration, DURATION_MIN, DURATION_MAX, motionDefaults.duration),
        intensity: raw.intensity === undefined ? motionDefaults.intensity : raw.intensity === "full" || raw.intensity === "normal" ? raw.intensity : "subtle",
        triggers,
        reduceMotion: raw.reduceMotion === undefined || raw.reduceMotion === "auto" ? "auto" : "always",
        minimumInterval: bounded(raw.minimumInterval, 0, 10_000, motionDefaults.minimumInterval),
        allowUnknownPreference: raw.allowUnknownPreference === true
    };
}

/** Scales a preset's nominal length by the requested duration (240 ms keeps it unchanged). */
export function effectiveDuration(preset: MotionPresetId, requested: number, intensity: MotionIntensity = "normal"): number {
    const scale = intensity === "full" ? FULL_SCALE : 1;
    return bounded(presets.get(preset)!.duration * scale * requested / motionDefaults.duration, DURATION_MIN, DURATION_MAX, motionDefaults.duration);
}

export function pickPreset(preset: MotionSettings["preset"], last: MotionPresetId | undefined, random: () => number = Math.random): MotionPresetId {
    if (preset !== "random") return preset;
    const choices = motionPresets.filter(item => item.id !== last);
    return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))].id;
}

export type MotionBlock = "disabled" | "reduced-motion" | "preference-unknown" | "high-contrast";

export interface MotionEnvironment {
    /** Value of VS Code's documented workbench.reduceMotion setting. */
    hostReduceMotion: unknown;
    highContrast: boolean;
    /** True once Studio's webview has reported prefers-reduced-motion. */
    systemReduced: boolean;
}

/** Why editor effects must not run, or undefined when they may. */
export function motionBlock(settings: MotionSettings, environment: MotionEnvironment): MotionBlock | undefined {
    if (!settings.enabled) return "disabled";
    if (settings.reduceMotion === "always" || environment.hostReduceMotion === "on") return "reduced-motion";
    if (environment.highContrast) return "high-contrast";
    if (environment.hostReduceMotion === "off") return undefined;
    if (environment.systemReduced) return "reduced-motion";
    // "auto" follows an OS preference that extensions cannot read.
    return settings.allowUnknownPreference ? undefined : "preference-unknown";
}

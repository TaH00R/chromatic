import type { Activity, AdaptiveProfile, HostAppearance } from "../core/adaptive/types";
import { profileError } from "../core/adaptive/validate";
import { DURATION_MAX, DURATION_MIN, isMotionPreset } from "../core/motion/catalog";
import type { MotionBlock, MotionPresetId, MotionSettings, motionPresets } from "../core/motion/catalog";
import { isVariant } from "../custom/schema";
import { isCustomAssignment, isLanguageId } from "../runtime/assignments";
import type { ThemeExplanation } from "../runtime/controller";
import type { Palette } from "../types";
import { isBundledId } from "./catalog";
import type { ComparisonTarget } from "./workspace";

export interface SimulatedContext {
    language: string;
    path: string;
    project?: string;
    branch?: string;
    weekday: number;
    minute: number;
    activity?: Activity;
    appearance?: HostAppearance;
}

export type ProfileDraft = Omit<AdaptiveProfile, "id">;

export type AdaptiveRequest =
    | { type: "adaptiveState" | "motionState" | "resetMotion" }
    | { type: "setAdaptive"; enabled: boolean }
    | { type: "setIdleMinutes"; minutes: number }
    | { type: "createProfile"; profile: ProfileDraft }
    | { type: "updateProfile"; profile: ProfileDraft; index: number; identity: string }
    | { type: "deleteProfile" | "duplicateProfile" | "toggleProfile"; index: number; identity: string }
    | { type: "moveProfile"; index: number; identity: string; direction: -1 | 1 }
    | { type: "simulate"; requestId: number; context: SimulatedContext }
    | { type: "setMotion"; key: keyof MotionSettings; value: unknown }
    | { type: "motionPreview"; requestId: number; targets: [ComparisonTarget, ComparisonTarget] }
    | { type: "motionPreference"; reduced: boolean };

export interface ProfileRow {
    index: number;
    identity: string;
    name: string;
    /** Absent when the stored entry is invalid. */
    profile?: AdaptiveProfile;
    error?: string;
    shadowedBy?: string;
    missingTheme?: boolean;
}

export interface ThemeOptions {
    bundled: { id: string; name: string }[];
    custom: { id: string; name: string }[];
}

export interface PreviewPalette { name: string; preview: Palette }

export type AdaptiveResponse =
    | {
        type: "adaptive";
        enabled: boolean;
        automatic: boolean;
        pinned: boolean;
        idleMinutes: number;
        scope: "user" | "workspace";
        problem?: string;
        rows: ProfileRow[];
        themes: ThemeOptions;
        projects: { value: string; name: string }[];
        languages: string[];
        context: { label: string; value: string }[];
        current?: { language: string; path: string; project?: string; branch?: string };
        explanation?: ThemeExplanation;
    }
    | { type: "simulation"; requestId: number; explanation?: ThemeExplanation; error?: string }
    | { type: "motion"; settings: MotionSettings; presets: typeof motionPresets; blocked?: MotionBlock; themes: ThemeOptions }
    | { type: "motionPalettes"; requestId: number; palettes?: [PreviewPalette, PreviewPalette]; error?: string }
    | { type: "committed"; preset: MotionPresetId; duration: number; intensity: MotionSettings["intensity"]; previous?: PreviewPalette; next: PreviewPalette }
    | { type: "navigate"; tab: string; replay: boolean };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIndex(value: unknown, maximum = Number.MAX_SAFE_INTEGER): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= maximum;
}

function isText(value: unknown, maximum: number): value is string {
    return typeof value === "string" && value.length <= maximum;
}

function isTarget(value: unknown): value is ComparisonTarget {
    return isRecord(value) && isVariant(value.variant)
        && ((value.source === "bundled" && isBundledId(value.id)) || (value.source === "saved" && isCustomAssignment({ themeId: value.id })));
}

function isDraft(value: unknown): value is ProfileDraft {
    return isRecord(value) && !("id" in value) && profileError({ ...value, id: "draft" }) === undefined;
}

function isEntry(value: Record<string, unknown>): boolean {
    return isIndex(value.index) && isText(value.identity, 1_000_000);
}

function isSimulatedContext(value: unknown): value is SimulatedContext {
    return isRecord(value) && isLanguageId(value.language) && isText(value.path, 4096)
        && (value.project === undefined || isText(value.project, 2048))
        && (value.branch === undefined || isText(value.branch, 512))
        && isIndex(value.weekday, 6) && isIndex(value.minute, 1439)
        && (value.activity === undefined || value.activity === "focused" || value.activity === "inactive")
        && (value.appearance === undefined || value.appearance === "light" || value.appearance === "dark" || value.appearance === "highContrast");
}

export function isMotionValue(key: unknown, value: unknown): boolean {
    switch (key) {
        case "enabled":
        case "allowUnknownPreference": return typeof value === "boolean";
        case "preset": return value === "random" || isMotionPreset(value);
        case "duration": return isIndex(value, DURATION_MAX) && value >= DURATION_MIN;
        case "minimumInterval": return isIndex(value, 10_000);
        case "intensity": return value === "full" || value === "normal" || value === "subtle";
        case "reduceMotion": return value === "auto" || value === "always";
        case "triggers": return Array.isArray(value) && value.length <= 2 && new Set(value).size === value.length && value.every(item => item === "automatic" || item === "manual");
        default: return false;
    }
}

export function isAdaptiveRequest(message: { type?: unknown }): message is AdaptiveRequest {
    const value = message as Record<string, unknown>;
    switch (value.type) {
        case "adaptiveState":
        case "motionState":
        case "resetMotion": return true;
        case "setAdaptive": return typeof value.enabled === "boolean";
        case "setIdleMinutes": return isIndex(value.minutes, 240) && value.minutes >= 1;
        case "createProfile": return isDraft(value.profile);
        case "updateProfile": return isEntry(value) && isDraft(value.profile);
        case "deleteProfile":
        case "duplicateProfile":
        case "toggleProfile": return isEntry(value);
        case "moveProfile": return isEntry(value) && (value.direction === -1 || value.direction === 1);
        case "simulate": return isIndex(value.requestId) && isSimulatedContext(value.context);
        case "setMotion": return isMotionValue(value.key, value.value);
        case "motionPreview": return isIndex(value.requestId) && Array.isArray(value.targets) && value.targets.length === 2 && value.targets.every(isTarget);
        case "motionPreference": return typeof value.reduced === "boolean";
        default: return false;
    }
}


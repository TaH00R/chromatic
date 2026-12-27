import { palettes } from "../../palettes";
import { isVariant } from "../../custom/schema";
import { isCustomAssignment, isLanguageId } from "../../runtime/assignments";
import type { AdaptiveProfile, ProfileConditions, Schedule } from "./types";

export const MAX_PROFILES = 1000;
export const MAX_VALUES = 100;
const MAX_PATTERN = 512;
const MAX_DIAGNOSTICS = 20;

const families = new Set(palettes.map(palette => palette.id));

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unknownKey(value: Record<string, unknown>, allowed: readonly string[]): string | undefined {
    return Object.keys(value).find(key => !allowed.includes(key));
}

function isInteger(value: unknown, minimum: number, maximum: number): value is number {
    return typeof value === "number" && Number.isInteger(value) && value >= minimum && value <= maximum;
}

function listError(name: string, value: unknown, valid: (item: unknown) => boolean): string | undefined {
    if (!Array.isArray(value) || value.length === 0) return `${name} must be a non-empty list`;
    if (value.length > MAX_VALUES) return `${name} has more than ${MAX_VALUES} entries`;
    return value.every(valid) ? undefined : `${name} contains an invalid entry`;
}

function isPattern(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0 && value.length <= MAX_PATTERN;
}

function isProject(value: unknown): value is string {
    return typeof value === "string" && value.length <= 2048 && (/^label:\S/.test(value) || /^[a-z][a-z0-9+.-]*:\/\//i.test(value));
}

function isSchedule(value: unknown): value is Schedule {
    return isRecord(value)
        && !unknownKey(value, ["days", "startMinute", "endMinute"])
        && Array.isArray(value.days) && value.days.length > 0 && value.days.length <= 7
        && value.days.every(day => isInteger(day, 0, 6))
        && isInteger(value.startMinute, 0, 1439)
        && isInteger(value.endMinute, 0, 1440)
        && value.startMinute !== value.endMinute;
}

function conditionsError(value: unknown): string | undefined {
    if (!isRecord(value)) return "conditions must be an object";
    // An unrecognised condition would silently widen the match, so it invalidates the profile.
    const extra = unknownKey(value, ["languages", "projects", "branches", "schedules", "activity", "hostAppearance"]);
    if (extra) return `unknown condition "${extra.slice(0, 40)}"`;
    if (value.languages !== undefined) {
        const error = listError("languages", value.languages, isLanguageId);
        if (error) return error;
    }
    if (value.projects !== undefined) {
        const error = listError("projects", value.projects, isProject);
        if (error) return error;
    }
    if (value.branches !== undefined) {
        const error = listError("branches", value.branches, isPattern);
        if (error) return error;
    }
    if (value.schedules !== undefined) {
        const error = listError("schedules", value.schedules, isSchedule);
        if (error) return error;
    }
    if (value.activity !== undefined && value.activity !== "focused" && value.activity !== "inactive") return "activity must be focused or inactive";
    if (value.hostAppearance !== undefined && !["light", "dark", "highContrast"].includes(value.hostAppearance as string)) return "hostAppearance must be light, dark or highContrast";
    return undefined;
}

function actionError(value: unknown): string | undefined {
    if (!isRecord(value)) return "action must be an object";
    if (value.type === "variant") {
        return !unknownKey(value, ["type", "variant"]) && isVariant(value.variant) ? undefined : "variant action needs Mist, Dusk or Deep";
    }
    if (value.type !== "theme" || unknownKey(value, ["type", "theme", "variant"])) return "action must select a theme or a variant";
    if (value.variant !== undefined && !isVariant(value.variant)) return "action variant must be Mist, Dusk or Deep";
    const theme = value.theme;
    if (!isRecord(theme)) return "action theme is missing";
    if (theme.kind === "bundled") return families.has(theme.familyId as string) ? undefined : "unknown bundled theme family";
    if (theme.kind === "custom") return isCustomAssignment({ themeId: theme.themeId }) ? undefined : "invalid custom theme ID";
    return "action theme must be bundled or custom";
}

/** Returns a reason the profile is unusable, or undefined when it is valid. */
export function profileError(value: unknown): string | undefined {
    if (!isRecord(value)) return "profile must be an object";
    const extra = unknownKey(value, ["id", "name", "enabled", "conditions", "matchAll", "action"]);
    if (extra) return `unknown property "${extra.slice(0, 40)}"`;
    if (typeof value.id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value.id)) return "id must be 1-64 letters, digits, - or _";
    if (typeof value.name !== "string" || !value.name.trim() || value.name.length > 100) return "name must be 1-100 characters";
    if (typeof value.enabled !== "boolean") return "enabled must be true or false";
    if (value.matchAll !== undefined && typeof value.matchAll !== "boolean") return "matchAll must be true or false";
    const error = conditionsError(value.conditions) ?? actionError(value.action);
    if (error) return error;
    const hasConditions = Object.values(value.conditions as ProfileConditions).some(item => item !== undefined);
    if (!hasConditions && value.matchAll !== true) return "add a condition or enable match-all";
    if (hasConditions && value.matchAll === true) return "match-all cannot be combined with conditions";
    return undefined;
}

export function isProfile(value: unknown): value is AdaptiveProfile {
    return profileError(value) === undefined;
}

export interface ProfileDiagnostic {
    /** Position in the settings array, or -1 for the setting as a whole. */
    index: number;
    message: string;
}

export interface ParsedProfiles {
    profiles: { index: number; profile: AdaptiveProfile }[];
    diagnostics: ProfileDiagnostic[];
}

/** Reads the raw setting, dropping unusable entries without modifying them. */
export function parseProfiles(value: unknown): ParsedProfiles {
    const result: ParsedProfiles = { profiles: [], diagnostics: [] };
    const report = (index: number, message: string) => {
        if (result.diagnostics.length < MAX_DIAGNOSTICS) result.diagnostics.push({ index, message });
    };
    if (value === undefined) return result;
    if (!Array.isArray(value)) {
        report(-1, "chromatic.adapt.profiles must be a list");
        return result;
    }
    if (value.length > MAX_PROFILES) report(-1, `Only the first ${MAX_PROFILES} profiles are used`);
    const ids = new Set<string>();
    for (let index = 0; index < Math.min(value.length, MAX_PROFILES); index++) {
        const profile: unknown = value[index];
        const error = profileError(profile);
        if (error) report(index, error);
        else if (ids.has((profile as AdaptiveProfile).id)) report(index, "duplicate profile ID");
        else {
            ids.add((profile as AdaptiveProfile).id);
            result.profiles.push({ index, profile: profile as AdaptiveProfile });
        }
    }
    return result;
}

function covers(earlier: AdaptiveProfile, later: AdaptiveProfile): boolean {
    if (earlier.matchAll) return true;
    for (const key of Object.keys(earlier.conditions) as (keyof ProfileConditions)[]) {
        const wide = earlier.conditions[key];
        if (wide === undefined) continue;
        const narrow = later.conditions[key];
        if (Array.isArray(wide)) {
            const values = new Set(wide.map(item => JSON.stringify(item)));
            if (!Array.isArray(narrow) || !narrow.every(item => values.has(JSON.stringify(item)))) return false;
        } else if (wide !== narrow) return false;
    }
    return true;
}

/**
 * Finds profiles that an earlier enabled profile always matches first. Values are compared
 * literally: overlapping globs are deliberately not claimed.
 */
export function findShadowed(profiles: readonly AdaptiveProfile[], limit = 200): Map<string, string> {
    const active = profiles.slice(0, limit).filter(profile => profile.enabled);
    const result = new Map<string, string>();
    for (let later = 1; later < active.length; later++) {
        const earlier = active.slice(0, later).find(profile => covers(profile, active[later]));
        if (earlier) result.set(active[later].id, earlier.name);
    }
    return result;
}

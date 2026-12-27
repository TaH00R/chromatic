import type { Variant } from "../../types";

export type ThemeRef =
    | { kind: "bundled"; familyId: string }
    | { kind: "custom"; themeId: string };

export type Activity = "focused" | "inactive";
export type HostAppearance = "light" | "dark" | "highContrast";

export interface Schedule {
    /** Local weekdays on which the window starts, 0 = Sunday. */
    days: number[];
    /** Inclusive, 0..1439. */
    startMinute: number;
    /** Exclusive, 0..1440. A value below startMinute ends on the following day. */
    endMinute: number;
}

export interface ProfileConditions {
    languages?: string[];
    /** Workspace folder URIs, or "label:<name>" for a chromatic.adapt.projectLabel. */
    projects?: string[];
    /** Bounded globs: "*" stays within a path segment, "**" crosses "/". */
    branches?: string[];
    schedules?: Schedule[];
    activity?: Activity;
    hostAppearance?: HostAppearance;
}

export type ProfileAction =
    | { type: "theme"; theme: ThemeRef; variant?: Variant }
    | { type: "variant"; variant: Variant };

export interface AdaptiveProfile {
    id: string;
    name: string;
    enabled: boolean;
    conditions: ProfileConditions;
    matchAll?: boolean;
    action: ProfileAction;
}

/** Immutable view of the editor's surroundings. An absent field is unknown and never matches. */
export interface ContextSnapshot {
    readonly language: string;
    readonly projects: readonly string[];
    readonly branch?: string;
    readonly weekday: number;
    readonly minute: number;
    readonly activity?: Activity;
    readonly appearance?: HostAppearance;
}

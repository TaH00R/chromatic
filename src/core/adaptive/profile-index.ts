import { compileGlob, matches } from "../../runtime/file-rules";
import type { CompiledGlob } from "../../runtime/file-rules";
import { scheduleBoundaries, scheduleMatches } from "./schedule";
import type { AdaptiveProfile, ContextSnapshot, ProfileConditions, Schedule } from "./types";

/** Folder identity used on both sides of a project comparison. Windows paths ignore case. */
export function normalizeProject(value: string, ignoreCase = process.platform === "win32"): string {
    if (value.startsWith("label:")) return value;
    const trimmed = value.replace(/\/+$/, "");
    return ignoreCase ? trimmed.toLowerCase() : trimmed;
}

const LANGUAGE_CACHE_LIMIT = 64;

interface CompiledProfile {
    profile: AdaptiveProfile;
    languages?: Set<string>;
    projects?: Set<string>;
    globs?: CompiledGlob[];
    testedBranch?: string;
    branchMatched?: boolean;
}

/** Condition that prevented a match, for explanations. */
export type Mismatch = keyof ProfileConditions | "disabled";

export interface ContextNeeds {
    projects: boolean;
    git: boolean;
    time: boolean;
    activity: boolean;
    appearance: boolean;
}

function branchMatches(compiled: CompiledProfile, branch: string): boolean {
    if (compiled.testedBranch !== branch) {
        compiled.testedBranch = branch;
        compiled.branchMatched = compiled.globs!.some(glob => matches(glob, branch));
    }
    return compiled.branchMatched!;
}

function mismatch(compiled: CompiledProfile, context: ContextSnapshot): Mismatch | undefined {
    const { profile, languages, projects, globs } = compiled;
    if (!profile.enabled) return "disabled";
    const { schedules, activity, hostAppearance } = profile.conditions;
    if (languages && !languages.has(context.language)) return "languages";
    if (activity && activity !== context.activity) return "activity";
    if (hostAppearance && hostAppearance !== context.appearance) return "hostAppearance";
    if (projects && !context.projects.some(project => projects.has(project))) return "projects";
    if (schedules && !schedules.some(schedule => scheduleMatches(schedule, context.weekday, context.minute))) return "schedules";
    if (globs && (context.branch === undefined || !branchMatches(compiled, context.branch))) return "branches";
    return undefined;
}

/** Profiles compiled once per configuration change and looked up by language. */
export class ProfileIndex {
    private readonly compiled: CompiledProfile[];
    private readonly byLanguage = new Map<string, CompiledProfile[]>();
    public readonly boundaries: readonly number[];
    public readonly needs: ContextNeeds;

    public constructor(profiles: readonly AdaptiveProfile[]) {
        this.compiled = profiles.map(profile => ({
            profile,
            languages: profile.conditions.languages && new Set(profile.conditions.languages),
            projects: profile.conditions.projects && new Set(profile.conditions.projects.map(project => normalizeProject(project))),
            globs: profile.conditions.branches?.map(compileGlob)
        }));
        const active = profiles.filter(profile => profile.enabled);
        const uses = (key: keyof ProfileConditions) => active.some(profile => profile.conditions[key] !== undefined);
        this.needs = {
            projects: uses("projects"), git: uses("branches"), time: uses("schedules"),
            activity: uses("activity"), appearance: uses("hostAppearance")
        };
        this.boundaries = scheduleBoundaries(active.flatMap((profile): Schedule[] => profile.conditions.schedules ?? []));
    }

    private candidates(language: string): CompiledProfile[] {
        let result = this.byLanguage.get(language);
        if (!result) {
            result = this.compiled.filter(item => item.profile.enabled && (!item.languages || item.languages.has(language)));
            if (this.byLanguage.size >= LANGUAGE_CACHE_LIMIT) this.byLanguage.clear();
            this.byLanguage.set(language, result);
        }
        return result;
    }

    /** Matching profiles in priority order. Lazy, so a caller stops at the first usable one. */
    public *matching(context: ContextSnapshot): Generator<AdaptiveProfile> {
        for (const item of this.candidates(context.language)) {
            if (mismatch(item, context) === undefined) yield item.profile;
        }
    }

    /** Every profile with the reason it did or did not match. For explanations only. */
    public *inspect(context: ContextSnapshot): Generator<{ profile: AdaptiveProfile; mismatch?: Mismatch }> {
        for (const item of this.compiled) yield { profile: item.profile, mismatch: mismatch(item, context) };
    }

    /** Identifies which schedules are active, so a timer wake that changes nothing is ignored. */
    public scheduleSignature(weekday: number, minute: number): string {
        let signature = "";
        for (const { profile } of this.compiled) {
            if (profile.enabled && profile.conditions.schedules) signature += profile.conditions.schedules.some(item => scheduleMatches(item, weekday, minute)) ? "1" : "0";
        }
        return signature;
    }
}

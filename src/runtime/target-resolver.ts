import { palettes } from "../palettes";
import type { Variant } from "../types";
import type { ProfileIndex } from "../core/adaptive/profile-index";
import type { AdaptiveProfile, ContextSnapshot } from "../core/adaptive/types";
import type { CustomAssignments, ThemeLookup, ThemeSelection } from "./assignment-types";
import type { FileRuleIndex } from "./file-rules";
import type { ChromaticConfiguration } from "./types";
import { getAssignment } from "./assignments";
import { isLanguageEnabled, resolveVariant } from "./resolver";
import { resolveThemeSelection } from "./unified-resolver";

export type SelectionSource = "file-rule" | "profile" | "assignment" | "language" | "none";

export interface TraceStep {
    label: string;
    outcome: "used" | "no-match" | "unavailable" | "skipped";
    detail: string;
}

/** Filled only when a caller asks for an explanation; switching never allocates one. */
export interface ResolutionTrace {
    steps: TraceStep[];
    omitted: number;
}

export interface AdaptiveInput {
    index: ProfileIndex;
    context: ContextSnapshot;
    /** The host currently shows a high-contrast theme. */
    highContrast?: boolean;
}

export interface TargetInput {
    language: string;
    path: string;
    config: ChromaticConfiguration;
    assignments: CustomAssignments;
    rules: FileRuleIndex;
    library?: ThemeLookup;
    adaptive?: AdaptiveInput;
}

export interface ResolvedTarget {
    selection?: ThemeSelection;
    source: SelectionSource;
    /** Short, user-facing reason. */
    reason: string;
    profileId?: string;
}

const MAX_TRACE_STEPS = 50;
const familyNames = new Map(palettes.map(palette => [palette.id, palette.name]));

const mismatchText: Record<string, string> = {
    disabled: "Profile is disabled",
    languages: "Language does not match",
    projects: "Project does not match or is unknown",
    branches: "Git branch does not match or is unknown",
    schedules: "Outside the scheduled time",
    activity: "Editor activity does not match",
    hostAppearance: "Host appearance does not match or is unknown"
};

function add(trace: ResolutionTrace | undefined, label: string, outcome: TraceStep["outcome"], detail: string): void {
    if (!trace) return;
    if (trace.steps.length < MAX_TRACE_STEPS) trace.steps.push({ label, outcome, detail });
    else trace.omitted++;
}

export function selectionName(selection: ThemeSelection): string {
    return selection.kind === "custom" ? `${selection.theme.palette.name} ${selection.variant}` : selection.label;
}

async function applyProfile(
    profile: AdaptiveProfile, baseline: ThemeSelection, input: TargetInput
): Promise<ThemeSelection | undefined> {
    const { language, config, library } = input;
    const action = profile.action;
    if (action.type === "variant") return withVariant(baseline, action.variant);
    if (action.theme.kind === "custom") {
        const theme = await library?.get(action.theme.themeId);
        return theme && { kind: "custom", language, theme, variant: action.variant ?? theme.preferredVariant };
    }
    const family = familyNames.get(action.theme.familyId);
    if (!family) return undefined;
    const variant = action.variant ?? (baseline.kind === "native" ? baseline.variant : resolveVariant(language, config));
    return { kind: "native", language, label: `CHROMATIC ${family} ${variant}`, variant };
}

function withVariant(baseline: ThemeSelection, variant: Variant): ThemeSelection {
    if (baseline.kind === "custom") return { ...baseline, variant };
    return { ...baseline, variant, label: baseline.label.slice(0, -baseline.variant.length) + variant };
}

/**
 * Resolves the theme for an editor: exclusions, file rules, adaptive profiles, then the
 * language resolver. Switching, explanations and simulations all use this function.
 */
export async function resolveTarget(input: TargetInput, trace?: ResolutionTrace): Promise<ResolvedTarget> {
    const { language, path, config, assignments, rules, library, adaptive } = input;

    if (config.ignoreLanguages.includes(language)) {
        add(trace, "Language exclusion", "used", `${language} is excluded from switching`);
        return { source: "none", reason: `${language} is excluded` };
    }
    if (rules.isExcluded(path)) {
        add(trace, "File exclusion", "used", "The file matches an exclusion pattern");
        return { source: "none", reason: "File is excluded" };
    }

    const rule = rules.resolve(path);
    if (rule && library) {
        const theme = await library.get(rule.themeId);
        if (theme) {
            add(trace, "File rule", "used", `Selects ${theme.palette.name}`);
            const selection: ThemeSelection = { kind: "custom", language, theme, variant: rule.variant ?? theme.preferredVariant };
            return { selection, source: "file-rule", reason: "File rule" };
        }
        add(trace, "File rule", "unavailable", "The matching rule refers to a theme that no longer exists");
    } else add(trace, "File rule", "no-match", "No file rule matches");

    const baseline = await resolveThemeSelection(language, config, assignments, library);
    if (!baseline) {
        const reason = isLanguageEnabled(language, config) ? `No theme for ${language}` : `${language} is not enabled for switching`;
        add(trace, "Language", "skipped", reason);
        return { source: "none", reason };
    }

    if (adaptive) {
        const { index, context, highContrast } = adaptive;
        if (trace) {
            let decided = false;
            for (const { profile, mismatch } of index.inspect(context)) {
                const label = `Profile: ${profile.name}`;
                if (mismatch) add(trace, label, "no-match", mismatchText[mismatch]);
                else if (decided) add(trace, label, "skipped", "Matches, but a higher-priority profile applies");
                else if (highContrast && profile.conditions.hostAppearance !== "highContrast") add(trace, label, "skipped", "A high-contrast host theme is active");
                else if (await applyProfile(profile, baseline, input)) {
                    decided = true;
                    add(trace, label, "used", "First matching profile");
                } else add(trace, label, "unavailable", "Matches, but its theme no longer exists");
            }
        }
        for (const profile of index.matching(context)) {
            if (highContrast && profile.conditions.hostAppearance !== "highContrast") continue;
            const selection = await applyProfile(profile, baseline, input);
            if (selection) return { selection, source: "profile", reason: `Profile: ${profile.name}`, profileId: profile.id };
        }
        if (highContrast) {
            add(trace, "High contrast", "used", "Adaptive mode keeps the high-contrast host theme");
            return { source: "none", reason: "High-contrast theme is active" };
        }
    }

    if (baseline.kind === "custom") {
        add(trace, "Language assignment", "used", `${language} is assigned to ${baseline.theme.palette.name}`);
        return { selection: baseline, source: "assignment", reason: `Language assignment: ${language}` };
    }
    if (getAssignment(assignments, language)) add(trace, "Language assignment", "unavailable", "The assigned theme no longer exists");
    add(trace, "Language default", "used", baseline.label);
    return { selection: baseline, source: "language", reason: `Language: ${language}` };
}

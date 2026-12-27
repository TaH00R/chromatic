import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ProfileIndex, normalizeProject } from "../src/core/adaptive/profile-index";
import type { AdaptiveProfile, ContextSnapshot, ProfileAction, ProfileConditions } from "../src/core/adaptive/types";
import { findShadowed, parseProfiles, profileError } from "../src/core/adaptive/validate";
import { ThemeLibrary } from "../src/custom/library";
import { FileRuleIndex } from "../src/runtime/file-rules";
import { resolveTarget } from "../src/runtime/target-resolver";
import type { ResolutionTrace, TargetInput } from "../src/runtime/target-resolver";
import type { ChromaticConfiguration } from "../src/runtime/types";

const config = (changes: Partial<ChromaticConfiguration> = {}): ChromaticConfiguration => ({
    enabled: true, defaultVariant: "Dusk", switchDelay: 40, enabledLanguages: ["python", "rust", "go", "r"], languageThemes: {},
    languageVariants: {}, ignoreLanguages: [], showStatusBar: true, ...changes
});
const context = (changes: Partial<ContextSnapshot> = {}): ContextSnapshot => ({ language: "python", projects: [], weekday: 1, minute: 600, ...changes });
const bundled = (familyId: string): ProfileAction => ({ type: "theme", theme: { kind: "bundled", familyId } });
const deep: ProfileAction = { type: "variant", variant: "Deep" };
let counter = 0;
const profile = (conditions: ProfileConditions, action: ProfileAction = deep, changes: Partial<AdaptiveProfile> = {}): AdaptiveProfile =>
    ({ id: `p${++counter}`, name: `Profile ${counter}`, enabled: true, conditions, action, ...changes });
const everything = (action: ProfileAction = deep) => profile({}, action, { matchAll: true });

async function library() {
    let stored: unknown;
    const result = new ThemeLibrary({ load: async () => stored as never, save: async value => { stored = value; } });
    const a = await result.generate({ name: "Theme A", seed: "#A78BFA" });
    const b = await result.generate({ name: "Theme B", seed: "#79C9D5" });
    return { library: result, a, b };
}

async function resolve(changes: Partial<TargetInput> & { profiles?: AdaptiveProfile[]; context?: ContextSnapshot; highContrast?: boolean }, trace?: ResolutionTrace) {
    const { profiles, context: snapshot, highContrast, ...input } = changes;
    const language = input.language ?? snapshot?.language ?? "python";
    const result = await resolveTarget({
        language, path: "src/file", config: config(), assignments: {}, rules: new FileRuleIndex([]),
        adaptive: profiles && { index: new ProfileIndex(profiles), context: snapshot ?? context({ language }), highContrast }, ...input
    }, trace);
    return { source: result.source, name: result.selection?.kind === "native" ? result.selection.label : result.selection && `${result.selection.theme.palette.name} ${result.selection.variant}` };
}

test("without profiles the language resolver decides", async () => {
    assert.deepEqual(await resolve({}), { source: "language", name: "CHROMATIC Canopy Dusk" });
    assert.deepEqual(await resolve({ profiles: [] }), { source: "language", name: "CHROMATIC Canopy Dusk" });
});

test("a variant action changes only the variant", async () => {
    assert.deepEqual(await resolve({ profiles: [everything()] }), { source: "profile", name: "CHROMATIC Canopy Deep" });
    const { library: themes, a } = await library();
    assert.deepEqual(await resolve({ library: themes, assignments: { python: { themeId: a.id, variant: "Mist" } }, profiles: [everything()] }), { source: "profile", name: "Theme A Deep" });
});

test("a bundled theme action inherits the language's variant", async () => {
    assert.equal((await resolve({ profiles: [everything(bundled("ember"))], config: config({ languageVariants: { python: "Mist" } }) })).name, "CHROMATIC Ember Mist");
    assert.equal((await resolve({ profiles: [everything({ ...bundled("ember"), variant: "Deep" } as ProfileAction)] })).name, "CHROMATIC Ember Deep");
});

test("file rules beat profiles, profiles beat language assignments", async () => {
    const { library: themes, a, b } = await library();
    const useA = everything({ type: "theme", theme: { kind: "custom", themeId: a.id } });
    const shared = { library: themes, profiles: [useA], assignments: { rust: { themeId: b.id } }, language: "rust" };
    assert.deepEqual(await resolve(shared), { source: "profile", name: "Theme A Dusk" });
    for (const rule of [{ kind: "filename", pattern: "file" }, { kind: "glob", pattern: "src/*" }]) {
        assert.deepEqual(await resolve({ ...shared, rules: new FileRuleIndex([{ ...rule, themeId: b.id }]) }), { source: "file-rule", name: "Theme B Dusk" });
    }
    // A rule whose theme is gone does not block profiles.
    assert.equal((await resolve({ ...shared, rules: new FileRuleIndex([{ kind: "filename", pattern: "file", themeId: "custom-gone" }]) })).source, "profile");
});

test("exclusions and eligibility cannot be bypassed", async () => {
    const profiles = [everything()];
    assert.deepEqual(await resolve({ profiles, rules: new FileRuleIndex([], ["src/**"]) }), { source: "none", name: undefined });
    assert.equal((await resolve({ profiles, config: config({ ignoreLanguages: ["python"] }) })).source, "none");
    assert.equal((await resolve({ profiles, config: config({ enabledLanguages: ["go"] }) })).source, "none");
    assert.equal((await resolve({ profiles: [everything(bundled("ember"))], language: "r" })).source, "none");
});

test("the first valid match wins and missing themes fall through", async () => {
    const { library: themes } = await library();
    const missing = everything({ type: "theme", theme: { kind: "custom", themeId: "custom-gone" } });
    assert.equal((await resolve({ library: themes, profiles: [missing, everything(bundled("ember")), everything(bundled("ocean"))] })).name, "CHROMATIC Ember Dusk");
    assert.equal((await resolve({ library: themes, profiles: [missing] })).source, "language");
    assert.equal((await resolve({ profiles: [{ ...everything(bundled("ember")), enabled: false }, everything(bundled("ocean"))] })).name, "CHROMATIC Ocean Dusk");
});

test("conditions combine with AND, values with OR, and unknown never matches", () => {
    const matches = (conditions: ProfileConditions, snapshot: Partial<ContextSnapshot>) => [...new ProfileIndex([profile(conditions)]).matching(context(snapshot))].length === 1;
    assert.ok(matches({ languages: ["rust", "python"] }, {}));
    assert.ok(!matches({ languages: ["rust"] }, {}));
    assert.ok(matches({ languages: ["python"], branches: ["main", "release/*"] }, { branch: "release/1.2.0" }));
    assert.ok(!matches({ languages: ["rust"], branches: ["main"] }, { branch: "main" }));
    assert.ok(!matches({ branches: ["**"] }, {}));
    assert.ok(!matches({ branches: ["feature/*"] }, { branch: "feature/a/b" }));
    assert.ok(matches({ branches: ["feature/**"] }, { branch: "feature/a/b" }));
    assert.ok(!matches({ activity: "inactive" }, {}));
    assert.ok(matches({ activity: "inactive" }, { activity: "inactive" }));
    assert.ok(!matches({ hostAppearance: "light" }, {}));
    assert.ok(!matches({ projects: ["file:///a"] }, {}));
    assert.ok(matches({ projects: ["file:///a/", "file:///b"] }, { projects: ["file:///a"] }));
    assert.ok(matches({ projects: ["label:api"] }, { projects: ["file:///x", "label:api"] }));
});

test("branch results are not reused for another branch", () => {
    const index = new ProfileIndex([profile({ branches: ["main"] })]);
    const count = (branch?: string) => [...index.matching(context({ branch }))].length;
    assert.deepEqual([count("main"), count("dev"), count(undefined), count("main")], [1, 0, 0, 1]);
});

test("Windows project paths ignore case", () => {
    assert.equal(normalizeProject("file:///c%3A/Work/App/", true), "file:///c%3a/work/app");
    assert.equal(normalizeProject("file:///home/App", false), "file:///home/App");
    assert.equal(normalizeProject("label:API", true), "label:API");
});

test("a high-contrast host is kept unless a profile targets it", async () => {
    const { library: themes, b } = await library();
    assert.equal((await resolve({ profiles: [everything()], highContrast: true })).source, "none");
    const explicit = profile({ hostAppearance: "highContrast" });
    assert.equal((await resolve({ profiles: [everything(), explicit], context: context({ appearance: "highContrast" }), highContrast: true })).source, "profile");
    assert.equal((await resolve({ library: themes, profiles: [everything()], highContrast: true, rules: new FileRuleIndex([{ kind: "filename", pattern: "file", themeId: b.id }]) })).source, "file-rule");
});

test("explanations agree with the applied result and are bounded", async () => {
    const trace: ResolutionTrace = { steps: [], omitted: 0 };
    const profiles = [profile({ languages: ["go"] }), everything(bundled("ember")), everything(bundled("ocean")), ...Array.from({ length: 100 }, () => profile({ languages: ["go"] }))];
    assert.equal((await resolve({ profiles }, trace)).name, "CHROMATIC Ember Dusk");
    assert.deepEqual(trace.steps.slice(0, 4).map(step => step.outcome), ["no-match", "no-match", "used", "skipped"]);
    assert.equal(trace.steps.length, 50);
    assert.equal(trace.omitted, 54);
});

test("only the needed context is requested", () => {
    assert.deepEqual(new ProfileIndex([profile({ languages: ["go"] })]).needs, { projects: false, git: false, time: false, activity: false, appearance: false });
    assert.equal(new ProfileIndex([profile({ branches: ["main"] })]).needs.git, true);
    assert.equal(new ProfileIndex([{ ...profile({ branches: ["main"] }), enabled: false }]).needs.git, false);
});

test("invalid profiles are rejected with a reason and never widen", () => {
    const valid = profile({ languages: ["go"] });
    assert.equal(profileError(valid), undefined);
    const invalid: unknown[] = [
        null, [], "x", { ...valid, id: "" }, { ...valid, id: "a b" }, { ...valid, name: " " }, { ...valid, enabled: "yes" }, { ...valid, extra: 1 },
        { ...valid, conditions: {} }, { ...valid, conditions: undefined }, { ...valid, matchAll: true }, { ...valid, conditions: { branch: ["main"] } },
        { ...valid, conditions: { languages: [] } }, { ...valid, conditions: { languages: ["__proto__"] } }, { ...valid, conditions: { branches: ["x".repeat(513)] } },
        { ...valid, conditions: { projects: ["my-project"] } }, { ...valid, conditions: { languages: Array(101).fill("go") } },
        { ...valid, conditions: { activity: "asleep" } }, { ...valid, conditions: { hostAppearance: "blue" } },
        ...[{ days: [], startMinute: 0, endMinute: 1 }, { days: [7], startMinute: 0, endMinute: 1 }, { days: [1], startMinute: 5, endMinute: 5 }, { days: [1], startMinute: 1440, endMinute: 1 }, { days: [1], startMinute: 0.5, endMinute: 9 }]
            .map(schedule => ({ ...valid, conditions: { schedules: [schedule] } })),
        { ...valid, action: { type: "script", run: "x" } }, { ...valid, action: { type: "variant" } }, { ...valid, action: bundled("nope") },
        { ...valid, action: { type: "theme", theme: { kind: "custom", themeId: "../x" } } }
    ];
    for (const item of invalid) assert.ok(profileError(item), JSON.stringify(item));
    const raw = [valid, ...invalid, valid];
    const before = structuredClone(raw);
    const parsed = parseProfiles(raw);
    assert.equal(parsed.profiles.length, 1);
    assert.equal(parsed.diagnostics.length, 20);
    assert.deepEqual(raw, before);
    assert.equal(parseProfiles([valid, valid]).diagnostics[0].message, "duplicate profile ID");
    assert.equal(parseProfiles({}).diagnostics[0].index, -1);
    assert.deepEqual(parseProfiles(undefined), { profiles: [], diagnostics: [] });
});

test("shadowing is reported only when certain", () => {
    const wide = profile({ languages: ["go", "rust"] });
    const narrow = profile({ languages: ["go"], branches: ["main"] });
    assert.equal(findShadowed([wide, narrow]).get(narrow.id), wide.name);
    assert.equal(findShadowed([narrow, wide]).size, 0);
    assert.equal(findShadowed([profile({ branches: ["**"] }), profile({ branches: ["main"] })]).size, 0);
    assert.equal(findShadowed([{ ...wide, enabled: false }, narrow]).size, 0);
});

test("hostile branch globs stay fast", () => {
    const index = new ProfileIndex([profile({ branches: Array.from({ length: 100 }, () => "*a".repeat(256)) })]);
    const started = performance.now();
    assert.equal([...index.matching(context({ branch: "a".repeat(255) + "b" }))].length, 0);
    assert.ok(performance.now() - started < 1000);
});

test("the manifest opts out by default and matches the code's families", () => {
    const { properties } = JSON.parse(readFileSync("package.json", "utf8")).contributes.configuration;
    assert.equal(properties["chromatic.adapt.enabled"].default, false);
    assert.equal(properties["chromatic.motion.enabled"].default, false);
    assert.deepEqual(properties["chromatic.adapt.profiles"].default, []);
    for (const [key, value] of Object.entries(properties)) if (key.startsWith("chromatic.motion.")) assert.equal((value as { scope: string }).scope, "application", key);
});

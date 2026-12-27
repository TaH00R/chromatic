import { ProfileIndex } from "../src/core/adaptive/profile-index";
import type { AdaptiveProfile, ContextSnapshot, ProfileConditions } from "../src/core/adaptive/types";
import { parseProfiles } from "../src/core/adaptive/validate";
import { FileRuleIndex } from "../src/runtime/file-rules";
import { resolveTarget } from "../src/runtime/target-resolver";
import { resolveThemeSelection } from "../src/runtime/unified-resolver";
import { report, sample } from "./helpers/percentiles";

const languages = ["python", "rust", "go", "typescript", "cpp"];
const config = {
    enabled: true, defaultVariant: "Dusk" as const, switchDelay: 40, enabledLanguages: languages, languageThemes: {},
    languageVariants: {}, ignoreLanguages: [], showStatusBar: true
};

/** Fixed mix of condition types, so runs are comparable. */
function profiles(count: number): AdaptiveProfile[] {
    const shapes: ((index: number) => ProfileConditions)[] = [
        index => ({ languages: [languages[index % 5]], projects: [`file:///work/app-${index}`] }),
        index => ({ branches: [`team-${index}/**/fix-*`, `release/${index}.*`] }),
        index => ({ schedules: [{ days: [index % 7], startMinute: 1320, endMinute: 120 }], languages: [languages[index % 5]] }),
        index => ({ projects: [`file:///work/app-${index}`], branches: ["main"], schedules: [{ days: [1, 2, 3], startMinute: 0, endMinute: 1440 }] }),
        () => ({ activity: "inactive" })
    ];
    return Array.from({ length: count }, (_, index) => ({
        id: `p${index}`, name: `Profile ${index}`, enabled: true, conditions: shapes[index % shapes.length](index), action: { type: "variant", variant: "Deep" }
    }));
}

const context = (index: number, branches: number): ContextSnapshot => ({
    language: languages[index % 5], projects: ["file:///work/none"], branch: `feature/ticket-${index % branches}/work`, weekday: 1, minute: 600, activity: "focused"
});

async function main(): Promise<void> {
    const rules = new FileRuleIndex([]);
    console.log("Adaptive resolution, microseconds per complete resolution (worst case: nothing matches)");
    const direct = await sample(async index => { await resolveThemeSelection(languages[index % 5], config, {}); });
    report("language resolver only", direct);
    const off = await sample(async index => { await resolveTarget({ language: languages[index % 5], path: "src/a.ts", config, assignments: {}, rules }); });
    report("adaptive off", off);
    let p95At100 = Infinity;
    let p95At1000 = Infinity;
    for (const count of [0, 10, 100, 1000]) {
        const list = profiles(count);
        const index = new ProfileIndex(list);
        const run = (branches: number) => sample(async step => {
            await resolveTarget({ language: languages[step % 5], path: "src/a.ts", config, assignments: {}, rules, adaptive: { index, context: context(step, branches) } });
        });
        report(`${count} profiles, same branch`, await run(1));
        const changing = await run(1000);
        report(`${count} profiles, new branch every time`, changing);
        if (count === 100) p95At100 = changing.p95;
        if (count === 1000) p95At1000 = changing.p95;
        report(`${count} profiles, validate and index`, await sample(async () => { new ProfileIndex(parseProfiles(list).profiles.map(item => item.profile)); }, count > 100 ? 300 : 3000));
    }
    console.log(`Target 100 profiles p95 < 100 us: ${p95At100 < 100 ? "PASS" : "FAIL"} (${p95At100.toFixed(2)} us)`);
    console.log(`Target 1000 profiles p95 < 1000 us: ${p95At1000 < 1000 ? "PASS" : "FAIL"} (${p95At1000.toFixed(2)} us)`);
    if (p95At100 >= 100 || p95At1000 >= 1000) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });

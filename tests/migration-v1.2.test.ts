import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ProfileIndex } from "../src/core/adaptive/profile-index";
import { parseProfiles } from "../src/core/adaptive/validate";
import { motionBlock, motionDefaults, normalizeMotion } from "../src/core/motion/catalog";
import { palettes } from "../src/palettes";
import { FileRuleIndex } from "../src/runtime/file-rules";
import { resolveTarget } from "../src/runtime/target-resolver";
import type { ChromaticConfiguration } from "../src/runtime/types";
import { resolveThemeSelection } from "../src/runtime/unified-resolver";

/** Taken from the published v1.1.0 package. */
const before = JSON.parse(readFileSync("tests/fixtures/v1.1.0-manifest.json", "utf8")) as { commands: string[]; themes: string[]; settings: Record<string, unknown> };
const { contributes, engines, dependencies } = JSON.parse(readFileSync("package.json", "utf8"));
const settings = contributes.configuration.properties;

test("every v1.1.0 command, theme and setting is unchanged", () => {
    const commands = contributes.commands.map((item: { command: string }) => item.command);
    const themes = contributes.themes.map((item: { label: string }) => item.label);
    assert.deepEqual(before.commands.filter(item => !commands.includes(item)), []);
    assert.deepEqual(themes, before.themes);
    for (const [key, schema] of Object.entries(before.settings)) assert.deepEqual(settings[key], schema, key);
    assert.equal(engines.vscode, "^1.85.0");
    assert.deepEqual(Object.keys(dependencies), ["culori"]);
});

test("new features are off for someone who upgrades", () => {
    assert.equal(settings["chromatic.adapt.enabled"].default, false);
    assert.equal(settings["chromatic.motion.enabled"].default, false);
    assert.deepEqual(settings["chromatic.adapt.profiles"].default, []);
    for (const [key, value] of Object.entries(motionDefaults)) assert.deepEqual(settings[`chromatic.motion.${key}`].default, value, key);
    assert.equal(motionBlock(normalizeMotion({}), { hostReduceMotion: "off", highContrast: false, systemReduced: false }), "disabled");
    assert.deepEqual(parseProfiles(undefined).profiles, []);
});

test("v1.1.0 language settings resolve exactly as before, with adaptive off or without profiles", async () => {
    const languages = [...new Set(palettes.flatMap(palette => palette.languages)), "unknown-language"];
    const base: ChromaticConfiguration = {
        enabled: true, defaultVariant: "Dusk", switchDelay: 40, enabledLanguages: languages, languageThemes: {},
        languageVariants: {}, ignoreLanguages: [], showStatusBar: true
    };
    const configurations: ChromaticConfiguration[] = [
        base, { ...base, enabled: false }, { ...base, defaultVariant: "Mist" }, { ...base, ignoreLanguages: ["go", "python"] },
        { ...base, enabledLanguages: ["rust"] }, { ...base, languageVariants: { go: "Deep", python: "Mist" } }, { ...base, languageThemes: { go: "Ember" } as never }
    ];
    const rules = new FileRuleIndex([]);
    for (const config of configurations) {
        for (const language of languages) {
            const expected = await resolveThemeSelection(language, config, {});
            const input = { language, path: "src/file", config, assignments: {}, rules };
            assert.deepEqual((await resolveTarget(input)).selection, expected, language);
            const adaptive = { index: new ProfileIndex([]), context: { language, projects: [], weekday: 1, minute: 0 } };
            assert.deepEqual((await resolveTarget({ ...input, adaptive })).selection, expected, language);
        }
    }
});

import * as vscode from "vscode";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, it, before, beforeEach, afterEach } from "mocha";
import type { AdaptiveProfile, ProfileAction, ProfileConditions } from "../../src/core/adaptive/types";
import type { AdaptiveStudio } from "../../src/studio/adaptive-host";
import type { AdaptiveRequest, AdaptiveResponse } from "../../src/studio/adaptive-messages";
import { expectStableTheme, expectTheme, getSetting, getTheme, setSetting, waitFor } from "./helpers";
import { cleanUp, getRuntime, resetAll } from "./runtime";
import type { Runtime } from "./runtime";

const deep: ProfileAction = { type: "variant", variant: "Deep" };
const bundled = (familyId: string): ProfileAction => ({ type: "theme", theme: { kind: "bundled", familyId } });
const custom = (themeId: string): ProfileAction => ({ type: "theme", theme: { kind: "custom", themeId } });
let counter = 0;
const profile = (conditions: ProfileConditions, action: ProfileAction = deep): AdaptiveProfile =>
    ({ id: `test-${++counter}`, name: `Test ${counter}`, enabled: true, conditions, action, ...(Object.keys(conditions).length ? {} : { matchAll: true }) });

describe("CHROMATIC adaptive switching", function () {
    this.timeout(30000);
    let api: Runtime;
    const folder = (name: string) => {
        const found = vscode.workspace.workspaceFolders?.find(item => item.name === name);
        assert.ok(found, `Workspace folder ${name} is not open`);
        return found;
    };
    const open = async (name: string, file: string) =>
        vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.joinPath(folder(name).uri, file)), { preview: false });
    /** Runs Git outside VS Code. The Git extension only notices by itself while its window has focus. */
    const git = async (name: string, ...args: string[]) => {
        execFileSync("git", args, { cwd: folder(name).uri.fsPath, stdio: "ignore" });
        const { exports } = vscode.extensions.getExtension("vscode.git")!;
        await exports.getAPI(1).getRepository(folder(name).uri).status();
    };
    const use = async (...profiles: AdaptiveProfile[]) => {
        await setSetting("adapt.profiles", profiles);
        await setSetting("adapt.enabled", true);
    };
    const internals = () => api.adaptive as unknown as {
        clock: () => Date; armTimer(): void; git?: object; appearance?: object; timer?: object;
        activity?: { setIdle(ms: number): void; activity: string }; activitySubscriptions: object[];
    };
    /** Moves the coordinator's clock so that it reads the given local time and keeps ticking. */
    const setClock = (target: Date) => {
        const offset = target.getTime() - Date.now();
        internals().clock = () => new Date(Date.now() + offset);
        internals().armTimer();
    };

    before(async () => { api = await getRuntime(); });
    beforeEach(resetAll);
    afterEach(async () => {
        internals().clock = () => new Date();
        await cleanUp(api);
    });

    it("keeps v1.1.0 behaviour while adaptive mode is off", async () => {
        await setSetting("adapt.profiles", [profile({})]);
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Canopy Dusk");
        await expectStableTheme("CHROMATIC Canopy Dusk", 200);
        assert.deepEqual([internals().git, internals().activity, internals().appearance, internals().timer], [undefined, undefined, undefined, undefined]);
    });

    it("applies and withdraws profiles as the setting is toggled", async () => {
        await open("alpha", "main.py");
        await use(profile({}));
        await expectTheme("CHROMATIC Canopy Deep");
        await setSetting("adapt.enabled", false);
        await expectTheme("CHROMATIC Canopy Dusk");
    });

    it("selects by the active file's workspace folder", async () => {
        await use(profile({ projects: [folder("alpha").uri.toString()] }, bundled("ember")), profile({ projects: [folder("beta").uri.toString()] }, bundled("ocean")));
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Ember Dusk");
        await open("beta", "main.py");
        await expectTheme("CHROMATIC Ocean Dusk");
    });

    it("matches a project label from folder settings", async () => {
        const config = () => vscode.workspace.getConfiguration("chromatic.adapt", folder("beta").uri);
        await config().update("projectLabel", "api", vscode.ConfigurationTarget.WorkspaceFolder);
        try {
            await use(profile({ projects: ["label:api"] }, bundled("ocean")));
            await open("alpha", "main.py");
            await expectTheme("CHROMATIC Canopy Dusk");
            await open("beta", "main.py");
            await expectTheme("CHROMATIC Ocean Dusk");
        } finally { await config().update("projectLabel", undefined, vscode.ConfigurationTarget.WorkspaceFolder); }
    });

    it("selects by each repository's branch", async () => {
        await use(profile({ branches: ["feature/*"] }, bundled("ocean")), profile({ branches: ["main"] }, bundled("ember")));
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Ember Dusk", 15000);
        await open("beta", "main.py");
        await expectTheme("CHROMATIC Ocean Dusk", 15000);
    });

    it("follows a branch checkout without editor activity, and ignores a detached HEAD", async () => {
        await use(profile({ branches: ["release/**"] }, bundled("ember")));
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Canopy Dusk");
        try {
            await git("alpha", "checkout", "-b", "release/1.2.0");
            await expectTheme("CHROMATIC Ember Dusk", 15000);
            await git("alpha", "checkout", "--detach");
            await expectTheme("CHROMATIC Canopy Dusk", 15000);
        } finally { await git("alpha", "checkout", "main"); }
    });

    it("switches at a schedule boundary, in both directions", async () => {
        setClock(new Date(2026, 0, 9, 21, 59, 58));
        await use(profile({ schedules: [{ days: [5], startMinute: 1320, endMinute: 120 }] }));
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Canopy Dusk");
        await expectTheme("CHROMATIC Canopy Deep", 6000);
        setClock(new Date(2026, 0, 10, 1, 59, 58));
        await expectStableTheme("CHROMATIC Canopy Deep", 300);
        await expectTheme("CHROMATIC Canopy Dusk", 6000);
    });

    it("does not switch at a boundary while pinned", async () => {
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Canopy Dusk");
        api.controller.setPinned(true);
        setClock(new Date(2026, 0, 9, 21, 59, 59));
        await use(profile({ schedules: [{ days: [5], startMinute: 1320, endMinute: 120 }] }));
        await expectStableTheme("CHROMATIC Canopy Dusk", 2000);
        api.controller.setPinned(false);
        await expectTheme("CHROMATIC Canopy Deep");
    });

    it("reacts to inactivity and to the next edit", async () => {
        await use(profile({ activity: "inactive" }));
        const editor = await open("alpha", "main.py");
        await expectTheme("CHROMATIC Canopy Dusk");
        internals().activity!.setIdle(400);
        await expectTheme("CHROMATIC Canopy Deep");
        internals().activity!.setIdle(60_000);
        await editor.edit(edit => edit.insert(new vscode.Position(0, 0), "x"));
        await expectTheme("CHROMATIC Canopy Dusk");
        await vscode.commands.executeCommand("workbench.action.files.revert");
    });

    it("respects exclusions, ignored languages and file rules", async () => {
        const theme = await api.library.generate({ name: "Rule", seed: "#79C9D5" });
        await setSetting("excludeFiles", ["**/main.rs"]);
        await setSetting("ignoreLanguages", ["go"]);
        await setSetting("fileRules", [{ kind: "filename", pattern: "special.py", themeId: theme.id }]);
        await use(profile({}, bundled("ember")));
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Ember Dusk");
        await use(profile({}, bundled("ocean")));
        await expectTheme("CHROMATIC Ocean Dusk");
        await open("alpha", "main.rs");
        await use(profile({}, bundled("ember")));
        await expectStableTheme("CHROMATIC Ocean Dusk", 300);
        const go = await open("alpha", "main.go");
        // --disable-extensions keeps built-in languages, so .go resolves to "go".
        assert.equal(go.document.languageId, "go");
        await expectStableTheme("CHROMATIC Ocean Dusk", 300);
        await open("alpha", "src/special.py");
        await waitFor(() => api.applicator.activeTheme?.id === theme.id);
    });

    it("switches between custom themes through profiles and falls through missing ones", async () => {
        const first = await api.library.generate({ name: "First", seed: "#79C9D5" });
        const second = await api.library.generate({ name: "Second", seed: "#EBA987" });
        await use(profile({ languages: ["python"] }, custom("custom-gone")), profile({ languages: ["python"] }, custom(first.id)), profile({ languages: ["rust"] }, custom(second.id)));
        await open("alpha", "main.py");
        await waitFor(() => api.applicator.activeTheme?.id === first.id);
        await open("alpha", "main.rs");
        await waitFor(() => api.applicator.activeTheme?.id === second.id);
        await open("alpha", "main.go");
        await expectTheme("CHROMATIC Glacier Dusk");
        await waitFor(() => !api.applicator.activeTheme);
    });

    it("never records a profile's variant as the user's preference", async () => {
        await open("alpha", "main.py");
        for (const variant of ["Deep", "Mist", "Deep"] as const) {
            await use(profile({}, { type: "variant", variant }));
            await expectTheme(`CHROMATIC Canopy ${variant}`);
        }
        await sleep(300);
        assert.deepEqual(getSetting("languageVariants", {}), {});
    });

    it("ignores invalid profiles without changing them", async () => {
        const invalid = { ...profile({}), conditions: { branch: ["main"] }, matchAll: undefined };
        await setSetting("adapt.profiles", [invalid, profile({}, bundled("ember"))]);
        await setSetting("adapt.enabled", true);
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Ember Dusk");
        assert.equal(getSetting<unknown[]>("adapt.profiles", []).length, 2);
    });

    it("lets a workspace list replace the user list", async () => {
        const update = (value: unknown) => vscode.workspace.getConfiguration("chromatic").update("adapt.profiles", value, vscode.ConfigurationTarget.Workspace);
        await use(profile({}, bundled("ember")));
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Ember Dusk");
        try {
            await update([profile({}, bundled("ocean"))]);
            await expectTheme("CHROMATIC Ocean Dusk");
        } finally { await update(undefined); }
        await expectTheme("CHROMATIC Ember Dusk");
    });

    it("settles on the final editor after 60 rapid navigations", async () => {
        await use(profile({ projects: [folder("alpha").uri.toString()], languages: ["python"] }, bundled("ember")), profile({ projects: [folder("beta").uri.toString()] }, bundled("ocean")));
        const files = ["main.py", "main.rs"];
        for (let index = 0; index < 60; index++) await open(index % 3 ? "alpha" : "beta", files[index % 2]);
        await open("alpha", "main.py");
        // The theme may already be Ember from an earlier visit while an older write is landing,
        // so a first sighting proves nothing. Let the queue drain, then require it to stay.
        await sleep(1000);
        await expectStableTheme("CHROMATIC Ember Dusk", 1000);
    });

    it("converges when profiles change while a theme is being applied", async () => {
        const theme = await api.library.generate({ name: "Busy", seed: "#79C9D5" });
        await open("alpha", "main.py");
        await use(profile({}, custom(theme.id)));
        for (const family of ["ember", "ocean", "iris"]) await setSetting("adapt.profiles", [profile({}, bundled(family))]);
        await expectTheme("CHROMATIC Iris Dusk");
        await expectStableTheme("CHROMATIC Iris Dusk", 400);
        assert.equal(api.applicator.recoveryError, undefined);
    });

    it("explains and simulates without writing settings", async () => {
        await use(profile({ branches: ["hotfix/*"] }, bundled("ember")));
        await open("alpha", "main.py");
        await expectTheme("CHROMATIC Canopy Dusk");
        await sleep(200);
        let changes = 0;
        const subscription = vscode.workspace.onDidChangeConfiguration(() => { changes++; });
        const studio = (api.studio as unknown as { adaptive: AdaptiveStudio }).adaptive;
        try {
            const real = await api.controller.explain();
            assert.equal(real?.target, "CHROMATIC Canopy Dusk");
            const { responses: [simulation] } = await studio.handle({ type: "simulate", requestId: 1, context: { language: "python", path: "a.py", branch: "hotfix/1", weekday: 1, minute: 0 } });
            assert.ok(simulation.type === "simulation");
            assert.equal(simulation.explanation?.target, "CHROMATIC Ember Dusk");
            await sleep(300);
        } finally { subscription.dispose(); }
        assert.equal(changes, 0);
        assert.equal(getTheme(), "CHROMATIC Canopy Dusk");
    });

    it("creates, edits, copies, reorders and toggles profiles from Studio", async () => {
        const studio = (api.studio as unknown as { adaptive: AdaptiveStudio }).adaptive;
        const send = async (message: AdaptiveRequest) => {
            const { responses } = await studio.handle(message);
            const state = responses[0] as Extract<AdaptiveResponse, { type: "adaptive" }>;
            assert.equal(state.type, "adaptive");
            return state;
        };
        const draft = { name: "Night", enabled: true, conditions: { languages: ["python"] }, action: deep };
        let state = await send({ type: "createProfile", profile: draft });
        state = await send({ type: "duplicateProfile", index: 0, identity: state.rows[0].identity });
        assert.deepEqual(state.rows.map(row => row.name), ["Night", "Night copy"]);
        assert.equal(state.rows[1].shadowedBy, "Night");
        assert.notEqual(state.rows[0].profile?.id, state.rows[1].profile?.id);
        state = await send({ type: "moveProfile", index: 1, identity: state.rows[1].identity, direction: -1 });
        assert.deepEqual(state.rows.map(row => row.name), ["Night copy", "Night"]);
        const { id } = state.rows[0].profile!;
        state = await send({ type: "updateProfile", index: 0, identity: state.rows[0].identity, profile: { ...draft, name: "Evening" } });
        assert.equal(state.rows[0].profile?.id, id);
        const stale = state.rows[0].identity;
        state = await send({ type: "toggleProfile", index: 0, identity: stale });
        assert.equal(state.rows[0].profile?.enabled, false);
        await assert.rejects(studio.handle({ type: "toggleProfile", index: 0, identity: stale }), /Settings changed/);
    });

    it("releases every provider when adaptive mode is turned off", async () => {
        await use(profile({ branches: ["x"] }), profile({ activity: "inactive" }), profile({ hostAppearance: "light" }), profile({ schedules: [{ days: [1], startMinute: 0, endMinute: 5 }] }));
        assert.ok(internals().git && internals().activity && internals().appearance && internals().timer);
        await setSetting("adapt.enabled", false);
        assert.deepEqual([internals().git, internals().activity, internals().appearance, internals().timer, internals().activitySubscriptions.length], [undefined, undefined, undefined, undefined, 0]);
    });
});

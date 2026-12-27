import * as vscode from "vscode";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, it, before, beforeEach, afterEach } from "mocha";
import { motionPresets } from "../../src/core/motion/catalog";
import { expectTheme, openLanguage, setSetting, waitFor } from "./helpers";
import { cleanUp, getRuntime, resetAll } from "./runtime";
import type { Runtime } from "./runtime";

const content = "fn main() {}\n".repeat(80);

describe("CHROMATIC motion", function () {
    this.timeout(30000);
    let api: Runtime;
    const guards = () => (api.motion as unknown as { guards: object[] }).guards.length;
    const setHost = (value: unknown) => vscode.workspace.getConfiguration("workbench").update("reduceMotion", value, vscode.ConfigurationTarget.Global);
    const enable = async (preset = "sweep", duration = 240) => {
        await setSetting("motion.preset", preset);
        await setSetting("motion.duration", duration);
        await setSetting("motion.minimumInterval", 0);
        await setSetting("motion.allowUnknownPreference", true);
        await setSetting("motion.enabled", true);
    };
    const settled = async () => {
        await waitFor(() => !api.motion.isActive);
        assert.equal(api.motion.stats.started, api.motion.stats.finished);
        assert.equal(guards(), 0);
    };

    before(async () => { api = await getRuntime(); });
    beforeEach(async () => {
        await resetAll();
        await openLanguage("go", content);
        await expectTheme("CHROMATIC Glacier Dusk");
        await sleep(100);
        api.motion.cancel();
        Object.assign(api.motion.stats, { started: 0, finished: 0, cancelled: 0, skipped: 0 });
    });
    afterEach(async () => {
        await setHost(undefined);
        await cleanUp(api);
    });

    it("does nothing until it is enabled", async () => {
        await openLanguage("rust", content);
        await expectTheme("CHROMATIC Oxide Dusk");
        await sleep(100);
        assert.equal(api.motion.stats.started, 0);
    });

    for (const intensity of ["full", "normal"]) for (const { id, name } of motionPresets) {
        it(`plays ${name} (${intensity}) without touching the document`, async () => {
            await enable(id);
            await setSetting("motion.intensity", intensity);
            const editor = await openLanguage("rust", content);
            editor.selection = new vscode.Selection(3, 2, 3, 5);
            await waitFor(() => api.motion.stats.started === 1).catch(() => assert.fail(`never played: ${JSON.stringify(api.motion.stats)}`));
            await settled();
            assert.equal(api.motion.stats.cancelled, 0, `the transition was cut short: ${api.motion.lastCancel}`);
            assert.equal(editor.document.getText(), content);
            assert.ok(editor.selection.isEqual(new vscode.Selection(3, 2, 3, 5)));
            assert.equal(vscode.window.activeTextEditor, editor);
        });
    }

    it("covers all four native and custom combinations with no extra settings writes", async () => {
        const first = await api.library.generate({ name: "First", seed: "#79C9D5" });
        const second = await api.library.generate({ name: "Second", seed: "#EBA987" });
        await setSetting("customAssignments", { python: { themeId: first.id }, cpp: { themeId: second.id } });
        const tour = async () => {
            let events = 0;
            const subscription = vscode.workspace.onDidChangeConfiguration(() => { events++; });
            const started = api.motion.stats.started;
            const commits: string[] = [];
            const listener = api.controller.events.onDidCommit(event => commits.push(event.next.name));
            for (const [language, ready] of [
                ["rust", () => !api.applicator.activeTheme], ["python", () => api.applicator.activeTheme?.id === first.id],
                ["cpp", () => api.applicator.activeTheme?.id === second.id], ["go", () => !api.applicator.activeTheme]
            ] as const) {
                const before = commits.length;
                await openLanguage(language, content);
                await waitFor(() => ready() && commits.length > before);
                await sleep(350);
            }
            subscription.dispose();
            listener.dispose();
            return { events, commits, started: api.motion.stats.started - started };
        };
        const off = await tour();
        await enable();
        const on = await tour();
        assert.deepEqual(on.commits, ["CHROMATIC Oxide Dusk", "First Dusk", "Second Dusk", "CHROMATIC Glacier Dusk"]);
        assert.deepEqual([off.started, on.started], [0, 4]);
        assert.equal(on.events, off.events);
        await settled();
    });

    it("covers the code before the theme changes and withdraws a cover nobody needs", async () => {
        await enable("sweep");
        const order: string[] = [];
        const will = api.controller.events.onWillCommit(() => order.push(`will ${api.motion.isActive} ${vscode.workspace.getConfiguration("workbench").get("colorTheme")}`));
        const did = api.controller.events.onDidCommit(event => order.push(`did ${event.next.name}`));
        await openLanguage("rust", content);
        await expectTheme("CHROMATIC Oxide Dusk");
        await settled();
        will.dispose();
        did.dispose();
        assert.deepEqual(order, ["will true CHROMATIC Glacier Dusk", "did CHROMATIC Oxide Dusk"]);
        const withdraw = api.controller.events.prepare({ ...(await import("../../src/runtime/switch-events")).nativeIdentity("CHROMATIC Ember Dusk") }, "manual");
        await sleep(450);
        assert.equal(api.motion.isActive, true);
        withdraw();
        assert.equal(api.motion.isActive, false);
        await settled();
    });

    it("does not cover the code again when a slow change outlasts its cover", async () => {
        await enable("sweep");
        const { nativeIdentity } = await import("../../src/runtime/switch-events");
        const next = nativeIdentity("CHROMATIC Ember Dusk");
        const { events } = api.controller;
        events.prepare(next, "manual");
        assert.equal(api.motion.isActive, true);
        await waitFor(() => !api.motion.isActive, 5000);
        assert.equal(api.motion.stats.cancelled, 0, `the cover was cancelled: ${api.motion.lastCancel}`);
        events.commit(next, "manual");
        assert.equal(api.motion.isActive, false);
        assert.deepEqual([api.motion.stats.started, api.motion.stats.skipped], [1, 1]);
        await settled();
        events.observe(nativeIdentity("CHROMATIC Glacier Dusk"));
        events.commit(next, "manual");
        assert.equal(api.motion.stats.started, 2, "later changes animate again");
        await settled();
        // These events were simulated; the real theme never changed.
        events.observe(nativeIdentity("CHROMATIC Glacier Dusk"));
    });

    it("plays when a re-check is queued while the theme is being applied", async () => {
        await enable("sweep");
        // Exactly one re-check, after the theme is written but before the change is announced.
        let queued = 0;
        const listener = vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration("workbench.colorTheme") && !queued++) void api.controller.apply();
        });
        try {
            await openLanguage("rust", content);
            await waitFor(() => api.motion.stats.started === 1);
            await settled();
            assert.deepEqual({ ...api.motion.stats, queued, theme: vscode.workspace.getConfiguration("workbench").get("colorTheme") },
                { started: 1, finished: 1, cancelled: 0, skipped: 0, queued: 1, theme: "CHROMATIC Oxide Dusk" }, api.motion.lastCancel);
        } finally { listener.dispose(); }
    });

    it("ignores a change of view height but notices scrolling and folding", async () => {
        const { scrollPosition } = await import("../../src/runtime/motion/coordinator");
        const view = (...ranges: [number, number][]) => scrollPosition(ranges.map(([start, end]) => ({ start: { line: start }, end: { line: end } })));
        assert.equal(view([0, 51]), view([0, 50]));
        assert.notEqual(view([0, 51]), view([1, 51]));
        assert.notEqual(view([0, 51]), view([0, 10], [20, 60]));
    });

    const cancels: [string, () => Promise<unknown>][] = [
        ["typing", async () => vscode.window.activeTextEditor!.edit(edit => edit.insert(new vscode.Position(0, 0), "x"))],
        ["navigation", () => openLanguage("plaintext", "note")],
        ["pinning", async () => api.controller.setPinned(true)],
        ["disabling motion", () => setSetting("motion.enabled", false)],
        ["scrolling", async () => vscode.window.activeTextEditor!.revealRange(new vscode.Range(75, 0, 75, 0), vscode.TextEditorRevealType.AtTop)]
    ];
    for (const [name, act] of cancels) {
        it(`${name} cancels a running transition`, async () => {
            await enable("fade", 600);
            await setSetting("motion.preset", "aurora");
            const line = "word\n".repeat(400);
            await openLanguage("rust", line);
            await waitFor(() => api.motion.isActive, 5000, 5);
            const started = performance.now();
            await act();
            await waitFor(() => !api.motion.isActive, 5000, 5);
            assert.ok(performance.now() - started < 450, "the transition ran to its end instead of being cancelled");
            await settled();
        });
    }

    it("skips effects inside the cooldown but still changes the theme", async () => {
        await enable();
        await setSetting("motion.minimumInterval", 10_000);
        (api.motion as unknown as { lastStart: number }).lastStart = -Infinity;
        await openLanguage("rust", content);
        await expectTheme("CHROMATIC Oxide Dusk");
        await openLanguage("python", content);
        await expectTheme("CHROMATIC Canopy Dusk");
        await sleep(100);
        assert.equal(api.motion.stats.started, 1);
        assert.equal(api.motion.stats.skipped, 1);
        await settled();
    });

    it("honours triggers, reduced motion and the unknown-preference gate", async () => {
        const attempt = async (language: string, theme: string) => {
            const before = api.motion.stats.started;
            await openLanguage(language, content);
            await expectTheme(theme);
            await sleep(120);
            api.motion.cancel();
            return api.motion.stats.started - before;
        };
        await enable();
        await setSetting("motion.triggers", ["manual"]);
        assert.equal(await attempt("rust", "CHROMATIC Oxide Dusk"), 0);
        await setSetting("motion.triggers", ["automatic"]);
        await setHost("on");
        assert.equal(await attempt("go", "CHROMATIC Glacier Dusk"), 0);
        await setHost("auto");
        await setSetting("motion.allowUnknownPreference", false);
        assert.equal(await attempt("rust", "CHROMATIC Oxide Dusk"), 0);
        assert.equal(api.motion.blocked, "preference-unknown");
        await setHost("off");
        assert.equal(await attempt("go", "CHROMATIC Glacier Dusk"), 1);
        await setSetting("motion.reduceMotion", "always");
        assert.equal(await attempt("rust", "CHROMATIC Oxide Dusk"), 0);
    });

    it("animates a manual application and a restore", async () => {
        await enable();
        const theme = await api.library.generate({ name: "Manual", seed: "#79C9D5" });
        const { applyCustomTheme, restoreCustomTheme } = await import("../../src/runtime/custom-commands");
        await applyCustomTheme(api.controller, api.applicator, theme);
        assert.equal(api.motion.stats.started, 1);
        await settled();
        await restoreCustomTheme(api.controller, api.applicator);
        assert.equal(api.motion.stats.started, 2);
        await settled();
    });

    it("leaves nothing running after 60 rapid navigations", async () => {
        await enable("random", 600);
        const languages = ["go", "rust", "python", "typescript"];
        const editors = [];
        for (const language of languages) editors.push(await openLanguage(language, content));
        for (let index = 0; index < 60; index++) {
            const { document } = editors[index % editors.length];
            await vscode.window.showTextDocument(document, { preview: false });
            if (index % 5 === 0) await sleep(40);
        }
        await vscode.window.showTextDocument(editors[1].document, { preview: false });
        await expectTheme("CHROMATIC Oxide Dusk");
        await sleep(700);
        await settled();
    });

    it("registers the new commands", async () => {
        const commands = await vscode.commands.getCommands(true);
        for (const name of ["manageProfiles", "toggleAdaptive", "explainTheme", "openMotion", "selectTransition", "previewTransition", "toggleMotion"]) assert.ok(commands.includes(`chromatic.${name}`), name);
    });
});

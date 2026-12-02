import * as vscode from "vscode";
import assert from "node:assert/strict";
import { describe, it, before, beforeEach, afterEach } from "mocha";
import type { ThemeLibrary } from "../../src/custom/library";
import type { ThemeApplicator } from "../../src/runtime/applicator";
import type { ThemeController } from "../../src/runtime/controller";
import { extensionId, resetConfiguration, setSetting, openLanguage, expectTheme, expectStableTheme, waitFor } from "./helpers";

type Runtime = { library: ThemeLibrary; applicator: ThemeApplicator; controller: ThemeController };
const host = "CHROMATIC Custom";

describe("CHROMATIC custom switching", function () {
    this.timeout(20000);
    let api: Runtime;
    let ids: string[] = [];
    before(async () => {
        const extension = vscode.extensions.getExtension<Runtime>(extensionId);
        assert.ok(extension);
        api = await extension.activate();
        assert.ok(api?.library, "Runtime ownership could not be acquired");
    });
    beforeEach(async () => {
        ids = [];
        await resetConfiguration();
    });
    afterEach(async () => {
        await setSetting("enabled", false);
        await api.controller.suspend();
        await api.applicator.restore();
        await setSetting("customAssignments", {});
        for (const id of ids) await api.library.remove(id);
        api.controller.resume();
        await vscode.commands.executeCommand("workbench.action.closeAllEditors");
    });
    async function generate(name: string, seed: `#${string}`) {
        const theme = await api.library.generate({ name, seed });
        ids.push(theme.id);
        return theme;
    }
    it("switches native to custom and back to native", async () => {
        const theme = await generate("Ocean", "#79C9D5");
        await setSetting("customAssignments", { go: { themeId: theme.id, variant: "Deep" } });
        await openLanguage("typescript");
        await expectTheme("CHROMATIC Sapphire Dusk");
        await openLanguage("go");
        await expectTheme(host);
        await waitFor(() => api.applicator.activeTheme?.id === theme.id);
        assert.equal(api.applicator.activeTheme?.variant, "Deep");
        await openLanguage("typescript");
        await expectTheme("CHROMATIC Sapphire Dusk");
        await waitFor(() => !api.applicator.activeTheme);
    });
    it("switches between two custom assignments sharing the host", async () => {
        const first = await generate("Ocean", "#79C9D5");
        const second = await generate("Ember", "#EBA987");
        await setSetting("customAssignments", { go: { themeId: first.id }, rust: { themeId: second.id, variant: "Mist" } });
        await openLanguage("go");
        await waitFor(() => api.applicator.activeTheme?.id === first.id);
        await openLanguage("rust");
        await waitFor(() => api.applicator.activeTheme?.id === second.id);
        assert.equal(api.applicator.activeTheme?.variant, "Mist");
        await expectTheme(host);
    });
    it("falls back to bundled theme for missing saved assignment", async () => {
        await setSetting("customAssignments", { go: { themeId: "custom-missing" } });
        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");
        assert.equal(api.applicator.activeTheme, undefined);
    });
    it("keeps a manual custom application when automatic mode is disabled", async () => {
        const theme = await generate("Pinned", "#A78BFA");
        await setSetting("enabled", false);
        await api.controller.suspend();
        await api.applicator.apply(theme);
        await openLanguage("rust");
        await expectStableTheme(host, 500);
        assert.equal(api.applicator.activeTheme?.id, theme.id);
    });
    it("converges on the last active editor after rapid navigation", async () => {
        const theme = await generate("Rapid", "#A78BFA");
        await setSetting("customAssignments", { go: { themeId: theme.id } });
        await openLanguage("go");
        await openLanguage("rust");
        await openLanguage("go");
        await openLanguage("typescript");
        await expectTheme("CHROMATIC Sapphire Dusk");
        await expectStableTheme("CHROMATIC Sapphire Dusk", 600);
        assert.equal(api.applicator.activeTheme, undefined);
    });
});

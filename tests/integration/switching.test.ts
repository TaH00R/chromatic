import * as vscode from "vscode";

import assert from "node:assert/strict";

import {
    describe,
    it,
    before,
    beforeEach,
    afterEach
} from "mocha";

import {
    activateExtension,
    resetConfiguration,
    openLanguage,
    expectTheme,
    expectStableTheme,
    getTheme,
    getSetting,
    setSetting,
    waitFor
} from "./helpers";

describe("CHROMATIC runtime", function () {
    this.timeout(15000);

    before(async () => {
        await activateExtension();
    });

    beforeEach(async () => {
        await resetConfiguration();
    });

    afterEach(async () => {
        await setSetting("enabled", false);

        await vscode.commands.executeCommand(
            "workbench.action.closeAllEditors"
        );
    });

    it("registers all runtime and release commands", async () => {
        const commands = await vscode.commands.getCommands();

        for (const command of [
            "chromatic.toggle",
            "chromatic.manageLanguages",
            "chromatic.setDefaultVariant",
            "chromatic.selectVariant",
            "chromatic.resetVariant",
            "chromatic.customizeBundled",
            "chromatic.importTheme",
            "chromatic.exportTheme",
            "chromatic.assignLanguageGroup",
            "chromatic.togglePin",
            "chromatic.addFileRule",
            "chromatic.excludeFile"
        ]) {
            assert.ok(commands.includes(command), command);
        }
    });

    const languages = [
        ["go", "Glacier"],
        ["rust", "Oxide"],
        ["c", "Graphite"],
        ["cpp", "Amethyst"],
        ["javascript", "Solstice"],
        ["javascriptreact", "Frost"],
        ["typescript", "Sapphire"],
        ["typescriptreact", "Frost"],
        ["dart", "Cirrus"],
        ["java", "Ember"],
        ["python", "Canopy"],
        ["html", "Terracotta"],
        ["css", "Wisteria"]
    ];

    for (const [language, family] of languages) {
        it(`switches ${language} to ${family}`, async () => {
            await openLanguage(language);

            await expectTheme(
                `CHROMATIC ${family} Dusk`
            );
        });
    }

    it("retains the theme for excluded languages", async () => {
        await setSetting("enabledLanguages", [
            "go",
            "rust"
        ]);

        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");

        await openLanguage("python");
        await expectStableTheme("CHROMATIC Glacier Dusk");
    });

    it("retains the theme for ignored languages", async () => {
        await setSetting("ignoreLanguages", ["markdown"]);
        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Dusk");

        await openLanguage("markdown");
        await expectStableTheme("CHROMATIC Oxide Dusk");
    });

    it("retains the theme when switching is disabled", async () => {
        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");

        await setSetting("enabled", false);

        await openLanguage("rust");
        await expectStableTheme("CHROMATIC Glacier Dusk");
    });

    it("honours the toggle command", async () => {
        assert.equal(getSetting("enabled", false), true);

        await vscode.commands.executeCommand(
            "chromatic.toggle"
        );

        assert.equal(getSetting("enabled", true), false);

        await vscode.commands.executeCommand(
            "chromatic.toggle"
        );

        assert.equal(getSetting("enabled", false), true);
    });

    it("supports a custom language mapping", async () => {
        await setSetting("languageThemes", {
            rust: "Canopy"
        });

        await openLanguage("rust");
        await expectTheme("CHROMATIC Canopy Dusk");
    });

    it("applies a language-specific variant", async () => {
        await setSetting("languageVariants", {
            rust: "Deep"
        });

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Deep");
    });

    it("applies default variant changes immediately", async () => {
        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");

        await setSetting("defaultVariant", "Mist");

        await expectTheme("CHROMATIC Glacier Mist");

        assert.equal(getSetting("enabled", false), true);
    });

    it("continues switching after default variant changes", async () => {
        await setSetting("defaultVariant", "Deep");

        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Deep");

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Deep");

        assert.equal(getSetting("enabled", false), true);
    });

    it("preserves explicit variants after default changes", async () => {
        await setSetting("languageVariants", {
            rust: "Deep"
        });

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Deep");

        await setSetting("defaultVariant", "Mist");

        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Mist");

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Deep");
    });

    it("preserves variants across automatic switching toggles", async () => {
        await setSetting("languageVariants", {
            rust: "Deep"
        });

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Deep");

        await vscode.commands.executeCommand(
            "chromatic.toggle"
        );

        await vscode.commands.executeCommand(
            "chromatic.toggle"
        );

        await expectStableTheme("CHROMATIC Oxide Deep");

        assert.equal(getSetting("enabled", false), true);
    });

    it("resets a language variant to the default", async () => {
        await setSetting("languageVariants", {
            rust: "Deep"
        });

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Deep");

        await vscode.commands.executeCommand(
            "chromatic.resetVariant",
            "chromatic.customizeBundled",
            "chromatic.importTheme",    
            "chromatic.exportTheme",
            "chromatic.assignLanguageGroup",
            "chromatic.togglePin",
            "chromatic.addFileRule",
            "chromatic.excludeFile"
        );

        await expectTheme("CHROMATIC Oxide Dusk");
    });

    it("remembers manually selected variants", async () => {
        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Dusk");

        await expectStableTheme("CHROMATIC Oxide Dusk");

        await vscode.workspace
            .getConfiguration("workbench")
            .update(
                "colorTheme",
                "CHROMATIC Oxide Deep",
                vscode.ConfigurationTarget.Global
            );

        await waitFor(() => {
            const variants = getSetting<Record<string, string>>(
                "languageVariants",
                {}
            );

            return variants.rust === "Deep";
        });

        assert.equal(getSetting("enabled", false), true);

        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Deep");
    });

    it("does not persist automatically selected variants", async () => {
        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");

        await openLanguage("rust");
        await expectTheme("CHROMATIC Oxide Dusk");

        await expectStableTheme("CHROMATIC Oxide Dusk");

        assert.deepEqual(
            getSetting("languageVariants", {}),
            {}
        );
    });

    it("handles an empty language allowlist", async () => {
        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");

        await setSetting("enabledLanguages", []);

        await openLanguage("rust");
        await expectStableTheme("CHROMATIC Glacier Dusk");
    });

    it("applies the final theme after rapid editor changes", async () => {
        const go = await openLanguage("go");
        const rust = await openLanguage("rust");
        const python = await openLanguage("python");

        await vscode.window.showTextDocument(go.document);
        await vscode.window.showTextDocument(rust.document);
        await vscode.window.showTextDocument(python.document);

        await expectTheme("CHROMATIC Canopy Dusk");
        await expectStableTheme("CHROMATIC Canopy Dusk");

        assert.equal(
            vscode.window.activeTextEditor?.document.languageId,
            "python"
        );
    });

    it("does not rewrite the theme for the same language", async () => {
        await openLanguage("go");
        await expectTheme("CHROMATIC Glacier Dusk");
        await expectStableTheme("CHROMATIC Glacier Dusk");

        let writes = 0;

        const listener =
            vscode.workspace.onDidChangeConfiguration(event => {
                if (
                    event.affectsConfiguration(
                        "workbench.colorTheme"
                    )
                ) {
                    writes++;
                }
            });

        try {
            await openLanguage("go");
            await expectStableTheme("CHROMATIC Glacier Dusk");

            assert.equal(writes, 0);
            assert.equal(getTheme(), "CHROMATIC Glacier Dusk");
        } finally {
            listener.dispose();
        }
    });
});
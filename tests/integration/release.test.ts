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
    mkdtemp,
    mkdir,
    writeFile,
    rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { palettes } from "../../src/palettes";

import type { ThemeLibrary } from "../../src/custom/library";
import type { ThemeApplicator } from "../../src/runtime/applicator";
import type { ThemeController } from "../../src/runtime/controller";

import {
    extensionId,
    resetConfiguration,
    setSetting,
    openLanguage,
    expectTheme,
    expectStableTheme,
    waitFor
} from "./helpers";

type Runtime = {
    library: ThemeLibrary;
    applicator: ThemeApplicator;
    controller: ThemeController;
};

const host = "CHROMATIC Custom";

describe("CHROMATIC v1.1.0 runtime", function () {
    this.timeout(30000);

    let api: Runtime;
    let ids: string[] = [];
    let directory: string;

    before(async () => {
        const extension =
            vscode.extensions.getExtension<Runtime>(
                extensionId
            );

        assert.ok(extension);

        api = await extension.activate();

        assert.ok(
            api?.library,
            "Runtime ownership could not be acquired"
        );

        assert.ok(api.controller);
        assert.ok(api.applicator);
    });

    beforeEach(async () => {
        ids = [];

        directory = await mkdtemp(
            join(tmpdir(), "chromatic-release-")
        );

        api.controller.setPinned(false);

        await resetConfiguration();

        await setSetting(
            "enabledLanguages",
            palettes.flatMap(palette => palette.languages)
        );

        await setSetting("ignoreLanguages", []);
        await setSetting("fileRules", []);
        await setSetting("excludeFiles", []);
    });

    afterEach(async () => {
        try {
            await setSetting("enabled", false);

            await api.controller.suspend();

            api.controller.setPinned(false);

            await api.applicator.restore();

            await setSetting("customAssignments", {});
            await setSetting("fileRules", []);
            await setSetting("excludeFiles", []);

            for (const id of ids) {
                await api.library.remove(id);
            }

            await vscode.commands.executeCommand(
                "workbench.action.closeAllEditors"
            );
        } finally {
            api.controller.resume();

            await rm(directory, {
                recursive: true,
                force: true,
                maxRetries: 5,
                retryDelay: 200
            });
        }
    });

    async function generate(
        name: string,
        seed: `#${string}` = "#A78BFA"
    ) {
        const theme = await api.library.generate({
            name,
            seed
        });

        ids.push(theme.id);

        return theme;
    }

    async function openFile(
        filename: string,
        language: string,
        content = ""
    ): Promise<vscode.TextEditor> {
        const path = join(directory, filename);

        await mkdir(dirname(path), {
            recursive: true
        });

        await writeFile(path, content, "utf8");

        let document =
            await vscode.workspace.openTextDocument(
                vscode.Uri.file(path)
            );

        if (document.languageId !== language) {
            document =
                await vscode.languages.setTextDocumentLanguage(
                    document,
                    language
                );
        }

        return vscode.window.showTextDocument(
            document,
            {
                preview: false,
                preserveFocus: false
            }
        );
    }

    async function expectCustom(
        id: string
    ): Promise<void> {
        await expectTheme(host);

        await waitFor(
            () => api.applicator.activeTheme?.id === id
        );

        assert.equal(
            api.applicator.activeTheme?.id,
            id
        );
    }

    async function expectStableCustom(
        id: string,
        duration = 500
    ): Promise<void> {
        const start = performance.now();

        while (performance.now() - start < duration) {
            assert.equal(
                api.applicator.activeTheme?.id,
                id
            );

            assert.equal(
                api.controller.isPinned,
                true
            );

            await sleep(20);
        }

        assert.equal(
            api.applicator.activeTheme?.id,
            id
        );
    }

    it("registers all v1.1.0 release commands", async () => {
        const commands =
            await vscode.commands.getCommands();

        for (const command of [
            "chromatic.customizeBundled",
            "chromatic.importTheme",
            "chromatic.exportTheme",
            "chromatic.assignLanguageGroup",
            "chromatic.togglePin",
            "chromatic.addFileRule",
            "chromatic.excludeFile"
        ]) {
            assert.ok(
                commands.includes(command),
                `Missing command: ${command}`
            );
        }
    });

    it("switches Markdown to Vellum", async () => {
        await openFile(
            "README.md",
            "markdown",
            "# CHROMATIC"
        );

        await expectTheme("CHROMATIC Vellum Dusk");
    });

    it("switches JSON to Amber", async () => {
        await openFile(
            "package.json",
            "json",
            "{}"
        );

        await expectTheme("CHROMATIC Amber Dusk");
    });

    it("switches YAML to Copper", async () => {
        await openFile(
            "config.yaml",
            "yaml",
            "enabled: true"
        );

        await expectTheme("CHROMATIC Copper Dusk");
    });

    it("switches plain text to Silver", async () => {
        await openFile(
            "notes.txt",
            "plaintext",
            "CHROMATIC"
        );

        await expectTheme("CHROMATIC Silver Dusk");
    });

    it("pins a native theme", async () => {
        await openLanguage("go");

        await expectTheme("CHROMATIC Glacier Dusk");

        await vscode.commands.executeCommand(
            "chromatic.togglePin"
        );

        assert.equal(api.controller.isPinned, true);

        await openLanguage("rust");

        await expectStableTheme(
            "CHROMATIC Glacier Dusk",
            600
        );
    });

    it("resumes switching after unpinning", async () => {
        await openLanguage("go");

        await expectTheme("CHROMATIC Glacier Dusk");

        api.controller.setPinned(true);

        await openLanguage("rust");

        await expectStableTheme(
            "CHROMATIC Glacier Dusk",
            500
        );

        api.controller.setPinned(false);

        await expectTheme("CHROMATIC Oxide Dusk");
    });

    it("pins an active custom theme", async () => {
        const theme = await generate("Pinned Custom");

        await setSetting("customAssignments", {
            go: {
                themeId: theme.id
            }
        });

        await openLanguage("go");

        await expectCustom(theme.id);

        api.controller.setPinned(true);

        await openLanguage("rust");

        await expectStableTheme(host, 500);

        await expectStableCustom(theme.id);
    });

    it("unpins a custom theme and restores native switching", async () => {
        const theme = await generate("Custom");

        await setSetting("customAssignments", {
            go: {
                themeId: theme.id
            }
        });

        await openLanguage("go");

        await expectCustom(theme.id);

        api.controller.setPinned(true);

        await openLanguage("rust");

        await expectStableTheme(host, 500);

        api.controller.setPinned(false);

        await expectTheme("CHROMATIC Oxide Dusk");

        await waitFor(
            () => !api.applicator.activeTheme
        );
    });

    it("applies a filename-specific custom theme", async () => {
        const theme = await generate("Readme Theme");

        await setSetting("fileRules", [
            {
                kind: "filename",
                pattern: "README.md",
                themeId: theme.id
            }
        ]);

        await openFile("README.md", "markdown");

        await expectCustom(theme.id);
    });

    it("applies an extension-specific theme", async () => {
        const theme = await generate("JSON Theme");

        await setSetting("fileRules", [
            {
                kind: "extension",
                pattern: ".json",
                themeId: theme.id
            }
        ]);

        await openFile("config.json", "json", "{}");

        await expectCustom(theme.id);
    });

    it("applies glob rules to nested documents", async () => {
        const theme = await generate("Documentation");

        await setSetting("fileRules", [
            {
                kind: "glob",
                pattern: "**/docs/**/*.md",
                themeId: theme.id
            }
        ]);

        await openFile(
            "docs/api/index.md",
            "markdown"
        );

        await expectCustom(theme.id);
    });

    it("file rules override language assignments", async () => {
        const languageTheme = await generate(
            "Language Theme",
            "#79C9D5"
        );

        const fileTheme = await generate(
            "File Theme",
            "#EBA987"
        );

        await setSetting("customAssignments", {
            markdown: {
                themeId: languageTheme.id
            }
        });

        await setSetting("fileRules", [
            {
                kind: "filename",
                pattern: "README.md",
                themeId: fileTheme.id
            }
        ]);

        await openFile("README.md", "markdown");

        await expectCustom(fileTheme.id);

        await openFile("NOTES.md", "markdown");

        await expectCustom(languageTheme.id);
    });

    it("filename rules override glob and extension rules", async () => {
        const filenameTheme = await generate(
            "Filename",
            "#79C9D5"
        );

        const globTheme = await generate(
            "Glob",
            "#EBA987"
        );

        const extensionTheme = await generate(
            "Extension",
            "#A8C99C"
        );

        await setSetting("fileRules", [
            {
                kind: "extension",
                pattern: ".md",
                themeId: extensionTheme.id
            },
            {
                kind: "glob",
                pattern: "**/docs/**/*.md",
                themeId: globTheme.id
            },
            {
                kind: "filename",
                pattern: "README.md",
                themeId: filenameTheme.id
            }
        ]);

        await openFile(
            "docs/README.md",
            "markdown"
        );

        await expectCustom(filenameTheme.id);
    });

    it("glob rules override extension rules", async () => {
        const globTheme = await generate(
            "Glob",
            "#79C9D5"
        );

        const extensionTheme = await generate(
            "Extension",
            "#EBA987"
        );

        await setSetting("fileRules", [
            {
                kind: "extension",
                pattern: ".md",
                themeId: extensionTheme.id
            },
            {
                kind: "glob",
                pattern: "**/docs/**/*.md",
                themeId: globTheme.id
            }
        ]);

        await openFile(
            "docs/reference.md",
            "markdown"
        );

        await expectCustom(globTheme.id);
    });

    it("preserves a file-rule variant override", async () => {
        const theme = await generate("Variant Rule");

        await setSetting("fileRules", [
            {
                kind: "extension",
                pattern: ".md",
                themeId: theme.id,
                variant: "Deep"
            }
        ]);

        await openFile("README.md", "markdown");

        await expectCustom(theme.id);

        assert.equal(
            api.applicator.activeTheme?.variant,
            "Deep"
        );
    });

    it("falls back for a missing file-rule theme", async () => {
        await setSetting("fileRules", [
            {
                kind: "extension",
                pattern: ".json",
                themeId: "custom-missing"
            }
        ]);

        await openFile("config.json", "json", "{}");

        await expectTheme("CHROMATIC Amber Dusk");

        assert.equal(
            api.applicator.activeTheme,
            undefined
        );
    });

    it("falls back after deleting a file-rule theme", async () => {
        const theme = await generate("Deleted");

        await setSetting("fileRules", [
            {
                kind: "extension",
                pattern: ".json",
                themeId: theme.id
            }
        ]);

        await openFile("first.json", "json", "{}");

        await expectCustom(theme.id);

        await api.library.remove(theme.id);

        ids = ids.filter(id => id !== theme.id);

        await openLanguage("go");

        await expectTheme("CHROMATIC Glacier Dusk");

        await openFile("second.json", "json", "{}");

        await expectTheme("CHROMATIC Amber Dusk");
    });

    it("file exclusions preserve the active theme", async () => {
        await openLanguage("go");

        await expectTheme("CHROMATIC Glacier Dusk");

        await setSetting("excludeFiles", [
            "**/*.json"
        ]);

        await openFile("config.json", "json", "{}");

        await expectStableTheme(
            "CHROMATIC Glacier Dusk",
            600
        );
    });

    it("file exclusions override file assignments", async () => {
        const theme = await generate("Excluded");

        await openLanguage("rust");

        await expectTheme("CHROMATIC Oxide Dusk");

        await setSetting("fileRules", [
            {
                kind: "extension",
                pattern: ".json",
                themeId: theme.id
            }
        ]);

        await setSetting("excludeFiles", [
            "**/*.json"
        ]);

        await openFile("config.json", "json", "{}");

        await expectStableTheme(
            "CHROMATIC Oxide Dusk",
            600
        );

        assert.equal(
            api.applicator.activeTheme,
            undefined
        );
    });

    it("explicit language exclusions remain effective", async () => {
        await openLanguage("rust");

        await expectTheme("CHROMATIC Oxide Dusk");

        await setSetting("ignoreLanguages", [
            "markdown"
        ]);

        await openFile("README.md", "markdown");

        await expectStableTheme(
            "CHROMATIC Oxide Dusk",
            600
        );
    });

    it("removing a file exclusion resumes switching", async () => {
        await openLanguage("go");

        await expectTheme("CHROMATIC Glacier Dusk");

        await setSetting("excludeFiles", [
            "**/*.json"
        ]);

        await openFile("config.json", "json", "{}");

        await expectStableTheme(
            "CHROMATIC Glacier Dusk",
            500
        );

        await setSetting("excludeFiles", []);

        await expectTheme("CHROMATIC Amber Dusk");
    });

    it("reevaluates the active editor after a rule change", async () => {
        const theme = await generate("New Rule");

        await openFile("README.md", "markdown");

        await expectTheme("CHROMATIC Vellum Dusk");

        await setSetting("fileRules", [
            {
                kind: "filename",
                pattern: "README.md",
                themeId: theme.id
            }
        ]);

        await expectCustom(theme.id);
    });

    it("assigns a custom theme to an additional registered language", async () => {
        const supported = new Set(
            palettes.flatMap(
                palette => palette.languages
            )
        );

        const languages =
            await vscode.languages.getLanguages();

        const language = languages.find(
            id =>
                !supported.has(id) &&
                /^[a-zA-Z0-9][a-zA-Z0-9_+.-]{0,99}$/.test(id) &&
                !["constructor", "prototype", "__proto__"].includes(id)
        );

        assert.ok(
            language,
            "No additional registered language available"
        );

        const theme = await generate(
            "Additional Language"
        );

        await setSetting("enabledLanguages", [
            ...supported,
            language
        ]);

        await setSetting("customAssignments", {
            [language]: {
                themeId: theme.id
            }
        });

        await openLanguage(language);

        await expectCustom(theme.id);
    });

    it("assigns one custom theme to multiple languages", async () => {
        const theme = await generate("Language Group");

        await setSetting("customAssignments", {
            go: {
                themeId: theme.id
            },
            rust: {
                themeId: theme.id
            },
            markdown: {
                themeId: theme.id
            },
            json: {
                themeId: theme.id
            }
        });

        for (const language of [
            "go",
            "rust",
            "markdown",
            "json"
        ]) {
            await openLanguage(language);

            await expectCustom(theme.id);

            await sleep(200);

            assert.equal(
                api.applicator.activeTheme?.id,
                theme.id
            );
        }
    });

    it("converges on the correct theme after rapid navigation", async () => {
        const theme = await generate("Rapid Rule");

        await setSetting("fileRules", [
            {
                kind: "filename",
                pattern: "README.md",
                themeId: theme.id
            }
        ]);

        await openFile("README.md", "markdown");

        await openFile("config.json", "json", "{}");

        await openLanguage("go");

        await openLanguage("rust");

        await expectTheme("CHROMATIC Oxide Dusk");

        await expectStableTheme(
            "CHROMATIC Oxide Dusk",
            600
        );

        assert.equal(
            api.applicator.activeTheme,
            undefined
        );
    });
});
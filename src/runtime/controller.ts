import { FileRuleIndex } from "./file-rules";
import * as vscode from "vscode";

import { getConfiguration } from "./config";

import {
    readCustomAssignments
} from "./assignment-config";

import {
    resolveThemeSelection
} from "./unified-resolver";

import type {
    ThemeLookup
} from "./assignment-types";

import type {
    ThemeApplicator
} from "./applicator";

export class ThemeController implements vscode.Disposable {
    private timer:
        ReturnType<typeof setTimeout> | undefined;

    private running: Promise<void> | undefined;

    private requested = false;
    private disposed = false;
    private applyingTheme = false;
    private suspended = false;
    private pinned = false;
    private ruleIndex: FileRuleIndex | undefined;
    private cachedConfig: ReturnType<typeof getConfiguration> | undefined;
    private cachedAssignments: ReturnType<typeof readCustomAssignments> | undefined;

    private invalidateConfiguration(): void {
        this.ruleIndex = undefined;
        this.cachedConfig = undefined;
        this.cachedAssignments = undefined;
    }

    private configuration(): ReturnType<typeof getConfiguration> {
        return this.cachedConfig ??= getConfiguration();
    }

    private assignments(): ReturnType<typeof readCustomAssignments> {
        return this.cachedAssignments ??= readCustomAssignments();
    }
    private readonly ruleSubscriptions = [
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration("chromatic")) this.invalidateConfiguration();
        }),
        vscode.workspace.onDidChangeWorkspaceFolders(() => { this.invalidateConfiguration(); })
    ];

    private getRuleIndex(): FileRuleIndex {
        if (!this.ruleIndex) {
            const settings = vscode.workspace.getConfiguration("chromatic");
            this.ruleIndex = new FileRuleIndex(settings.get<unknown>("fileRules", []), settings.get<unknown>("excludeFiles", []));
        }
        return this.ruleIndex;
    }

    public get isPinned(): boolean { return this.pinned; }

    public setPinned(value: boolean): void {
        this.pinned = value;
        this.generation++;
        this.requested = false;
        this.cancelTimer();
        if (!value) this.schedule(true);
    }
    private generation = 0;

    private readonly output =
        vscode.window.createOutputChannel("CHROMATIC");

    public constructor(
        private readonly requireWindowFocus = true,
        private readonly library?: ThemeLookup,
        private readonly applicator?: ThemeApplicator
    ) {}

    public get isApplyingTheme(): boolean {
        return this.applyingTheme;
    }

    public get isSuspended(): boolean {
        return this.suspended;
    }

    public async suspend(): Promise<void> {
        this.suspended = true;
        this.requested = false;
        this.generation++;

        this.cancelTimer();

        if (this.running) {
            await this.running;
        }
    }

    public resume(): void {
        if (this.disposed || this.applicator?.recoveryError) {
            return;
        }

        this.suspended = false;
        this.schedule(true);
    }

    private canSwitch(): boolean {
        return (
            !this.disposed &&
            !this.suspended &&
            !this.pinned &&
            !this.applicator?.recoveryError &&
            (
                !this.requireWindowFocus ||
                vscode.window.state.focused
            )
        );
    }

    private isFresh(
        generation: number,
        editor: vscode.TextEditor
    ): boolean {
        return (
            generation === this.generation &&
            this.canSwitch() &&
            getConfiguration().enabled &&
            vscode.window.activeTextEditor === editor
        );
    }

    public schedule(immediate = false): void {
        if (this.disposed) {
            return;
        }

        this.generation++;
        this.cancelTimer();

        const config = this.configuration();

        if (
            !config.enabled ||
            !this.canSwitch()
        ) {
            this.requested = false;
            return;
        }

        const delay =
            immediate ? 0 : config.switchDelay;

        this.timer = setTimeout(() => {
            this.timer = undefined;
            void this.apply();
        }, delay);
    }

    public apply(): Promise<void> {
        this.cancelTimer();

        if (
            !this.canSwitch()
        ) {
            return (
                this.running ??
                Promise.resolve()
            );
        }

        this.generation++;
        this.requested = true;

        if (!this.running) {
            this.running =
                this.processRequests().finally(() => {
                    this.running = undefined;

                    if (
                        this.requested &&
                        this.canSwitch()
                    ) {
                        void this.apply();
                    }
                });
        }

        return this.running;
    }

    private async processRequests():
        Promise<void> {
        while (
            this.requested &&
            this.canSwitch()
        ) {
            this.requested = false;

            const generation =
                this.generation;

            try {
                await this.applyCurrentTheme(
                    generation
                );
            } catch (error) {
                if (!this.disposed) {
                    this.output.appendLine(
                        `Theme switching failed: ${String(error)}`
                    );
                    if (this.applicator?.recoveryError) {
                        this.suspended = true;
                        this.requested = false;
                        void vscode.window.showErrorMessage("CHROMATIC switching paused. Run CHROMATIC: Recover Settings.");
                    }
                }
            }
        }
    }

    private async applyCurrentTheme(
        generation: number
    ): Promise<void> {
        const config = this.configuration();

        if (
            !config.enabled ||
            !this.canSwitch()
        ) {
            return;
        }

        const editor =
            vscode.window.activeTextEditor;

        if (!editor) {
            return;
        }

        const language =
            editor.document.languageId;

        const start = performance.now();

        const index = this.getRuleIndex();
        const path = vscode.workspace.asRelativePath(editor.document.uri, false).replace(/\\/g, "/");
        if (config.ignoreLanguages.includes(language) || index.isExcluded(path)) return;
        const rule = index.resolve(path);
        const ruleTheme = rule && this.applicator && this.library ? await this.library.get(rule.themeId) : undefined;
        const selection = ruleTheme && rule ? { kind: "custom" as const, language, theme: ruleTheme, variant: rule.variant ?? ruleTheme.preferredVariant } :
            await resolveThemeSelection(
                language,
                config,
                this.assignments(),
                this.applicator
                    ? this.library
                    : undefined
            );

        if (
            !selection ||
            !this.isFresh(generation, editor)
        ) {
            return;
        }

        this.applyingTheme = true;

        try {
            if (selection.kind === "custom") {
                if (!this.applicator) {
                    return;
                }

                const result =
                    await this.applicator.apply(
                        selection.theme,
                        selection.variant
                    );

                if (
                    !this.disposed &&
                    result.writes > 0
                ) {
                    const elapsed =
                        performance.now() - start;

                    this.output.appendLine(
                        `${language} -> ${result.theme.name} ${result.theme.variant} [custom] (${elapsed.toFixed(1)}ms, ${result.writes} writes)`
                    );
                }

                return;
            }

            if (this.applicator?.activeTheme) {
                await this.applicator.restore();
            }

            if (
                !this.isFresh(generation, editor)
            ) {
                return;
            }

            const workbench =
                vscode.workspace.getConfiguration(
                    "workbench"
                );

            const current =
                workbench.get<string>("colorTheme");

            if (current === selection.label) {
                return;
            }

            const settings =
                workbench.inspect<string>(
                    "colorTheme"
                );

            const target =
                settings?.workspaceValue !== undefined
                    ? vscode.ConfigurationTarget.Workspace
                    : vscode.ConfigurationTarget.Global;

            if (
                !this.isFresh(generation, editor)
            ) {
                return;
            }

            await workbench.update(
                "colorTheme",
                selection.label,
                target
            );

            if (!this.disposed) {
                const elapsed =
                    performance.now() - start;

                this.output.appendLine(
                    `${language} -> ${selection.label} [native] (${elapsed.toFixed(1)}ms)`
                );
            }
        } finally {
            this.applyingTheme = false;
        }
    }

    private cancelTimer(): void {
        if (this.timer !== undefined) {
            clearTimeout(this.timer);
            this.timer = undefined;
        }
    }

    public dispose(): void {
        if (this.disposed) {
            return;
        }

        this.disposed = true;
        this.suspended = true;
        this.requested = false;
        this.generation++;

        this.cancelTimer();
        for (const subscription of this.ruleSubscriptions) subscription.dispose();
        this.invalidateConfiguration();
        this.output.dispose();
    }
}
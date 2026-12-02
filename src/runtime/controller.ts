
import * as vscode from "vscode";

import { getConfiguration } from "./config";
import { resolveTheme } from "./resolver";

export class ThemeController implements vscode.Disposable {
    private timer: ReturnType<typeof setTimeout> | undefined;
    private running: Promise<void> | undefined;

    private requested = false;
    private disposed = false;
    private applyingTheme = false;

    private readonly output =
        vscode.window.createOutputChannel("CHROMATIC");

    public constructor(
        private readonly requireWindowFocus = true
    ) {}

    public get isApplyingTheme(): boolean {
        return this.applyingTheme;
    }

    private canSwitch(): boolean {
        return (
            !this.requireWindowFocus ||
            vscode.window.state.focused
        );
    }

    public schedule(immediate = false): void {
        if (this.disposed) {
            return;
        }

        this.cancelTimer();

        const config = getConfiguration();

        if (!config.enabled || !this.canSwitch()) {
            this.requested = false;
            return;
        }

        const delay = immediate ? 0 : config.switchDelay;

        this.timer = setTimeout(() => {
            this.timer = undefined;
            void this.apply();
        }, delay);
    }

    public apply(): Promise<void> {
        this.cancelTimer();

        if (this.disposed) {
            return Promise.resolve();
        }

        this.requested = true;

        if (!this.running) {
            this.running = this.processRequests()
                .finally(() => {
                    this.running = undefined;

                    if (this.requested && !this.disposed) {
                        void this.apply();
                    }
                });
        }

        return this.running;
    }

    private async processRequests(): Promise<void> {
        while (this.requested && !this.disposed) {
            this.requested = false;

            try {
                await this.applyCurrentTheme();
            } catch (error) {
                if (!this.disposed) {
                    this.output.appendLine(
                        `Theme switching failed: ${String(error)}`
                    );
                }
            }
        }
    }

    private async applyCurrentTheme(): Promise<void> {
        const config = getConfiguration();

        if (
            !config.enabled ||
            this.disposed ||
            !this.canSwitch()
        ) {
            return;
        }

        const editor = vscode.window.activeTextEditor;

        if (!editor) {
            return;
        }

        const language = editor.document.languageId;

        const theme = resolveTheme(language, config);

        if (!theme) {
            return;
        }

        const workbench =
            vscode.workspace.getConfiguration("workbench");

        const current =
            workbench.get<string>("colorTheme");

        if (current === theme.label) {
            return;
        }

        const settings =
            workbench.inspect<string>("colorTheme");

        const target =
            settings?.workspaceValue !== undefined
                ? vscode.ConfigurationTarget.Workspace
                : vscode.ConfigurationTarget.Global;

        const start = performance.now();

        this.applyingTheme = true;

        try {
            await workbench.update(
                "colorTheme",
                theme.label,
                target
            );
        } finally {
            this.applyingTheme = false;
        }

        if (!this.disposed) {
            const elapsed = performance.now() - start;

            this.output.appendLine(
                `${language} -> ${theme.label} (${elapsed.toFixed(1)}ms)`
            );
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
        this.requested = false;

        this.cancelTimer();
        this.output.dispose();
    }
}

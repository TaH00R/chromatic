import { FileRuleIndex } from "./file-rules";
import * as vscode from "vscode";

import { getConfiguration } from "./config";

import {
    readCustomAssignments
} from "./assignment-config";

import {
    resolveTarget,
    selectionName
} from "./target-resolver";

import type {
    AdaptiveInput,
    ResolutionTrace,
    ResolvedTarget
} from "./target-resolver";

import {
    SwitchEvents,
    customIdentity,
    nativeIdentity
} from "./switch-events";

import type {
    AdaptiveCoordinator
} from "./context/coordinator";

import type {
    ThemeLookup
} from "./assignment-types";

import type {
    ThemeApplicator
} from "./applicator";

export interface ThemeDecision {
    /** Theme the rules select, absent when switching is skipped. */
    target?: string;
    source: ResolvedTarget["source"];
    reason: string;
    profileId?: string;
}

export interface ThemeExplanation extends ThemeDecision {
    trace: ResolutionTrace;
}

export interface ExplainRequest {
    language: string;
    path: string;
    /** Replaces the real adaptive context, and applies profiles even while adaptive mode is off. */
    adaptive?: AdaptiveInput;
}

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
        vscode.workspace.onDidChangeWorkspaceFolders(() => { this.invalidateConfiguration(); }),
        vscode.window.onDidChangeActiveTextEditor(editor => {
            if (editor) this.recentDocument = editor.document;
        })
    ];

    /** Successful theme changes, for effects and status only. */
    public readonly events = new SwitchEvents();
    private recentDocument: vscode.TextDocument | undefined;
    private decision: ThemeDecision | undefined;
    private decisionListener: () => void = () => {};
    private profileLabel: string | undefined;

    /** The most recent automatic resolution. */
    public get lastDecision(): ThemeDecision | undefined { return this.decision; }

    public onDidDecide(listener: () => void): void { this.decisionListener = listener; }

    /**
     * True when a bundled theme was selected by an adaptive profile. Its variant must not be
     * remembered as the user's own preference if the settings event arrives late.
     */
    public isProfileTheme(label: string | undefined): boolean {
        if (label !== this.profileLabel) this.profileLabel = undefined;
        return this.profileLabel !== undefined;
    }

    /** The active document, or the last one while a webview such as Studio has focus. */
    public get contextDocument(): vscode.TextDocument | undefined {
        const active = vscode.window.activeTextEditor?.document;
        return active ?? (this.recentDocument?.isClosed ? undefined : this.recentDocument);
    }

    private relativePath(uri: vscode.Uri): string {
        return vscode.workspace.asRelativePath(uri, false).replace(/\\/g, "/");
    }

    /** Resolves without applying anything or writing settings. */
    public async explain(request?: ExplainRequest): Promise<ThemeExplanation | undefined> {
        const document = this.contextDocument;
        if (!request && !document) return undefined;
        const trace: ResolutionTrace = { steps: [], omitted: 0 };
        const result = await resolveTarget({
            language: request?.language ?? document!.languageId,
            path: request?.path ?? this.relativePath(document!.uri),
            config: { ...this.configuration(), enabled: true },
            assignments: this.assignments(),
            rules: this.getRuleIndex(),
            library: this.applicator ? this.library : undefined,
            adaptive: request ? request.adaptive : this.adaptive?.input(document!)
        }, trace);
        return { ...this.describe(result), trace };
    }

    private describe({ selection, source, reason, profileId }: ResolvedTarget): ThemeDecision {
        return { target: selection && selectionName(selection), source, reason, profileId };
    }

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
        if (value) this.events.interrupt();
        else this.schedule(true);
    }
    private generation = 0;

    private readonly output =
        vscode.window.createOutputChannel("CHROMATIC");

    public constructor(
        private readonly requireWindowFocus = true,
        private readonly library?: ThemeLookup,
        private readonly applicator?: ThemeApplicator,
        private readonly adaptive?: AdaptiveCoordinator
    ) {
        this.recentDocument = vscode.window.activeTextEditor?.document;
        adaptive?.onDidChange(() => this.schedule(true));
    }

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
        this.events.interrupt();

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

        const result = await resolveTarget({
            language,
            path: this.relativePath(editor.document.uri),
            config,
            assignments: this.assignments(),
            rules: this.getRuleIndex(),
            library: this.applicator ? this.library : undefined,
            adaptive: this.adaptive?.input(editor.document)
        });
        const { selection } = result;

        if (generation === this.generation) {
            const changed = this.decision?.reason !== result.reason;
            this.decision = this.describe(result);
            if (changed) this.decisionListener();
        }

        if (
            !selection ||
            !this.isFresh(generation, editor)
        ) {
            return;
        }

        this.applyingTheme = true;
        let withdraw = () => {};

        try {
            if (selection.kind === "custom") {
                if (!this.applicator) {
                    return;
                }

                withdraw = this.events.prepare(customIdentity(selection.theme, selection.variant), "automatic", editor);

                const applied =
                    await this.applicator.apply(
                        selection.theme,
                        selection.variant
                    );

                if (applied.writes > 0) {
                    this.announce(customIdentity(selection.theme, selection.variant), editor);
                }

                if (
                    !this.disposed &&
                    applied.writes > 0
                ) {
                    const elapsed =
                        performance.now() - start;

                    this.output.appendLine(
                        `${language} -> ${applied.theme.name} ${applied.theme.variant} [custom] (${elapsed.toFixed(1)}ms, ${applied.writes} writes)`
                    );
                }

                return;
            }

            if (this.applicator?.activeTheme || vscode.workspace.getConfiguration("workbench").get<string>("colorTheme") !== selection.label) {
                withdraw = this.events.prepare(nativeIdentity(selection.label), "automatic", editor);
            }

            let restored = false;

            if (this.applicator?.activeTheme) {
                restored = await this.applicator.restore();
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
                if (restored) this.announce(nativeIdentity(selection.label), editor);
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

            this.profileLabel = result.source === "profile" ? selection.label : undefined;

            await workbench.update(
                "colorTheme",
                selection.label,
                target
            );

            this.announce(nativeIdentity(selection.label), editor);

            if (!this.disposed) {
                const elapsed =
                    performance.now() - start;

                this.output.appendLine(
                    `${language} -> ${selection.label} [native] (${elapsed.toFixed(1)}ms)`
                );
            }
        } finally {
            withdraw();
            this.applyingTheme = false;
        }
    }

    private announce(identity: ReturnType<typeof nativeIdentity>, editor: vscode.TextEditor): void {
        // A newer request for the same editor often resolves to this theme again and then has
        // nothing to announce, so only a change of editor makes this one stale.
        if (this.canSwitch() && vscode.window.activeTextEditor === editor) this.events.commit(identity, "automatic", editor);
        else this.events.observe(identity);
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
        this.events.dispose();
        this.decisionListener = () => {};
        this.output.dispose();
    }
}
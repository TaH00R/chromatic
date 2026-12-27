import * as vscode from "vscode";
import { nextWake } from "../../core/adaptive/schedule";
import { ProfileIndex, normalizeProject } from "../../core/adaptive/profile-index";
import { parseProfiles } from "../../core/adaptive/validate";
import type { ParsedProfiles } from "../../core/adaptive/validate";
import type { ContextSnapshot } from "../../core/adaptive/types";
import type { AdaptiveInput } from "../target-resolver";
import { ActivityTracker } from "./activity";
import { AppearanceContext, isHighContrast } from "./appearance";
import { GitContext } from "./git";
import type { GitStatus } from "./git";

export interface AdaptiveConfiguration {
    enabled: boolean;
    idleMinutes: number;
    parsed: ParsedProfiles;
}

export function readAdaptiveConfiguration(): AdaptiveConfiguration {
    const config = vscode.workspace.getConfiguration("chromatic.adapt");
    const idle = config.get<unknown>("idleMinutes", 15);
    return {
        enabled: config.get<unknown>("enabled", false) === true,
        idleMinutes: typeof idle === "number" && Number.isFinite(idle) ? Math.max(1, Math.min(240, Math.round(idle))) : 15,
        parsed: parseProfiles(config.get<unknown>("profiles"))
    };
}

/** Folder URI plus the optional label a project's own settings give it. */
export function projectsFor(uri: vscode.Uri): string[] {
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) return [];
    const projects = [normalizeProject(folder.uri.toString())];
    const label = vscode.workspace.getConfiguration("chromatic.adapt", folder.uri).get<unknown>("projectLabel");
    if (typeof label === "string" && label.trim() && label.length <= 100) projects.push(`label:${label.trim()}`);
    return projects;
}

/**
 * Owns the context providers. A provider exists only while an enabled profile needs it, and
 * nothing at all is subscribed while adaptive mode is off.
 */
export class AdaptiveCoordinator implements vscode.Disposable {
    private index: ProfileIndex | undefined;
    private git: GitContext | undefined;
    private activity: ActivityTracker | undefined;
    private activitySubscriptions: vscode.Disposable[] = [];
    private appearance: AppearanceContext | undefined;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private signature = "";
    private disposed = false;
    private readonly projects = new Map<string, string[]>();
    private readonly subscriptions: vscode.Disposable[];
    private listener: () => void = () => {};

    public constructor(private readonly clock: () => Date = () => new Date()) {
        this.subscriptions = [
            vscode.workspace.onDidChangeConfiguration(event => {
                if (event.affectsConfiguration("chromatic.adapt")) this.configure();
            }),
            vscode.workspace.onDidChangeWorkspaceFolders(() => this.projects.clear()),
            vscode.window.onDidChangeWindowState(state => {
                // Covers resume from sleep and clock or timezone changes while away.
                if (state.focused) this.armTimer();
            })
        ];
        this.configure();
    }

    /** Called when context changed in a way that may select a different theme. */
    public onDidChange(listener: () => void): void { this.listener = listener; }

    private configure(): void {
        const config = readAdaptiveConfiguration();
        this.projects.clear();
        const index = this.index = config.enabled && config.parsed.profiles.length
            ? new ProfileIndex(config.parsed.profiles.map(item => item.profile))
            : undefined;
        const changed = () => this.listener();

        if (index?.needs.git) this.git ??= new GitContext(changed);
        else { this.git?.dispose(); this.git = undefined; }

        if (index?.needs.appearance) this.appearance ??= new AppearanceContext();
        else { this.appearance?.dispose(); this.appearance = undefined; }

        if (index?.needs.activity) {
            const idleMs = config.idleMinutes * 60_000;
            if (this.activity) this.activity.setIdle(idleMs);
            else this.trackActivity(idleMs);
        } else this.stopActivity();

        const now = this.clock();
        this.signature = index?.scheduleSignature(now.getDay(), now.getHours() * 60 + now.getMinutes()) ?? "";
        this.armTimer();
    }

    private trackActivity(idleMs: number): void {
        const tracker = this.activity = new ActivityTracker(idleMs, () => this.listener());
        const touch = () => tracker.touch();
        this.activitySubscriptions = [
            vscode.window.onDidChangeActiveTextEditor(touch),
            vscode.window.onDidChangeTextEditorSelection(touch),
            vscode.window.onDidChangeTextEditorVisibleRanges(touch),
            vscode.window.onDidChangeWindowState(state => { if (state.focused) touch(); }),
            vscode.workspace.onDidChangeTextDocument(event => {
                // Output channels and other background documents are not user activity.
                if (event.document === vscode.window.activeTextEditor?.document) touch();
            })
        ];
    }

    private stopActivity(): void {
        for (const subscription of this.activitySubscriptions) subscription.dispose();
        this.activitySubscriptions = [];
        this.activity?.dispose();
        this.activity = undefined;
    }

    private armTimer(): void {
        clearTimeout(this.timer);
        this.timer = undefined;
        const index = this.index;
        if (!index || this.disposed) return;
        const delay = nextWake(index.boundaries, this.clock());
        if (delay === undefined) return;
        this.timer = setTimeout(() => {
            const now = this.clock();
            const signature = index.scheduleSignature(now.getDay(), now.getHours() * 60 + now.getMinutes());
            this.armTimer();
            if (signature === this.signature) return;
            this.signature = signature;
            this.listener();
        }, delay);
    }

    public snapshot(document: vscode.TextDocument): ContextSnapshot {
        const now = this.clock();
        return Object.freeze({
            language: document.languageId,
            projects: this.projectsOf(document.uri),
            branch: this.git?.branch(document.uri),
            weekday: now.getDay(),
            minute: now.getHours() * 60 + now.getMinutes(),
            activity: this.activity?.activity,
            appearance: this.appearance?.appearance
        });
    }

    private projectsOf(uri: vscode.Uri): string[] {
        const folder = vscode.workspace.getWorkspaceFolder(uri);
        if (!folder) return [];
        const key = folder.uri.toString();
        let projects = this.projects.get(key);
        if (!projects) {
            projects = projectsFor(uri);
            this.projects.set(key, projects);
        }
        return projects;
    }

    /** Undefined while adaptive mode is off or has no usable profile. */
    public input(document: vscode.TextDocument): AdaptiveInput | undefined {
        return this.index && { index: this.index, context: this.snapshot(document), highContrast: isHighContrast() };
    }

    public get gitStatus(): GitStatus | "unused" { return this.git?.status ?? "unused"; }

    public dispose(): void {
        this.disposed = true;
        clearTimeout(this.timer);
        this.git?.dispose();
        this.appearance?.dispose();
        this.stopActivity();
        for (const subscription of this.subscriptions) subscription.dispose();
        this.listener = () => {};
    }
}

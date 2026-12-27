import * as vscode from "vscode";
import type { MotionStyle } from "../../core/motion/tint";
import { effectiveDuration, motionBlock, normalizeMotion, pickPreset } from "../../core/motion/catalog";
import type { MotionBlock, MotionPresetId, MotionSettings } from "../../core/motion/catalog";
import { coverStyles, tintStyles } from "../../core/motion/tint";
import { generateVariant, variants } from "../../core/variants";
import type { Palette } from "../../types";
import { systemClock } from "../context/activity";
import type { Clock } from "../context/activity";
import { isHighContrast } from "../context/appearance";
import type { CommittedThemeSwitch, PendingThemeSwitch, SwitchEvents, ThemeIdentity } from "../switch-events";
import { EditorTransition } from "./editor-renderer";
import type { MotionSurface } from "./editor-renderer";

export function readMotionSettings(): MotionSettings {
    const config = vscode.workspace.getConfiguration("chromatic.motion");
    return normalizeMotion({
        enabled: config.get("enabled"), preset: config.get("preset"), duration: config.get("duration"),
        intensity: config.get("intensity"), triggers: config.get("triggers"), reduceMotion: config.get("reduceMotion"),
        minimumInterval: config.get("minimumInterval"), allowUnknownPreference: config.get("allowUnknownPreference")
    });
}

const unsupportedSchemes = new Set(["output", "vscode-notebook-cell", "vscode-interactive-input", "vscode-terminal"]);

export function supportsMotion(editor: vscode.TextEditor): boolean {
    // Diff, peek and other embedded editors have no view column.
    return editor.viewColumn !== undefined && !unsupportedSchemes.has(editor.document.uri.scheme);
}

function editorSurface(editor: vscode.TextEditor): MotionSurface<vscode.TextEditorDecorationType> {
    return {
        lineCount: editor.document.lineCount,
        visibleRanges: () => editor.visibleRanges.map(range => ({ start: range.start.line, end: range.end.line })),
        cursorLine: () => editor.selection.active.line,
        createStyle: ({ background, color }) => vscode.window.createTextEditorDecorationType({
            isWholeLine: true, backgroundColor: background, color, rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed
        }),
        paint: (style, ranges) => editor.setDecorations(style, ranges.map(range => new vscode.Range(range.start, 0, range.end, Number.MAX_SAFE_INTEGER)))
    };
}

/** A cover whose theme never arrives is removed after this long. */
const HOLD_LIMIT_MS = 1500;

function generated(identity: ThemeIdentity | undefined): Palette | undefined {
    const definition = identity && variants.find(item => item.name === identity.variant);
    return identity?.palette && definition && generateVariant(identity.palette, definition);
}

/** Changes when the view scrolls or folds, but not when only its height changes. */
export function scrollPosition(ranges: readonly { start: { line: number }; end: { line: number } }[]): string {
    return ranges.map((range, index) => index === ranges.length - 1 ? range.start.line : `${range.start.line}-${range.end.line}`).join();
}

/** A transition chosen for a commit, for surfaces other than the text editor. */
export interface PlannedMotion {
    preset: MotionPresetId;
    duration: number;
    settings: MotionSettings;
}

/**
 * Presents committed switches. It never writes settings and nothing waits for it, so any
 * failure here leaves the already applied theme untouched.
 */
export class MotionCoordinator implements vscode.Disposable {
    private settings = readMotionSettings();
    private transition: EditorTransition<vscode.TextEditorDecorationType> | undefined;
    /** Set while a cover waits for its theme to be applied. */
    private held: { key: string; motion: PlannedMotion } | undefined;
    /** The theme a cover was last painted for, until that theme is committed. */
    private covered: string | undefined;
    private guards: vscode.Disposable[] = [];
    private lastStart = -Infinity;
    private lastPreset: MotionPresetId | undefined;
    private systemReduced = false;
    private planListener: (event: CommittedThemeSwitch, motion: PlannedMotion) => void = () => {};
    private readonly subscriptions: { dispose(): void }[];

    /** Counters for tests and diagnostics. */
    public readonly stats = { started: 0, finished: 0, cancelled: 0, skipped: 0 };
    /** Why the last running effect was cancelled. */
    public lastCancel = "";

    public constructor(events: SwitchEvents, private readonly requireWindowFocus = true, private readonly clock: Clock = systemClock) {
        this.subscriptions = [
            events.onWillCommit(event => this.cover(event)),
            events.onDidCommit(event => this.present(event)),
            events.onDidInterrupt(() => this.cancel("interrupted")),
            vscode.workspace.onDidChangeConfiguration(event => {
                if (event.affectsConfiguration("chromatic.motion")) {
                    this.settings = readMotionSettings();
                    this.cancel("motion settings");
                } else if (event.affectsConfiguration("workbench.reduceMotion")) this.cancel("reduced motion");
            })
        ];
    }

    public get isActive(): boolean { return this.transition?.active ?? false; }

    /** Why editor effects are currently withheld. */
    public get blocked(): MotionBlock | undefined {
        return motionBlock(this.settings, {
            hostReduceMotion: vscode.workspace.getConfiguration("workbench").get<unknown>("reduceMotion", "auto"),
            highContrast: isHighContrast(),
            systemReduced: this.systemReduced
        });
    }

    /** Studio reports its prefers-reduced-motion here. It can only ever restrict effects. */
    public setSystemReduced(value: boolean): void {
        this.systemReduced = value;
        if (value && this.blocked) this.cancel();
    }

    /** Called for each commit that passes the opt-in, trigger and cooldown checks. */
    public onDidPlan(listener: (event: CommittedThemeSwitch, motion: PlannedMotion) => void): void { this.planListener = listener; }

    private wanted(event: PendingThemeSwitch): boolean {
        return this.settings.enabled && this.settings.triggers.includes(event.source) && event.previous?.key !== event.next.key;
    }

    private get coolingDown(): boolean { return this.clock.now() - this.lastStart < this.settings.minimumInterval; }

    private choose(): PlannedMotion {
        const { settings } = this;
        const preset = this.lastPreset = pickPreset(settings.preset, this.lastPreset);
        return { preset, duration: effectiveDuration(preset, settings.duration, settings.intensity), settings };
    }

    /**
     * Paints the previous background just before the theme changes. It is invisible until then,
     * and stops the new theme from flashing up before the reveal begins.
     */
    private cover(event: PendingThemeSwitch): void {
        this.cancel();
        this.covered = undefined;
        if (this.settings.intensity !== "full" || !this.wanted(event) || this.coolingDown) return;
        const editor = this.target(event);
        const before = generated(event.previous);
        const after = generated(event.next);
        if (!editor || !before || !after) return;
        const motion = this.choose();
        this.begin(editor, motion, coverStyles(motion.preset, before, after), true).hold(HOLD_LIMIT_MS);
        this.covered = event.next.key;
        if (this.isActive) this.held = { key: event.next.key, motion };
    }

    private present(event: CommittedThemeSwitch): void {
        const { held, covered } = this;
        this.covered = undefined;
        if (held?.key === event.next.key && this.isActive) {
            this.held = undefined;
            this.lastStart = this.clock.now();
            this.planListener(event, held.motion);
            this.transition!.start();
            return;
        }
        this.cancel();
        if (!this.wanted(event)) return;
        // A cover that ended early must not come back: the new theme is already visible.
        if (covered === event.next.key || this.coolingDown) {
            this.stats.skipped++;
            return;
        }
        const motion = this.choose();
        // A cover that was withdrawn does not count, so only committed changes start the cooldown.
        this.lastStart = this.clock.now();
        this.planListener(event, motion);
        this.animateEditor(event, motion);
    }

    private animateEditor(event: CommittedThemeSwitch, motion: PlannedMotion): void {
        const { settings } = motion;
        const editor = this.target(event);
        const { palette, variant } = event.next;
        const before = settings.intensity === "full" ? generated(event.previous) : undefined;
        const after = generated(event.next);
        // Without a known previous palette there is nothing to reveal from, so a tint stands in.
        const styles = before && after ? coverStyles(motion.preset, before, after)
            : palette && variant && tintStyles(motion.preset, palette, variant, settings.intensity === "subtle" ? "subtle" : "normal");
        if (!editor || !styles) {
            this.stats.skipped++;
            return;
        }
        this.begin(editor, motion, styles, Boolean(before && after)).start();
    }

    /** The editor an effect may use now, if any. */
    private target(event: PendingThemeSwitch): vscode.TextEditor | undefined {
        const editor = vscode.window.activeTextEditor;
        return this.blocked || !editor || !supportsMotion(editor) || (event.editor && event.editor !== editor)
            || (this.requireWindowFocus && !vscode.window.state.focused) ? undefined : editor;
    }

    private begin(editor: vscode.TextEditor, { preset, duration }: PlannedMotion, styles: readonly MotionStyle[], covers: boolean) {
        this.stats.started++;
        this.guard(editor);
        return this.transition = new EditorTransition(editorSurface(editor), preset, styles, duration, this.clock, () => {
            this.stats.finished++;
            this.releaseGuards();
        }, covers);
    }

    /** Editor listeners exist only while a transition runs. */
    private guard(editor: vscode.TextEditor): void {
        const visible = scrollPosition(editor.visibleRanges);
        this.guards = [
            vscode.window.onDidChangeActiveTextEditor(current => { if (current !== editor) this.cancel("navigation"); }),
            vscode.window.onDidChangeTextEditorVisibleRanges(change => {
                if (change.textEditor === editor && scrollPosition(change.visibleRanges) !== visible) this.cancel("scrolling");
            }),
            vscode.window.onDidChangeWindowState(state => { if (!state.focused && this.requireWindowFocus) this.cancel("focus"); }),
            vscode.workspace.onDidChangeTextDocument(change => { if (change.document === editor.document && change.contentChanges.length) this.cancel("typing"); }),
            vscode.workspace.onDidCloseTextDocument(document => { if (document === editor.document) this.cancel("closed"); })
        ];
    }

    private releaseGuards(): void {
        for (const subscription of this.guards) subscription.dispose();
        this.guards = [];
    }

    public cancel(reason = "replaced"): void {
        if (this.isActive) {
            this.stats.cancelled++;
            this.lastCancel = reason;
        }
        this.transition?.dispose();
        this.transition = undefined;
        this.held = undefined;
        this.releaseGuards();
    }

    public dispose(): void {
        this.cancel();
        for (const subscription of this.subscriptions) subscription.dispose();
        this.planListener = () => {};
    }
}

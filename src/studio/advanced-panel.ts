import { copyEditorState } from "./clone";
import { copyPalette } from "../custom/clone";
import * as vscode from "vscode";

import {
    isDeepStrictEqual
} from "node:util";

import type {
    SavedTheme, PaletteOptions
} from "../custom/types";

import type { Variant } from "../types";

import type {
    ThemeLibrary
} from "../custom/library";

import type {
    ThemeController
} from "../runtime/controller";

import type {
    ThemeApplicator
} from "../runtime/applicator";

import {
    applyCustomTheme
} from "../runtime/custom-commands";

import {
    CUSTOM_THEME_LABEL
} from "../core/theme-compiler";

import {
    getConfiguration
} from "../runtime/config";

import {
    createEditorState,
    editSavedTheme,
    updateColor,
    toggleColorLock,
    resetColor,
    resetColors,
    renameDraft,
    regenerateColors,
    randomizeColors,
    correctContrast,
    changeEditorVariant,
    evaluateEditor,
    canSaveEditor
} from "./editor";

import {
    EditorHistory
} from "./history";

import {
    isAdvancedRequest
} from "./advanced-messages";

import type {
    AdvancedRequest,
    AdvancedResponse
} from "./advanced-messages";

import type {
    EditorState,
    EditorView
} from "./editor-types";

import {
    createAdvancedHTML
} from "./advanced-html";

export class AdvancedPanel
    implements vscode.Disposable {

    private panel:
        vscode.WebviewPanel | undefined;

    private history:
        EditorHistory<EditorState>;

    private checkpoint: EditorState;

    private editingId: string | undefined;
    private revision: number | undefined;

    private queue: Promise<void> =
        Promise.resolve();

    private disposed = false;

    public constructor(
        private readonly context:
            vscode.ExtensionContext,

        private readonly library:
            ThemeLibrary,

        private readonly applicator:
            ThemeApplicator,

        private readonly controller:
            ThemeController,

        private readonly refreshStudio:
            () => void = () => undefined
    ) {
        const initial =
            this.createDefault();

        this.history =
            new EditorHistory(initial, 100, copyEditorState);

        this.checkpoint =
            copyEditorState(initial);
    }

    private createDefault(): EditorState {
        return createEditorState({
            name: "Untitled Theme",
            seed: "#A78BFA",
            harmony: "analogous",
            darkness: 0.7,
            saturation: 0.6
        });
    }

    private get dirty(): boolean {
        const current =
            this.history.value;

        return (
            !isDeepStrictEqual(
                current.palette,
                this.checkpoint.palette
            ) ||
            !isDeepStrictEqual(
                current.options,
                this.checkpoint.options
            ) ||
            current.variant !==
                this.checkpoint.variant
        );
    }

    private enqueue<T>(
        operation: () => Promise<T>
    ): Promise<T> {
        const result =
            this.queue.then(operation);

        this.queue = result.then(
            () => undefined,
            () => undefined
        );

        return result;
    }

    private load(
        theme?: SavedTheme
    ): void {
        const state = theme
            ? editSavedTheme(theme)
            : this.createDefault();

        this.history.reset(state);

        this.checkpoint =
            copyEditorState(state);

        this.editingId = theme?.id;
        this.revision = theme?.revision;
    }

    public open(
        theme?: SavedTheme,
        fresh = false
    ): Promise<void> {
        return this.enqueue(async () => {
            if (this.disposed) {
                return;
            }

            const replacing =
                fresh ||
                (
                    theme !== undefined &&
                    theme.id !== this.editingId
                );

            if (replacing && this.dirty) {
                const action =
                    await vscode.window.showWarningMessage(
                        "Discard unsaved theme changes?",
                        { modal: true },
                        "Discard"
                    );

                if (action !== "Discard") {
                    this.reveal();
                    return;
                }
            }

            if (replacing) {
                this.load(theme);
            }

            this.reveal();

            await this.sendState();
        });
    }

    public openDraft(options: PaletteOptions, variant: Variant): Promise<boolean> {
        return this.enqueue(async () => {
            if (this.disposed) return false;
            if (this.dirty) {
                const action = await vscode.window.showWarningMessage("Discard unsaved theme changes?", { modal: true }, "Discard");
                if (action !== "Discard") { this.reveal(); return false; }
            }
            const state = createEditorState(options, variant);
            this.history.reset(state);
            this.checkpoint = copyEditorState(state);
            this.editingId = undefined;
            this.revision = undefined;
            this.reveal();
            await this.sendState();
            return true;
        });
    }

    private reveal(): void {
        if (this.panel) {
            this.panel.reveal(
                vscode.ViewColumn.One
            );

            return;
        }

        const panel =
            vscode.window.createWebviewPanel(
                "chromatic.advancedEditor",
                "CHROMATIC Advanced Editor",
                vscode.ViewColumn.One,
                {
                    enableScripts: true,
                    retainContextWhenHidden: false,
                    localResourceRoots: [
                        vscode.Uri.joinPath(
                            this.context.extensionUri,
                            "media",
                            "studio"
                        )
                    ]
                }
            );

        this.panel = panel;

        const subscriptions:
            vscode.Disposable[] = [];

        subscriptions.push(
            panel.webview.onDidReceiveMessage(
                (message: unknown) => {
                    this.receive(panel, message);
                }
            ),

            panel.onDidDispose(() => {
                if (this.panel === panel) {
                    this.panel = undefined;
                }

                for (
                    const subscription
                    of subscriptions
                ) {
                    subscription.dispose();
                }
            })
        );

        panel.webview.html =
            createAdvancedHTML(
                panel.webview,
                this.context.extensionUri
            );
    }

    private async post(
        message: AdvancedResponse,
        target = this.panel
    ): Promise<void> {
        if (
            !target ||
            target !== this.panel ||
            this.disposed
        ) {
            return;
        }

        try {
            await target.webview.postMessage(
                message
            );
        } catch (error) {
            console.error(
                "CHROMATIC advanced editor message:",
                error
            );
        }
    }

    private createView(): EditorView {
        const state =
            this.history.value;

        const { preview, baseContrast, valid } = evaluateEditor(state);

        return {
            state,
            preview,
            baseContrast,
            valid,
            dirty: this.dirty,
            canUndo: this.history.canUndo,
            canRedo: this.history.canRedo,
            editingId: this.editingId,
            revision: this.revision
        };
    }

    private async sendState(): Promise<void> {
        const view = this.createView();

        if (this.panel) {
            this.panel.title =
                `CHROMATIC: ${view.state.palette.name}${
                    view.dirty ? " *" : ""
                }`;
        }

        await this.post({
            type: "state",
            view
        });
    }

    private receive(
        panel: vscode.WebviewPanel,
        message: unknown
    ): void {
        if (!isAdvancedRequest(message)) {
            void this.post({
                type: "error",
                message: "Invalid editor request"
            }, panel);

            return;
        }

        void this.enqueue(async () => {
            if (
                this.disposed ||
                this.panel !== panel
            ) {
                return;
            }

            try {
                await this.handle(message);
                await this.sendState();
            } catch (error) {
                await this.sendState();

                await this.post({
                    type: "error",
                    message:
                        error instanceof Error
                            ? error.message
                            : String(error)
                }, panel);
            }
        });
    }

    private async notify(
        message: string
    ): Promise<void> {
        await this.post({
            type: "success",
            message
        });
    }

    private async save(
        apply: boolean
    ): Promise<void> {
        const state =
            this.history.value;

        if (!canSaveEditor(state)) {
            throw new Error(
                "Fix contrast violations before saving"
            );
        }

        const generation = {
            seed: state.options.seed,
            harmony:
                state.options.harmony ??
                "analogous",
            darkness:
                state.options.darkness ??
                0.5,
            saturation:
                state.options.saturation ??
                0.5
        };

        let saved: SavedTheme;

        if (this.editingId !== undefined) {
            if (this.revision === undefined) {
                throw new Error(
                    "Missing saved theme revision"
                );
            }

            if (this.dirty) {
                saved =
                    await this.library.update(
                        this.editingId,
                        {
                            palette: state.palette,
                            generation,
                            preferredVariant:
                                state.variant,
                            expectedRevision:
                                this.revision
                        }
                    );
            } else {
                const existing =
                    await this.library.get(
                        this.editingId
                    );

                if (!existing) {
                    throw new Error(
                        "The saved theme no longer exists"
                    );
                }

                if (
                    existing.revision !==
                    this.revision
                ) {
                    throw new Error(
                        "The theme changed externally. Reopen it before saving."
                    );
                }

                saved = existing;
            }
        } else {
            saved =
                await this.library.create({
                    palette: state.palette,
                    generation,
                    preferredVariant:
                        state.variant
                });
        }

        this.editingId = saved.id;
        this.revision = saved.revision;

        const nextState: EditorState = {
            ...state,
            palette:
                copyPalette(saved.palette),
            baseline: {
                ...copyPalette(state.baseline),
                id: saved.palette.id,
                name: saved.palette.name
            },
            options: {
                ...state.options,
                id: saved.palette.id,
                name: saved.palette.name
            }
        };

        this.history.reset(nextState);

        this.checkpoint =
            copyEditorState(nextState);

        this.refreshStudio();

        this.controller.schedule(true);

        const active =
            this.applicator.activeTheme;

        const nativeTheme =
            vscode.workspace
                .getConfiguration("workbench")
                .get<string>("colorTheme");

        const pinned =
            active?.id === saved.id &&
            nativeTheme === CUSTOM_THEME_LABEL &&
            (
                !getConfiguration().enabled ||
                this.controller.isSuspended
            );

        if (apply || pinned) {
            try {
                await applyCustomTheme(
                    this.controller,
                    this.applicator,
                    saved,
                    state.variant
                );
            } catch (error) {
                throw new Error(
                    `Theme saved, but application failed: ${String(error)}`
                );
            }
        }

        await this.notify(
            apply
                ? `Saved and applied ${saved.palette.name}`
                : `Saved ${saved.palette.name}`
        );
    }

    private async handle(
        request: AdvancedRequest
    ): Promise<void> {
        const state =
            this.history.value;

        switch (request.type) {
            case "ready":
                break;

            case "setColor":
                this.history.commit(
                    updateColor(
                        state,
                        request.role,
                        request.color
                    )
                );
                break;

            case "toggleLock":
                this.history.commit(
                    toggleColorLock(
                        state,
                        request.role
                    )
                );
                break;

            case "resetColor":
                this.history.commit(
                    resetColor(
                        state,
                        request.role
                    )
                );
                break;

            case "resetColors":
                this.history.commit(
                    resetColors(state)
                );
                break;

            case "rename":
                this.history.commit(
                    renameDraft(
                        state,
                        request.name
                    )
                );
                break;

            case "variant":
                this.history.commit(
                    changeEditorVariant(
                        state,
                        request.variant
                    )
                );
                break;

            case "regenerate":
                this.history.commit(
                    regenerateColors(
                        state,
                        {
                            ...state.options,
                            ...request.options
                        }
                    )
                );
                break;

            case "randomize":
                this.history.commit(
                    randomizeColors(state)
                );
                break;

            case "correct": {
                const result =
                    correctContrast(state);

                this.history.commit(
                    result.state
                );

                await this.notify(
                    result.unresolved.length
                        ? `Corrected ${result.corrected.length} colours. Unresolved: ${result.unresolved.join(", ")}`
                        : `Corrected ${result.corrected.length} colours`
                );

                break;
            }

            case "undo":
                this.history.undo();
                break;

            case "redo":
                this.history.redo();
                break;

            case "discard": {
                if (!this.dirty) {
                    break;
                }

                const confirmed =
                    await vscode.window.showWarningMessage(
                        "Discard all unsaved changes?",
                        { modal: true },
                        "Discard"
                    );

                if (confirmed === "Discard") {
                    this.history.reset(
                        this.checkpoint
                    );
                }

                break;
            }

            case "save":
                await this.save(
                    request.apply
                );
                break;

            case "openStudio":
                await vscode.commands.executeCommand(
                    "chromatic.openStudio"
                );
                break;
        }
    }

    public dispose(): void {
        this.disposed = true;
        this.panel?.dispose();
        this.panel = undefined;
    }
}
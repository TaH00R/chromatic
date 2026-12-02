import * as vscode from "vscode";

import type {
    ThemeLibrary
} from "../custom/library";

import type {
    ThemeApplicator
} from "../runtime/applicator";

import type {
    ThemeController
} from "../runtime/controller";

import type {
    SavedTheme
} from "../custom/types";

import type { Variant } from "../types";

import {
    applyCustomTheme,
    restoreCustomTheme,
    resumeAutomaticMode,
    deleteCustomTheme
} from "../runtime/custom-commands";

import {
    getAssignmentRows
} from "../runtime/assignment-commands";

import {
    getConfiguration
} from "../runtime/config";

import {
    buildPalette
} from "../core/palette-builder";

import {
    isStudioRequest
} from "./messages";

import type {
    StudioRequest,
    StudioResponse
} from "./messages";

import {
    createStudioPreview
} from "./preview";

import {
    createStudioHTML
} from "./html";

export class StudioPanel implements vscode.Disposable {
    private panel:
        vscode.WebviewPanel | undefined;

    private queue: Promise<void> =
        Promise.resolve();

    public constructor(
        private readonly context:
            vscode.ExtensionContext,

        private readonly library:
            ThemeLibrary,

        private readonly applicator:
            ThemeApplicator,

        private readonly controller:
            ThemeController
    ) {}

    public open(): void {
        if (this.panel) {
            this.panel.reveal(
                vscode.ViewColumn.One
            );

            return;
        }

        const panel =
            vscode.window.createWebviewPanel(
                "chromatic.studio",
                "CHROMATIC Studio",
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

            panel.onDidChangeViewState(event => {
                if (event.webviewPanel.visible) {
                    this.refresh();
                }
            }),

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
            createStudioHTML(
                panel.webview,
                this.context.extensionUri
            );
    }

    public refresh(): void {
        const panel = this.panel;

        if (!panel) {
            return;
        }

        this.receive(panel, {
            type: "list"
        });
    }

    private async post(
        panel: vscode.WebviewPanel,
        message: StudioResponse
    ): Promise<void> {
        if (this.panel !== panel) {
            return;
        }

        try {
            await panel.webview.postMessage(
                message
            );
        } catch (error) {
            if (this.panel === panel) {
                console.error(
                    "CHROMATIC Studio message error:",
                    error
                );
            }
        }
    }

    private receive(
        panel: vscode.WebviewPanel,
        message: unknown
    ): void {
        if (!isStudioRequest(message)) {
            void this.post(panel, {
                type: "error",
                message: "Invalid Studio request"
            });

            return;
        }

        if (message.type === "preview") {
            void this.handlePreview(
                panel,
                message
            );

            return;
        }

        const operation =
            this.queue.then(async () => {
                if (this.panel !== panel) {
                    return;
                }

                try {
                    await this.handleRequest(
                        panel,
                        message
                    );
                } catch (error) {
                    await this.post(panel, {
                        type: "error",
                        message:
                            error instanceof Error
                                ? error.message
                                : String(error)
                    });
                }
            });

        this.queue = operation.then(
            () => undefined,
            () => undefined
        );
    }

    private async handlePreview(
        panel: vscode.WebviewPanel,
        message: Extract<
            StudioRequest,
            { type: "preview" }
        >
    ): Promise<void> {
        try {
            const preview =
                createStudioPreview(
                    message.options,
                    message.variant
                );

            await this.post(panel, {
                type: "preview",
                requestId: message.requestId,
                preview
            });
        } catch (error) {
            await this.post(panel, {
                type: "error",
                requestId: message.requestId,
                message:
                    error instanceof Error
                        ? error.message
                        : String(error)
            });
        }
    }

    private async sendLibrary(
        panel: vscode.WebviewPanel
    ): Promise<void> {
        const themes =
            await this.library.list();

        await this.post(panel, {
            type: "library",
            themes
        });

        await this.post(panel, {
            type: "assignments",
            rows: getAssignmentRows(themes),
            automaticEnabled:
                getConfiguration().enabled &&
                !this.controller.isSuspended
        });
    }

    private async requireTheme(
        id: string
    ): Promise<SavedTheme> {
        const theme =
            await this.library.get(id);

        if (!theme) {
            throw new Error(
                `Theme not found: ${id}`
            );
        }

        return theme;
    }

    private async applyTheme(
        theme: SavedTheme,
        variant?: Variant
    ): Promise<void> {
        await applyCustomTheme(
            this.controller,
            this.applicator,
            theme,
            variant ??
                theme.preferredVariant
        );
    }

    private async success(
        panel: vscode.WebviewPanel,
        message: string
    ): Promise<void> {
        await this.sendLibrary(panel);

        await this.post(panel, {
            type: "success",
            message
        });
    }

    private async handleRequest(
        panel: vscode.WebviewPanel,
        message: Exclude<
            StudioRequest,
            { type: "preview" }
        >
    ): Promise<void> {
        switch (message.type) {
            case "ready":
            case "list": {
                await this.sendLibrary(panel);
                break;
            }

            case "save": {
                const palette =
                    buildPalette(message.options);

                const theme =
                    await this.library.create({
                        palette,
                        generation: {
                            seed:
                                message.options.seed,
                            harmony:
                                message.options.harmony ??
                                "analogous",
                            darkness:
                                message.options.darkness ??
                                0.5,
                            saturation:
                                message.options.saturation ??
                                0.5
                        },
                        preferredVariant:
                            message.variant
                    });

                if (message.apply) {
                    try {
                        await this.applyTheme(theme);
                    } catch (error) {
                        await this.sendLibrary(panel);

                        throw new Error(
                            `Theme saved, but application failed: ${String(error)}`
                        );
                    }
                }

                await this.success(
                    panel,
                    message.apply
                        ? `Saved and applied ${theme.palette.name}`
                        : `Saved ${theme.palette.name}`
                );

                break;
            }

            case "openAdvanced": {
                await vscode.commands.executeCommand("chromatic.openAdvancedEditor");
                await this.success(panel, "Advanced editor opened");
                break;
            }
            case "edit": {
                await this.requireTheme(message.id);
                await vscode.commands.executeCommand("chromatic.editSavedTheme", message.id);
                await this.success(panel, "Advanced editor opened");
                break;
            }
            case "apply": {
                const theme =
                    await this.requireTheme(
                        message.id
                    );

                await this.applyTheme(
                    theme,
                    message.variant
                );

                await this.success(
                    panel,
                    `Applied ${theme.palette.name}`
                );

                break;
            }

            case "duplicate": {
                const theme =
                    await this.library.duplicate(
                        message.id
                    );

                await this.success(
                    panel,
                    `Created ${theme.palette.name}`
                );

                break;
            }

            case "favorite": {
                await this.library.setFavorite(
                    message.id,
                    message.value
                );

                await this.success(
                    panel,
                    message.value
                        ? "Added to favorites"
                        : "Removed from favorites"
                );

                break;
            }

            case "rename": {
                const theme =
                    await this.requireTheme(
                        message.id
                    );

                const name =
                    await vscode.window.showInputBox({
                        title: "Rename theme",
                        value: theme.palette.name,
                        validateInput: value =>
                            value.trim().length > 0 &&
                            value.length <= 100
                                ? undefined
                                : "Enter a name of 1–100 characters"
                    });

                if (!name) {
                    await this.success(
                        panel,
                        "Rename canceled"
                    );

                    return;
                }

                const updated =
                    await this.library.update(
                        theme.id,
                        {
                            name,
                            expectedRevision:
                                theme.revision
                        }
                    );

                this.controller.schedule(true);

                await this.success(
                    panel,
                    `Renamed to ${updated.palette.name}`
                );

                break;
            }

            case "delete": {
                const theme =
                    await this.requireTheme(
                        message.id
                    );

                const confirmation =
                    await vscode.window.showWarningMessage(
                        `Delete ${theme.palette.name}?`,
                        { modal: true },
                        "Delete"
                    );

                if (confirmation !== "Delete") {
                    await this.success(
                        panel,
                        "Deletion canceled"
                    );

                    return;
                }

                await deleteCustomTheme(
                    this.controller,
                    this.applicator,
                    this.library,
                    theme.id
                );

                await this.success(
                    panel,
                    `Deleted ${theme.palette.name}`
                );

                break;
            }

            case "restore": {
                const restored =
                    await restoreCustomTheme(
                        this.controller,
                        this.applicator
                    );

                await this.success(
                    panel,
                    restored
                        ? "Previous theme restored"
                        : "No active restoration session"
                );

                break;
            }

            case "assign": {
                const theme =
                    await this.requireTheme(
                        message.id
                    );

                const changed =
                    await vscode.commands.executeCommand<boolean>(
                        "chromatic.assignCustomTheme",
                        theme.id
                    );

                await this.success(
                    panel,
                    changed
                        ? "Language assignment saved"
                        : "Assignment unchanged"
                );

                break;
            }

            case "manageAssignment": {
                const changed =
                    await vscode.commands.executeCommand<boolean>(
                        "chromatic.manageAssignments",
                        message.language
                    );

                await this.success(
                    panel,
                    changed
                        ? "Language assignment updated"
                        : "Assignment unchanged"
                );

                break;
            }

            case "setAutomatic": {
                await vscode.workspace
                    .getConfiguration("chromatic")
                    .update(
                        "enabled",
                        message.enabled,
                        vscode.ConfigurationTarget.Global
                    );

                if (message.enabled) {
                    await resumeAutomaticMode(
                        this.controller,
                        this.applicator
                    );
                } else {
                    await this.controller.apply();
                }

                await this.success(
                    panel,
                    message.enabled
                        ? "Automatic switching enabled"
                        : "Automatic switching disabled"
                );

                break;
            }
        }
    }

    public dispose(): void {
        this.panel?.dispose();
        this.panel = undefined;
    }
}
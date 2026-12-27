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

import type { Palette, Variant } from "../types";

import {
    applyCustomTheme,
    applyBundledTheme,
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
    createStudioPreview,
    assertStudioVariants
} from "./preview";

import {
    createStudioHTML
} from "./html";

import { committedMessage, previewOf } from "./adaptive-host";
import type { AdaptiveStudio } from "./adaptive-host";
import { isAdaptiveRequest } from "./adaptive-messages";
import { customIdentity, nativeIdentity } from "../runtime/switch-events";
import type { CommittedThemeSwitch } from "../runtime/switch-events";
import type { PlannedMotion } from "../runtime/motion/coordinator";
import { getBundledPalette, getCatalogPage } from "./catalog";
import { collectionPage, automationRows, removeAutomationEntry, moveAutomationEntry, replaceAutomationEntry, assertAutomationEntry } from "./workspace";
import type { CollectionQuery, AutomationKey, CollectionPage } from "./workspace";
import { generateVariant, variants } from "../core/variants";
import { contrastRatio, requiredContrast } from "../core/contrast";
import { syntaxRoles } from "../custom/validator";
import { isLanguageId } from "../runtime/assignments";
import { isVariant } from "../custom/schema";
import { CUSTOM_THEME_LABEL } from "../core/theme-compiler";

export class StudioPanel implements vscode.Disposable {
    private panel:
        vscode.WebviewPanel | undefined;

    private collectionQuery: CollectionQuery = { query: "", favorites: false, sort: "updated", descending: true, page: 0 };
    private navigation: Extract<StudioResponse, { type: "navigate" }> | undefined;
    private collectionRequest = 0;
    private refreshTimer: ReturnType<typeof setTimeout> | undefined;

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
            ThemeController,

        private readonly adaptive:
            AdaptiveStudio
    ) {}

    /** Shows a committed switch in an already visible Studio. */
    public present(event: CommittedThemeSwitch, motion: PlannedMotion): void {
        const panel = this.panel;
        if (!panel?.visible) return;
        const message = committedMessage(event, motion);
        if (message) void this.post(panel, message);
    }

    public open(tab?: string, replay = false): void {
        this.navigation = tab ? { type: "navigate", tab, replay } : undefined;
        if (this.panel) {
            const wasVisible = this.panel.visible;
            this.panel.reveal(
                vscode.ViewColumn.One
            );

            // A hidden webview is rebuilt when revealed and asks again through "ready".
            if (wasVisible) this.sendNavigation(this.panel);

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
        this.collectionRequest = 0;
        this.collectionQuery = { query: "", favorites: false, sort: "updated", descending: true, page: 0 };

        const subscriptions:
            vscode.Disposable[] = [];

        subscriptions.push(
            panel.webview.onDidReceiveMessage(
                (message: unknown) => {
                    this.receive(panel, message);
                }
            ),

            vscode.workspace.onDidChangeConfiguration(event => {
                if (event.affectsConfiguration("workbench.colorTheme")) this.refresh();
            }),
            this.applicator.onDidChange(() => this.refresh()),
            panel.onDidChangeViewState(event => {
                if (event.webviewPanel.visible) {
                    this.refresh();
                }
            }),

            panel.onDidDispose(() => {
                if (this.panel === panel) {
                    this.panel = undefined;
                    clearTimeout(this.refreshTimer);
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

    private sendNavigation(panel: vscode.WebviewPanel): void {
        if (!this.navigation) return;
        void this.post(panel, this.navigation);
        this.navigation = undefined;
    }

    public refresh(): void {
        const panel = this.panel;

        if (!panel?.visible) return;
        clearTimeout(this.refreshTimer);
        this.refreshTimer = setTimeout(() => {
            if (this.panel === panel && panel.visible) this.receive(panel, { type: "list" });
        }, 100);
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

        if (message.type === "catalog") {
            try {
                const result = getCatalogPage(message.query, message.variant, message.page);
                void this.post(panel, { type: "catalog", requestId: message.requestId, result });
            } catch (error) {
                void this.post(panel, { type: "catalogError", requestId: message.requestId, message: String(error) });
            }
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

    private async sendCollection(panel: vscode.WebviewPanel, requestId: number, result: CollectionPage): Promise<void> {
        const previews: Record<string, Palette> = Object.create(null);
        for (const theme of result.themes) {
            const definition = variants.find(item => item.name === theme.preferredVariant);
            if (definition) {
                try { previews[theme.id] = generateVariant(theme.palette, definition); } catch (error) { console.warn(`CHROMATIC preview unavailable for ${theme.id}:`, error); }
            }
        }
        await this.post(panel, { type: "collection", requestId, result, previews });
    }

    private async sendLibrary(
        panel: vscode.WebviewPanel
    ): Promise<void> {
        const themes =
            await this.library.list();

        const rows = getAssignmentRows(themes);
        const result = collectionPage(themes, rows, this.collectionQuery);
        await this.sendCollection(panel, this.collectionRequest, result);
        const automatic = getConfiguration().enabled && !this.controller.isSuspended;
        await this.post(panel, { type: "assignments", rows, automaticEnabled: automatic });
        const config = vscode.workspace.getConfiguration("chromatic");
        const keys: AutomationKey[] = ["fileRules", "excludeFiles", "ignoreLanguages"];
        const sections = keys.map(key => {
            const inspected = config.inspect<unknown[]>(key);
            const values = inspected?.globalValue ?? [];
            return { key, rows: automationRows(key, Array.isArray(values) ? values : []), overridden: inspected?.workspaceValue !== undefined || inspected?.workspaceFolderValue !== undefined };
        });
        const active = this.applicator.activeTheme;
        const label = vscode.workspace.getConfiguration("workbench").get<string>("colorTheme", "Unknown");
        const custom = active && label === CUSTOM_THEME_LABEL ? await this.library.get(active.id) : undefined;
        const activeTheme = previewOf(custom && active ? customIdentity(custom, active.variant) : nativeIdentity(label));
        const adaptive = automatic && config.get<boolean>("adapt.enabled", false);
        await this.post(panel, { type: "workspace", adaptive, reason: automatic && !this.controller.isPinned ? this.controller.lastDecision?.reason : undefined, activeTheme, active: active && label === CUSTOM_THEME_LABEL ? `${active.name} · ${active.variant}` : label, pinned: this.controller.isPinned, automatic, count: themes.length, sections });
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
            { type: "preview" | "catalog" }
        >
    ): Promise<void> {
        if (isAdaptiveRequest(message)) {
            const { responses, done } = await this.adaptive.handle(message);
            for (const response of responses) await this.post(panel, response);
            if (done) await this.post(panel, { type: "success", message: done });
            return;
        }

        switch (message.type) {
            case "collection": {
                this.collectionQuery = message;
                this.collectionRequest = message.requestId;
                try {
                    const themes = await this.library.list();
                    const result = collectionPage(themes, getAssignmentRows(themes), message);
                    await this.sendCollection(panel, message.requestId, result);
                } catch (error) {
                    await this.post(panel, { type: "collectionError", requestId: message.requestId, message: String(error) });
                }
                break;
            }
            case "compare": {
                try {
                    const target = message.target;
                    const palette = target.source === "bundled" ? getBundledPalette(target.id) : (await this.requireTheme(target.id)).palette;
                    const definition = variants.find(item => item.name === target.variant);
                    if (!definition) throw new Error("Unknown variant");
                    const preview = generateVariant(palette, definition);
                    const contrast = (["foreground", "accent", ...syntaxRoles] as const).map(role => {
                        const color = role === "foreground" || role === "accent" ? preview[role] : preview.syntax[role];
                        const ratio = contrastRatio(color, preview.background);
                        const required = role === "accent" ? 4.5 : requiredContrast(role);
                        return { role, ratio, required, passed: ratio >= required };
                    });
                    await this.post(panel, { type: "comparison", requestId: message.requestId, slot: message.slot, entry: { ...target, name: palette.name, preview, contrast } });
                } catch (error) {
                    await this.post(panel, { type: "comparisonError", requestId: message.requestId, slot: message.slot, message: String(error) });
                }
                break;
            }
            case "editDraft": {
                const opened = await vscode.commands.executeCommand<boolean>("chromatic.editStudioDraft", { options: message.options, variant: message.variant });
                await this.success(panel, opened ? "Advanced editor opened" : "Kept the previous editor draft");
                break;
            }
            case "moveAutomation": {
                const config = vscode.workspace.getConfiguration("chromatic");
                const values = config.inspect<unknown[]>(message.key)?.globalValue ?? [];
                if (!Array.isArray(values)) throw new Error("Invalid user settings");
                await config.update(message.key, moveAutomationEntry(values, message.index, message.identity, message.direction), vscode.ConfigurationTarget.Global);
                this.controller.schedule(true);
                await this.success(panel, "File rule order updated");
                break;
            }
            case "editAutomation": {
                const read = () => vscode.workspace.getConfiguration("chromatic").inspect<unknown[]>(message.key)?.globalValue ?? [];
                const values = read();
                if (!Array.isArray(values)) throw new Error("Invalid user settings");
                assertAutomationEntry(values, message.index, message.identity);
                const previous = values[message.index];
                let next: unknown;
                if (message.key === "fileRules") {
                    const rule = previous && typeof previous === "object" ? previous as Record<string, unknown> : {};
                    const kind = await vscode.window.showQuickPick(["filename", "glob", "extension"], { placeHolder: "Choose rule type" });
                    if (!kind) { await this.success(panel, "No changes"); break; }
                    const pattern = await vscode.window.showInputBox({ value: typeof rule.pattern === "string" ? rule.pattern : "", prompt: "Case-sensitive filename, glob or extension", validateInput: value => value.trim() && value.length <= 512 ? undefined : "Enter a pattern (1–512 characters)" });
                    if (!pattern?.trim()) { await this.success(panel, "No changes"); break; }
                    const theme = (await vscode.window.showQuickPick((await this.library.list()).map(theme => ({ label: theme.palette.name, description: theme.id, theme })), { placeHolder: "Choose a saved theme" }))?.theme;
                    if (!theme) { await this.success(panel, "No changes"); break; }
                    const variant = await vscode.window.showQuickPick(["Preferred variant", "Mist", "Dusk", "Deep"], { placeHolder: "Choose variant override" });
                    if (!variant) { await this.success(panel, "No changes"); break; }
                    next = { kind, pattern: pattern.trim(), themeId: theme.id, ...(isVariant(variant) ? { variant } : {}) };
                } else if (message.key === "ignoreLanguages") {
                    next = await vscode.window.showQuickPick((await vscode.languages.getLanguages()).filter(isLanguageId).sort(), { placeHolder: "Choose excluded language" });
                } else {
                    next = await vscode.window.showInputBox({ value: typeof previous === "string" ? previous : "", prompt: "Workspace-relative glob", validateInput: value => value.trim() && value.length <= 512 ? undefined : "Enter a pattern (1–512 characters)" });
                    if (typeof next === "string") next = next.trim();
                }
                if (next === undefined || next === "") { await this.success(panel, "No changes"); break; }
                const latest = read();
                if (!Array.isArray(latest)) throw new Error("Invalid user settings");
                await vscode.workspace.getConfiguration("chromatic").update(message.key, replaceAutomationEntry(latest, message.index, message.identity, next), vscode.ConfigurationTarget.Global);
                this.controller.schedule(true);
                await this.success(panel, "User setting updated");
                break;
            }
            case "removeAutomation": {
                const config = vscode.workspace.getConfiguration("chromatic");
                const values = config.inspect<unknown[]>(message.key)?.globalValue ?? [];
                if (!Array.isArray(values)) throw new Error("Invalid user settings");
                await config.update(message.key, removeAutomationEntry(values, message.index, message.identity), vscode.ConfigurationTarget.Global);
                this.controller.schedule(true);
                await this.success(panel, "User setting removed");
                break;
            }
            case "excludeLanguage": {
                const selected = await vscode.window.showQuickPick((await vscode.languages.getLanguages()).filter(isLanguageId).sort(), { placeHolder: "Exclude language from automatic switching" });
                if (selected) {
                    const config = vscode.workspace.getConfiguration("chromatic");
                    const values = config.inspect<string[]>("ignoreLanguages")?.globalValue ?? [];
                    if (!Array.isArray(values)) throw new Error("Invalid user settings");
                    await config.update("ignoreLanguages", [...new Set([...values, selected])], vscode.ConfigurationTarget.Global);
                    this.controller.schedule(true);
                }
                await this.success(panel, selected ? "Language excluded" : "No changes");
                break;
            }
            case "openSettings": {
                await vscode.commands.executeCommand("workbench.action.openSettings", "@ext:tah00r.chromatic-studio");
                await this.success(panel, "Settings opened");
                break;
            }
            case "ready":
                this.collectionRequest = 0;
                this.collectionQuery = { query: "", favorites: false, sort: "updated", descending: true, page: 0 };
                await this.sendLibrary(panel);
                this.sendNavigation(panel);
                break;
            case "list": {
                await this.sendLibrary(panel);
                break;
            }

            case "save": {
                const palette =
                    buildPalette(message.options);

                assertStudioVariants(palette);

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

            case "catalogApply": {
                const palette = getBundledPalette(message.id);
                const label = `CHROMATIC ${palette.name} ${message.variant}`;
                await applyBundledTheme(this.controller, this.applicator, label);
                await this.success(panel, `Applied ${label}; automatic switching paused`);
                break;
            }
            case "catalogCustomize": {
                const palette = getBundledPalette(message.id);
                const name = await vscode.window.showInputBox({
                    value: `${palette.name} Custom`,
                    validateInput: value => value.trim() && value.length <= 100 ? undefined : "Enter a name (1–100 characters)"
                });
                if (!name?.trim()) {
                    await this.success(panel, "Customization cancelled");
                    break;
                }
                const saved = await this.library.create({ palette: { ...palette, name: name.trim() }, preferredVariant: message.variant });
                await vscode.commands.executeCommand("chromatic.editSavedTheme", saved.id);
                await this.success(panel, `Created ${saved.palette.name}`);
                break;
            }
            case "customizeBundled":
            case "importTheme":
            case "assignLanguageGroup":
            case "togglePin":
            case "addFileRule":
            case "excludeFile":
            case "exportTheme": {
                await vscode.commands.executeCommand(`chromatic.${message.type}`, "id" in message ? message.id : undefined);
                await this.success(panel, "Theme library refreshed");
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
        clearTimeout(this.refreshTimer);
        this.panel?.dispose();
        this.panel = undefined;
    }
}
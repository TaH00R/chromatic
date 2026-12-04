import * as vscode from "vscode";
import { isPaletteOptions } from "./messages";
import { isVariant } from "../custom/schema";

import type {
    SavedTheme
} from "../custom/types";

import type {
    ThemeLibrary
} from "../custom/library";

import type {
    AdvancedPanel
} from "./advanced-panel";

interface SavedThemeItem
    extends vscode.QuickPickItem {
    theme: SavedTheme;
}

export function registerAdvancedCommands(
    context: vscode.ExtensionContext,
    library: ThemeLibrary,
    editor: AdvancedPanel
): void {
    function register(
        command: string,
        handler: (
            argument?: unknown
        ) => Promise<void>
    ): void {
        context.subscriptions.push(
            vscode.commands.registerCommand(
                command,
                async (argument?: unknown) => {
                    try {
                        await handler(argument);
                    } catch (error) {
                        vscode.window.showErrorMessage(
                            `CHROMATIC: ${
                                error instanceof Error
                                    ? error.message
                                    : String(error)
                            }`
                        );
                    }
                }
            )
        );
    }

    context.subscriptions.push(vscode.commands.registerCommand("chromatic.editStudioDraft", async (argument: unknown) => {
        if (!argument || typeof argument !== "object") throw new Error("Invalid draft");
        const draft = argument as Record<string, unknown>;
        if (!isPaletteOptions(draft.options) || !isVariant(draft.variant)) throw new Error("Invalid draft");
        return editor.openDraft(draft.options, draft.variant);
    }));

    register(
        "chromatic.openAdvancedEditor",
        async () => {
            await editor.open();
        }
    );

    register(
        "chromatic.createAdvancedTheme",
        async () => {
            await editor.open(
                undefined,
                true
            );
        }
    );

    register(
        "chromatic.editSavedTheme",
        async argument => {
            let theme:
                SavedTheme | undefined;

            if (
                typeof argument === "string"
            ) {
                theme =
                    await library.get(
                        argument
                    );

                if (!theme) {
                    throw new Error(
                        "Selected theme no longer exists"
                    );
                }
            } else {
                const themes =
                    await library.list();

                if (themes.length === 0) {
                    vscode.window.showInformationMessage(
                        "Create a custom theme first"
                    );

                    return;
                }

                const items: SavedThemeItem[] =
                    themes.map(theme => ({
                        label:
                            theme.palette.name,
                        description:
                            theme.preferredVariant,
                        detail:
                            `Revision ${theme.revision}`,
                        theme
                    }));

                const selected =
                    await vscode.window.showQuickPick(
                        items,
                        {
                            placeHolder:
                                "Select a theme to edit",
                            matchOnDescription: true,
                            matchOnDetail: true
                        }
                    );

                theme = selected?.theme;
            }

            if (theme) {
                await editor.open(
                    theme,
                    true
                );
            }
        }
    );
}
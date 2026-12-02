
import * as vscode from "vscode";

import { ThemeController } from "./runtime/controller";
import { ChromaticStatusBar } from "./runtime/statusbar";

import {
    registerCommands
} from "./runtime/commands";

import {
    rememberManualVariant
} from "./runtime/preferences";

import {
    registerCustomCommands
} from "./runtime/custom-commands";

import {
    ThemeApplicator
} from "./runtime/applicator";

import {
    VSCodeSettingsBackend
} from "./runtime/vscode-settings";

import {
    ThemeLibrary
} from "./custom/library";

import {
    MementoStorage
} from "./custom/storage";

export function activate(
    context: vscode.ExtensionContext
): void {
    const startedAt = performance.now();

    const requireWindowFocus =
        context.extensionMode !==
        vscode.ExtensionMode.Test;

    const controller =
        new ThemeController(
            requireWindowFocus
        );

    const statusBar =
        new ChromaticStatusBar();

    const library =
        new ThemeLibrary(
            new MementoStorage(
                context.globalState
            )
        );

    const applicator =
        new ThemeApplicator(
            new VSCodeSettingsBackend()
        );

    context.subscriptions.push(
        controller,
        statusBar
    );

    registerCommands(
        context,
        controller
    );

    registerCustomCommands(
        context,
        library,
        applicator,
        controller
    );

    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor(() => {
            controller.schedule();
            statusBar.update();
        }),

        vscode.workspace.onDidOpenTextDocument(document => {
            if (
                vscode.window.activeTextEditor?.document ===
                document
            ) {
                controller.schedule();
                statusBar.update();
            }
        }),

        vscode.window.onDidChangeWindowState(state => {
            if (state.focused) {
                controller.schedule(true);
                statusBar.update();
            }
        }),

        vscode.workspace.onDidChangeConfiguration(
            async event => {
                if (
                    event.affectsConfiguration(
                        "chromatic"
                    )
                ) {
                    controller.schedule(true);
                    statusBar.update();
                }

                if (
                    event.affectsConfiguration(
                        "workbench.colorTheme"
                    )
                ) {
                    statusBar.update();

                    if (
                        !controller.isApplyingTheme &&
                        !applicator.isApplying
                    ) {
                        try {
                            await rememberManualVariant(
                                requireWindowFocus
                            );
                        } catch (error) {
                            console.error(
                                "CHROMATIC preference error:",
                                error
                            );
                        }
                    }
                }
            }
        )
    );

    statusBar.update();
    controller.schedule(true);

    console.log(
        `CHROMATIC activated in ${
            (performance.now() - startedAt).toFixed(2)
        }ms`
    );
}

export function deactivate(): void {}

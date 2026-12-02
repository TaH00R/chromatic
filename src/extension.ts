import * as vscode from "vscode";

import {
    ThemeController
} from "./runtime/controller";

import {
    ChromaticStatusBar
} from "./runtime/statusbar";

import {
    registerCommands
} from "./runtime/commands";

import {
    rememberManualVariant
} from "./runtime/preferences";

import {
    registerCustomCommands,
    resumeAutomaticMode
} from "./runtime/custom-commands";

import {
    registerAssignmentCommands
} from "./runtime/assignment-commands";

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

import {
    StudioPanel
} from "./studio/panel";

import {
    AdvancedPanel
} from "./studio/advanced-panel";

import {
    registerAdvancedCommands
} from "./studio/advanced-commands";

export function activate(
    context: vscode.ExtensionContext
): void {
    const startedAt =
        performance.now();

    const requireWindowFocus =
        context.extensionMode !==
        vscode.ExtensionMode.Test;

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

    const controller =
        new ThemeController(
            requireWindowFocus,
            library,
            applicator
        );

    const statusBar =
        new ChromaticStatusBar(
            applicator
        );

    const studio =
        new StudioPanel(
            context,
            library,
            applicator,
            controller
        );

    const advanced =
        new AdvancedPanel(
            context,
            library,
            applicator,
            controller,
            () => studio.refresh()
        );

    context.subscriptions.push(
        controller,
        statusBar,
        studio,
        advanced,

        applicator.onDidChange(() => {
            statusBar.update();
        })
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

    registerAssignmentCommands(
        context,
        library,
        controller
    );

    registerAdvancedCommands(
        context,
        library,
        advanced
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(
            "chromatic.openStudio",
            () => studio.open()
        ),

        vscode.window.onDidChangeActiveTextEditor(
            () => {
                controller.schedule();

                statusBar.update();
            }
        ),

        vscode.workspace.onDidOpenTextDocument(
            document => {
                if (
                    vscode.window.activeTextEditor
                        ?.document === document
                ) {
                    controller.schedule();

                    statusBar.update();
                }
            }
        ),

        vscode.window.onDidChangeWindowState(
            state => {
                if (state.focused) {
                    controller.schedule();

                    statusBar.update();

                    studio.refresh();
                }
            }
        ),

        vscode.workspace.onDidChangeConfiguration(
            async event => {
                if (
                    event.affectsConfiguration(
                        "chromatic.enabled"
                    )
                ) {
                    const enabled =
                        vscode.workspace
                            .getConfiguration(
                                "chromatic"
                            )
                            .get<boolean>(
                                "enabled",
                                false
                            );

                    if (enabled) {
                        try {
                            await resumeAutomaticMode(
                                controller,
                                applicator
                            );
                        } catch (error) {
                            vscode.window.showErrorMessage(
                                `CHROMATIC: Unable to resume automatic switching: ${String(error)}`
                            );
                        }
                    }
                }

                if (
                    event.affectsConfiguration(
                        "chromatic"
                    )
                ) {
                    controller.schedule(true);

                    statusBar.update();

                    studio.refresh();
                }

                if (
                    event.affectsConfiguration(
                        "workbench.colorTheme"
                    )
                ) {
                    statusBar.update();

                    if (
                        !controller.isSuspended &&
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
            (
                performance.now() -
                startedAt
            ).toFixed(2)
        }ms`
    );
}

export function deactivate(): void {}
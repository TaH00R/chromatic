import * as vscode from "vscode";

import { ThemeController } from "./runtime/controller";
import { ChromaticStatusBar } from "./runtime/statusbar";
import { registerCommands } from "./runtime/commands";
import { rememberManualVariant } from "./runtime/preferences";

export function activate(
    context: vscode.ExtensionContext
): void {
    const startedAt = performance.now();
    const controller = new ThemeController();
    const statusBar = new ChromaticStatusBar();

    context.subscriptions.push(
        controller,
        statusBar
    );

    registerCommands(context, controller);

    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor(() => {
            controller.schedule();
            statusBar.update();
        }),

        vscode.window.onDidChangeWindowState(state => {
    if (state.focused) {
        controller.schedule(true);
        statusBar.update();
    }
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

        vscode.workspace.onDidChangeConfiguration(async event => {
    if (event.affectsConfiguration("chromatic")) {
        controller.schedule(true);
        statusBar.update();
    }

    if (event.affectsConfiguration("workbench.colorTheme")) {
        statusBar.update();

        if (!controller.isApplyingTheme) {
            try {
                await rememberManualVariant();
            } catch (error) {
                console.error("CHROMATIC:", error);
            }
        }
    }
})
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
import * as vscode from "vscode";

import { getConfiguration } from "./config";
import { resolveTheme } from "./resolver";

export class ChromaticStatusBar implements vscode.Disposable {
    private readonly item: vscode.StatusBarItem;

    constructor() {
        this.item = vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Right,
            100
        );
    }

    public update(): void {
        const config = getConfiguration();

        if (!config.showStatusBar) {
            this.item.hide();
            return;
        }

        if (!config.enabled) {
            this.item.text = "$(palette) CHROMATIC: Off";
            this.item.tooltip = "Enable automatic switching";
            this.item.command = "chromatic.toggle";

            this.item.show();
            return;
        }

        const language =
            vscode.window.activeTextEditor?.document.languageId;

        const resolved = language
            ? resolveTheme(language, config)
            : undefined;

        if (!resolved) {
            this.item.text = "$(palette) CHROMATIC: Paused";
            this.item.tooltip =
                "Automatic switching is inactive for this file";
            this.item.command = "chromatic.manageLanguages";

            this.item.show();
            return;
        }

        const theme = vscode.workspace
            .getConfiguration("workbench")
            .get<string>("colorTheme", "");

        const name = theme.startsWith("CHROMATIC ")
            ? theme.slice("CHROMATIC ".length)
            : "CHROMATIC";

        this.item.text = `$(palette) ${name}`;
        this.item.tooltip =
            `Language: ${language}\nClick to change variant`;

        this.item.command = "chromatic.selectVariant";

        this.item.show();
    }

    public dispose(): void {
        this.item.dispose();
    }
}
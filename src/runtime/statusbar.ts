import * as vscode from "vscode";

import { getConfiguration } from "./config";
import { resolveTheme } from "./resolver";
import { getAssignment } from "./assignments";

import {
    readCustomAssignments
} from "./assignment-config";

import {
    CUSTOM_THEME_LABEL
} from "../core/theme-compiler";

import type {
    ThemeApplicator
} from "./applicator";

export class ChromaticStatusBar
    implements vscode.Disposable {

    private readonly item =
        vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Right,
            100
        );

    public constructor(
        private readonly applicator?: ThemeApplicator,
        private readonly reason: () => string | undefined = () => undefined
    ) {}

    /** Appends why the current theme was selected and links to the controls. */
    private explain(text: string): vscode.MarkdownString {
        const tooltip = new vscode.MarkdownString(undefined, true);
        tooltip.appendText(text);
        const reason = this.reason();
        if (reason) tooltip.appendMarkdown("\n\n").appendText(reason);
        tooltip.isTrusted = { enabledCommands: ["chromatic.explainTheme", "chromatic.openStudio"] };
        return tooltip.appendMarkdown("\n\n[Why this theme?](command:chromatic.explainTheme) · [Open Studio](command:chromatic.openStudio)");
    }

    public update(): void {
        const config = getConfiguration();

        if (!config.showStatusBar) {
            this.item.hide();
            return;
        }

        if (this.applicator?.recoveryError) {
            this.item.text = "$(warning) CHROMATIC: Recovery";
            this.item.command = "chromatic.recoverSettings";
            this.item.tooltip = this.applicator.recoveryError.message;
            this.item.show();
            return;
        }

        const current =
            vscode.workspace
                .getConfiguration("workbench")
                .get<string>("colorTheme");

        const active =
            this.applicator?.activeTheme;

        const language =
            vscode.window.activeTextEditor
                ?.document.languageId;

        if (
            current === CUSTOM_THEME_LABEL &&
            active
        ) {
            this.item.text =
                `$(palette) ${active.name} ${active.variant}`;

            this.item.command =
                "chromatic.selectCustomVariant";

            this.item.tooltip =
                config.enabled
                    ? this.explain("CHROMATIC · Automatic custom theme. Click to change language variant.")
                    : "CHROMATIC · Pinned custom theme. Click to change variant.";

            this.item.show();
            return;
        }

        if (!config.enabled) {
            this.item.text =
                "$(palette) CHROMATIC: Off";

            this.item.command =
                "chromatic.toggle";

            this.item.tooltip =
                "Enable automatic theme switching";

            this.item.show();
            return;
        }

        const assignment = language
            ? getAssignment(
                readCustomAssignments(),
                language
            )
            : undefined;

        const resolved = language
            ? resolveTheme(language, config)
            : undefined;

        if (
            !resolved &&
            !(
                assignment &&
                language &&
                config.enabledLanguages.includes(language) &&
                !config.ignoreLanguages.includes(language)
            )
        ) {
            this.item.text =
                "$(palette) CHROMATIC: Paused";

            this.item.command =
                "chromatic.manageLanguages";

            this.item.tooltip =
                "Current language is excluded or unsupported";

            this.item.show();
            return;
        }

        const name =
            current?.replace(/^CHROMATIC\s+/, "") ??
            "CHROMATIC";

        this.item.text =
            `$(palette) ${name}`;

        this.item.command = assignment
            ? "chromatic.manageAssignments"
            : "chromatic.selectVariant";

        this.item.tooltip =
            this.explain("CHROMATIC · Automatic theme switching");

        this.item.show();
    }

    public dispose(): void {
        this.item.dispose();
    }
}
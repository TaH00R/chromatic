
import * as vscode from "vscode";

import { getConfiguration } from "./config";

import {
    isLanguageEnabled,
    resolveFamily
} from "./resolver";

import type { Variant } from "../types";

export async function rememberManualVariant(
    requireWindowFocus = true
): Promise<void> {
    const config = getConfiguration();

    if (
        !config.enabled ||
        (
            requireWindowFocus &&
            !vscode.window.state.focused
        )
    ) {
        return;
    }

    const editor = vscode.window.activeTextEditor;

    if (!editor) {
        return;
    }

    const language = editor.document.languageId;

    if (!isLanguageEnabled(language, config)) {
        return;
    }

    const family = resolveFamily(language, config);

    if (!family) {
        return;
    }

    const currentTheme = vscode.workspace
        .getConfiguration("workbench")
        .get<string>("colorTheme");

    if (!currentTheme) {
        return;
    }

    const match = currentTheme.match(
        /^CHROMATIC (.+) (Mist|Dusk|Deep)$/
    );

    if (!match || match[1] !== family) {
        return;
    }

    const variant = match[2] as Variant;

    const settings =
        vscode.workspace.getConfiguration("chromatic");

    const preferences =
        settings.inspect<Record<string, Variant>>(
            "languageVariants"
        )?.globalValue ?? {};

    if (preferences[language] === variant) {
        return;
    }

    await settings.update(
        "languageVariants",
        {
            ...preferences,
            [language]: variant
        },
        vscode.ConfigurationTarget.Global
    );
}

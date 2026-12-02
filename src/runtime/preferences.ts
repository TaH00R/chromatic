import * as vscode from "vscode";

import type { Variant } from "../types";

import { getConfiguration } from "./config";
import { resolveFamily, isLanguageEnabled } from "./resolver";

export async function rememberManualVariant(): Promise<void> {
    const config = getConfiguration();

    if (
    !config.enabled ||
    !vscode.window.state.focused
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

    const theme = vscode.workspace
        .getConfiguration("workbench")
        .get<string>("colorTheme", "");

    const match = /^CHROMATIC (.+) (Mist|Dusk|Deep)$/.exec(theme);

    if (!match) {
        return;
    }

    const selectedFamily = match[1];
    const selectedVariant = match[2] as Variant;

    if (selectedFamily !== family) {
        return;
    }

    const settings =
        vscode.workspace.getConfiguration("chromatic");

    const preferences =
        settings.inspect<Record<string, Variant>>(
            "languageVariants"
        )?.globalValue ?? {};

    if (preferences[language] === selectedVariant) {
        return;
    }

    await settings.update(
        "languageVariants",
        {
            ...preferences,
            [language]: selectedVariant
        },
        vscode.ConfigurationTarget.Global
    );
}
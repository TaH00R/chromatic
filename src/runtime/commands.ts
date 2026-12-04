import * as vscode from "vscode";

import type { Variant } from "../types";
import type { ThemeController } from "./controller";

import { palettes } from "../palettes";

import { getConfiguration } from "./config";
import { resolveFamily, resolveVariant } from "./resolver";

const variantOptions: Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

const languageLabels: Record<string, string> = {
    go: "Go",
    rust: "Rust",
    c: "C",
    cpp: "C++",
    javascript: "JavaScript",
    javascriptreact: "JavaScript React",
    typescript: "TypeScript",
    typescriptreact: "TypeScript React",
    dart: "Dart / Flutter",
    java: "Java",
    python: "Python",
    html: "HTML",
    css: "CSS"
};

async function chooseVariant(
    title: string,
    current: Variant
): Promise<Variant | undefined> {
    const selected = await vscode.window.showQuickPick(
        variantOptions.map(variant => ({
            label: variant,
            description:
                variant === current
                    ? "Current preference"
                    : "",
            detail: {
                Mist: "Soft and lighter",
                Dusk: "Balanced everyday theme",
                Deep: "Richer and darker"
            }[variant],
            variant
        })),
        {
            title,
            placeHolder: "Choose a theme variant"
        }
    );

    return selected?.variant;
}

export function registerCommands(
    context: vscode.ExtensionContext,
    controller: ThemeController
): void {
    const toggle = vscode.commands.registerCommand(
        "chromatic.toggle",
        async () => {
            const config = getConfiguration();
            const enabled = !config.enabled;

            await vscode.workspace
                .getConfiguration("chromatic")
                .update(
                    "enabled",
                    enabled,
                    vscode.ConfigurationTarget.Global
                );

            await controller.apply();

            void vscode.window.showInformationMessage(
                `CHROMATIC automatic switching ${
                    enabled ? "enabled" : "disabled"
                }.`
            );
        }
    );

    const manageLanguages = vscode.commands.registerCommand(
        "chromatic.manageLanguages",
        async () => {
            const config = getConfiguration();

            const choices = [...new Set([...palettes.flatMap(p => p.languages), ...await vscode.languages.getLanguages()])].map(language => ({
                    label: languageLabels[language] ?? language,
                    description: palettes.find(p => p.languages.includes(language))?.name ?? "Installed language",
                    detail: language,
                    picked: config.enabledLanguages.includes(language),
                    language
                }));

            const selected = await vscode.window.showQuickPick(
                choices,
                {
                    title: "CHROMATIC: Manage Languages",
                    placeHolder:
                        "Select languages that trigger theme switching",
                    canPickMany: true,
                    ignoreFocusOut: true
                }
            );

            if (selected === undefined) {
                return;
            }

            const languages = selected.map(
                item => item.language
            );

            await vscode.workspace
                .getConfiguration("chromatic")
                .update(
                    "enabledLanguages",
                    languages,
                    vscode.ConfigurationTarget.Global
                );

            await controller.apply();

            void vscode.window.showInformationMessage(
                `CHROMATIC: ${languages.length} language modes enabled.`
            );
        }
    );

    const setDefaultVariant = vscode.commands.registerCommand(
        "chromatic.setDefaultVariant",
        async () => {
            const config = getConfiguration();

            const selected = await chooseVariant(
                "CHROMATIC: Default Variant",
                config.defaultVariant
            );

            if (!selected) {
                return;
            }

            await vscode.workspace
                .getConfiguration("chromatic")
                .update(
                    "defaultVariant",
                    selected,
                    vscode.ConfigurationTarget.Global
                );

            await controller.apply();
        }
    );

    const selectVariant = vscode.commands.registerCommand(
        "chromatic.selectVariant",
        async () => {
            const editor = vscode.window.activeTextEditor;

            if (!editor) {
                return;
            }

            const language = editor.document.languageId;
            const config = getConfiguration();

            const family = resolveFamily(language, config);

            if (!family) {
                void vscode.window.showInformationMessage(
                    `CHROMATIC has no theme for ${language}.`
                );

                return;
            }

            const selected = await chooseVariant(
                `CHROMATIC ${family}`,
                resolveVariant(language, config)
            );

            if (!selected) {
                return;
            }

            const settings =
                vscode.workspace.getConfiguration("chromatic");

            const preferences =
                settings.inspect<Record<string, Variant>>(
                    "languageVariants"
                )?.globalValue ?? {};

            await settings.update(
                "languageVariants",
                {
                    ...preferences,
                    [language]: selected
                },
                vscode.ConfigurationTarget.Global
            );

            await controller.apply();
        }
    );

    const resetVariant = vscode.commands.registerCommand(
        "chromatic.resetVariant",
        async () => {
            const editor = vscode.window.activeTextEditor;

            if (!editor) {
                return;
            }

            const language = editor.document.languageId;

            const settings =
                vscode.workspace.getConfiguration("chromatic");

            const preferences = {
                ...settings.inspect<Record<string, Variant>>(
                    "languageVariants"
                )?.globalValue
            };

            delete preferences[language];

            await settings.update(
                "languageVariants",
                preferences,
                vscode.ConfigurationTarget.Global
            );

            await controller.apply();
        }
    );

    context.subscriptions.push(
        toggle,
        manageLanguages,
        setDefaultVariant,
        selectVariant,
        resetVariant
    );
}
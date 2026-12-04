import * as vscode from "vscode";

import type {
    ThemeLibrary
} from "../custom/library";

import type {
    SavedTheme
} from "../custom/types";

import type {
    ThemeController
} from "./controller";

import type {
    CustomAssignment,
    LanguageAssignmentRow
} from "./assignment-types";

import type { Variant } from "../types";

import {
    supportedLanguages,
    getConfiguration
} from "./config";

import {
    readCustomAssignments,
    setCustomAssignment,
    removeCustomAssignment
} from "./assignment-config";

import {
    getAssignment
} from "./assignments";

import { resolveTheme } from "./resolver";

interface LanguageItem extends vscode.QuickPickItem {
    language: string;
}

interface ThemeItem extends vscode.QuickPickItem {
    theme?: SavedTheme;
}

interface VariantItem extends vscode.QuickPickItem {
    variant?: Variant;
}

export const languageNames:
    Record<string, string> = {
        go: "Go",
        rust: "Rust",
        c: "C",
        cpp: "C++",
        javascript: "JavaScript",
        javascriptreact: "JavaScript JSX",
        typescript: "TypeScript",
        typescriptreact: "TypeScript TSX",
        dart: "Dart / Flutter",
        java: "Java",
        python: "Python",
        html: "HTML",
        css: "CSS"
    };

export function getAssignmentRows(
    themes: SavedTheme[]
): LanguageAssignmentRow[] {
    const config = getConfiguration();

    const assignments =
        readCustomAssignments();

    const index = new Map(
        themes.map(theme => [
            theme.id,
            theme
        ])
    );

    return [...new Set([...supportedLanguages, ...config.enabledLanguages, ...Object.keys(assignments)])].map(language => {
        const assignment =
            getAssignment(
                assignments,
                language
            );

        const theme = assignment
            ? index.get(assignment.themeId)
            : undefined;

        const native = resolveTheme(
            language,
            {
                ...config,
                enabledLanguages: [
                    ...config.enabledLanguages,
                    language
                ],
                ignoreLanguages:
                    config.ignoreLanguages.filter(
                        entry => entry !== language
                    )
            }
        );

        const enabled =
            config.enabledLanguages.includes(language) &&
            !config.ignoreLanguages.includes(language);

        return {
            language,
            name:
                languageNames[language] ??
                language,
            themeId: assignment?.themeId,
            themeName:
                theme?.palette.name ??
                native?.family ??
                "Built-in mapping",
            variant:
                theme
                    ? assignment?.variant ??
                      theme.preferredVariant
                    : native?.variant,
            kind:
                theme
                    ? "custom"
                    : assignment
                        ? "missing"
                        : "native",
            enabled
        };
    });
}

async function chooseLanguage(
    themes: SavedTheme[]
): Promise<string | undefined> {
    const active =
        vscode.window.activeTextEditor
            ?.document.languageId;

    const registered = await vscode.languages.getLanguages();
    const rows = getAssignmentRows(themes);
    const known = new Set(rows.map(row => row.language));
    const items: LanguageItem[] =
        rows.map(row => ({
            label: row.name,
            language: row.language,
            description:
                row.kind === "missing"
                    ? "Missing custom theme"
                    : `${row.themeName} ${row.variant ?? ""}`,
            detail:
                row.enabled
                    ? "Language enabled"
                    : "Language excluded from automatic switching"
        }));

    items.push(...registered.filter(language => !known.has(language)).map(language => ({ label: language, language, description: "Installed language" })));

    items.sort((a, b) =>
        Number(b.language === active) -
        Number(a.language === active)
    );

    const selection =
        await vscode.window.showQuickPick(
            items,
            {
                placeHolder:
                    "Select a programming language",
                matchOnDescription: true,
                matchOnDetail: true
            }
        );

    return selection?.language;
}

async function chooseTheme(
    themes: SavedTheme[],
    allowNative: boolean,
    current?: CustomAssignment
): Promise<ThemeItem | undefined> {
    const items: ThemeItem[] = [];

    if (allowNative) {
        items.push({
            label: "Use built-in theme",
            description:
                current ? "" : "Current"
        });
    }

    for (const theme of themes) {
        items.push({
            label:
                theme.favorite
                    ? `$(star-full) ${theme.palette.name}`
                    : theme.palette.name,
            description:
                current?.themeId === theme.id
                    ? "Current"
                    : theme.preferredVariant,
            detail:
                theme.generation
                    ? `Seed: ${theme.generation.seed}`
                    : "Custom palette",
            theme
        });
    }

    return vscode.window.showQuickPick(
        items,
        {
            placeHolder: "Select a theme",
            matchOnDescription: true,
            matchOnDetail: true
        }
    );
}

async function chooseVariant(
    theme: SavedTheme,
    current?: Variant
): Promise<VariantItem | undefined> {
    const variants: Variant[] = [
        "Mist",
        "Dusk",
        "Deep"
    ];

    const items: VariantItem[] = [
        {
            label: "Use theme preference",
            description:
                theme.preferredVariant
        },
        ...variants.map(variant => ({
            label: variant,
            description:
                variant === current
                    ? "Current"
                    : "",
            variant
        }))
    ];

    return vscode.window.showQuickPick(
        items,
        {
            placeHolder:
                "Select a variant for this language"
        }
    );
}

async function saveAssignment(
    language: string,
    theme: SavedTheme,
    library: ThemeLibrary,
    controller: ThemeController,
    current?: CustomAssignment
): Promise<boolean> {
    const selected =
        await chooseVariant(
            theme,
            current?.variant
        );

    if (!selected) {
        return false;
    }

    if (!await library.has(theme.id)) {
        throw new Error(
            "Selected theme no longer exists"
        );
    }

    const assignment: CustomAssignment = {
        themeId: theme.id
    };

    if (selected.variant !== undefined) {
        assignment.variant =
            selected.variant;
    }

    await setCustomAssignment(
        language,
        assignment
    );

    controller.schedule(true);

    const config = getConfiguration();

    const active =
        config.enabled &&
        !controller.isSuspended &&
        config.enabledLanguages.includes(language) &&
        !config.ignoreLanguages.includes(language);

    const name =
        languageNames[language] ??
        language;

    const message =
        `${name} assigned to ${theme.palette.name} ${
            assignment.variant ??
            theme.preferredVariant
        }`;

    vscode.window.showInformationMessage(
        active
            ? message
            : `${message}. Enable automatic switching to use this assignment.`
    );

    return true;
}

export function registerAssignmentCommands(
    context: vscode.ExtensionContext,
    library: ThemeLibrary,
    controller: ThemeController
): void {
    context.subscriptions.push(
        vscode.commands.registerCommand(
            "chromatic.assignCustomTheme",
            async (
                requestedId?: unknown
            ): Promise<boolean> => {
                try {
                    const themes =
                        await library.list();

                    if (themes.length === 0) {
                        vscode.window.showInformationMessage(
                            "Create a custom theme in Studio first"
                        );

                        return false;
                    }

                    let theme:
                        SavedTheme | undefined;

                    if (
                        typeof requestedId === "string"
                    ) {
                        theme =
                            await library.get(
                                requestedId
                            );

                        if (!theme) {
                            throw new Error(
                                "Selected theme no longer exists"
                            );
                        }
                    } else {
                        const selected =
                            await chooseTheme(
                                themes,
                                false
                            );

                        theme = selected?.theme;
                    }

                    if (!theme) {
                        return false;
                    }

                    const language =
                        await chooseLanguage(themes);

                    if (!language) {
                        return false;
                    }

                    const assignment =
                        getAssignment(
                            readCustomAssignments(),
                            language
                        );

                    return await saveAssignment(
                        language,
                        theme,
                        library,
                        controller,
                        assignment?.themeId === theme.id
                            ? assignment
                            : undefined
                    );
                } catch (error) {
                    vscode.window.showErrorMessage(
                        `CHROMATIC: ${String(error)}`
                    );

                    return false;
                }
            }
        ),

        vscode.commands.registerCommand(
            "chromatic.manageAssignments",
            async (
                requestedLanguage?: unknown
            ): Promise<boolean> => {
                try {
                    const themes =
                        await library.list();

                    const language =
                        typeof requestedLanguage === "string" &&
                        (supportedLanguages.includes(requestedLanguage) || (await vscode.languages.getLanguages()).includes(requestedLanguage))
                            ? requestedLanguage
                            : await chooseLanguage(themes);

                    if (!language) {
                        return false;
                    }

                    const assignment =
                        getAssignment(
                            readCustomAssignments(),
                            language
                        );

                    const selected =
                        await chooseTheme(
                            themes,
                            true,
                            assignment
                        );

                    if (!selected) {
                        return false;
                    }

                    if (!selected.theme) {
                        await removeCustomAssignment(
                            language
                        );

                        controller.schedule(true);

                        vscode.window.showInformationMessage(
                            `${languageNames[language] ?? language} now uses its built-in theme`
                        );

                        return true;
                    }

                    return await saveAssignment(
                        language,
                        selected.theme,
                        library,
                        controller,
                        assignment?.themeId ===
                            selected.theme.id
                            ? assignment
                            : undefined
                    );
                } catch (error) {
                    vscode.window.showErrorMessage(
                        `CHROMATIC: ${String(error)}`
                    );

                    return false;
                }
            }
        )
    );
}

import * as vscode from "vscode";

import type {
    HexColor,
    Variant
} from "../types";

import type {
    Harmony,
    SavedTheme
} from "../custom/types";

import type {
    ThemeLibrary
} from "../custom/library";

import type {
    ThemeApplicator
} from "./applicator";

import type {
    ThemeController
} from "./controller";

import {
    isHexColor
} from "../custom/validator";

const harmonies: Harmony[] = [
    "analogous",
    "monochromatic",
    "complementary",
    "split-complementary",
    "triadic",
    "tetradic"
];

const variants: Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

interface ThemeItem extends vscode.QuickPickItem {
    theme: SavedTheme;
}

async function chooseTheme(
    library: ThemeLibrary
): Promise<SavedTheme | undefined> {
    const themes = await library.list();

    if (themes.length === 0) {
        vscode.window.showInformationMessage(
            "CHROMATIC: No custom themes saved yet"
        );

        return undefined;
    }

    const items: ThemeItem[] =
        themes.map(theme => ({
            label: theme.palette.name,
            description: theme.preferredVariant,
            detail:
                theme.palette.languages.join(", ") ||
                "Unassigned",
            theme
        }));

    const selection =
        await vscode.window.showQuickPick(
            items,
            {
                placeHolder:
                    "Select a CHROMATIC custom theme",
                matchOnDescription: true,
                matchOnDetail: true
            }
        );

    return selection?.theme;
}

async function chooseVariant(
    current: Variant
): Promise<Variant | undefined> {
    const items = variants.map(variant => ({
        label: variant,
        description:
            variant === current
                ? "Current"
                : "",
        variant
    }));

    const selected =
        await vscode.window.showQuickPick(
            items,
            {
                placeHolder:
                    "Select a theme variant"
            }
        );

    return selected?.variant;
}

async function readPercentage(
    title: string,
    defaultValue: number
): Promise<number | undefined> {
    const value =
        await vscode.window.showInputBox({
            title,
            value: String(defaultValue),
            prompt: "Enter a value between 0 and 100",
            validateInput: input => {
                const number = Number(input);

                return (
                    input.trim() &&
                    Number.isFinite(number) &&
                    number >= 0 &&
                    number <= 100
                )
                    ? undefined
                    : "Enter a number from 0 to 100";
            }
        });

    if (value === undefined) {
        return undefined;
    }

    return Number(value) / 100;
}

async function pauseAutomaticSwitching(
    controller: ThemeController
): Promise<void> {
    const config =
        vscode.workspace.getConfiguration(
            "chromatic"
        );

    if (config.get<boolean>("enabled")) {
        await config.update(
            "enabled",
            false,
            vscode.ConfigurationTarget.Global
        );
    }

    await controller.apply();

    if (
        vscode.workspace
            .getConfiguration("chromatic")
            .get<boolean>("enabled")
    ) {
        throw new Error(
            "Unable to pause automatic switching"
        );
    }
}

export function registerCustomCommands(
    context: vscode.ExtensionContext,
    library: ThemeLibrary,
    applicator: ThemeApplicator,
    controller: ThemeController
): void {
    function register(
        command: string,
        handler: () => Promise<void>
    ): void {
        context.subscriptions.push(
            vscode.commands.registerCommand(
                command,
                async () => {
                    try {
                        await handler();
                    } catch (error) {
                        vscode.window.showErrorMessage(
                            `CHROMATIC: ${String(error)}`
                        );
                    }
                }
            )
        );
    }

    register(
        "chromatic.generateCustomTheme",
        async () => {
            const name =
                await vscode.window.showInputBox({
                    title: "Create a custom theme",
                    prompt: "Theme name",
                    validateInput: value =>
                        value.trim()
                            ? undefined
                            : "Enter a theme name"
                });

            if (!name) {
                return;
            }

            const seed =
                await vscode.window.showInputBox({
                    title: "Choose a seed colour",
                    value: "#A78BFA",
                    validateInput: value =>
                        isHexColor(value)
                            ? undefined
                            : "Enter a six-digit hex colour"
                });

            if (!seed) {
                return;
            }

            const harmonyItems = harmonies.map(harmony => ({
    label: harmony,
    harmony
}));

const selectedHarmony =
    await vscode.window.showQuickPick(
        harmonyItems,
        {
            placeHolder: "Select colour harmony"
        }
    );

if (!selectedHarmony) {
    return;
}

const harmony = selectedHarmony.harmony;

            const darkness =
                await readPercentage(
                    "Background darkness",
                    50
                );

            if (darkness === undefined) {
                return;
            }

            const saturation =
                await readPercentage(
                    "Colour intensity",
                    50
                );

            if (saturation === undefined) {
                return;
            }

            const theme = await library.generate({
                name,
                seed: seed as HexColor,
                harmony,
                darkness,
                saturation
            });

            const action =
                await vscode.window.showInformationMessage(
                    `Saved ${theme.palette.name}`,
                    "Apply Theme"
                );

            if (action === "Apply Theme") {
                await pauseAutomaticSwitching(
                    controller
                );

                await applicator.apply(theme);
            }
        }
    );

    register(
        "chromatic.applyCustomTheme",
        async () => {
            const theme =
                await chooseTheme(library);

            if (!theme) {
                return;
            }

            await pauseAutomaticSwitching(
                controller
            );

            const result =
                await applicator.apply(theme);

            vscode.window.showInformationMessage(
                `Applied ${result.theme.name} ${result.theme.variant} in ${result.duration.toFixed(1)}ms`
            );
        }
    );

    register(
        "chromatic.selectCustomVariant",
        async () => {
            const active = applicator.activeTheme;

            if (!active) {
                vscode.window.showInformationMessage(
                    "No active custom theme"
                );

                return;
            }

            const theme =
                await library.get(active.id);

            if (!theme) {
                throw new Error(
                    "The active theme no longer exists"
                );
            }

            const variant =
                await chooseVariant(
                    active.variant
                );

            if (!variant) {
                return;
            }

            await pauseAutomaticSwitching(
                controller
            );

            const updated =
                await library.update(
                    theme.id,
                    {
                        preferredVariant: variant,
                        expectedRevision:
                            theme.revision
                    }
                );

            await applicator.apply(
                updated,
                variant
            );
        }
    );

    register(
        "chromatic.restorePreviousTheme",
        async () => {
            const restored =
                await applicator.restore();

            vscode.window.showInformationMessage(
                restored
                    ? "Previous theme restored"
                    : "No active restoration session"
            );
        }
    );

    register(
        "chromatic.manageCustomThemes",
        async () => {
            const theme =
                await chooseTheme(library);

            if (!theme) {
                return;
            }

            const action =
                await vscode.window.showQuickPick([
                    "Rename",
                    "Duplicate",
                    theme.favorite
                        ? "Remove Favorite"
                        : "Add Favorite",
                    "Delete"
                ]);

            switch (action) {
                case "Rename": {
                    const name =
                        await vscode.window.showInputBox({
                            value: theme.palette.name,
                            validateInput: value =>
                                value.trim()
                                    ? undefined
                                    : "Enter a theme name"
                        });

                    if (name) {
                        await library.rename(
                            theme.id,
                            name
                        );
                    }

                    break;
                }

                case "Duplicate": {
                    await library.duplicate(
                        theme.id
                    );

                    break;
                }

                case "Add Favorite":
                case "Remove Favorite": {
                    await library.setFavorite(
                        theme.id,
                        !theme.favorite
                    );

                    break;
                }

                case "Delete": {
                    const confirmation =
                        await vscode.window.showWarningMessage(
                            `Delete ${theme.palette.name}?`,
                            { modal: true },
                            "Delete"
                        );

                    if (
                        confirmation !== "Delete"
                    ) {
                        return;
                    }

                    if (
                        applicator.activeTheme?.id ===
                        theme.id
                    ) {
                        await applicator.restore();
                    }

                    await library.remove(
                        theme.id
                    );

                    break;
                }
            }
        }
    );
}

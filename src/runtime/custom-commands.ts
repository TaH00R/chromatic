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

import { customIdentity, nativeIdentity } from "./switch-events";
import { isHexColor } from "../custom/validator";

import {
    readCustomAssignments,
    setCustomAssignment
} from "./assignment-config";

import { getAssignment } from "./assignments";
import { getConfiguration } from "./config";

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

interface HarmonyItem extends vscode.QuickPickItem {
    harmony: Harmony;
}

interface VariantItem extends vscode.QuickPickItem {
    variant: Variant;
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
            detail: theme.generation
                ? `Seed: ${theme.generation.seed}`
                : "Custom palette",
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

async function chooseHarmony():
    Promise<Harmony | undefined> {
    const items: HarmonyItem[] =
        harmonies.map(harmony => ({
            label: harmony,
            harmony
        }));

    const selection =
        await vscode.window.showQuickPick(
            items,
            {
                placeHolder:
                    "Select colour harmony"
            }
        );

    return selection?.harmony;
}

async function chooseVariant(
    current: Variant
): Promise<Variant | undefined> {
    const items: VariantItem[] =
        variants.map(variant => ({
            label: variant,
            description:
                variant === current
                    ? "Current"
                    : "",
            variant
        }));

    const selection =
        await vscode.window.showQuickPick(
            items,
            {
                placeHolder:
                    "Select theme variant"
            }
        );

    return selection?.variant;
}

async function readPercentage(
    title: string,
    defaultValue: number
): Promise<number | undefined> {
    const value =
        await vscode.window.showInputBox({
            title,
            value: String(defaultValue),
            prompt:
                "Enter a value between 0 and 100",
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

    return value === undefined
        ? undefined
        : Number(value) / 100;
}

let transitionQueue: Promise<void> =
    Promise.resolve();

function enqueueTransition<T>(
    operation: () => Promise<T>
): Promise<T> {
    const result =
        transitionQueue.then(operation);

    transitionQueue = result.then(
        () => undefined,
        () => undefined
    );

    return result;
}

export async function pauseAutomaticSwitching(
    controller: ThemeController
): Promise<void> {
    const wasSuspended =
        controller.isSuspended;

    await controller.suspend();

    try {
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

        if (getConfiguration().enabled) {
            throw new Error(
                "Unable to pause automatic switching"
            );
        }
    } catch (error) {
        if (!wasSuspended) {
            controller.resume();
        }

        throw error;
    }
}

export function applyCustomTheme(
    controller: ThemeController,
    applicator: ThemeApplicator,
    theme: SavedTheme,
    variant: Variant = theme.preferredVariant
) {
    return enqueueTransition(async () => {
        const config =
            vscode.workspace.getConfiguration(
                "chromatic"
            );

        const previousEnabled =
            config.inspect<boolean>("enabled")
                ?.globalValue;

        const wasEnabled =
            config.get<boolean>("enabled", false);

        const wasSuspended =
            controller.isSuspended;

        let withdraw = () => {};

        try {
            await pauseAutomaticSwitching(
                controller
            );

            withdraw = controller.events.prepare(customIdentity(theme, variant), "manual");

            const result = await applicator.apply(
                theme,
                variant
            );

            if (result.writes > 0) controller.events.commit(customIdentity(theme, variant), "manual");
            else withdraw();

            return result;
        } catch (error) {
            if (wasEnabled) {
                try {
                    await vscode.workspace
                        .getConfiguration("chromatic")
                        .update(
                            "enabled",
                            previousEnabled,
                            vscode.ConfigurationTarget.Global
                        );
                } catch (restoreError) {
                    console.error(
                        "CHROMATIC: Unable to restore automatic switching preference",
                        restoreError
                    );
                }
            }

            if (
                !wasSuspended ||
                wasEnabled
            ) {
                controller.resume();
            }

            withdraw();
            throw error;
        }
    });
}

export function applyBundledTheme(
    controller: ThemeController,
    applicator: ThemeApplicator,
    label: string
): Promise<void> {
    return enqueueTransition(async () => {
        if (applicator.recoveryError) throw applicator.recoveryError;
        const config = vscode.workspace.getConfiguration("chromatic");
        const previousEnabled = config.inspect<boolean>("enabled")?.globalValue;
        const wasEnabled = getConfiguration().enabled;
        const wasSuspended = controller.isSuspended;
        let withdraw = () => {};
        try {
            await pauseAutomaticSwitching(controller);
            withdraw = controller.events.prepare(nativeIdentity(label), "manual");
            const previousCustom = applicator.activeTheme;
            if (previousCustom) await applicator.restore();
            const workbench = vscode.workspace.getConfiguration("workbench");
            const changed = Boolean(previousCustom) || workbench.get<string>("colorTheme") !== label;
            const target = workbench.inspect<string>("colorTheme")?.workspaceValue !== undefined
                ? vscode.ConfigurationTarget.Workspace
                : vscode.ConfigurationTarget.Global;
            await workbench.update("colorTheme", label, target);
            controller.setPinned(false);
            controller.resume();
            if (changed) controller.events.commit(nativeIdentity(label), "manual");
            else withdraw();
        } catch (error) {
            withdraw();
            if (wasEnabled && !applicator.recoveryError) {
                try {
                    await config.update("enabled", previousEnabled, vscode.ConfigurationTarget.Global);
                } catch (restoreError) {
                    console.error("CHROMATIC: Unable to restore automatic switching preference", restoreError);
                }
            }
            if (!wasSuspended || wasEnabled) controller.resume();
            throw error;
        }
    });
}

export function restoreCustomTheme(
    controller: ThemeController,
    applicator: ThemeApplicator
): Promise<boolean> {
    return enqueueTransition(async () => {
        if (!applicator.activeTheme) {
            return false;
        }

        await pauseAutomaticSwitching(controller);

        const restored =
            await applicator.restore();

        controller.resume();

        if (restored) {
            controller.events.commit(
                nativeIdentity(vscode.workspace.getConfiguration("workbench").get<string>("colorTheme", "")),
                "manual"
            );
        }

        return restored;
    });
}

export function resumeAutomaticMode(
    controller: ThemeController,
    applicator: ThemeApplicator
): Promise<void> {
    return enqueueTransition(async () => {
        if (!getConfiguration().enabled) {
            return;
        }

        if (controller.isSuspended) {
            await controller.suspend();

            if (applicator.activeTheme) {
                await applicator.restore();
            }
        }

        if (getConfiguration().enabled) {
            controller.resume();
        }
    });
}

export function deleteCustomTheme(
    controller: ThemeController,
    applicator: ThemeApplicator,
    library: ThemeLibrary,
    id: string
): Promise<boolean> {
    return enqueueTransition(async () => {
        const wasSuspended =
            controller.isSuspended;

        await controller.suspend();

        const wasActive =
            applicator.activeTheme?.id === id;

        let removed = false;
        let restored = false;

        try {
            if (wasActive) {
                await applicator.restore();
                restored = true;
            }

            removed =
                await library.remove(id);

            return removed;
        } finally {
            if (
                !wasSuspended ||
                (wasActive && restored)
            ) {
                controller.resume();
            }
        }
    });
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
                    title:
                        "Create a custom theme",
                    prompt: "Theme name",
                    validateInput: value =>
                        value.trim() &&
                        value.length <= 100
                            ? undefined
                            : "Enter a name of 1–100 characters"
                });

            if (!name) {
                return;
            }

            const seed =
                await vscode.window.showInputBox({
                    title:
                        "Choose a seed colour",
                    value: "#A78BFA",
                    validateInput: value =>
                        isHexColor(value)
                            ? undefined
                            : "Enter a six-digit hex colour"
                });

            if (!seed) {
                return;
            }

            const harmony =
                await chooseHarmony();

            if (!harmony) {
                return;
            }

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

            const theme =
                await library.generate({
                    name,
                    seed: seed as HexColor,
                    harmony,
                    darkness,
                    saturation
                });

            const action =
                await vscode.window.showInformationMessage(
                    `Saved ${theme.palette.name}`,
                    "Apply Theme",
                    "Assign to Language"
                );

            if (action === "Apply Theme") {
                await applyCustomTheme(
                    controller,
                    applicator,
                    theme
                );
            }

            if (action === "Assign to Language") {
                await vscode.commands.executeCommand(
                    "chromatic.assignCustomTheme",
                    theme.id
                );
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

            const result =
                await applyCustomTheme(
                    controller,
                    applicator,
                    theme
                );

            vscode.window.showInformationMessage(
                `Applied ${result.theme.name} ${result.theme.variant} in ${result.duration.toFixed(1)}ms`
            );
        }
    );

    register(
        "chromatic.selectCustomVariant",
        async () => {
            const active =
                applicator.activeTheme;

            const currentTheme =
                vscode.workspace
                    .getConfiguration("workbench")
                    .get<string>("colorTheme");

            if (
                !active ||
                currentTheme !== "CHROMATIC Custom"
            ) {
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

            const language =
                vscode.window.activeTextEditor
                    ?.document.languageId;

            const variant =
                await chooseVariant(active.variant);

            if (!variant) {
                return;
            }

            const automatic =
                getConfiguration().enabled &&
                !controller.isSuspended;

            if (automatic) {
                const currentLanguage =
                    vscode.window.activeTextEditor
                        ?.document.languageId;

                const assignment = language
                    ? getAssignment(
                        readCustomAssignments(),
                        language
                    )
                    : undefined;

                if (
                    !language ||
                    language !== currentLanguage ||
                    assignment?.themeId !== theme.id
                ) {
                    throw new Error(
                        "The active language or assignment has changed"
                    );
                }

                await setCustomAssignment(
                    language,
                    {
                        themeId: theme.id,
                        variant
                    }
                );

                controller.schedule(true);
                return;
            }

            const updated =
                await library.update(
                    theme.id,
                    {
                        preferredVariant: variant,
                        expectedRevision:
                            theme.revision
                    }
                );

            await applyCustomTheme(
                controller,
                applicator,
                updated,
                variant
            );
        }
    );

    register(
        "chromatic.restorePreviousTheme",
        async () => {
            const restored =
                await restoreCustomTheme(
                    controller,
                    applicator
                );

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
                    "Assign to Language",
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
                                value.trim() &&
                                value.length <= 100
                                    ? undefined
                                    : "Enter a name of 1–100 characters"
                        });

                    if (name) {
                        await library.update(
                            theme.id,
                            {
                                name,
                                expectedRevision:
                                    theme.revision
                            }
                        );

                        controller.schedule(true);
                    }

                    break;
                }

                case "Duplicate": {
                    await library.duplicate(
                        theme.id
                    );

                    break;
                }

                case "Assign to Language": {
                    await vscode.commands.executeCommand(
                        "chromatic.assignCustomTheme",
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

                    if (confirmation !== "Delete") {
                        return;
                    }

                    await deleteCustomTheme(
                        controller,
                        applicator,
                        library,
                        theme.id
                    );

                    break;
                }
            }
        }
    );
}
import { registerReleaseCommands } from "./runtime/release-commands";
import * as vscode from "vscode";
import { join } from "node:path";
import { RuntimeOwnership } from "./runtime/ownership";
import { FileRecoveryStorage, RecoveryJournal, SessionJournals } from "./runtime/recovery";

import { AdaptiveCoordinator } from "./runtime/context/coordinator";
import { MotionCoordinator } from "./runtime/motion/coordinator";
import { registerAdaptiveCommands } from "./runtime/adaptive-commands";
import { nativeIdentity } from "./runtime/switch-events";
import { AdaptiveStudio } from "./studio/adaptive-host";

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

let ownership: RuntimeOwnership | undefined;
let runtime: { controller: ThemeController; applicator: ThemeApplicator } | undefined;

export async function activate(
    context: vscode.ExtensionContext
): Promise<unknown> {
    const startedAt =
        performance.now();

    const requireWindowFocus =
        context.extensionMode !==
        vscode.ExtensionMode.Test;

    try {
        ownership = await RuntimeOwnership.acquire(
    context.extensionMode === vscode.ExtensionMode.Test
        ? 0
        : undefined
);
    } catch (error) {
        const reason = (error as NodeJS.ErrnoException).code === "EADDRINUSE"
            ? "Another CHROMATIC window or application owns the local coordination port. Close the owning window and reload this window. Bundled themes remain available."
            : `Unable to establish exclusive runtime ownership: ${String(error)}`;
        void vscode.window.showWarningMessage(`CHROMATIC: ${reason}`);
        return;
    }

    const globalPath = join(context.globalStorageUri.fsPath, "application-journal.json");
    const workspacePath = join(context.storageUri?.fsPath ?? context.globalStorageUri.fsPath, "workspace-journal.json");
    const createJournals = () => new SessionJournals(
        new RecoveryJournal(new FileRecoveryStorage(globalPath), "global"),
        new RecoveryJournal(new FileRecoveryStorage(workspacePath), "workspace")
    );
    const backend = new VSCodeSettingsBackend();
    const applicator = new ThemeApplicator(backend, createJournals());
    let resolving = false;
    let startupFailed = false;
    context.subscriptions.push(vscode.commands.registerCommand("chromatic.recoverSettings", async () => {
        if (resolving) return;
        if (!startupFailed && !applicator.recoveryError) {
            void vscode.window.showInformationMessage("CHROMATIC: No unresolved recovery transaction. Use Restore Previous Theme to end a normal session.");
            return;
        }
        resolving = true;
        try {
            const confirmed = await vscode.window.showWarningMessage(
                "Retry recovery and preserve any conflicting settings exactly as they are? Automatic switching will be disabled before reloading.",
                { modal: true }, "Recover and Reload"
            );
            if (confirmed !== "Recover and Reload") return;
            await runtime?.controller.suspend();
            await applicator.close();
            await createJournals().initialize(backend, true);
            await vscode.workspace.getConfiguration("chromatic").update("enabled", false, vscode.ConfigurationTarget.Global);
            await vscode.commands.executeCommand("workbench.action.reloadWindow");
        } catch (error) {
            void vscode.window.showErrorMessage(`CHROMATIC recovery failed: ${String(error)}. Recovery files: ${globalPath}; ${workspacePath}`);
        } finally {
            resolving = false;
        }
    }));
    try {
        await applicator.initialize();
    } catch (error) {
        startupFailed = true;
        void vscode.window.showErrorMessage(`CHROMATIC paused: ${String(error)}. Run CHROMATIC: Recover Settings to retry safely.`);
        return;
    }

    const library = new ThemeLibrary(new MementoStorage(context.globalState));

    const adaptive = new AdaptiveCoordinator();

    const controller =
        new ThemeController(
            requireWindowFocus,
            library,
            applicator,
            adaptive
        );

    const colorTheme = () => vscode.workspace.getConfiguration("workbench").get<string>("colorTheme", "");
    controller.events.observe(nativeIdentity(colorTheme()));

    const motion = new MotionCoordinator(controller.events, requireWindowFocus);

    runtime = { controller, applicator };

    const statusBar =
        new ChromaticStatusBar(
            applicator,
            () => controller.isPinned ? "Pinned" : controller.lastDecision?.reason
        );

    const studio =
        new StudioPanel(
            context,
            library,
            applicator,
            controller,
            new AdaptiveStudio(library, controller, adaptive, motion)
        );

    controller.onDidDecide(() => statusBar.update());
    motion.onDidPlan((event, planned) => studio.present(event, planned));

    const advanced =
        new AdvancedPanel(
            context,
            library,
            applicator,
            controller,
            () => studio.refresh()
        );

    context.subscriptions.push(
        motion,
        controller,
        adaptive,
        statusBar,
        studio,
        advanced,

        applicator.onDidChange(() => {
            if (applicator.recoveryError) controller.events.interrupt();
            statusBar.update();
        })
    );

    registerReleaseCommands(context, library, controller, () => studio.refresh());

    registerAdaptiveCommands(context, controller, motion, (tab, replay) => studio.open(tab, replay));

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
                        !applicator.isApplying &&
                        !applicator.recoveryError &&
                        !controller.isProfileTheme(colorTheme())
                    ) {
                        controller.events.observe(nativeIdentity(colorTheme()));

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
    if (context.extensionMode === vscode.ExtensionMode.Test) return { library, applicator, controller, adaptive, motion, studio };

}

export async function deactivate(): Promise<void> {
    if (runtime) {
        runtime.controller.events.interrupt();
        await runtime.controller.suspend();
        runtime.controller.dispose();
        await runtime.applicator.close();
        runtime = undefined;
    }

}
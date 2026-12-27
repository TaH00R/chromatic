import * as vscode from "vscode";
import assert from "node:assert/strict";
import type { ThemeLibrary } from "../../src/custom/library";
import type { ThemeApplicator } from "../../src/runtime/applicator";
import type { AdaptiveCoordinator } from "../../src/runtime/context/coordinator";
import type { ThemeController } from "../../src/runtime/controller";
import type { MotionCoordinator } from "../../src/runtime/motion/coordinator";
import type { StudioPanel } from "../../src/studio/panel";
import { extensionId, resetConfiguration, setSetting } from "./helpers";

export interface Runtime {
    library: ThemeLibrary;
    applicator: ThemeApplicator;
    controller: ThemeController;
    adaptive: AdaptiveCoordinator;
    motion: MotionCoordinator;
    studio: StudioPanel;
}

export async function getRuntime(): Promise<Runtime> {
    const extension = vscode.extensions.getExtension<Runtime>(extensionId);
    assert.ok(extension);
    const api = await extension.activate();
    assert.ok(api?.motion, "Runtime ownership could not be acquired");
    return api;
}

const extra = ["adapt.enabled", "adapt.profiles", "adapt.idleMinutes", "fileRules", "excludeFiles", "motion.enabled", "motion.preset", "motion.duration",
    "motion.intensity", "motion.triggers", "motion.reduceMotion", "motion.minimumInterval", "motion.allowUnknownPreference"];

export async function resetAll(): Promise<void> {
    for (const key of extra) await setSetting(key, undefined);
    await resetConfiguration();
    await setSetting("switchDelay", 20);
}

export async function cleanUp(api: Runtime): Promise<void> {
    await setSetting("enabled", false);
    api.controller.setPinned(false);
    await api.controller.suspend();
    await api.applicator.restore();
    for (const key of extra) await setSetting(key, undefined);
    await setSetting("customAssignments", {});
    for (const theme of await api.library.list()) await api.library.remove(theme.id);
    api.controller.resume();
    await vscode.commands.executeCommand("workbench.action.closeAllEditors");
}

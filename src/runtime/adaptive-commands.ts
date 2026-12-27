import * as vscode from "vscode";
import { motionPresets } from "../core/motion/catalog";
import { readAdaptiveConfiguration } from "./context/coordinator";
import type { ThemeController } from "./controller";
import { readMotionSettings } from "./motion/coordinator";
import type { MotionCoordinator } from "./motion/coordinator";

export type StudioTab = "profiles" | "motion";

export function updateSetting(key: string, value: unknown): Thenable<void> {
    return vscode.workspace.getConfiguration("chromatic").update(key, value, vscode.ConfigurationTarget.Global);
}

/** Explains the accessibility limitation once motion is on but editor effects are withheld. */
export async function offerEditorMotion(motion: MotionCoordinator): Promise<void> {
    if (motion.blocked !== "preference-unknown") return;
    const choice = await vscode.window.showInformationMessage(
        "CHROMATIC cannot read your operating system's reduced-motion preference. Show transitions in the text editor anyway? Studio previews always follow the system preference.",
        "Allow Editor Transitions", "Studio Only"
    );
    if (choice === "Allow Editor Transitions") await updateSetting("motion.allowUnknownPreference", true);
}

export function registerAdaptiveCommands(
    context: vscode.ExtensionContext,
    controller: ThemeController,
    motion: MotionCoordinator,
    openStudio: (tab: StudioTab, replay?: boolean) => void
): void {
    const register = (name: string, handler: () => Promise<void> | void) => {
        context.subscriptions.push(vscode.commands.registerCommand(`chromatic.${name}`, async () => {
            try { await handler(); } catch (error) { void vscode.window.showErrorMessage(`CHROMATIC: ${String(error)}`); }
        }));
    };

    register("manageProfiles", () => openStudio("profiles"));
    register("openMotion", () => openStudio("motion"));
    register("previewTransition", () => openStudio("motion", true));

    register("toggleAdaptive", async () => {
        const { enabled, parsed } = readAdaptiveConfiguration();
        await updateSetting("adapt.enabled", !enabled);
        const automatic = vscode.workspace.getConfiguration("chromatic").get<boolean>("enabled", false);
        const [message, action, run] = enabled ? ["Adaptive switching disabled."]
            : !automatic ? ["Adaptive switching enabled. It takes effect once automatic switching is on.", "Turn On", () => updateSetting("enabled", true)] as const
            : !parsed.profiles.length ? ["Adaptive switching enabled. Add a profile to get started.", "Add Profile", () => openStudio("profiles")] as const
            : [`Adaptive switching enabled with ${parsed.profiles.length} profile${parsed.profiles.length === 1 ? "" : "s"}.`];
        void vscode.window.showInformationMessage(`CHROMATIC: ${message}`, ...(action ? [action] : [])).then(choice => {
            if (choice) void run?.();
        });
    });

    register("toggleMotion", async () => {
        const enabled = !readMotionSettings().enabled;
        await updateSetting("motion.enabled", enabled);
        if (enabled && motion.blocked === "preference-unknown") void offerEditorMotion(motion);
        else void vscode.window.showInformationMessage(`CHROMATIC: Theme motion ${enabled ? "enabled" : "disabled"}.`);
    });

    register("selectTransition", async () => {
        const current = readMotionSettings();
        const selected = await vscode.window.showQuickPick([
            ...motionPresets.map(preset => ({ label: preset.name, description: preset.id === current.preset ? "Current" : "", detail: preset.description, id: preset.id as string })),
            { label: "Random", description: current.preset === "random" ? "Current" : "", detail: "A different transition each time.", id: "random" }
        ], { title: "CHROMATIC: Theme Transition", placeHolder: "Choose a transition" });
        if (!selected) return;
        await updateSetting("motion.preset", selected.id);
        if (current.enabled) return;
        const choice = await vscode.window.showInformationMessage(`CHROMATIC: ${selected.label} selected. Theme motion is off.`, "Turn On");
        if (choice) {
            await updateSetting("motion.enabled", true);
            await offerEditorMotion(motion);
        }
    });

    register("explainTheme", async () => {
        const explanation = await controller.explain();
        if (!explanation) {
            void vscode.window.showInformationMessage("CHROMATIC: Open a file to see which theme applies.");
            return;
        }
        const automatic = vscode.workspace.getConfiguration("chromatic").get<boolean>("enabled", false);
        const icons = { used: "$(check)", "no-match": "$(circle-slash)", unavailable: "$(warning)", skipped: "$(debug-step-over)" };
        const state = controller.isPinned ? "Pinned: the current theme is kept" : automatic ? explanation.reason : "Automatic switching is off: the rules below are not being applied";
        const selected = await vscode.window.showQuickPick([
            { label: explanation.target ?? "Keep the current theme", description: state, inspector: false },
            ...explanation.trace.steps.map(step => ({ label: `${icons[step.outcome]} ${step.label}`, description: step.detail, inspector: false })),
            { label: "$(paintcan) Open in Studio", description: "", inspector: true }
        ], { title: "CHROMATIC: Why This Theme?", placeHolder: "Rules in the order they were considered" });
        if (selected?.inspector) openStudio("profiles");
    });
}

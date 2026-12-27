import * as vscode from "vscode";
import type { HostAppearance } from "../../core/adaptive/types";

export function isHighContrast(kind = vscode.window.activeColorTheme.kind): boolean {
    return kind === vscode.ColorThemeKind.HighContrast || kind === vscode.ColorThemeKind.HighContrastLight;
}

/** Label of the theme the host is showing, honouring OS colour-scheme detection. */
function hostThemeLabel(kind: vscode.ColorThemeKind): string {
    const setting = (key: string) => vscode.workspace.getConfiguration().get<string>(key, "");
    if (vscode.workspace.getConfiguration("window").get<boolean>("autoDetectColorScheme", false)) {
        // All CHROMATIC themes are dark, so a light host theme can never be one of them.
        return setting(kind === vscode.ColorThemeKind.Light ? "workbench.preferredLightColorTheme" : "workbench.preferredDarkColorTheme");
    }
    return setting("workbench.colorTheme");
}

/**
 * Remembers the kind of the last host theme that CHROMATIC did not apply. This is the host's
 * theme, not the operating system's setting, and it is unknown until such a theme is seen.
 */
export class AppearanceContext implements vscode.Disposable {
    private value: HostAppearance | undefined;
    private readonly subscription: vscode.Disposable;

    public constructor() {
        this.observe(vscode.window.activeColorTheme.kind);
        // Deliberately does not request a switch: a theme the user just picked stays until the
        // next normal evaluation, and CHROMATIC's own changes cannot trigger another one.
        this.subscription = vscode.window.onDidChangeActiveColorTheme(theme => this.observe(theme.kind));
    }

    private observe(kind: vscode.ColorThemeKind): void {
        if (isHighContrast(kind)) this.value = "highContrast";
        else if (!hostThemeLabel(kind).startsWith("CHROMATIC ")) this.value = kind === vscode.ColorThemeKind.Light ? "light" : "dark";
    }

    public get appearance(): HostAppearance | undefined { return this.value; }

    public dispose(): void { this.subscription.dispose(); }
}

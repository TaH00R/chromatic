
import * as vscode from "vscode";

import type {
    SettingsBackend,
    SettingsScope
} from "./settings";

export class VSCodeSettingsBackend
    implements SettingsBackend {

    public read<T>(
        key: string,
        scope: SettingsScope
    ): T | undefined {
        const configuration =
            vscode.workspace.getConfiguration();

        const inspected =
            configuration.inspect<T>(key);

        const value =
            scope === "workspace"
                ? inspected?.workspaceValue
                : inspected?.globalValue;

        return structuredClone(value);
    }

    public effective<T>(
        key: string
    ): T | undefined {
        return structuredClone(
            vscode.workspace
                .getConfiguration()
                .get<T>(key)
        );
    }

    public async write(
        key: string,
        value: unknown,
        scope: SettingsScope
    ): Promise<void> {
        const target =
            scope === "workspace"
                ? vscode.ConfigurationTarget.Workspace
                : vscode.ConfigurationTarget.Global;

        await vscode.workspace
            .getConfiguration()
            .update(
                key,
                value,
                target
            );
    }
}

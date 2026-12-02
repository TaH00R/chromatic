
import type {
    SettingsBackend,
    SettingsScope
} from "../../src/runtime/settings";

import {
    isSettingsObject
} from "../../src/runtime/settings";

export class MemorySettingsBackend
    implements SettingsBackend {

    private readonly global =
        new Map<string, unknown>();

    private readonly workspace =
        new Map<string, unknown>();

    public writes = 0;

    public attempts = 0;

    public failAtAttempt:
        number | undefined;

    public constructor(
        initialGlobal:
            Record<string, unknown> = {},
        initialWorkspace:
            Record<string, unknown> = {}
    ) {
        for (
            const [key, value]
            of Object.entries(initialGlobal)
        ) {
            this.global.set(
                key,
                structuredClone(value)
            );
        }

        for (
            const [key, value]
            of Object.entries(initialWorkspace)
        ) {
            this.workspace.set(
                key,
                structuredClone(value)
            );
        }
    }

    private settings(
        scope: SettingsScope
    ): Map<string, unknown> {
        return scope === "global"
            ? this.global
            : this.workspace;
    }

    public read<T>(
        key: string,
        scope: SettingsScope
    ): T | undefined {
        return structuredClone(
            this.settings(scope).get(key)
        ) as T | undefined;
    }

    public effective<T>(
        key: string
    ): T | undefined {
        const global =
            this.global.get(key);

        const workspace =
            this.workspace.get(key);

        if (
            isSettingsObject(global) &&
            isSettingsObject(workspace)
        ) {
            return structuredClone({
                ...global,
                ...workspace
            }) as T;
        }

        return structuredClone(
            workspace ?? global
        ) as T | undefined;
    }

    public async write(
        key: string,
        value: unknown,
        scope: SettingsScope
    ): Promise<void> {
        this.attempts++;

        if (
            this.attempts ===
            this.failAtAttempt
        ) {
            throw new Error(
                `Simulated write failure: ${key}`
            );
        }

        const settings =
            this.settings(scope);

        if (value === undefined) {
            settings.delete(key);
        } else {
            settings.set(
                key,
                structuredClone(value)
            );
        }

        this.writes++;
    }

    public snapshot(
        scope: SettingsScope
    ): Record<string, unknown> {
        return structuredClone(
            Object.fromEntries(
                this.settings(scope)
            )
        );
    }
}

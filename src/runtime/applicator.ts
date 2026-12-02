import { isDeepStrictEqual } from "node:util";

import type { Variant } from "../types";

import type {
    SavedTheme
} from "../custom/types";

import {
    CUSTOM_THEME_LABEL
} from "../core/theme-compiler";

import {
    CompilationCache
} from "./compilation-cache";

import type {
    SettingsBackend,
    SettingsScope
} from "./settings";

import {
    isSettingsObject,
    mergeThemeScope,
    removeThemeScope
} from "./settings";

import {
    executeTransaction
} from "./transaction";

import type {
    SettingsMutation
} from "./transaction";

import {
    customizationKeys
} from "./application-types";

import type {
    AppliedTheme,
    ApplicationResult,
    ApplicationSession,
    ScopeBackup
} from "./application-types";

const THEME_KEY =
    "workbench.colorTheme";

const THEME_SCOPE =
    `[${CUSTOM_THEME_LABEL}]`;

export class ThemeApplicator {
    private queue: Promise<void> =
        Promise.resolve();

    private current: AppliedTheme | undefined;

    private session:
        ApplicationSession | undefined;

    private lastApplied =
        new Map<string, unknown>();

    private readonly compilationCache =
        new CompilationCache(64);

    private applying = false;

    private readonly listeners =
        new Set<() => void>();

    public constructor(
        private readonly backend: SettingsBackend
    ) {}

    public get isApplying(): boolean {
        return this.applying;
    }

    public get activeTheme():
        AppliedTheme | undefined {
        return structuredClone(this.current);
    }

    public onDidChange(
        listener: () => void
    ): { dispose(): void } {
        this.listeners.add(listener);

        return {
            dispose: () => {
                this.listeners.delete(listener);
            }
        };
    }

    private emitChange(): void {
        for (const listener of this.listeners) {
            try {
                listener();
            } catch (error) {
                console.error(
                    "CHROMATIC application listener:",
                    error
                );
            }
        }
    }

    private enqueue<T>(
        operation: () => Promise<T>
    ): Promise<T> {
        const result =
            this.queue.then(operation);

        this.queue = result.then(
            () => undefined,
            () => undefined
        );

        return result;
    }

    private captureSession(
        scope: SettingsScope
    ): ApplicationSession {
        const backups: ScopeBackup[] =
            customizationKeys.map(key => {
                const existing =
                    this.backend.read(key, scope);

                if (
                    existing !== undefined &&
                    !isSettingsObject(existing)
                ) {
                    throw new Error(
                        `Invalid settings: ${key}`
                    );
                }

                const existed =
                    isSettingsObject(existing) &&
                    Object.hasOwn(
                        existing,
                        THEME_SCOPE
                    );

                return {
                    key,
                    existed,
                    value:
                        isSettingsObject(existing)
                            ? structuredClone(
                                existing[THEME_SCOPE]
                            )
                            : undefined
                };
            });

        return {
            scope,
            previousTheme:
                this.backend.effective<string>(
                    THEME_KEY
                ),
            previousThemeValue:
                this.backend.read<string>(
                    THEME_KEY,
                    scope
                ),
            backups
        };
    }

    private resolveScope(): SettingsScope {
        return this.backend.read(
            THEME_KEY,
            "workspace"
        ) !== undefined
            ? "workspace"
            : "global";
    }

    private ensureCompatibleScope(
        scope: SettingsScope
    ): void {
        if (scope === "workspace") {
            return;
        }

        if (
            this.backend.read(
                THEME_KEY,
                "workspace"
            ) !== undefined
        ) {
            throw new Error(
                "A workspace theme overrides global theme settings"
            );
        }

        for (const key of customizationKeys) {
            const workspace =
                this.backend.read(
                    key,
                    "workspace"
                );

            if (
                isSettingsObject(workspace) &&
                Object.keys(workspace).some(
                    name => name.startsWith("[")
                )
            ) {
                throw new Error(
                    `Workspace theme customizations may override ${key}`
                );
            }
        }
    }

    private isCurrent(
        theme: SavedTheme,
        variant: Variant,
        scope: SettingsScope,
        values: Map<string, unknown>
    ): boolean {
        if (
            !this.current ||
            this.current.id !== theme.id ||
            this.current.revision !== theme.revision ||
            this.current.variant !== variant ||
            this.current.scope !== scope
        ) {
            return false;
        }

        if (
            this.backend.effective<string>(
                THEME_KEY
            ) !== CUSTOM_THEME_LABEL
        ) {
            return false;
        }

        for (const key of customizationKeys) {
            const existing =
                this.backend.read(key, scope);

            if (!isSettingsObject(existing)) {
                return false;
            }

            if (
                !isDeepStrictEqual(
                    existing[THEME_SCOPE],
                    values.get(key)
                )
            ) {
                return false;
            }
        }

        return true;
    }

    public apply(
        saved: SavedTheme,
        variant: Variant = saved.preferredVariant,
        target?: SettingsScope
    ): Promise<ApplicationResult> {
        const input = structuredClone(saved);

        return this.enqueue(async () => {
            const start = performance.now();

            const scope =
                target ??
                this.session?.scope ??
                this.resolveScope();

            if (
                this.session &&
                this.session.scope !== scope
            ) {
                throw new Error(
                    "Restore the active custom theme before changing settings scope"
                );
            }

            this.ensureCompatibleScope(scope);

            const customizations =
                this.compilationCache.get(
                    input,
                    variant
                );

            const values =
                new Map<string, unknown>(
                    customizationKeys.map(key => [
                        key,
                        customizations[key][THEME_SCOPE]
                    ])
                );

            if (
                this.isCurrent(
                    input,
                    variant,
                    scope,
                    values
                )
            ) {
                return {
                    theme:
                        structuredClone(this.current!),
                    writes: 0,
                    skipped: 4,
                    duration:
                        performance.now() - start
                };
            }

            const session =
                this.session ??
                this.captureSession(scope);

            const mutations: SettingsMutation[] =
                customizationKeys.map(key => ({
                    key,
                    scope,
                    value: mergeThemeScope(
                        this.backend.read(key, scope),
                        THEME_SCOPE,
                        values.get(key)
                    )
                }));

            mutations.push({
                key: THEME_KEY,
                scope,
                value: CUSTOM_THEME_LABEL
            });

            this.applying = true;

            try {
                const result =
                    await executeTransaction(
                        this.backend,
                        mutations
                    );

                this.session = session;
                this.lastApplied = values;

                this.current = {
                    id: input.id,
                    name: input.palette.name,
                    revision: input.revision,
                    variant,
                    scope
                };

                this.emitChange();

                return {
                    theme:
                        structuredClone(this.current),
                    writes: result.writes,
                    skipped: result.skipped,
                    duration:
                        performance.now() - start
                };
            } finally {
                this.applying = false;
            }
        });
    }

    public restore(): Promise<boolean> {
        return this.enqueue(async () => {
            if (!this.session) {
                return false;
            }

            const session = this.session;

            const mutations:
                SettingsMutation[] = [];

            if (
                this.backend.read<string>(
                    THEME_KEY,
                    session.scope
                ) === CUSTOM_THEME_LABEL
            ) {
                mutations.push({
                    key: THEME_KEY,
                    value:
                        session.previousThemeValue,
                    scope: session.scope
                });
            }

            for (const backup of session.backups) {
                const existing =
                    this.backend.read(
                        backup.key,
                        session.scope
                    );

                if (!isSettingsObject(existing)) {
                    continue;
                }

                if (
                    !isDeepStrictEqual(
                        existing[THEME_SCOPE],
                        this.lastApplied.get(
                            backup.key
                        )
                    )
                ) {
                    continue;
                }

                const restored = backup.existed
                    ? mergeThemeScope(
                        existing,
                        THEME_SCOPE,
                        backup.value
                    )
                    : removeThemeScope(
                        existing,
                        THEME_SCOPE
                    );

                mutations.push({
                    key: backup.key,
                    scope: session.scope,
                    value: restored
                });
            }

            this.applying = true;

            try {
                await executeTransaction(
                    this.backend,
                    mutations
                );

                this.current = undefined;
                this.session = undefined;
                this.lastApplied.clear();

                this.emitChange();

                return true;
            } finally {
                this.applying = false;
            }
        });
    }
}
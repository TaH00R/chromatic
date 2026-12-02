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

import type { TransactionResult } from "./transaction";
import { plan } from "./recovery";
import type { CommittedSession, PlannedMutation, SessionJournals } from "./recovery";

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
    private initialized = false;
    private failure: Error | undefined;
    private closed = false;

    private readonly listeners =
        new Set<() => void>();

    public constructor(
        private readonly backend: SettingsBackend,
        private readonly journals?: SessionJournals
    ) {}

    public get recoveryError(): Error | undefined { return this.failure; }

    public initialize(): Promise<void> {
        return this.enqueue(() => this.ensureInitialized());
    }

    public async close(): Promise<void> {
        this.closed = true;
        await this.queue;
        this.compilationCache.clear();
        this.listeners.clear();
    }

    private async ensureInitialized(): Promise<void> {
        if (this.closed) throw new Error("Applicator is closed");
        if (this.failure) throw this.failure;
        if (this.initialized) return;
        try {
            const committed = await this.journals?.initialize(this.backend);
            if (committed) {
                this.current = committed.active;
                this.session = committed.session;
                this.lastApplied = new Map(Object.entries(committed.lastApplied));
            }
            this.initialized = true;
        } catch (error) {
            this.failure = error instanceof Error ? error : new Error(String(error));
            throw this.failure;
        }
    }

    private async transact(scope: SettingsScope, mutations: PlannedMutation[], next: CommittedSession | null): Promise<TransactionResult> {
        if (!this.journals) return executeTransaction(this.backend, mutations);
        const journal = this.journals.forScope(scope);
        try {
            return await journal.execute(this.backend, mutations, next);
        } catch (error) {
            if (journal.pending) {
                this.failure = new Error(`Theme recovery required: ${String(error)}`);
                this.emitChange();
            }
            throw error;
        }
    }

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
        scope: SettingsScope,
        originals: Map<string, unknown>
    ): ApplicationSession {
        const backups: ScopeBackup[] =
            customizationKeys.map(key => {
                const existing =
                    originals.get(key);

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
                    containerExisted: existing !== undefined,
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
                originals.get(THEME_KEY) as string | undefined,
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
            await this.ensureInitialized();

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

            const originals = new Map<string, unknown>(
                [...customizationKeys, THEME_KEY].map(key => [key, this.backend.read(key, scope)])
            );
            if (this.journals && !this.session && originals.get(THEME_KEY) === CUSTOM_THEME_LABEL) {
                throw new Error("No restoration record for the existing custom host. Select a bundled or native theme before applying again.");
            }
            if (this.journals && this.session) {
                for (const key of customizationKeys) {
                    const existing = originals.get(key);
                    if (!isSettingsObject(existing) || !isDeepStrictEqual(existing[THEME_SCOPE], this.lastApplied.get(key))) {
                        throw new Error(`Managed customization changed: ${key}. Restore the previous theme before applying again.`);
                    }
                }
                if (originals.get(THEME_KEY) !== CUSTOM_THEME_LABEL) {
                    throw new Error("Theme was changed externally. Restore the previous session before applying again.");
                }
            }
            const session = this.session ?? this.captureSession(scope, originals);
            const active: AppliedTheme = {
                id: input.id, name: input.palette.name, revision: input.revision, variant, scope
            };
            const mutations: PlannedMutation[] = customizationKeys.map(key => plan(
                key, scope, originals.get(key), mergeThemeScope(originals.get(key), THEME_SCOPE, values.get(key))
            ));
            mutations.push(plan(THEME_KEY, scope, originals.get(THEME_KEY), CUSTOM_THEME_LABEL));
            const next: CommittedSession = { active, session, lastApplied: Object.fromEntries(values) };

            this.applying = true;

            try {
                const result =
                    await this.transact(scope, mutations, next);

                this.session = session;
                this.lastApplied = values;

                this.current = active;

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
            await this.ensureInitialized();
            if (!this.session) {
                return false;
            }

            const session = this.session;

            const mutations: PlannedMutation[] = [];
            const currentTheme = this.backend.read<string>(THEME_KEY, session.scope);

            if (currentTheme === CUSTOM_THEME_LABEL) {
                mutations.push(plan(THEME_KEY, session.scope, currentTheme, session.previousThemeValue));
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
                    : removeThemeScope(existing, THEME_SCOPE) ?? (backup.containerExisted ? {} : undefined);

                mutations.push(plan(backup.key, session.scope, existing, restored));
            }

            this.applying = true;

            try {
                await this.transact(session.scope, mutations, null);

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
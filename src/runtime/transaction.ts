
import { isDeepStrictEqual } from "node:util";

import type {
    SettingsBackend,
    SettingsScope
} from "./settings";

export interface SettingsMutation {
    key: string;
    value: unknown;
    scope: SettingsScope;
}

interface AppliedMutation {
    mutation: SettingsMutation;
    previous: unknown;
}

export interface TransactionResult {
    writes: number;
    skipped: number;
}

export class SettingsTransactionError extends Error {
    public constructor(
        public readonly originalError: unknown,
        public readonly rollbackErrors: unknown[]
    ) {
        super(
            rollbackErrors.length === 0
                ? `Settings transaction failed: ${String(originalError)}`
                : `Settings transaction failed and rollback was incomplete: ${String(originalError)}`
        );

        this.name = "SettingsTransactionError";
    }
}

export async function executeTransaction(
    backend: SettingsBackend,
    mutations: SettingsMutation[]
): Promise<TransactionResult> {
    const applied: AppliedMutation[] = [];

    let writes = 0;
    let skipped = 0;

    try {
        for (const mutation of mutations) {
            const previous = backend.read(
                mutation.key,
                mutation.scope
            );

            if (
                isDeepStrictEqual(
                    previous,
                    mutation.value
                )
            ) {
                skipped++;
                continue;
            }

            applied.push({
                mutation,
                previous: structuredClone(previous)
            });

            await backend.write(
                mutation.key,
                mutation.value,
                mutation.scope
            );

            writes++;
        }

        return {
            writes,
            skipped
        };
    } catch (error) {
        const rollbackErrors: unknown[] = [];

        for (
            const entry of applied.reverse()
        ) {
            try {
                const current = backend.read(
                    entry.mutation.key,
                    entry.mutation.scope
                );

                if (
                    isDeepStrictEqual(
                        current,
                        entry.previous
                    )
                ) {
                    continue;
                }

                if (
                    !isDeepStrictEqual(
                        current,
                        entry.mutation.value
                    )
                ) {
                    throw new Error(
                        `Concurrent modification: ${entry.mutation.key}`
                    );
                }

                await backend.write(
                    entry.mutation.key,
                    entry.previous,
                    entry.mutation.scope
                );
            } catch (rollbackError) {
                rollbackErrors.push(
                    rollbackError
                );
            }
        }

        throw new SettingsTransactionError(
            error,
            rollbackErrors
        );
    }
}

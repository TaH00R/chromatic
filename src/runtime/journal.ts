import {
    randomUUID
} from "node:crypto";

import {
    isDeepStrictEqual
} from "node:util";

import type {
    SettingsBackend
} from "./settings";

import type {
    SettingsMutation
} from "./transaction";

import type {
    JournalStorage,
    JournalSnapshot,
    JournalMutation,
    CommittedSession,
    PendingTransaction,
    RecoveryResult
} from "./journal-types";

import {
    createEmptyJournal,
    decodeJournal,
    encodeValue,
    decodeValue
} from "./journal-schema";

export class ApplicationJournal {
    private snapshot: JournalSnapshot =
        createEmptyJournal();

    private initialized = false;

    private queue: Promise<void> =
        Promise.resolve();

    public constructor(
        private readonly storage: JournalStorage
    ) {}

    public get committed():
        CommittedSession | null {
        return structuredClone(
            this.snapshot.committed
        );
    }

    public get pending():
        PendingTransaction | null {
        return structuredClone(
            this.snapshot.pending
        );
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

    private async load(): Promise<void> {
        if (this.initialized) {
            return;
        }

        const value =
            await this.storage.load();

        this.snapshot =
            decodeJournal(value);

        this.initialized = true;
    }

    private async persist(
        snapshot: JournalSnapshot
    ): Promise<void> {
        const normalized =
            decodeJournal(
                JSON.parse(
                    JSON.stringify(snapshot)
                )
            );

        await this.storage.save(
            normalized
        );

        this.snapshot = normalized;
    }

    public initialize(): Promise<void> {
        return this.enqueue(
            () => this.load()
        );
    }

    public prepare(
        operation: "apply" | "restore",
        mutations: SettingsMutation[],
        next: CommittedSession | null,
        backend: SettingsBackend
    ): Promise<PendingTransaction> {
        const input =
            structuredClone(mutations);

        const target =
            structuredClone(next);

        return this.enqueue(async () => {
            await this.load();

            if (this.snapshot.pending) {
                throw new Error(
                    "An incomplete transaction requires recovery"
                );
            }

            const prepared: JournalMutation[] =
                input.map(mutation => ({
                    key: mutation.key,
                    scope: mutation.scope,
                    before: encodeValue(
                        backend.read(
                            mutation.key,
                            mutation.scope
                        )
                    ),
                    after: encodeValue(
                        mutation.value
                    )
                }));

            const pending: PendingTransaction = {
                id: randomUUID(),
                operation,
                createdAt:
                    new Date().toISOString(),
                mutations:
                    prepared,
                previous:
                    structuredClone(
                        this.snapshot.committed
                    ),
                next:
                    target
            };

            await this.persist({
                version: 1,
                committed:
                    this.snapshot.committed,
                pending
            });

            return structuredClone(
                pending
            );
        });
    }

    public commit(
        transactionId: string,
        backend: SettingsBackend
    ): Promise<void> {
        return this.enqueue(async () => {
            await this.load();

            const pending =
                this.snapshot.pending;

            if (
                !pending ||
                pending.id !== transactionId
            ) {
                throw new Error(
                    "Transaction ID mismatch"
                );
            }

            for (const mutation of pending.mutations) {
                const actual =
                    backend.read(
                        mutation.key,
                        mutation.scope
                    );

                if (
                    !isDeepStrictEqual(
                        actual,
                        decodeValue(mutation.after)
                    )
                ) {
                    throw new Error(
                        `Cannot commit: ${mutation.key} changed`
                    );
                }
            }

            await this.persist({
                version: 1,
                committed: pending.next,
                pending: null
            });
        });
    }

    public recover(
        backend: SettingsBackend
    ): Promise<RecoveryResult> {
        return this.enqueue(async () => {
            await this.load();

            const pending =
                this.snapshot.pending;

            if (!pending) {
                return {
                    status: "clean",
                    restored: 0,
                    skipped: 0,
                    conflicts: []
                };
            }

            let restored = 0;
            let skipped = 0;

            const conflicts: string[] = [];

            const mutations =
                [...pending.mutations].reverse();

            for (const mutation of mutations) {
                const before =
                    decodeValue(
                        mutation.before
                    );

                const after =
                    decodeValue(
                        mutation.after
                    );

                const current =
                    backend.read(
                        mutation.key,
                        mutation.scope
                    );

                if (
                    isDeepStrictEqual(
                        current,
                        before
                    )
                ) {
                    skipped++;
                    continue;
                }

                if (
                    !isDeepStrictEqual(
                        current,
                        after
                    )
                ) {
                    conflicts.push(
                        mutation.key
                    );

                    continue;
                }

                try {
                    await backend.write(
                        mutation.key,
                        before,
                        mutation.scope
                    );

                    const actual =
                        backend.read(
                            mutation.key,
                            mutation.scope
                        );

                    if (
                        !isDeepStrictEqual(
                            actual,
                            before
                        )
                    ) {
                        conflicts.push(
                            mutation.key
                        );

                        continue;
                    }

                    restored++;
                } catch {
                    conflicts.push(
                        mutation.key
                    );
                }
            }

            if (conflicts.length > 0) {
                return {
                    status: "conflict",
                    restored,
                    skipped,
                    conflicts
                };
            }

            await this.persist({
                version: 1,
                committed:
                    pending.previous,
                pending: null
            });

            return {
                status: "rolled-back",
                restored,
                skipped,
                conflicts: []
            };
        });
    }
}
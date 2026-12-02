import {
    decodeJournal
} from "./journal-schema";

import type {
    JournalStorage,
    JournalSnapshot
} from "./journal-types";

export const JOURNAL_KEY =
    "chromatic.applicationJournal.v1";

export interface JournalMemento {
    get<T>(
        key: string
    ): T | undefined;

    update(
        key: string,
        value: unknown
    ): Thenable<void>;
}

function prepareSnapshot(
    snapshot: JournalSnapshot
): JournalSnapshot {
    const serialized =
        JSON.stringify(snapshot);

    return decodeJournal(
        JSON.parse(serialized)
    );
}

export class MementoJournalStorage
    implements JournalStorage {

    public constructor(
        private readonly memento: JournalMemento
    ) {}

    public async load(): Promise<unknown> {
        const value =
            this.memento.get<unknown>(
                JOURNAL_KEY
            );

        return structuredClone(value);
    }

    public async save(
        snapshot: JournalSnapshot
    ): Promise<void> {
        await this.memento.update(
            JOURNAL_KEY,
            prepareSnapshot(snapshot)
        );
    }
}

export class MemoryJournalStorage
    implements JournalStorage {

    private value: unknown;

    public constructor(
        initial?: unknown
    ) {
        this.value =
            structuredClone(initial);
    }

    public async load(): Promise<unknown> {
        return structuredClone(
            this.value
        );
    }

    public async save(
        snapshot: JournalSnapshot
    ): Promise<void> {
        this.value =
            prepareSnapshot(snapshot);
    }
}
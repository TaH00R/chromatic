import type {
    AppliedTheme,
    ApplicationSession
} from "./application-types";

import type {
    SettingsScope
} from "./settings";

export type StoredValue =
    | {
        exists: false;
    }
    | {
        exists: true;
        value: unknown;
    };

export interface JournalMutation {
    key: string;
    scope: SettingsScope;
    before: StoredValue;
    after: StoredValue;
}

export interface CommittedSession {
    active: AppliedTheme;
    session: ApplicationSession;
    lastApplied: Record<string, unknown>;
}

export interface PendingTransaction {
    id: string;
    operation: "apply" | "restore";
    createdAt: string;
    mutations: JournalMutation[];
    previous: CommittedSession | null;
    next: CommittedSession | null;
}

export interface JournalSnapshot {
    version: 1;
    committed: CommittedSession | null;
    pending: PendingTransaction | null;
}

export interface RecoveryResult {
    status:
        | "clean"
        | "rolled-back"
        | "conflict";
    restored: number;
    skipped: number;
    conflicts: string[];
}

export interface JournalStorage {
    load(): Promise<unknown>;

    save(
        snapshot: JournalSnapshot
    ): Promise<void>;
}
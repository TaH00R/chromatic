import {
    isDeepStrictEqual
} from "node:util";

import {
    customizationKeys
} from "./application-types";

import {
    isVariant
} from "../custom/schema";

import type {
    StoredValue,
    JournalMutation,
    CommittedSession,
    PendingTransaction,
    JournalSnapshot
} from "./journal-types";

const allowedKeys = new Set<string>([
    "workbench.colorTheme",
    ...customizationKeys
]);

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isScope(
    value: unknown
): value is "global" | "workspace" {
    return (
        value === "global" ||
        value === "workspace"
    );
}

function isJsonValue(
    value: unknown,
    depth = 0
): boolean {
    if (depth > 64) {
        return false;
    }

    if (
        value === null ||
        typeof value === "string" ||
        typeof value === "boolean"
    ) {
        return true;
    }

    if (typeof value === "number") {
        return Number.isFinite(value);
    }

    if (Array.isArray(value)) {
        return value.every(
            entry => isJsonValue(
                entry,
                depth + 1
            )
        );
    }

    if (isRecord(value)) {
        return Object.values(value).every(
            entry => isJsonValue(
                entry,
                depth + 1
            )
        );
    }

    return false;
}

export function encodeValue(
    value: unknown
): StoredValue {
    if (value === undefined) {
        return {
            exists: false
        };
    }

    if (!isJsonValue(value)) {
        throw new Error(
            "Setting is not JSON-compatible"
        );
    }

    return {
        exists: true,
        value: structuredClone(value)
    };
}

export function decodeValue(
    value: StoredValue
): unknown {
    return value.exists
        ? structuredClone(value.value)
        : undefined;
}

export function isStoredValue(
    value: unknown
): value is StoredValue {
    if (!isRecord(value)) {
        return false;
    }

    if (value.exists === false) {
        return !Object.hasOwn(
            value,
            "value"
        );
    }

    return (
        value.exists === true &&
        Object.hasOwn(value, "value") &&
        isJsonValue(value.value)
    );
}

export function isJournalMutation(
    value: unknown
): value is JournalMutation {
    if (!isRecord(value)) {
        return false;
    }

    if (
        typeof value.key !== "string" ||
        !allowedKeys.has(value.key) ||
        !isScope(value.scope) ||
        !isStoredValue(value.before) ||
        !isStoredValue(value.after)
    ) {
        return false;
    }

    const before = decodeValue(value.before);
    const after = decodeValue(value.after);

    if (value.key === "workbench.colorTheme") {
        return (
            (before === undefined ||
                typeof before === "string") &&
            (after === undefined ||
                typeof after === "string")
        );
    }

    return (
        (before === undefined ||
            isRecord(before)) &&
        (after === undefined ||
            isRecord(after))
    );
}

export function isCommittedSession(
    value: unknown
): value is CommittedSession {
    if (
        !isRecord(value) ||
        !isRecord(value.active) ||
        !isRecord(value.session) ||
        !isRecord(value.lastApplied)
    ) {
        return false;
    }

    const active = value.active;
    const session = value.session;

    if (
        typeof active.id !== "string" ||
        !/^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(
            active.id
        ) ||
        typeof active.name !== "string" ||
        !active.name.trim() ||
        typeof active.revision !== "number" ||
        !Number.isSafeInteger(active.revision) ||
        active.revision < 1 ||
        !isVariant(active.variant) ||
        !isScope(active.scope) ||
        session.scope !== active.scope ||
        !Array.isArray(session.backups)
    ) {
        return false;
    }

    if (
        session.previousTheme !== undefined &&
        typeof session.previousTheme !== "string"
    ) {
        return false;
    }

    if (
        session.previousThemeValue !== undefined &&
        typeof session.previousThemeValue !== "string"
    ) {
        return false;
    }

    if (
        session.backups.length !==
        customizationKeys.length
    ) {
        return false;
    }

    const keys = new Set<string>();

    for (const backup of session.backups) {
        if (
            !isRecord(backup) ||
            typeof backup.key !== "string" ||
            !customizationKeys.some(
                key => key === backup.key
            ) ||
            keys.has(backup.key) ||
            typeof backup.existed !== "boolean"
        ) {
            return false;
        }

        if (
            backup.existed &&
            (
                !Object.hasOwn(backup, "value") ||
                !isRecord(backup.value) ||
                !isJsonValue(backup.value)
            )
        ) {
            return false;
        }

        if (
            !backup.existed &&
            backup.value !== undefined
        ) {
            return false;
        }

        keys.add(backup.key);
    }

    for (const key of customizationKeys) {
        if (
            !Object.hasOwn(
                value.lastApplied,
                key
            ) ||
            !isRecord(value.lastApplied[key]) ||
            !isJsonValue(value.lastApplied[key])
        ) {
            return false;
        }
    }

    return (
        Object.keys(value.lastApplied).length ===
        customizationKeys.length
    );
}

export function isPendingTransaction(
    value: unknown
): value is PendingTransaction {
    if (!isRecord(value)) {
        return false;
    }

    if (
        typeof value.id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(value.id) ||
        (
            value.operation !== "apply" &&
            value.operation !== "restore"
        ) ||
        typeof value.createdAt !== "string" ||
        !Number.isFinite(
            Date.parse(value.createdAt)
        ) ||
        !Array.isArray(value.mutations) ||
        value.mutations.length > 4 ||
        !value.mutations.every(
            isJournalMutation
        )
    ) {
        return false;
    }

    if (
        value.previous !== null &&
        !isCommittedSession(value.previous)
    ) {
        return false;
    }

    if (
        value.next !== null &&
        !isCommittedSession(value.next)
    ) {
        return false;
    }

    if (
        value.operation === "apply" &&
        value.next === null
    ) {
        return false;
    }

    if (
        value.operation === "restore" &&
        (
            value.previous === null ||
            value.next !== null
        )
    ) {
        return false;
    }

    const scope =
        value.next?.active.scope ??
        value.previous?.active.scope;

    const keys = new Set<string>();

    for (const mutation of value.mutations) {
        if (
            mutation.scope !== scope ||
            keys.has(mutation.key)
        ) {
            return false;
        }

        keys.add(mutation.key);
    }

    return true;
}

export function createEmptyJournal():
    JournalSnapshot {
    return {
        version: 1,
        committed: null,
        pending: null
    };
}

export function decodeJournal(
    value: unknown
): JournalSnapshot {
    if (value === undefined) {
        return createEmptyJournal();
    }

    if (
        !isRecord(value) ||
        value.version !== 1
    ) {
        throw new Error(
            "Unsupported or invalid recovery journal"
        );
    }

    if (
        value.committed !== null &&
        !isCommittedSession(value.committed)
    ) {
        throw new Error(
            "Invalid committed application session"
        );
    }

    if (
        value.pending !== null &&
        !isPendingTransaction(value.pending)
    ) {
        throw new Error(
            "Invalid pending transaction"
        );
    }

    if (
        value.pending !== null &&
        !isDeepStrictEqual(
            value.pending.previous,
            value.committed
        )
    ) {
        throw new Error(
            "Journal transaction history is inconsistent"
        );
    }

    return {
        version: 1,
        committed:
            structuredClone(value.committed),
        pending:
            structuredClone(value.pending)
    };
}
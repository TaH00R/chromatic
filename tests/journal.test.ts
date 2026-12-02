import { test } from "node:test";
import assert from "node:assert/strict";

import {
    ApplicationJournal
} from "../src/runtime/journal";

import {
    MemoryJournalStorage
} from "../src/runtime/journal-storage";

import {
    encodeValue,
    decodeValue,
    decodeJournal
} from "../src/runtime/journal-schema";

import {
    customizationKeys
} from "../src/runtime/application-types";

import type {
    SettingsBackend,
    SettingsScope
} from "../src/runtime/settings";

import type {
    SettingsMutation
} from "../src/runtime/transaction";

import type {
    CommittedSession,
    JournalSnapshot
} from "../src/runtime/journal-types";

const THEME_KEY =
    "workbench.colorTheme";

const ORIGINAL =
    "Default Dark Modern";

const CUSTOM =
    "CHROMATIC Custom";

class TestSettingsBackend
    implements SettingsBackend {

    private readonly values =
        new Map<string, unknown>();

    public writes = 0;
    public failWrites = false;

    private makeKey(
        key: string,
        scope: SettingsScope
    ): string {
        return `${scope}:${key}`;
    }

    public read<T>(
        key: string,
        scope: SettingsScope
    ): T | undefined {
        return structuredClone(
            this.values.get(
                this.makeKey(key, scope)
            )
        ) as T | undefined;
    }

    public effective<T>(
        key: string
    ): T | undefined {
        return (
            this.read<T>(
                key,
                "workspace"
            ) ??
            this.read<T>(
                key,
                "global"
            )
        );
    }

    public async write(
        key: string,
        value: unknown,
        scope: SettingsScope
    ): Promise<void> {
        if (this.failWrites) {
            throw new Error(
                "Simulated write failure"
            );
        }

        const id =
            this.makeKey(key, scope);

        if (value === undefined) {
            this.values.delete(id);
        } else {
            this.values.set(
                id,
                structuredClone(value)
            );
        }

        this.writes++;
    }
}

function createSession():
    CommittedSession {
    return {
        active: {
            id: "custom-ocean",
            name: "Nordic Ocean",
            revision: 1,
            variant: "Deep",
            scope: "global"
        },
        session: {
            scope: "global",
            previousTheme: ORIGINAL,
            previousThemeValue: ORIGINAL,
            backups:
                customizationKeys.map(key => ({
                    key,
                    existed: false
                }))
        },
        lastApplied:
            Object.fromEntries(
                customizationKeys.map(key => [
                    key,
                    {}
                ])
            )
    };
}

async function setup() {
    const storage =
        new MemoryJournalStorage();

    const backend =
        new TestSettingsBackend();

    const journal =
        new ApplicationJournal(storage);

    await backend.write(
        THEME_KEY,
        ORIGINAL,
        "global"
    );

    const mutations: SettingsMutation[] = [
        {
            key: THEME_KEY,
            scope: "global",
            value: CUSTOM
        }
    ];

    return {
        storage,
        backend,
        journal,
        mutations,
        session: createSession()
    };
}

test("encodes missing settings", () => {
    assert.deepEqual(
        encodeValue(undefined),
        {
            exists: false
        }
    );
});

test("preserves null settings", () => {
    assert.deepEqual(
        encodeValue(null),
        {
            exists: true,
            value: null
        }
    );
});

test("round trips setting values", () => {
    for (
        const value of [
            undefined,
            null,
            false,
            42,
            "theme",
            { color: "#FFFFFF" },
            [1, 2, 3]
        ]
    ) {
        assert.deepEqual(
            decodeValue(
                encodeValue(value)
            ),
            value
        );
    }
});

test("rejects non JSON-compatible values", () => {
    for (
        const value of [
            NaN,
            Infinity,
            () => undefined,
            { invalid: undefined }
        ]
    ) {
        assert.throws(() => {
            encodeValue(value);
        });
    }
});

test("creates an empty journal", async () => {
    const { journal } =
        await setup();

    await journal.initialize();

    assert.equal(
        journal.committed,
        null
    );

    assert.equal(
        journal.pending,
        null
    );
});

test("rejects unsupported journal versions", () => {
    assert.throws(() => {
        decodeJournal({
            version: 999,
            committed: null,
            pending: null
        });
    });
});

test("persists pending transactions", async () => {
    const {
        journal,
        storage,
        backend,
        mutations,
        session
    } = await setup();

    const prepared =
        await journal.prepare(
            "apply",
            mutations,
            session,
            backend
        );

    const restarted =
        new ApplicationJournal(storage);

    await restarted.initialize();

    assert.equal(
        restarted.pending?.id,
        prepared.id
    );
});

test("preparation does not modify settings", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    const writes = backend.writes;

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    assert.equal(
        backend.writes,
        writes
    );

    assert.equal(
        backend.effective(THEME_KEY),
        ORIGINAL
    );
});

test("commits completed transactions", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    const prepared =
        await journal.prepare(
            "apply",
            mutations,
            session,
            backend
        );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    await journal.commit(
        prepared.id,
        backend
    );

    assert.equal(
        journal.pending,
        null
    );

    assert.deepEqual(
        journal.committed,
        session
    );
});

test("committed sessions survive restart", async () => {
    const {
        storage,
        journal,
        backend,
        mutations,
        session
    } = await setup();

    const prepared =
        await journal.prepare(
            "apply",
            mutations,
            session,
            backend
        );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    await journal.commit(
        prepared.id,
        backend
    );

    const restarted =
        new ApplicationJournal(storage);

    await restarted.initialize();

    assert.deepEqual(
        restarted.committed,
        session
    );

    assert.equal(
        restarted.pending,
        null
    );
});

test("rejects committing unapplied changes", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    const prepared =
        await journal.prepare(
            "apply",
            mutations,
            session,
            backend
        );

    await assert.rejects(
        journal.commit(
            prepared.id,
            backend
        )
    );

    assert.ok(
        journal.pending
    );
});

test("rejects invalid transaction identifiers", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    await assert.rejects(
        journal.commit(
            "invalid-id",
            backend
        )
    );
});

test("rejects overlapping transactions", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    await assert.rejects(
        journal.prepare(
            "apply",
            mutations,
            session,
            backend
        )
    );
});

test("recovers a crash before settings writes", async () => {
    const {
        storage,
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    const restarted =
        new ApplicationJournal(storage);

    const result =
        await restarted.recover(backend);

    assert.equal(
        result.status,
        "rolled-back"
    );

    assert.equal(
        result.skipped,
        1
    );

    assert.equal(
        backend.effective(THEME_KEY),
        ORIGINAL
    );

    assert.equal(
        restarted.pending,
        null
    );
});

test("recovers a crash after settings writes", async () => {
    const {
        storage,
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    const restarted =
        new ApplicationJournal(storage);

    const result =
        await restarted.recover(backend);

    assert.equal(
        result.restored,
        1
    );

    assert.equal(
        backend.effective(THEME_KEY),
        ORIGINAL
    );
});

test("preserves externally modified settings", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    await backend.write(
        THEME_KEY,
        "Solarized Dark",
        "global"
    );

    const result =
        await journal.recover(backend);

    assert.equal(
        result.status,
        "conflict"
    );

    assert.deepEqual(
        result.conflicts,
        [THEME_KEY]
    );

    assert.equal(
        backend.effective(THEME_KEY),
        "Solarized Dark"
    );

    assert.ok(journal.pending);
});

test("restores originally absent settings", async () => {
    const {
        journal,
        backend,
        session
    } = await setup();

    const key =
        "workbench.colorCustomizations";

    const value = {
        "[CHROMATIC Custom]": {
            "editor.background": "#302D3B"
        }
    };

    await journal.prepare(
        "apply",
        [
            {
                key,
                scope: "global",
                value
            }
        ],
        session,
        backend
    );

    await backend.write(
        key,
        value,
        "global"
    );

    await journal.recover(backend);

    assert.equal(
        backend.read(key, "global"),
        undefined
    );
});

test("recovers partial multi-setting transactions", async () => {
    const {
        journal,
        backend,
        session
    } = await setup();

    const key =
        "workbench.colorCustomizations";

    const value = {
        "[CHROMATIC Custom]": {
            "editor.background": "#302D3B"
        }
    };

    await journal.prepare(
        "apply",
        [
            {
                key,
                scope: "global",
                value
            },
            {
                key: THEME_KEY,
                scope: "global",
                value: CUSTOM
            }
        ],
        session,
        backend
    );

    await backend.write(
        key,
        value,
        "global"
    );

    const result =
        await journal.recover(backend);

    assert.equal(
        result.restored,
        1
    );

    assert.equal(
        result.skipped,
        1
    );

    assert.equal(
        backend.read(key, "global"),
        undefined
    );
});

test("retains journal when recovery writes fail", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    backend.failWrites = true;

    const result =
        await journal.recover(backend);

    assert.equal(
        result.status,
        "conflict"
    );

    assert.ok(journal.pending);
});

test("supports retrying failed recovery", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    backend.failWrites = true;

    await journal.recover(backend);

    backend.failWrites = false;

    const result =
        await journal.recover(backend);

    assert.equal(
        result.status,
        "rolled-back"
    );

    assert.equal(
        journal.pending,
        null
    );

    assert.equal(
        backend.effective(THEME_KEY),
        ORIGINAL
    );
});

test("recovery is idempotent", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await journal.prepare(
        "apply",
        mutations,
        session,
        backend
    );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    await journal.recover(backend);

    const writes = backend.writes;

    const result =
        await journal.recover(backend);

    assert.equal(
        result.status,
        "clean"
    );

    assert.equal(
        backend.writes,
        writes
    );
});

test("rejects unrecognized settings keys", async () => {
    const {
        journal,
        backend,
        session
    } = await setup();

    await assert.rejects(
        journal.prepare(
            "apply",
            [
                {
                    key: "editor.fontSize",
                    scope: "global",
                    value: 20
                }
            ],
            session,
            backend
        )
    );
});

test("rejects transactions containing duplicate keys", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    await assert.rejects(
        journal.prepare(
            "apply",
            [
                ...mutations,
                ...mutations
            ],
            session,
            backend
        )
    );
});

test("does not prepare when persistence fails", async () => {
    const storage =
        new class extends MemoryJournalStorage {
            public override async save(
                _snapshot: JournalSnapshot
            ): Promise<void> {
                throw new Error(
                    "Simulated persistence failure"
                );
            }
        }();

    const journal =
        new ApplicationJournal(storage);

    const {
        backend,
        mutations,
        session
    } = await setup();

    await assert.rejects(
        journal.prepare(
            "apply",
            mutations,
            session,
            backend
        )
    );

    assert.equal(
        journal.pending,
        null
    );

    assert.equal(
        backend.effective(THEME_KEY),
        ORIGINAL
    );
});

test("restores previous committed session after interrupted restoration", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    const application =
        await journal.prepare(
            "apply",
            mutations,
            session,
            backend
        );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    await journal.commit(
        application.id,
        backend
    );

    await journal.prepare(
        "restore",
        [
            {
                key: THEME_KEY,
                scope: "global",
                value: ORIGINAL
            }
        ],
        null,
        backend
    );

    await backend.write(
        THEME_KEY,
        ORIGINAL,
        "global"
    );

    const result =
        await journal.recover(backend);

    assert.equal(
        result.status,
        "rolled-back"
    );

    assert.equal(
        backend.effective(THEME_KEY),
        CUSTOM
    );

    assert.deepEqual(
        journal.committed,
        session
    );
});

test("commits successful restoration", async () => {
    const {
        journal,
        backend,
        mutations,
        session
    } = await setup();

    const application =
        await journal.prepare(
            "apply",
            mutations,
            session,
            backend
        );

    await backend.write(
        THEME_KEY,
        CUSTOM,
        "global"
    );

    await journal.commit(
        application.id,
        backend
    );

    const restoration =
        await journal.prepare(
            "restore",
            [
                {
                    key: THEME_KEY,
                    scope: "global",
                    value: ORIGINAL
                }
            ],
            null,
            backend
        );

    await backend.write(
        THEME_KEY,
        ORIGINAL,
        "global"
    );

    await journal.commit(
        restoration.id,
        backend
    );

    assert.equal(
        journal.committed,
        null
    );

    assert.equal(
        journal.pending,
        null
    );
});
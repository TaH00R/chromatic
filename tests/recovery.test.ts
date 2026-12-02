import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FileRecoveryStorage, MemoryRecoveryStorage, RecoveryJournal, SessionJournals, encode, plan } from "../src/runtime/recovery";
import type { CommittedSession, RecoveryStorage } from "../src/runtime/recovery";
import { customizationKeys } from "../src/runtime/application-types";
import { MemorySettingsBackend } from "./helpers/memory-settings";

const key = "workbench.colorTheme";
const original = "Default Dark Modern";
const custom = "CHROMATIC Custom";
const session: CommittedSession = {
    active: { id: "custom-ocean", name: "Ocean", revision: 1, variant: "Dusk", scope: "global" },
    session: { scope: "global", previousTheme: original, previousThemeValue: original, backups: customizationKeys.map(key => ({ key, existed: false })) },
    lastApplied: Object.fromEntries(customizationKeys.map(key => [key, {}]))
};

function setup() {
    const storage = new MemoryRecoveryStorage();
    const backend = new MemorySettingsBackend({ [key]: original });
    const restart = () => new RecoveryJournal(storage, "global");
    return { storage, backend, restart, journal: restart() };
}

test("persistent session is reloaded", async () => {
    const { backend, journal, restart } = setup();
    await journal.execute(backend, [plan(key, "global", original, custom)], session);
    const next = restart();
    await next.initialize();
    assert.deepEqual(next.committed, session);
    assert.equal(next.pending, false);
    await next.execute(backend, [plan(key, "global", custom, original)], null);
    assert.equal(backend.effective(key), original);
    assert.equal(next.committed, null);
});

test("stale plan fails before persistence", async () => {
    const { backend, journal, storage } = setup();
    const mutation = plan(key, "global", original, custom);
    await backend.write(key, "External", "global");
    await assert.rejects(journal.execute(backend, [mutation], session), /changed/);
    assert.equal(await storage.load(), undefined);
    assert.equal(backend.effective(key), "External");
});

test("partial settings failure rolls back", async () => {
    const { backend, journal } = setup();
    const colors = customizationKeys[0];
    backend.failAtAttempt = 2;
    await assert.rejects(journal.execute(backend, [plan(colors, "global", undefined, {}), plan(key, "global", original, custom)], session));
    assert.equal(backend.read(colors, "global"), undefined);
    assert.equal(backend.effective(key), original);
    assert.equal(journal.pending, false);
});

test("absent settings survive journal round trip", async () => {
    const storage = new MemoryRecoveryStorage();
    const backend = new MemorySettingsBackend();
    const journal = new RecoveryJournal(storage, "global");
    await journal.execute(backend, [plan(key, "global", undefined, custom)], session);
    await new RecoveryJournal(storage, "global").execute(backend, [plan(key, "global", custom, undefined)], null);
    assert.equal(backend.read(key, "global"), undefined);
});

test("startup recovers a pending write", async () => {
    const { backend, storage, restart } = setup();
    await storage.save({ version: 1, committed: null, pending: [{ key, scope: "global", before: encode(original), after: encode(custom) }] });
    await backend.write(key, custom, "global");
    const next = restart();
    assert.deepEqual(await next.recover(backend), []);
    assert.equal(backend.effective(key), original);
    assert.equal(next.pending, false);
    const writes = backend.writes;
    await next.recover(backend);
    assert.equal(backend.writes, writes);
});

test("startup preserves an external conflict until explicitly accepted", async () => {
    const { backend, storage, restart } = setup();
    await storage.save({ version: 1, committed: null, pending: [{ key, scope: "global", before: encode(original), after: encode(custom) }] });
    await backend.write(key, "External", "global");
    const next = restart();
    assert.deepEqual(await next.recover(backend), [key]);
    assert.equal(next.pending, true);
    assert.deepEqual(await next.recover(backend, true), [key]);
    assert.equal(next.pending, false);
    assert.equal(backend.effective(key), "External");
});

test("failed preparation does not modify settings", async () => {
    const { backend } = setup();
    const storage: RecoveryStorage = { load: async () => undefined, save: async () => { throw new Error("disk full"); } };
    const journal = new RecoveryJournal(storage, "global");
    await assert.rejects(journal.execute(backend, [plan(key, "global", original, custom)], session), /disk full/);
    assert.equal(backend.writes, 0);
});

test("failed commit restores settings", async () => {
    const { backend } = setup();
    const storage = new class extends MemoryRecoveryStorage {
        private calls = 0;
        public override async save(value: Parameters<MemoryRecoveryStorage["save"]>[0]): Promise<void> {
            if (++this.calls === 2) throw new Error("commit failed");
            await super.save(value);
        }
    }();
    const journal = new RecoveryJournal(storage, "global");
    await assert.rejects(journal.execute(backend, [plan(key, "global", original, custom)], session), /commit failed/);
    assert.equal(backend.effective(key), original);
    assert.equal(journal.pending, false);
});

test("invalid journal keys cannot trigger writes", async () => {
    const { backend } = setup();
    const storage = new MemoryRecoveryStorage();
    await storage.save({ version: 1, committed: null, pending: [{ key: "editor.fontSize", scope: "global", before: encode(12), after: encode(20) }] });
    await assert.rejects(new RecoveryJournal(storage, "global").recover(backend), /Invalid recovery mutation/);
    assert.equal(backend.writes, 0);
});

test("workspace journal rejects a global record", async () => {
    const { storage, backend } = setup();
    await storage.save({ version: 1, committed: session, pending: null });
    await assert.rejects(new RecoveryJournal(storage, "workspace").recover(backend), /Invalid workspace/);
    assert.equal(backend.writes, 0);
});

test("overlapping scope journals fail closed", async () => {
    const { storage, backend } = setup();
    const workspace = new MemoryRecoveryStorage();
    await storage.save({ version: 1, committed: session, pending: null });
    await workspace.save({ version: 1, committed: null, pending: [{ key, scope: "workspace", before: encode(undefined), after: encode(custom) }] });
    const journals = new SessionJournals(new RecoveryJournal(storage, "global"), new RecoveryJournal(workspace, "workspace"));
    await assert.rejects(journals.initialize(backend), /Overlapping/);
    assert.equal(backend.writes, 0);
});

test("file journal survives new storage and journal instances", async () => {
    const directory = await mkdtemp(join(tmpdir(), "chromatic-recovery-"));
    try {
        const path = join(directory, "journal.json");
        const { backend } = setup();
        await new RecoveryJournal(new FileRecoveryStorage(path), "global").execute(backend, [plan(key, "global", original, custom)], session);
        const next = new RecoveryJournal(new FileRecoveryStorage(path), "global");
        await next.initialize();
        assert.deepEqual(next.committed, session);
        await next.execute(backend, [plan(key, "global", custom, original)], null);
        assert.equal(backend.effective(key), original);
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test("corrupt JSON is not silently replaced", async () => {
    const directory = await mkdtemp(join(tmpdir(), "chromatic-corrupt-"));
    try {
        const path = join(directory, "journal.json");
        await writeFile(path, "{ broken");
        const { backend } = setup();
        await assert.rejects(new RecoveryJournal(new FileRecoveryStorage(path), "global").recover(backend));
        assert.equal(backend.writes, 0);
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test("concurrent transactions on one journal serialize and reject stale plans", async () => {
    const { backend, journal } = setup();
    const first = journal.execute(backend, [plan(key, "global", original, custom)], session);
    const second = journal.execute(backend, [plan(key, "global", original, "Other")], session);
    await first;
    await assert.rejects(second, /changed before preparation/);
    assert.equal(backend.effective(key), custom);
    assert.equal(journal.pending, false);
});

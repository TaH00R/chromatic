import { isDeepStrictEqual } from "node:util";
import { customizationKeys } from "./application-types";
import type { AppliedTheme, ApplicationSession } from "./application-types";
import type { SettingsBackend, SettingsScope } from "./settings";
import type { SettingsMutation, TransactionResult } from "./transaction";
import { isSettingsObject } from "./settings";
import { readJson, writeJson } from "./atomic-json";

const themeKey = "workbench.colorTheme";
const keys = new Set<string>([themeKey, ...customizationKeys]);

export type StoredValue = { exists: false } | { exists: true; value: unknown };
export interface PlannedMutation extends SettingsMutation { before: StoredValue }
export interface CommittedSession {
    active: AppliedTheme;
    session: ApplicationSession;
    lastApplied: Record<string, unknown>;
}
interface PendingMutation {
    key: string;
    scope: SettingsScope;
    before: StoredValue;
    after: StoredValue;
}
interface Snapshot {
    version: 1;
    committed: CommittedSession | null;
    pending: PendingMutation[] | null;
}
export interface RecoveryStorage {
    load(): Promise<unknown>;
    save(value: Snapshot): Promise<void>;
}
export class FileRecoveryStorage implements RecoveryStorage {
    public constructor(private readonly path: string) {}
    public load(): Promise<unknown> { return readJson(this.path); }
    public save(value: Snapshot): Promise<void> { return writeJson(this.path, value); }
}
export class MemoryRecoveryStorage implements RecoveryStorage {
    private value: unknown;
    public async load(): Promise<unknown> { return structuredClone(this.value); }
    public async save(value: Snapshot): Promise<void> { this.value = JSON.parse(JSON.stringify(value)); }
}
function jsonValue(value: unknown, depth = 0): boolean {
    if (depth > 64) return false;
    if (value === null || typeof value === "string" || typeof value === "boolean") return true;
    if (typeof value === "number") return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(item => jsonValue(item, depth + 1));
    if (isSettingsObject(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
        return Object.values(value).every(item => jsonValue(item, depth + 1));
    }
    return false;
}
export function encode(value: unknown): StoredValue {
    if (value === undefined) return { exists: false };
    if (!jsonValue(value)) throw new Error("Non-JSON setting value");
    return { exists: true, value: structuredClone(value) };
}
function decode(value: StoredValue): unknown { return value.exists ? structuredClone(value.value) : undefined; }
function validValue(value: unknown, key: string): boolean {
    if (!isSettingsObject(value)) return false;
    if (value.exists === false) return !Object.hasOwn(value, "value");
    return value.exists === true && jsonValue(value.value) && (key === themeKey ? typeof value.value === "string" : isSettingsObject(value.value));
}
function validSession(value: unknown, scope: SettingsScope): value is CommittedSession {
    if (!isSettingsObject(value) || !isSettingsObject(value.active) || !isSettingsObject(value.session) || !isSettingsObject(value.lastApplied)) return false;
    const a = value.active, s = value.session;
    if (typeof a.id !== "string" || !/^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.id) || typeof a.name !== "string" || !a.name.trim() || typeof a.revision !== "number" || !Number.isSafeInteger(a.revision) || a.revision < 1 || !["Mist", "Dusk", "Deep"].includes(String(a.variant)) || a.scope !== scope || s.scope !== scope || !Array.isArray(s.backups) || s.backups.length !== customizationKeys.length) return false;
    if ([s.previousTheme, s.previousThemeValue].some(v => v !== undefined && typeof v !== "string")) return false;
    const seen = new Set<string>();
    for (const backup of s.backups) {
        if (!isSettingsObject(backup) || typeof backup.key !== "string" || !customizationKeys.some(key => key === backup.key) || seen.has(backup.key) || typeof backup.existed !== "boolean") return false;
        if (backup.existed ? !isSettingsObject(backup.value) || !jsonValue(backup.value) : backup.value !== undefined) return false;
        if (backup.containerExisted !== undefined && typeof backup.containerExisted !== "boolean") return false;
        seen.add(backup.key);
    }
    const last = value.lastApplied;
    return Object.keys(last).length === customizationKeys.length && customizationKeys.every(key => isSettingsObject(last[key]) && jsonValue(last[key]));
}
function parse(value: unknown, scope: SettingsScope): Snapshot {
    if (value === undefined) return { version: 1, committed: null, pending: null };
    if (!isSettingsObject(value) || value.version !== 1 || (value.committed !== null && !validSession(value.committed, scope))) throw new Error(`Invalid ${scope} recovery journal`);
    if (value.pending !== null) {
        if (!Array.isArray(value.pending) || value.pending.length > keys.size) throw new Error("Invalid pending recovery transaction");
        const seen = new Set<string>();
        for (const m of value.pending) {
            if (!isSettingsObject(m) || typeof m.key !== "string" || !keys.has(m.key) || seen.has(m.key) || m.scope !== scope || !validValue(m.before, m.key) || !validValue(m.after, m.key)) throw new Error("Invalid recovery mutation");
            seen.add(m.key);
        }
    }
    return structuredClone(value) as unknown as Snapshot;
}
export function plan(key: string, scope: SettingsScope, before: unknown, value: unknown): PlannedMutation {
    return { key, scope, before: encode(before), value: structuredClone(value) };
}
export class RecoveryJournal {
    private state: Snapshot = { version: 1, committed: null, pending: null };
    private loaded = false;
    private queue: Promise<void> = Promise.resolve();
    public constructor(private readonly storage: RecoveryStorage, private readonly scope: SettingsScope) {}
    public get committed(): CommittedSession | null { return structuredClone(this.state.committed); }
    public get pending(): boolean { return this.state.pending !== null; }
    private enqueue<T>(operation: () => Promise<T>): Promise<T> {
        const result = this.queue.then(operation);
        this.queue = result.then(() => undefined, () => undefined);
        return result;
    }
    public initialize(): Promise<void> { return this.enqueue(() => this.load()); }
    private async load(): Promise<void> {
        if (this.loaded) return;
        this.state = parse(await this.storage.load(), this.scope);
        this.loaded = true;
    }
    private async persist(value: Snapshot): Promise<void> {
        const next = parse(JSON.parse(JSON.stringify(value)), this.scope);
        await this.storage.save(next);
        this.state = next;
    }
    public recover(backend: SettingsBackend, acceptConflicts = false): Promise<string[]> {
        return this.enqueue(() => this.recoverPending(backend, acceptConflicts));
    }
    private async recoverPending(backend: SettingsBackend, acceptConflicts = false): Promise<string[]> {
        await this.load();
        if (!this.state.pending) return [];
        const conflicts: string[] = [];
        for (const m of [...this.state.pending].reverse()) {
            const before = decode(m.before), after = decode(m.after);
            const current = backend.read(m.key, m.scope);
            if (isDeepStrictEqual(current, before)) continue;
            if (!isDeepStrictEqual(current, after)) { conflicts.push(m.key); continue; }
            await backend.write(m.key, before, m.scope);
            if (!isDeepStrictEqual(backend.read(m.key, m.scope), before)) throw new Error(`Recovery write did not persist: ${m.key}`);
        }
        if (!conflicts.length || acceptConflicts) await this.persist({ ...this.state, pending: null });
        return conflicts;
    }
    public execute(backend: SettingsBackend, mutations: PlannedMutation[], next: CommittedSession | null): Promise<TransactionResult> {
        const input = structuredClone(mutations);
        const target = structuredClone(next);
        return this.enqueue(() => this.executePrepared(backend, input, target));
    }
    private async executePrepared(backend: SettingsBackend, mutations: PlannedMutation[], next: CommittedSession | null): Promise<TransactionResult> {
        await this.load();
        if (this.pending) throw new Error("Unresolved recovery transaction");
        if (next !== null && !validSession(JSON.parse(JSON.stringify(next)), this.scope)) throw new Error("Invalid application session");
        const pending = mutations.map(m => ({ key: m.key, scope: m.scope, before: m.before, after: encode(m.value) }));
        for (const m of pending) if (!isDeepStrictEqual(backend.read(m.key, m.scope), decode(m.before))) throw new Error(`Setting changed before preparation: ${m.key}`);
        await this.persist({ ...this.state, pending });
        let writes = 0, skipped = 0;
        try {
            for (const m of pending) {
                const before = decode(m.before), after = decode(m.after);
                if (!isDeepStrictEqual(backend.read(m.key, m.scope), before)) throw new Error(`Setting changed before write: ${m.key}`);
                if (isDeepStrictEqual(before, after)) { skipped++; continue; }
                await backend.write(m.key, after, m.scope);
                writes++;
            }
            for (const m of pending) if (!isDeepStrictEqual(backend.read(m.key, m.scope), decode(m.after))) throw new Error(`Setting changed before commit: ${m.key}`);
            await this.persist({ version: 1, committed: next, pending: null });
            return { writes, skipped };
        } catch (error) {
            const conflicts = await this.recoverPending(backend);
            if (conflicts.length) throw new Error(`Recovery conflict: ${conflicts.join(", ")}; ${String(error)}`);
            throw error;
        }
    }
}
export class SessionJournals {
    public constructor(public readonly global: RecoveryJournal, public readonly workspace: RecoveryJournal) {}
    public forScope(scope: SettingsScope): RecoveryJournal { return scope === "global" ? this.global : this.workspace; }
    public async initialize(backend: SettingsBackend, acceptConflicts = false): Promise<CommittedSession | null> {
        await this.global.initialize();
        await this.workspace.initialize();
        if ((this.global.committed || this.global.pending) && (this.workspace.committed || this.workspace.pending)) throw new Error("Overlapping global and workspace sessions; restore in the original workspace first");
        for (const journal of [this.global, this.workspace]) {
            const conflicts = await journal.recover(backend, acceptConflicts);
            if (conflicts.length && !acceptConflicts) throw new Error(`Recovery conflict: ${conflicts.join(", ")}`);
        }
        return this.global.committed ?? this.workspace.committed;
    }
}

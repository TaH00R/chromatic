import { test } from "node:test";
import assert from "node:assert/strict";
import { ThemeApplicator } from "../src/runtime/applicator";
import { MemoryRecoveryStorage, RecoveryJournal, SessionJournals } from "../src/runtime/recovery";
import { MemorySettingsBackend } from "./helpers/memory-settings";
import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";
import { customizationKeys } from "../src/runtime/application-types";

const key = "workbench.colorTheme";
const original = "Default Dark Modern";
const host = "CHROMATIC Custom";
const colors = customizationKeys[0];

async function setup(initial: Record<string, unknown> = {}, workspace: Record<string, unknown> = {}) {
    const backend = new MemorySettingsBackend({ [key]: original, ...initial }, workspace);
    const global = new MemoryRecoveryStorage(), local = new MemoryRecoveryStorage();
    const restart = () => new ThemeApplicator(backend, new SessionJournals(new RecoveryJournal(global, "global"), new RecoveryJournal(local, "workspace")));
    const library = new ThemeLibrary(new MemoryStorage());
    const theme = await library.generate({ name: "Ocean", seed: "#79C9D5" });
    return { backend, restart, library, theme, global, local };
}

test("restores the original settings across applicator restarts", async () => {
    const { backend, restart, theme } = await setup();
    await restart().apply(theme, "Deep");
    const next = restart();
    await next.initialize();
    assert.equal(next.activeTheme?.id, theme.id);
    assert.equal(next.activeTheme?.variant, "Deep");
    assert.equal(await next.restore(), true);
    assert.equal(backend.effective(key), original);
    for (const key of customizationKeys) assert.equal(backend.read(key, "global"), undefined);
});

test("custom-to-custom switches retain original backup", async () => {
    const { backend, restart, theme, library } = await setup();
    const second = await library.generate({ name: "Ember", seed: "#EBA987" });
    await restart().apply(theme);
    await restart().apply(second, "Mist");
    await restart().restore();
    assert.equal(backend.effective(key), original);
});

test("same theme after restart does not write settings or journal", async () => {
    const { backend, restart, theme, global } = await setup();
    await restart().apply(theme);
    const writes = backend.writes, snapshot = await global.load();
    assert.equal((await restart().apply(theme)).writes, 0);
    assert.equal(backend.writes, writes);
    assert.deepEqual(await global.load(), snapshot);
});

test("empty original customization container is preserved", async () => {
    const { backend, restart, theme } = await setup({ [colors]: {} });
    await restart().apply(theme);
    await restart().restore();
    assert.deepEqual(backend.read(colors, "global"), {});
});

test("persistent apply refuses to overwrite externally changed managed scope", async () => {
    const { backend, restart, theme } = await setup();
    await restart().apply(theme);
    const external = { "[CHROMATIC Custom]": { "editor.background": "#101010" } };
    await backend.write(colors, external, "global");
    await assert.rejects(restart().apply(theme), /Managed customization changed/);
    await restart().restore();
    assert.deepEqual(backend.read(colors, "global"), external);
});

test("unrelated customization changes survive restart and restoration", async () => {
    const { backend, restart, theme } = await setup();
    await restart().apply(theme);
    await backend.write(colors, { ...backend.read<object>(colors, "global"), "editorCursor.foreground": "#ABCDEF" }, "global");
    await restart().restore();
    assert.deepEqual(backend.read(colors, "global"), { "editorCursor.foreground": "#ABCDEF" });
});

test("workspace application does not change global theme", async () => {
    const { backend, restart, theme, global } = await setup({}, { [key]: "Workspace Theme" });
    await restart().apply(theme);
    assert.equal(backend.read(key, "workspace"), host);
    assert.equal(backend.read(key, "global"), original);
    assert.equal(await global.load(), undefined);
    await restart().restore();
    assert.equal(backend.read(key, "workspace"), "Workspace Theme");
});

test("legacy custom host is not captured as its own previous theme", async () => {
    const { backend, restart, theme } = await setup({ [key]: host });
    await assert.rejects(restart().apply(theme), /No restoration record/);
    assert.equal(backend.writes, 0);
});

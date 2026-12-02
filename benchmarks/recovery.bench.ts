import { performance } from "node:perf_hooks";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FileRecoveryStorage, RecoveryJournal, plan } from "../src/runtime/recovery";
import type { CommittedSession } from "../src/runtime/recovery";
import { customizationKeys } from "../src/runtime/application-types";
import { MemorySettingsBackend } from "../tests/helpers/memory-settings";

const key = "workbench.colorTheme";
const original = "Default Dark Modern", custom = "CHROMATIC Custom";
const session: CommittedSession = {
    active: { id: "custom-benchmark", name: "Benchmark", revision: 1, variant: "Dusk", scope: "global" },
    session: { scope: "global", previousThemeValue: original, previousTheme: original, backups: customizationKeys.map(key => ({ key, existed: false })) },
    lastApplied: Object.fromEntries(customizationKeys.map(key => [key, {}]))
};

function percentile(values: number[], fraction: number): number {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
}

async function main() {
    const directory = await mkdtemp(join(tmpdir(), "chromatic-benchmark-"));
    try {
        const path = join(directory, "journal.json");
        const journal = new RecoveryJournal(new FileRecoveryStorage(path), "global");
        const backend = new MemorySettingsBackend({ [key]: original });
        const cycles = 200;
        const measurements: number[] = [];
        let activeBytes = 0;
        const before = process.memoryUsage();
        for (let i = 0; i < cycles + 10; i++) {
            const start = performance.now();
            await journal.execute(backend, [plan(key, "global", original, custom)], session);
            if (i === 0) activeBytes = (await stat(path)).size;
            await journal.execute(backend, [plan(key, "global", custom, original)], null);
            if (i >= 10) measurements.push(performance.now() - start);
        }
        const after = process.memoryUsage();
        console.log("CHROMATIC disk journal benchmark (synthetic settings backend)");
        console.log(`Cycles: ${cycles}; two transactions per cycle`);
        console.log(`Mean: ${(measurements.reduce((a, b) => a + b, 0) / cycles).toFixed(3)} ms/cycle`);
        console.log(`P50: ${percentile(measurements, 0.5).toFixed(3)} ms; P95: ${percentile(measurements, 0.95).toFixed(3)} ms; P99: ${percentile(measurements, 0.99).toFixed(3)} ms`);
        console.log(`Sample committed journal: ${activeBytes} bytes`);
        console.log(`RSS: ${(before.rss / 1048576).toFixed(2)} -> ${(after.rss / 1048576).toFixed(2)} MiB`);
        console.log(`Heap used: ${(before.heapUsed / 1048576).toFixed(2)} -> ${(after.heapUsed / 1048576).toFixed(2)} MiB (not a leak test)`);
    } finally { await rm(directory, { recursive: true, force: true }); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

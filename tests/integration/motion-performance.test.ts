import assert from "node:assert/strict";
import { describe, it, before, after } from "mocha";
import { palettes } from "../../src/palettes";
import { motionPresets } from "../../src/core/motion/catalog";
import { nativeIdentity } from "../../src/runtime/switch-events";
import { measureSwitch, openLanguage, setSetting, waitFor } from "./helpers";
import { cleanUp, getRuntime, resetAll } from "./runtime";
import type { Runtime } from "./runtime";

const percentile = (values: number[], percent: number) => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * percent / 100) - 1)];

describe("CHROMATIC motion performance", function () {
    this.timeout(120000);
    let api: Runtime;

    before(async () => {
        api = await getRuntime();
        await resetAll();
        await setSetting("switchDelay", 40);
        await setSetting("motion.minimumInterval", 0);
        await setSetting("motion.allowUnknownPreference", true);
    });
    after(() => cleanUp(api));

    it("does not delay switching", async () => {
        const languages = [["go", "Glacier"], ["rust", "Oxide"], ["python", "Canopy"], ["cpp", "Amethyst"]];
        const samples = { off: [] as number[], on: [] as number[] };
        for (const [language, family] of languages) await measureSwitch(language, `CHROMATIC ${family} Dusk`);
        // Interleaved, so drift during the run affects both sides equally.
        for (let round = 0; round < 16; round++) {
            const mode = round % 2 ? "on" : "off";
            await setSetting("motion.preset", motionPresets[round % 10].id);
            await setSetting("motion.enabled", mode === "on");
            for (const [language, family] of languages) samples[mode].push(await measureSwitch(language, `CHROMATIC ${family} Dusk`));
        }
        for (const mode of ["off", "on"] as const) console.log(`Motion ${mode}: ${samples[mode].length} samples, P50 ${percentile(samples[mode], 50).toFixed(2)}ms, P95 ${percentile(samples[mode], 95).toFixed(2)}ms`);
        assert.ok(api.motion.stats.started >= 20);
        assert.ok(percentile(samples.on, 50) - percentile(samples.off, 50) < 60, "Motion added an animation-length delay");
    });

    it("does not accumulate resources over 1,000 real transitions", async () => {
        await setSetting("enabled", false);
        await setSetting("motion.preset", "random");
        await setSetting("motion.duration", 600);
        await setSetting("motion.enabled", true);
        await openLanguage("rust", "fn main() {}\n".repeat(80));
        const { stats } = api.motion;
        const before = stats.started;
        const heap: number[] = [];
        for (let index = 0; index < 1000; index++) {
            api.controller.events.commit(nativeIdentity(`CHROMATIC ${palettes[index % palettes.length].name} Dusk`), "manual");
            await new Promise(resolve => setTimeout(resolve, index % 10 ? 5 : 60));
            if (index % 200 === 199) {
                (globalThis as { gc?: () => void }).gc?.();
                heap.push(process.memoryUsage().heapUsed / 1048576);
            }
        }
        await waitFor(() => !api.motion.isActive);
        console.log(`Transitions: ${stats.started - before}; extension host heap after each 200: ${heap.map(value => value.toFixed(1)).join(", ")} MB`);
        assert.equal(stats.started - before, 1000);
        assert.equal(stats.finished, stats.started);
        assert.equal((api.motion as unknown as { guards: object[] }).guards.length, 0);
        assert.ok(heap[4] - heap[1] < 15, "Heap keeps growing");
    });
});

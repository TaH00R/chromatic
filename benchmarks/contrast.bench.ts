import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { wcagContrast } from "culori";
import { contrastRatio } from "../src/core/contrast";
import type { HexColor } from "../src/types";

type Pair = readonly [HexColor, HexColor];
type Contrast = (foreground: HexColor, background: HexColor) => number;

function previousPairCache(): Contrast {
    const cache = new Map<string, number>();
    return (foreground, background) => {
        const key = `${foreground}:${background}`;
        const cached = cache.get(key);
        if (cached !== undefined) return cached;
        const ratio = wcagContrast(foreground, background);
        if (Number.isFinite(ratio)) {
            if (cache.size >= 4096) {
                const oldest = cache.keys().next();
                if (!oldest.done) cache.delete(oldest.value);
            }
            cache.set(key, ratio);
        }
        return ratio;
    };
}

const size = 50000;
let seed = 0xC0FFEE;
function randomColor(): HexColor {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return `#${(seed >>> 8).toString(16).padStart(6, "0")}`;
}
const uniquePairs: Pair[] = Array.from({ length: size }, () => [randomColor(), randomColor()]);
const fixedBackground: Pair[] = uniquePairs.map(([foreground]) => [foreground, "#222222"]);
const paletteColors = Array.from({ length: 14 }, randomColor);
const palettePairs: Pair[] = Array.from({ length: size }, (_, i) => [paletteColors[i % paletteColors.length], "#222222"]);
const repeatedPair: Pair[] = Array.from({ length: size }, () => ["#A78BFA", "#222222"]);

function measure(workload: string, implementation: string, pairs: Pair[], create: () => Contrast) {
    const samples: number[] = [];
    let checksum = 0;
    for (let round = 0; round < 5; round++) {
        const ratio = create();
        for (let i = 0; i < 2000; i++) ratio(...pairs[i % pairs.length]);
        const start = performance.now();
        let sum = 0;
        for (const pair of pairs) sum += ratio(...pair);
        samples.push((performance.now() - start) * 1000 / pairs.length);
        checksum += sum;
    }
    assert.ok(Number.isFinite(checksum));
    samples.sort((a, b) => a - b);
    return { workload, implementation, operations: pairs.length, medianUs: samples[2].toFixed(4), minUs: samples[0].toFixed(4), maxUs: samples[4].toFixed(4), checksum: checksum.toFixed(6) };
}

const results = [];
for (const [workload, pairs] of [["Repeated pair", repeatedPair], ["14 palette colours", palettePairs], ["Unique foregrounds", fixedBackground], ["Unique pairs", uniquePairs]] as const) {
    for (let i = 0; i < pairs.length; i += 1000) assert.ok(Math.abs(contrastRatio(...pairs[i]) - wcagContrast(...pairs[i])) <= 1e-12);
    results.push(
        measure(workload, "Culori", pairs, () => wcagContrast),
        measure(workload, "Previous pair cache", pairs, previousPairCache),
        measure(workload, "Native LUT", pairs, () => contrastRatio)
    );
}
console.log("\n========== CHROMATIC CONTRAST BENCHMARK ==========");
console.table(results);

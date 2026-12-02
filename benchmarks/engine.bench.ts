import { performance } from "node:perf_hooks";

import {
    adjustLightness,
    adjustChroma
} from "../src/core/colors";

import { contrastRatio } from "../src/core/contrast";

import { generateVariants } from "../src/core/variants";

import { palettes } from "../src/palettes";

import { resolveTheme } from "../src/runtime/resolver";

import type {
    ChromaticConfiguration
} from "../src/runtime/types";

let sink: unknown;

function benchmark(
    name: string,
    iterations: number,
    operation: () => unknown
): void {
    const warmup = Math.min(iterations, 1000);

    for (let i = 0; i < warmup; i++) {
        sink = operation();
    }

    const start = performance.now();

    for (let i = 0; i < iterations; i++) {
        sink = operation();
    }

    const elapsed = performance.now() - start;
    const perOperation = elapsed * 1e6 / iterations;
    const throughput = iterations * 1000 / elapsed;

    console.log(name);
    console.log(`  Iterations: ${iterations.toLocaleString()}`);
    console.log(`  Duration: ${elapsed.toFixed(3)} ms`);
    console.log(`  Time/op: ${perOperation.toFixed(2)} ns`);
    console.log(`  Ops/sec: ${throughput.toFixed(0)}`);
    console.log();
}

const config: ChromaticConfiguration = {
    enabled: true,
    defaultVariant: "Dusk",
    switchDelay: 80,
    enabledLanguages: palettes.flatMap(
        palette => palette.languages
    ),
    languageThemes: {},
    languageVariants: {
        rust: "Deep"
    },
    ignoreLanguages: ["json", "markdown"],
    showStatusBar: true
};

console.log("========== CHROMATIC BENCHMARK ==========");
console.log();

benchmark(
    "Lightness transformation",
    100_000,
    () => adjustLightness("#263438", 0.035)
);

benchmark(
    "Chroma transformation",
    100_000,
    () => adjustChroma("#79C9D5", 0.9)
);

benchmark(
    "Contrast calculation",
    100_000,
    () => contrastRatio("#263438", "#A1E0D9")
);

benchmark(
    "Theme resolution",
    1_000_000,
    () => resolveTheme("rust", config)
);

benchmark(
    "Complete palette generation",
    100,
    () => palettes.flatMap(generateVariants)
);

void sink;

console.log("=========================================");
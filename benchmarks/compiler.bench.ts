
import { performance } from "node:perf_hooks";

import { buildPalette } from "../src/core/palette-builder";

import {
    compileTheme,
    compileVariants,
    createRuntimeCustomizations,
    serializeTheme
} from "../src/core/theme-compiler";

function benchmark(
    name: string,
    iterations: number,
    operation: () => unknown
): void {
    let sink: unknown;

    for (let i = 0; i < 1000; i++) {
        sink = operation();
    }

    const start = performance.now();

    for (let i = 0; i < iterations; i++) {
        sink = operation();
    }

    const elapsed = performance.now() - start;

    void sink;

    console.log(`\n${name}`);
    console.log(`  Iterations: ${iterations}`);
    console.log(
        `  Duration: ${elapsed.toFixed(3)} ms`
    );
    console.log(
        `  Time/op: ${(elapsed / iterations * 1000).toFixed(2)} us`
    );
    console.log(
        `  Ops/sec: ${Math.round(iterations / elapsed * 1000)}`
    );
}

const options = {
    name: "Benchmark Palette",
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.7,
    saturation: 0.6
} as const;

const palette = buildPalette(options);

const theme = compileTheme(palette);

console.log(
    "========== CHROMATIC COMPILER =========="
);

benchmark(
    "Procedural palette generation",
    10000,
    () => buildPalette(options)
);

benchmark(
    "Complete theme compilation",
    10000,
    () => compileTheme(palette)
);

benchmark(
    "Three-variant compilation",
    5000,
    () => compileVariants(palette)
);

benchmark(
    "Runtime customization generation",
    10000,
    () => createRuntimeCustomizations(theme)
);

benchmark(
    "Theme JSON serialization",
    10000,
    () => serializeTheme(theme)
);

benchmark(
    "Complete seed-to-theme pipeline",
    5000,
    () => compileTheme(buildPalette(options))
);

console.log(
    "\n========================================"
);

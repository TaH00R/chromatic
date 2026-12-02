
import { performance } from "node:perf_hooks";

import {
    createStudioPreview
} from "../src/studio/preview";

import type {
    PaletteOptions,
    Harmony
} from "../src/custom/types";

import type {
    Variant,
    HexColor
} from "../src/types";

const seeds: HexColor[] = [
    "#A78BFA",
    "#79C9D5",
    "#EBA987",
    "#A8C99C",
    "#E6C677",
    "#D5B3E8"
];

const harmonies: Harmony[] = [
    "monochromatic",
    "analogous",
    "complementary",
    "split-complementary",
    "triadic",
    "tetradic"
];

const variants: Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

function createOptions(
    index: number
): PaletteOptions {
    return {
        name: "Studio Benchmark",
        seed: seeds[index % seeds.length],
        harmony:
            harmonies[index % harmonies.length],
        darkness:
            (index % 101) / 100,
        saturation:
            ((index * 7) % 101) / 100
    };
}

function percentile(
    values: number[],
    fraction: number
): number {
    const index = Math.max(
        0,
        Math.ceil(values.length * fraction) - 1
    );

    return values[index];
}

const iterations = 10000;

for (let index = 0; index < 1000; index++) {
    createStudioPreview(
        createOptions(index),
        variants[index % variants.length]
    );
}

const latencies: number[] = [];

let serializedBytes = 0;
let passed = 0;

const start = performance.now();

for (
    let index = 0;
    index < iterations;
    index++
) {
    const before = performance.now();

    const preview = createStudioPreview(
        createOptions(index),
        variants[index % variants.length]
    );

    const serialized =
        JSON.stringify(preview);

    latencies.push(
        performance.now() - before
    );

    serializedBytes += Buffer.byteLength(
        serialized,
        "utf8"
    );

    if (preview.valid) {
        passed++;
    }
}

const elapsed =
    performance.now() - start;

latencies.sort((a, b) => a - b);

const average =
    latencies.reduce(
        (sum, value) => sum + value,
        0
    ) / latencies.length;

console.log(
    "========== CHROMATIC STUDIO =========="
);

console.log(
    `Preview generations: ${iterations}`
);

console.log(
    `Valid previews: ${passed}/${iterations}`
);

console.log(
    `Duration: ${elapsed.toFixed(3)} ms`
);

console.log(
    `Average: ${average.toFixed(4)} ms`
);

console.log(
    `P50: ${percentile(latencies, 0.5).toFixed(4)} ms`
);

console.log(
    `P95: ${percentile(latencies, 0.95).toFixed(4)} ms`
);

console.log(
    `P99: ${percentile(latencies, 0.99).toFixed(4)} ms`
);

console.log(
    `Previews/sec: ${Math.round(iterations / elapsed * 1000)}`
);

console.log(
    `Average message payload: ${(serializedBytes / iterations).toFixed(0)} bytes`
);

console.log(
    "======================================"
);

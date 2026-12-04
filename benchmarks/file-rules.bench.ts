import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";

import {
    globMatches,
    resolveFileRule
} from "../src/runtime/file-rules";

function benchmark(
    name: string,
    iterations: number,
    operation: (index: number) => unknown
) {
    let checksum = 0;

    for (let i = 0; i < 1000; i++) {
        if (operation(i)) checksum++;
    }

    const samples: number[] = [];

    for (let round = 0; round < 5; round++) {
        const start = performance.now();

        for (let i = 0; i < iterations; i++) {
            if (operation(i)) checksum++;
        }

        samples.push(
            (performance.now() - start) * 1000 / iterations
        );
    }

    samples.sort((a, b) => a - b);

    const median = samples[2];

    return {
        Operation: name,
        Iterations: iterations,
        "Median (us)": median.toFixed(4),
        "Min (us)": samples[0].toFixed(4),
        "Max (us)": samples[4].toFixed(4),
        "Ops/sec": Math.round(1_000_000 / median),
        Checksum: checksum
    };
}

console.log("\n========== CHROMATIC FILE RULES ==========\n");

const results = [];

for (const count of [10, 100, 1000, 10000]) {
    const rules = Array.from(
        { length: count },
        (_, index) => ({
            kind: "filename",
            pattern: `file-${index}.ts`,
            themeId: `custom-theme-${index}`
        })
    );

    const iterations = count >= 1000 ? 1000 : 10000;

    assert.equal(
        resolveFileRule(rules, "src/file-0.ts")?.themeId,
        "custom-theme-0"
    );

    assert.equal(
        resolveFileRule(
            rules,
            `src/file-${count - 1}.ts`
        )?.themeId,
        `custom-theme-${count - 1}`
    );

    assert.equal(
        resolveFileRule(rules, "src/missing.ts"),
        undefined
    );

    results.push(
        benchmark(
            `Filename first (${count})`,
            iterations,
            () => resolveFileRule(
                rules,
                "src/file-0.ts"
            )
        )
    );

    results.push(
        benchmark(
            `Filename last (${count})`,
            iterations,
            () => resolveFileRule(
                rules,
                `src/file-${count - 1}.ts`
            )
        )
    );

    results.push(
        benchmark(
            `Filename mixed (${count})`,
            iterations,
            i => resolveFileRule(
                rules,
                `src/file-${i % count}.ts`
            )
        )
    );

    results.push(
        benchmark(
            `Filename missing (${count})`,
            iterations,
            () => resolveFileRule(
                rules,
                "src/missing.ts"
            )
        )
    );
}

console.table(results);

console.log("\n========== EXTENSION RULES ==========\n");

const extensionResults = [];

for (const count of [10, 100, 1000, 10000]) {
    const rules = Array.from(
        { length: count },
        (_, index) => ({
            kind: "extension",
            pattern: `.ext${index}`,
            themeId: `custom-theme-${index}`
        })
    );

    const iterations = count >= 1000 ? 1000 : 10000;

    assert.equal(
        resolveFileRule(
            rules,
            `src/file.ext${count - 1}`
        )?.themeId,
        `custom-theme-${count - 1}`
    );

    extensionResults.push(
        benchmark(
            `Extension last (${count})`,
            iterations,
            () => resolveFileRule(
                rules,
                `src/file.ext${count - 1}`
            )
        )
    );

    extensionResults.push(
        benchmark(
            `Extension missing (${count})`,
            iterations,
            () => resolveFileRule(
                rules,
                "src/file.unknown"
            )
        )
    );
}

console.table(extensionResults);

console.log("\n========== GLOB MATCHER ==========\n");

const globCases = [
    {
        name: "Exact path",
        pattern: "src/main.ts",
        path: "src/main.ts",
        expected: true,
        iterations: 50000
    },
    {
        name: "Single wildcard",
        pattern: "src/*.ts",
        path: "src/main.ts",
        expected: true,
        iterations: 50000
    },
    {
        name: "Recursive wildcard",
        pattern: "**/*.ts",
        path: "src/runtime/controller.ts",
        expected: true,
        iterations: 50000
    },
    {
        name: "Nested recursive wildcard",
        pattern: "**/src/**/*.test.ts",
        path: "project/src/runtime/tests/controller.test.ts",
        expected: true,
        iterations: 20000
    },
    {
        name: "Nonmatching wildcard",
        pattern: "**/*.json",
        path: "src/runtime/controller.ts",
        expected: false,
        iterations: 50000
    },
    {
        name: "Windows path",
        pattern: "**/*.ts",
        path: "src\\runtime\\controller.ts",
        expected: true,
        iterations: 50000
    },
    {
        name: "Repeated wildcards",
        pattern: "*a".repeat(100) + "b",
        path: "a".repeat(200) + "c",
        expected: false,
        iterations: 1000
    },
    {
        name: "Deeply nested path",
        pattern: "**/".repeat(50) + "target.ts",
        path: "directory/".repeat(50) + "target.ts",
        expected: true,
        iterations: 1000
    }
];

const globResults = [];

for (const entry of globCases) {
    assert.equal(
        globMatches(entry.pattern, entry.path),
        entry.expected
    );

    globResults.push(
        benchmark(
            entry.name,
            entry.iterations,
            () => globMatches(entry.pattern, entry.path)
        )
    );
}

console.table(globResults);

console.log("\n========== GLOB RULE SCALING ==========\n");

const globScaling = [];

for (const count of [10, 100, 1000]) {
    const rules = Array.from(
        { length: count },
        (_, index) => ({
            kind: "glob",
            pattern: `**/folder-${index}/**/*.ts`,
            themeId: `custom-theme-${index}`
        })
    );

    const path =
        `project/folder-${count - 1}/src/main.ts`;

    assert.equal(
        resolveFileRule(rules, path)?.themeId,
        `custom-theme-${count - 1}`
    );

    globScaling.push(
        benchmark(
            `Glob last (${count})`,
            1000,
            () => resolveFileRule(rules, path)
        )
    );

    globScaling.push(
        benchmark(
            `Glob missing (${count})`,
            1000,
            () => resolveFileRule(
                rules,
                "project/unknown/main.ts"
            )
        )
    );
}

console.table(globScaling);
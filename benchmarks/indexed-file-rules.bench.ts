import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { FileRuleIndex, resolveFileRule } from "../src/runtime/file-rules";

function measure(name: string, count: number, iterations: number, fn: (i: number) => unknown) {
    let checksum = 0;
    for (let i = 0; i < Math.min(1000, iterations); i++) if (fn(i)) checksum++;
    const samples: number[] = [];
    for (let round = 0; round < 5; round++) {
        const start = performance.now();
        for (let i = 0; i < iterations; i++) if (fn(i)) checksum++;
        samples.push((performance.now() - start) * 1000 / iterations);
    }
    samples.sort((a, b) => a - b);
    return { name, count, iterations, medianUs: samples[2].toFixed(4), minUs: samples[0].toFixed(4), maxUs: samples[4].toFixed(4), checksum };
}

const results = [];
for (const kind of ["filename", "extension", "glob"] as const) {
    for (const count of kind === "glob" ? [10, 100, 1000] : [10, 100, 1000, 10000]) {
        const rules = Array.from({ length: count }, (_, i) => ({ kind, pattern: kind === "filename" ? `file-${i}.ts` : kind === "extension" ? `.ext${i}` : `**/folder-${i}/**/*.ts`, themeId: `custom-theme-${i}` }));
        const path = (i: number) => kind === "filename" ? `src/file-${i}.ts` : kind === "extension" ? `src/file.ext${i}` : `project/folder-${i}/src/main.ts`;
        const index = new FileRuleIndex(rules);
        const iterations = count >= 1000 ? 1000 : 10000;
        for (const i of [0, count - 1, count]) assert.deepEqual(index.resolve(path(i)), resolveFileRule(rules, path(i)));
        results.push(measure(`${kind} build`, count, 100, () => new FileRuleIndex(rules)));
        for (const [name, choose] of [["first", () => 0], ["last", () => count - 1], ["missing", () => count], ["mixed", (i: number) => (i * 7919) % count]] as const) {
            const paths = Array.from({ length: iterations }, (_, i) => path(choose(i)));
            results.push(measure(`${kind} ${name} linear`, count, iterations, i => resolveFileRule(rules, paths[i % paths.length])));
            results.push(measure(`${kind} ${name} indexed`, count, iterations, i => index.resolve(paths[i % paths.length])));
        }
    }
}
console.table(results);

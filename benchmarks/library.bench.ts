
import { performance } from "node:perf_hooks";
import { randomUUID } from "node:crypto";

import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";

import { buildPalette } from "../src/core/palette-builder";

import type {
    SavedTheme,
    ThemeLibrarySnapshot
} from "../src/custom/types";

interface BenchmarkResult {
    name: string;
    operations: number;
    duration: number;
    timePerOperation: number;
    operationsPerSecond: number;
}

async function benchmark(
    name: string,
    iterations: number,
    operation: (index: number) => Promise<unknown>,
    warmup = 0
): Promise<BenchmarkResult> {
    let sink: unknown;

    for (let index = 0; index < warmup; index++) {
        sink = await operation(index);
    }

    const start = performance.now();

    for (let index = 0; index < iterations; index++) {
        sink = await operation(index);
    }

    const elapsed = performance.now() - start;

    void sink;

    return {
        name,
        operations: iterations,
        duration: elapsed,
        timePerOperation: elapsed / iterations,
        operationsPerSecond:
            iterations / elapsed * 1000
    };
}

function printResult(
    result: BenchmarkResult
): void {
    console.log(`\n${result.name}`);

    console.log(
        `  Operations: ${result.operations}`
    );

    console.log(
        `  Duration: ${result.duration.toFixed(3)} ms`
    );

    console.log(
        `  Time/op: ${result.timePerOperation.toFixed(6)} ms`
    );

    console.log(
        `  Ops/sec: ${Math.round(result.operationsPerSecond)}`
    );
}

function createSnapshot(
    size: number
): ThemeLibrarySnapshot {
    const palette = buildPalette({
        name: "Benchmark",
        seed: "#A78BFA"
    });

    const now = new Date().toISOString();

    const themes: SavedTheme[] = Array.from(
        { length: size },
        (_, index) => {
            const id = `custom-${randomUUID()}`;

            return {
                id,
                palette: {
                    ...structuredClone(palette),
                    id,
                    name: `Theme ${index}`
                },
                preferredVariant: "Dusk",
                favorite: index % 5 === 0,
                createdAt: now,
                updatedAt: now,
                revision: 1
            };
        }
    );

    return {
        version: 1,
        themes
    };
}

async function runBaseline():
    Promise<void> {
    console.log(
        "\n========== CHROMATIC LIBRARY =========="
    );

    const library = new ThemeLibrary(
        new MemoryStorage()
    );

    const palette = buildPalette({
        name: "Benchmark",
        seed: "#A78BFA"
    });

    const create = await benchmark(
        "Create themes (growing library)",
        500,
        index => library.create({
            palette: {
                ...palette,
                name: `Theme ${index}`
            }
        })
    );

    printResult(create);

    const themes = await library.list();

    const retrieve = await benchmark(
        "Retrieve individual themes",
        1000,
        index => library.get(
            themes[index % themes.length].id
        )
    );

    printResult(retrieve);

    const search = await benchmark(
        "Search 500 saved themes",
        1000,
        () => library.list({
            search: "Theme 42"
        })
    );

    printResult(search);

    const list = await benchmark(
        "List 500 saved themes",
        1000,
        () => library.list()
    );

    printResult(list);

    const update = await benchmark(
        "Update existing themes",
        500,
        index => library.setFavorite(
            themes[index].id,
            true
        )
    );

    printResult(update);

    const snapshot = await library.snapshot();

    console.log(
        `\nStored themes: ${snapshot.themes.length}`
    );

    console.log(
        `Serialized size: ${
            (
                Buffer.byteLength(
                    JSON.stringify(snapshot),
                    "utf8"
                ) / 1024
            ).toFixed(2)
        } KB`
    );

    const previous = [
        ["Create", 8.9771, create.timePerOperation],
        ["Retrieve", 9.3324, retrieve.timePerOperation],
        ["Search", 9.4212, search.timePerOperation],
        ["List", 10.6263, list.timePerOperation],
        ["Update", 17.6269, update.timePerOperation]
    ] as const;

    console.log(
        "\n========== BEFORE VS AFTER =========="
    );

    console.table(
        previous.map(
            ([operation, before, after]) => ({
                Operation: operation,
                "Before (ms)": before.toFixed(6),
                "After (ms)": after.toFixed(6),
                "Speedup":
                    `${(before / after).toFixed(2)}x`,
                "Reduction":
                    `${((1 - after / before) * 100).toFixed(2)}%`
            })
        )
    );
}

async function runScaling():
    Promise<void> {
    console.log(
        "\n========== SCALING BENCHMARK =========="
    );

    const results: Record<string, string | number>[] = [];

    for (const size of [10, 100, 500, 1000, 5000]) {
        const snapshot = createSnapshot(size);

        const storage = new MemoryStorage(snapshot);

        const library = new ThemeLibrary(storage);

        const initStart = performance.now();

        await library.initialize();

        const initialization =
            performance.now() - initStart;

        const ids = snapshot.themes.map(
            theme => theme.id
        );

        const retrieve = await benchmark(
            "Indexed retrieval",
            10000,
            index => library.get(
                ids[index % ids.length]
            ),
            100
        );

        const count = await benchmark(
            "Indexed count",
            10000,
            () => library.count(),
            100
        );

        const search = await benchmark(
            "Theme search",
            500,
            () => library.list({
                search: "Theme 42"
            }),
            20
        );

        const list = await benchmark(
            "Full sorted list",
            100,
            () => library.list(),
            5
        );

        const update = await benchmark(
            "Persistent update",
            50,
            index => library.setFavorite(
                ids[index % ids.length],
                index % 2 === 0
            )
        );

        results.push({
            Themes: size,
            "Init (ms)":
                initialization.toFixed(3),
            "Get (us)":
                (
                    retrieve.timePerOperation * 1000
                ).toFixed(3),
            "Count (us)":
                (
                    count.timePerOperation * 1000
                ).toFixed(3),
            "Search (ms)":
                search.timePerOperation.toFixed(4),
            "List (ms)":
                list.timePerOperation.toFixed(4),
            "Update (ms)":
                update.timePerOperation.toFixed(4),
            "Storage (KB)":
                (
                    Buffer.byteLength(
                        JSON.stringify(snapshot),
                        "utf8"
                    ) / 1024
                ).toFixed(2)
        });

        console.log(
            `Completed benchmark for ${size} themes`
        );
    }

    console.table(results);
}

async function main(): Promise<void> {
    const scalingOnly =
        process.argv.includes("--scaling");

    const baselineOnly =
        process.argv.includes("--baseline");

    if (!scalingOnly) {
        await runBaseline();
    }

    if (!baselineOnly) {
        await runScaling();
    }

    console.log(
        "\n======================================="
    );
}

main().catch(error => {
    console.error(error);

    process.exitCode = 1;
});

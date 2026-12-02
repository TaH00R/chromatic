
import { performance } from "node:perf_hooks";

import { ThemeApplicator } from "../src/runtime/applicator";

import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";

import {
    MemorySettingsBackend
} from "../tests/helpers/memory-settings";

async function benchmark(
    name: string,
    iterations: number,
    operation: (index: number) => Promise<unknown>
): Promise<void> {
    for (let i = 0; i < 100; i++) {
        await operation(i);
    }

    const start = performance.now();

    for (let i = 0; i < iterations; i++) {
        await operation(i);
    }

    const duration =
        performance.now() - start;

    console.log(`\n${name}`);

    console.log(
        `  Operations: ${iterations}`
    );

    console.log(
        `  Duration: ${duration.toFixed(3)} ms`
    );

    console.log(
        `  Time/op: ${(duration / iterations * 1000).toFixed(3)} us`
    );

    console.log(
        `  Ops/sec: ${Math.round(iterations / duration * 1000)}`
    );
}

async function main(): Promise<void> {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const first =
        await library.generate({
            name: "Lavender",
            seed: "#A78BFA"
        });

    const second =
        await library.generate({
            name: "Glacier",
            seed: "#79C9D5"
        });

    const backend =
        new MemorySettingsBackend({
            "workbench.colorTheme":
                "CHROMATIC Glacier Dusk"
        });

    const applicator =
        new ThemeApplicator(backend);

    console.log(
        "========== CHROMATIC APPLICATOR =========="
    );

    await benchmark(
        "Switch custom palettes",
        5000,
        index =>
            applicator.apply(
                index % 2 === 0
                    ? first
                    : second
            )
    );

    await benchmark(
        "Switch custom variants",
        5000,
        index =>
            applicator.apply(
                first,
                index % 2 === 0
                    ? "Mist"
                    : "Deep"
            )
    );

    await applicator.apply(first);

    await benchmark(
        "Repeated unchanged application",
        10000,
        () => applicator.apply(first)
    );

    await benchmark(
        "Apply and restore cycle",
        2000,
        async () => {
            await applicator.apply(second);
            await applicator.restore();
        }
    );

    console.log(
        `\nTotal backend writes: ${backend.writes}`
    );

    console.log(
        "=========================================="
    );
}

main().catch(error => {
    console.error(error);

    process.exitCode = 1;
});

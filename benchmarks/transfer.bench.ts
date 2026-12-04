import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";

import { buildPalette } from "../src/core/palette-builder";
import { ThemeLibrary } from "../src/custom/library";
import { MemoryStorage } from "../src/custom/storage";
import { encodeTheme, decodeTheme } from "../src/custom/transfer";

import {
    compileVariant,
    serializeTheme
} from "../src/core/theme-compiler";

function benchmark(
    name: string,
    iterations: number,
    operation: () => unknown
) {
    let checksum = 0;

    for (let i = 0; i < 500; i++) {
        if (operation()) checksum++;
    }

    const samples: number[] = [];

    for (let round = 0; round < 5; round++) {
        const start = performance.now();

        for (let i = 0; i < iterations; i++) {
            if (operation()) checksum++;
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

async function main() {
    const library = new ThemeLibrary(
        new MemoryStorage()
    );

    const palette = buildPalette({
        id: "custom-benchmark",
        name: "Benchmark Theme",
        seed: "#A78BFA",
        languages: ["go", "rust", "markdown"]
    });

    const theme = await library.create({
        palette,
        preferredVariant: "Dusk"
    });

    const native = encodeTheme(theme);

    const compiled = compileVariant(
        theme.palette,
        theme.preferredVariant
    );

    const vscode = serializeTheme(compiled.theme);

    assert.deepEqual(
        decodeTheme(native).palette,
        theme.palette
    );

    assert.ok(decodeTheme(vscode).palette);

    console.log(
        "\n========== CHROMATIC THEME TRANSFER ==========\n"
    );

    console.table([
        benchmark(
            "Native export",
            10000,
            () => encodeTheme(theme)
        ),
        benchmark(
            "Native import",
            10000,
            () => decodeTheme(native)
        ),
        benchmark(
            "Native round trip",
            10000,
            () => decodeTheme(encodeTheme(theme))
        ),
        benchmark(
            "VS Code serialization",
            10000,
            () => serializeTheme(compiled.theme)
        ),
        benchmark(
            "VS Code import",
            10000,
            () => decodeTheme(vscode)
        ),
        benchmark(
            "VS Code complete export",
            10000,
            () => serializeTheme(
                compileVariant(
                    theme.palette,
                    theme.preferredVariant
                ).theme
            )
        ),
        benchmark(
            "VS Code round trip",
            10000,
            () => decodeTheme(
                serializeTheme(
                    compileVariant(
                        theme.palette,
                        theme.preferredVariant
                    ).theme
                )
            )
        )
    ]);

    console.log(
        `Native payload: ${Buffer.byteLength(native)} bytes`
    );

    console.log(
        `VS Code payload: ${Buffer.byteLength(vscode)} bytes`
    );
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
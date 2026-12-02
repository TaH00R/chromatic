import { performance } from "node:perf_hooks";

import {
    resolveThemeSelection
} from "../src/runtime/unified-resolver";

import {
    CompilationCache
} from "../src/runtime/compilation-cache";

import {
    ThemeLibrary
} from "../src/custom/library";

import {
    MemoryStorage
} from "../src/custom/storage";

import type {
    ChromaticConfiguration
} from "../src/runtime/types";

import type {
    CustomAssignments
} from "../src/runtime/assignment-types";

import type {
    Variant
} from "../src/types";

async function benchmark(
    name: string,
    iterations: number,
    operation: (index: number) => unknown
): Promise<void> {
    let sink: unknown;

    for (let i = 0; i < 1000; i++) {
        sink = await operation(i);
    }

    const start =
        performance.now();

    for (let i = 0; i < iterations; i++) {
        sink = await operation(i);
    }

    const duration =
        performance.now() - start;

    void sink;

    console.log(`\n${name}`);

    console.log(
        `  Operations: ${iterations}`
    );

    console.log(
        `  Duration: ${duration.toFixed(3)} ms`
    );

    console.log(
        `  Time/op: ${
            (
                duration /
                iterations *
                1000
            ).toFixed(3)
        } us`
    );

    console.log(
        `  Ops/sec: ${
            Math.round(
                iterations /
                duration *
                1000
            )
        }`
    );
}

async function main(): Promise<void> {
    const library =
        new ThemeLibrary(
            new MemoryStorage()
        );

    const ocean =
        await library.generate({
            name: "Nordic Ocean",
            seed: "#79C9D5"
        });

    const ember =
        await library.generate({
            name: "Autumn Ember",
            seed: "#EBA987"
        });

    const forest =
        await library.generate({
            name: "Matcha Forest",
            seed: "#A8C99C"
        });

    const config: ChromaticConfiguration = {
        enabled: true,
        defaultVariant: "Dusk",
        switchDelay: 40,
        enabledLanguages: [
            "go",
            "rust",
            "python",
            "typescript",
            "cpp"
        ],
        languageThemes: {},
        languageVariants: {},
        ignoreLanguages: [
            "json",
            "markdown"
        ],
        showStatusBar: true
    };

    const assignments: CustomAssignments = {
        go: {
            themeId: ocean.id,
            variant: "Deep"
        },
        rust: {
            themeId: ember.id,
            variant: "Mist"
        },
        python: {
            themeId: forest.id
        }
    };

    const cache =
        new CompilationCache(64);

    const languages = [
        "go",
        "rust",
        "python",
        "typescript",
        "cpp"
    ];

    const customLanguages = [
        "go",
        "rust",
        "python"
    ];

    const themes = [
        ocean,
        ember,
        forest
    ];

    const variants: Variant[] = [
        "Mist",
        "Dusk",
        "Deep"
    ];

    console.log(
        "========== CHROMATIC ASSIGNMENTS =========="
    );

    await benchmark(
        "Native resolution",
        100000,
        () =>
            resolveThemeSelection(
                "typescript",
                config,
                assignments,
                library
            )
    );

    await benchmark(
        "Custom resolution",
        100000,
        index =>
            resolveThemeSelection(
                customLanguages[
                    index % customLanguages.length
                ],
                config,
                assignments,
                library
            )
    );

    await benchmark(
        "Mixed language resolution",
        100000,
        index =>
            resolveThemeSelection(
                languages[
                    index % languages.length
                ],
                config,
                assignments,
                library
            )
    );

    await benchmark(
        "Missing custom assignment fallback",
        100000,
        () =>
            resolveThemeSelection(
                "go",
                config,
                {
                    go: {
                        themeId: "custom-missing"
                    }
                },
                library
            )
    );

    await benchmark(
        "Cached theme compilation",
        10000,
        index =>
            cache.get(
                themes[
                    index % themes.length
                ],
                variants[
                    Math.floor(
                        index / themes.length
                    ) % variants.length
                ]
            )
    );

    await benchmark(
        "Uncached theme compilation",
        10000,
        index => {
            cache.clear();

            return cache.get(
                themes[
                    index % themes.length
                ],
                variants[
                    Math.floor(
                        index / themes.length
                    ) % variants.length
                ]
            );
        }
    );

    cache.clear();

    await benchmark(
        "Complete custom resolution and compilation",
        10000,
        async index => {
            const selection =
                await resolveThemeSelection(
                    customLanguages[
                        index %
                        customLanguages.length
                    ],
                    config,
                    assignments,
                    library
                );

            if (
                selection?.kind === "custom"
            ) {
                return cache.get(
                    selection.theme,
                    selection.variant
                );
            }

            return selection;
        }
    );

    console.log(
        `\nCached variants: ${cache.size}`
    );

    console.log(
        "==========================================="
    );
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
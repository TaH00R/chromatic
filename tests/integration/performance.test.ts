import { describe, it, before, after } from "mocha";

import {
    activateExtension,
    resetConfiguration,
    setSetting,
    measureSwitch
} from "./helpers";

function percentile(
    values: number[],
    percent: number
): number {
    const sorted = [...values].sort((a, b) => a - b);

    const index = Math.max(
        0,
        Math.ceil(sorted.length * percent / 100) - 1
    );

    return sorted[index];
}

describe("CHROMATIC runtime performance", function () {
    this.timeout(120000);

    before(async () => {
        await activateExtension();
        await resetConfiguration();
    });

    after(async () => {
        await setSetting("enabled", false);
    });

    it("measures switching latency at different delays", async () => {
        const languages = [
            ["go", "CHROMATIC Glacier Dusk"],
            ["rust", "CHROMATIC Oxide Dusk"],
            ["python", "CHROMATIC Canopy Dusk"],
            ["cpp", "CHROMATIC Amethyst Dusk"]
        ];

        for (const delay of [0, 40, 80, 150, 250]) {
            await setSetting("switchDelay", delay);

            for (const [language, theme] of languages) {
                await measureSwitch(language, theme);
            }

            const measurements: number[] = [];

            for (let round = 0; round < 5; round++) {
                for (const [language, theme] of languages) {
                    const duration = await measureSwitch(
                        language,
                        theme
                    );

                    measurements.push(duration);
                }
            }

            const average =
                measurements.reduce(
                    (sum, value) => sum + value,
                    0
                ) / measurements.length;

            console.log(`\nDebounce: ${delay}ms`);
            console.log(`Samples: ${measurements.length}`);
            console.log(`Average: ${average.toFixed(2)}ms`);
            console.log(
                `P50: ${percentile(measurements, 50).toFixed(2)}ms`
            );
            console.log(
                `P95: ${percentile(measurements, 95).toFixed(2)}ms`
            );
            console.log(
                `P99: ${percentile(measurements, 99).toFixed(2)}ms`
            );
        }
    });
});
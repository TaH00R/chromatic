
import { buildPalette } from "../src/core/palette-builder";
import { generateVariants } from "../src/core/variants";

import {
    contrastRatio,
    requiredContrast
} from "../src/core/contrast";

const palette = buildPalette({
    name: "Lavender Night",
    seed: "#A78BFA",
    harmony: "analogous",
    darkness: 0.7,
    saturation: 0.6,
    languages: ["rust", "go"]
});

for (const variant of generateVariants(palette)) {
    console.log(`\n========== ${variant.name} ==========\n`);

    console.log(`Background: ${variant.background}`);
    console.log(`Foreground: ${variant.foreground}`);
    console.log(`Accent: ${variant.accent}`);

    console.table(
        Object.entries(variant.syntax).map(
            ([role, color]) => {
                const ratio = contrastRatio(
                    color,
                    variant.background
                );

                return {
                    role,
                    color,
                    contrast: ratio.toFixed(2),
                    required: requiredContrast(role),
                    passed: ratio >= requiredContrast(role)
                };
            }
        )
    );
}

import { test } from "node:test";
import assert from "node:assert/strict";

import { converter } from "culori";

import { palettes } from "../src/palettes";
import { generateVariants } from "../src/core/variants";

const toOklch = converter("oklch");

for (const palette of palettes) {
    test(`${palette.name} generates exactly three variants`, () => {
        const generated = generateVariants(palette);

        assert.equal(generated.length, 3);
    });

    test(`${palette.name} generates correct variant names`, () => {
        const generated = generateVariants(palette);

        assert.deepEqual(
            generated.map(item => item.name),
            [
                `${palette.name} Mist`,
                `${palette.name} Dusk`,
                `${palette.name} Deep`
            ]
        );
    });

    test(`${palette.name} generates unique variant IDs`, () => {
        const generated = generateVariants(palette);

        assert.equal(
            new Set(generated.map(item => item.id)).size,
            3
        );
    });

    test(`${palette.name} maintains lightness ordering`, () => {
        const generated = generateVariants(palette);

        const lightness = generated.map(item => {
            const color = toOklch(item.background);

            assert.ok(color);

            return color.l;
        });

        assert.ok(lightness[0] > lightness[1]);
        assert.ok(lightness[1] > lightness[2]);
    });

    test(`${palette.name} preserves language mappings`, () => {
        for (const variant of generateVariants(palette)) {
            assert.deepEqual(
                variant.languages,
                palette.languages
            );
        }
    });

    test(`${palette.name} does not mutate the base palette`, () => {
        const original = JSON.stringify(palette);

        generateVariants(palette);

        assert.equal(
            JSON.stringify(palette),
            original
        );
    });
}
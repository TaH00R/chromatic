import { palettes } from "../palettes";

import type { Variant } from "../types";

import type {
    ChromaticConfiguration,
    ResolvedTheme
} from "./types";

const languageMap = new Map<string, string>();
const familyMap = new Map<string, string>();

for (const palette of palettes) {
    familyMap.set(
        palette.name.toLowerCase(),
        palette.name
    );

    for (const language of palette.languages) {
        languageMap.set(language, palette.name);
    }
}

export function isLanguageEnabled(
    language: string,
    config: ChromaticConfiguration
): boolean {
    return (
        config.enabledLanguages.includes(language) &&
        !config.ignoreLanguages.includes(language)
    );
}

export function resolveFamily(
    language: string,
    config: ChromaticConfiguration
): string | undefined {
    const customFamily = config.languageThemes[language];

    if (typeof customFamily === "string") {
        const family = familyMap.get(
            customFamily.trim().toLowerCase()
        );

        if (family) {
            return family;
        }
    }

    return languageMap.get(language);
}

function isVariant(value: unknown): value is Variant {
    return (
        value === "Mist" ||
        value === "Dusk" ||
        value === "Deep"
    );
}

export function resolveVariant(
    language: string,
    config: ChromaticConfiguration
): Variant {
    const preferred = config.languageVariants[language];

    if (isVariant(preferred)) {
        return preferred;
    }

    if (isVariant(config.defaultVariant)) {
        return config.defaultVariant;
    }

    return "Dusk";
}

export function resolveTheme(
    language: string,
    config: ChromaticConfiguration
): ResolvedTheme | undefined {
    if (!isLanguageEnabled(language, config)) {
        return undefined;
    }

    const family = resolveFamily(language, config);

    if (!family) {
        return undefined;
    }

    const variant = resolveVariant(language, config);

    return {
        language,
        family,
        variant,
        label: `CHROMATIC ${family} ${variant}`
    };
}
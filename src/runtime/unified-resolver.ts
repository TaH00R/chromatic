import type {
    ChromaticConfiguration
} from "./types";

import type {
    CustomAssignments,
    ThemeLookup,
    ThemeSelection
} from "./assignment-types";

import {
    isLanguageEnabled,
    resolveTheme
} from "./resolver";

import { getAssignment } from "./assignments";

export async function resolveThemeSelection(
    language: string,
    config: ChromaticConfiguration,
    assignments: CustomAssignments,
    library?: ThemeLookup
): Promise<ThemeSelection | undefined> {
    if (
        !config.enabled ||
        !isLanguageEnabled(language, config)
    ) {
        return undefined;
    }

    const assignment =
        getAssignment(assignments, language);

    if (assignment && library) {
        const theme = await library.get(
            assignment.themeId
        );

        if (theme) {
            return {
                kind: "custom",
                language,
                theme,
                variant:
                    assignment.variant ??
                    theme.preferredVariant
            };
        }
    }

    const native =
        resolveTheme(language, config);

    if (!native) {
        return undefined;
    }

    return {
        kind: "native",
        language,
        label: native.label,
        variant: native.variant
    };
}
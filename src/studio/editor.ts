import { copyPalette, copyPaletteOptions } from "../custom/clone";
import { copyEditorState, copyEditorStateForPaletteEdit } from "./clone";
import { randomBytes } from "node:crypto";

import type {
    HexColor,
    Palette,
    Variant
} from "../types";

import type {
    PaletteOptions,
    SavedTheme
} from "../custom/types";

import {
    buildPalette
} from "../core/palette-builder";

import {
    generateVariants, generateVariant, variants as variantDefinitions
} from "../core/variants";

import {
    contrastRatio,
    ensureContrast,
    requiredContrast
} from "../core/contrast";

import {
    isHexColor,
    validateCustomPalette
} from "../custom/validator";

import {
    colorRoles
} from "./editor-types";

import type {
    ColorRole,
    EditorState,
    EditorPreview,
    CorrectionResult
} from "./editor-types";

import type {
    ContrastEntry
} from "./messages";

const variants: Variant[] = [
    "Mist",
    "Dusk",
    "Deep"
];

export function isColorRole(
    value: unknown
): value is ColorRole {
    return (
        typeof value === "string" &&
        colorRoles.some(role => role === value)
    );
}

export function getColor(
    palette: Palette,
    role: ColorRole
): HexColor {
    switch (role) {
        case "background":
        case "foreground":
        case "accent":
            return palette[role];

        default:
            return palette.syntax[role];
    }
}

export function setColor(
    palette: Palette,
    role: ColorRole,
    color: HexColor
): Palette {
    if (!isColorRole(role)) {
        throw new Error("Invalid colour role");
    }

    if (!isHexColor(color)) {
        throw new Error("Invalid hexadecimal colour");
    }

    const result = copyPalette(palette);
    assignColor(result, role, color);
    return result;
}

function assignColor(result: Palette, role: ColorRole, color: HexColor): void {
    switch (role) {
        case "background":
        case "foreground":
        case "accent":
            result[role] = color;
            break;

        default:
            result.syntax[role] = color;
            break;
    }

}

export function createEditorState(
    options: PaletteOptions,
    variant: Variant = "Dusk"
): EditorState {
    const palette = buildPalette(options);

    return {
        palette,
        baseline: copyPalette(palette),
        options: copyPaletteOptions(options),
        locks: [],
        variant
    };
}

export function editSavedTheme(
    theme: SavedTheme
): EditorState {
    const generation = theme.generation;

    const options: PaletteOptions = {
        id: theme.palette.id,
        name: theme.palette.name,
        seed:
            generation?.seed ??
            theme.palette.accent,
        harmony:
            generation?.harmony ??
            "analogous",
        darkness:
            generation?.darkness ??
            0.5,
        saturation:
            generation?.saturation ??
            0.5,
        languages: [
            ...theme.palette.languages
        ]
    };

    return {
        palette: copyPalette(theme.palette),
        baseline: copyPalette(theme.palette),
        options,
        locks: [],
        variant: theme.preferredVariant
    };
}

export function updateColor(
    state: EditorState,
    role: ColorRole,
    color: HexColor
): EditorState {
    if (state.locks.includes(role)) {
        throw new Error(
            `${role} is locked`
        );
    }

    if (!isColorRole(role)) throw new Error("Invalid colour role");
    if (!isHexColor(color)) throw new Error("Invalid hexadecimal colour");
    const result = copyEditorStateForPaletteEdit(state);
    assignColor(result.palette, role, color);
    return result;
}

export function toggleColorLock(
    state: EditorState,
    role: ColorRole
): EditorState {
    if (!isColorRole(role)) {
        throw new Error("Invalid colour role");
    }

    const result = copyEditorState(state);

    result.locks = result.locks.includes(role)
        ? result.locks.filter(
            entry => entry !== role
        )
        : [...result.locks, role];

    return result;
}

export function resetColor(
    state: EditorState,
    role: ColorRole
): EditorState {
    return updateColor(
        state,
        role,
        getColor(state.baseline, role)
    );
}

export function resetColors(
    state: EditorState
): EditorState {
    const result = copyEditorStateForPaletteEdit(state);
    for (const role of colorRoles) {
        if (state.locks.includes(role)) continue;
        const color = getColor(state.baseline, role);
        if (!isHexColor(color)) throw new Error("Invalid hexadecimal colour");
        assignColor(result.palette, role, color);
    }
    return result;
}

export function renameDraft(
    state: EditorState,
    name: string
): EditorState {
    const trimmed = name.trim();

    if (
        !trimmed ||
        trimmed.length > 100
    ) {
        throw new Error(
            "Enter a name of 1–100 characters"
        );
    }

    const result = copyEditorState(state);

    result.palette.name = trimmed;
    result.baseline.name = trimmed;
    result.options.name = trimmed;

    return result;
}

export function regenerateColors(
    state: EditorState,
    options: PaletteOptions
): EditorState {
    const nextOptions: PaletteOptions = {
        ...copyPaletteOptions(options),
        id: state.palette.id,
        name: state.palette.name,
        languages: [
            ...state.palette.languages
        ]
    };

    const baseline =
        buildPalette(nextOptions);

    const palette = copyPalette(baseline);

    for (const role of state.locks) {
        if (!isColorRole(role)) throw new Error("Invalid colour role");
        const color = getColor(state.palette, role);
        if (!isHexColor(color)) throw new Error("Invalid hexadecimal colour");
        assignColor(palette, role, color);
    }

    return {
        palette,
        baseline,
        options: nextOptions,
        locks: [...state.locks],
        variant: state.variant
    };
}

export function randomizeColors(
    state: EditorState
): EditorState {
    const seed = (
        "#" +
        randomBytes(3).toString("hex")
    ) as HexColor;

    return regenerateColors(
        state,
        {
            ...state.options,
            seed
        }
    );
}

export function changeEditorVariant(
    state: EditorState,
    variant: Variant
): EditorState {
    if (!variants.includes(variant)) {
        throw new Error(
            "Invalid theme variant"
        );
    }

    return {
        ...copyEditorState(state),
        variant
    };
}

export function getRequiredContrast(
    role: ColorRole
): number {
    if (role === "background") {
        return 1;
    }

    if (role === "accent") {
        return 4.5;
    }

    return requiredContrast(role);
}

export function measurePalette(
    palette: Palette
): ContrastEntry[] {
    return colorRoles
        .filter(role => role !== "background")
        .map(role => {
            const color =
                getColor(palette, role);

            const ratio =
                contrastRatio(
                    color,
                    palette.background
                );

            const required =
                getRequiredContrast(role);

            return {
                role,
                color,
                ratio,
                required,
                passed: ratio >= required
            };
        });
}

export function correctContrast(
    state: EditorState
): CorrectionResult {
    const result = copyEditorState(state);
    const palette = result.palette;

    const corrected: ColorRole[] = [];
    const unresolved: ColorRole[] = [];

    for (const role of colorRoles) {
        if (role === "background") {
            continue;
        }

        const color =
            getColor(palette, role);

        const minimum =
            getRequiredContrast(role);

        if (
            contrastRatio(
                color,
                palette.background
            ) >= minimum
        ) {
            continue;
        }

        if (state.locks.includes(role)) {
            unresolved.push(role);
            continue;
        }

        const adjusted =
            ensureContrast(
                color,
                palette.background,
                minimum
            );

        if (
            contrastRatio(
                adjusted,
                palette.background
            ) < minimum
        ) {
            unresolved.push(role);
            continue;
        }

        if (role === "foreground" || role === "accent") palette[role] = adjusted;
        else palette.syntax[role] = adjusted;

        corrected.push(role);
    }

    return {
        state: result,
        corrected,
        unresolved
    };
}

export function previewEditor(
    state: EditorState
): EditorPreview {
    const index =
        variants.indexOf(state.variant);

    if (index < 0) {
        throw new Error(
            "Invalid theme variant"
        );
    }

    const palette =
        generateVariant(state.palette, variantDefinitions[index]);

    const contrast =
        measurePalette(palette);

    return {
        palette,
        contrast,
        valid:
            contrast.every(
                entry => entry.passed
            )
    };
}

export function canSaveEditor(
    state: EditorState
): boolean {
    if (
        !validateCustomPalette(
            state.palette
        ).valid
    ) {
        return false;
    }

    return generateVariants(
        state.palette
    ).every(
        palette =>
            validateCustomPalette(
                palette
            ).valid
    );
}

export function evaluateEditor(state: EditorState): { preview: EditorPreview; baseContrast: ContrastEntry[]; valid: boolean } {
    const baseContrast = measurePalette(state.palette);
    try {
        if (!validateCustomPalette(state.palette).valid) {
            return { preview: previewEditor(state), baseContrast, valid: false };
        }
        const index = variants.indexOf(state.variant);
        if (index < 0) throw new Error("Invalid theme variant");
        const generated = generateVariants(state.palette);
        const palette = generated[index];
        const contrast = measurePalette(palette);
        return {
            preview: { palette, contrast, valid: contrast.every(entry => entry.passed) },
            baseContrast,
            valid: generated.every(palette => validateCustomPalette(palette).valid)
        };
    } catch {
        return { preview: { palette: state.palette, contrast: baseContrast, valid: false }, baseContrast, valid: false };
    }
}

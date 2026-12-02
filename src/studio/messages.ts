import type {
    Palette,
    Variant
} from "../types";

import type {
    PaletteOptions,
    SavedTheme
} from "../custom/types";

import type {
    LanguageAssignmentRow
} from "../runtime/assignment-types";

import {
    isGenerationPreferences,
    isVariant
} from "../custom/schema";

import {
    isLanguageId
} from "../runtime/assignments";

export interface StudioPreview {
    palette: Palette;
    variant: Variant;
    contrast: ContrastEntry[];
    valid: boolean;
}

export interface ContrastEntry {
    role: string;
    color: string;
    ratio: number;
    required: number;
    passed: boolean;
}

export type StudioRequest =
    | {
        type: "ready";
    }
    | {
        type: "preview";
        requestId: number;
        options: PaletteOptions;
        variant: Variant;
    }
    | {
        type: "save";
        options: PaletteOptions;
        variant: Variant;
        apply: boolean;
    }
    | {
        type: "list";
    }
    | {
        type: "apply";
        id: string;
        variant?: Variant;
    }
    | {
        type: "delete";
        id: string;
    }
    | {
        type: "duplicate";
        id: string;
    }
    | {
        type: "favorite";
        id: string;
        value: boolean;
    }
    | {
        type: "rename";
        id: string;
        name: string;
    }
    | {
        type: "restore" | "openAdvanced";
    }
    | { type: "edit"; id: string }
    | {
        type: "assign";
        id: string;
    }
    | {
        type: "manageAssignment";
        language: string;
    }
    | {
        type: "setAutomatic";
        enabled: boolean;
    };

export type StudioResponse =
    | {
        type: "preview";
        requestId: number;
        preview: StudioPreview;
    }
    | {
        type: "library";
        themes: SavedTheme[];
    }
    | {
        type: "assignments";
        rows: LanguageAssignmentRow[];
        automaticEnabled?: boolean;
    }
    | {
        type: "success";
        message: string;
    }
    | {
        type: "error";
        message: string;
        requestId?: number;
    };

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isThemeId(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        value.length <= 128 &&
        /^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
    );
}

function isName(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        value.trim().length > 0 &&
        value.length <= 100
    );
}

export function isPaletteOptions(
    value: unknown
): value is PaletteOptions {
    if (!isRecord(value)) {
        return false;
    }

    if (!isName(value.name)) {
        return false;
    }

    if (value.id !== undefined) {
        return false;
    }

    if (
        value.languages !== undefined &&
        (
            !Array.isArray(value.languages) ||
            value.languages.length > 100 ||
            !value.languages.every(
                (language: unknown) =>
                    typeof language === "string" &&
                    language.trim().length > 0 &&
                    language.length <= 100
            )
        )
    ) {
        return false;
    }

    return isGenerationPreferences(value);
}

export function isStudioRequest(
    value: unknown
): value is StudioRequest {
    if (!isRecord(value)) {
        return false;
    }

    switch (value.type) {
        case "ready":
        case "list":
        case "restore":
        case "openAdvanced":
            return true;

        case "preview":
            return (
                typeof value.requestId === "number" &&
                Number.isSafeInteger(value.requestId) &&
                value.requestId >= 0 &&
                isPaletteOptions(value.options) &&
                isVariant(value.variant)
            );

        case "save":
            return (
                isPaletteOptions(value.options) &&
                isVariant(value.variant) &&
                typeof value.apply === "boolean"
            );

        case "apply":
            return (
                isThemeId(value.id) &&
                (
                    value.variant === undefined ||
                    isVariant(value.variant)
                )
            );

        case "delete":
        case "duplicate":
        case "assign":
        case "edit":
            return isThemeId(value.id);

        case "favorite":
            return (
                isThemeId(value.id) &&
                typeof value.value === "boolean"
            );

        case "rename":
            return (
                isThemeId(value.id) &&
                isName(value.name)
            );

        case "manageAssignment":
            return isLanguageId(value.language);

        case "setAutomatic":
            return typeof value.enabled === "boolean";

        default:
            return false;
    }
}
import type {
    HexColor,
    Variant
} from "../types";

import type {
    Harmony
} from "../custom/types";

import type {
    ColorRole,
    EditorView
} from "./editor-types";

import {
    isColorRole
} from "./editor";

import {
    isHexColor
} from "../custom/validator";

import {
    isVariant
} from "../custom/schema";

export interface RegenerationOptions {
    seed: HexColor;
    harmony: Harmony;
    darkness: number;
    saturation: number;
}

export type AdvancedRequest =
    | { type: "ready" }
    | { type: "undo" }
    | { type: "redo" }
    | { type: "randomize" }
    | { type: "correct" }
    | { type: "resetColors" }
    | { type: "discard" }
    | { type: "openStudio" }
    | {
        type: "setColor";
        role: ColorRole;
        color: HexColor;
    }
    | {
        type: "toggleLock";
        role: ColorRole;
    }
    | {
        type: "resetColor";
        role: ColorRole;
    }
    | {
        type: "rename";
        name: string;
    }
    | {
        type: "variant";
        variant: Variant;
    }
    | {
        type: "regenerate";
        options: RegenerationOptions;
    }
    | {
        type: "save";
        apply: boolean;
    };

export type AdvancedResponse =
    | {
        type: "state";
        view: EditorView;
    }
    | {
        type: "success";
        message: string;
    }
    | {
        type: "error";
        message: string;
    };

const harmonies: readonly Harmony[] = [
    "monochromatic",
    "analogous",
    "complementary",
    "split-complementary",
    "triadic",
    "tetradic"
];

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isUnit(
    value: unknown
): value is number {
    return (
        typeof value === "number" &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 1
    );
}

export function isRegenerationOptions(
    value: unknown
): value is RegenerationOptions {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isHexColor(value.seed) &&
        harmonies.some(
            harmony => harmony === value.harmony
        ) &&
        isUnit(value.darkness) &&
        isUnit(value.saturation)
    );
}

export function isAdvancedRequest(
    value: unknown
): value is AdvancedRequest {
    if (!isRecord(value)) {
        return false;
    }

    switch (value.type) {
        case "ready":
        case "undo":
        case "redo":
        case "randomize":
        case "correct":
        case "resetColors":
        case "discard":
        case "openStudio":
            return true;

        case "setColor":
            return (
                isColorRole(value.role) &&
                isHexColor(value.color)
            );

        case "toggleLock":
        case "resetColor":
            return isColorRole(value.role);

        case "rename":
            return (
                typeof value.name === "string" &&
                value.name.trim().length > 0 &&
                value.name.length <= 100
            );

        case "variant":
            return isVariant(value.variant);

        case "regenerate":
            return isRegenerationOptions(
                value.options
            );

        case "save":
            return typeof value.apply === "boolean";

        default:
            return false;
    }
}
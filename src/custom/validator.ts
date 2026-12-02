
import type {
    HexColor,
    Palette,
    SyntaxPalette
} from "../types";

import {
    contrastRatio,
    requiredContrast
} from "../core/contrast";

export const syntaxRoles = [
    "keyword",
    "function",
    "type",
    "string",
    "number",
    "variable",
    "parameter",
    "property",
    "constant",
    "comment",
    "operator",
    "namespace"
] as const satisfies readonly (keyof SyntaxPalette)[];

export interface ValidationIssue {
    field: string;
    message: string;
}

export interface ValidationResult {
    valid: boolean;
    errors: ValidationIssue[];
}

export function isHexColor(
    value: unknown
): value is HexColor {
    return (
        typeof value === "string" &&
        /^#[0-9a-f]{6}$/i.test(value)
    );
}

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function validateCustomPalette(
    value: unknown
): ValidationResult {
    const errors: ValidationIssue[] = [];

    function add(
        field: string,
        message: string
    ): void {
        errors.push({ field, message });
    }

    if (!isRecord(value)) {
        return {
            valid: false,
            errors: [
                {
                    field: "palette",
                    message: "Palette must be an object"
                }
            ]
        };
    }

    if (
        typeof value.id !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.id)
    ) {
        add("id", "Invalid palette identifier");
    }

    if (
        typeof value.name !== "string" ||
        !value.name.trim()
    ) {
        add("name", "Palette name cannot be empty");
    }

    if (
        !Array.isArray(value.languages) ||
        !value.languages.every(
            language =>
                typeof language === "string" &&
                language.trim().length > 0
        )
    ) {
        add("languages", "Invalid language assignments");
    }

    for (
        const field of [
            "background",
            "foreground",
            "accent"
        ] as const
    ) {
        if (!isHexColor(value[field])) {
            add(field, "Expected a six-digit hex colour");
        }
    }

    if (!isRecord(value.syntax)) {
        add("syntax", "Missing syntax palette");
    } else {
        for (const role of syntaxRoles) {
            if (!isHexColor(value.syntax[role])) {
                add(
                    `syntax.${role}`,
                    "Expected a six-digit hex colour"
                );
            }
        }
    }

    if (errors.length > 0) {
        return {
            valid: false,
            errors
        };
    }

    const palette = value as unknown as Palette;

    function checkContrast(
        field: string,
        color: HexColor,
        minimum: number
    ): void {
        const ratio = contrastRatio(
            color,
            palette.background
        );

        if (ratio < minimum) {
            add(
                field,
                `Contrast ${ratio.toFixed(2)} is below ${minimum}`
            );
        }
    }

    checkContrast(
        "foreground",
        palette.foreground,
        requiredContrast("foreground")
    );

    checkContrast(
        "accent",
        palette.accent,
        4.5
    );

    for (const role of syntaxRoles) {
        checkContrast(
            `syntax.${role}`,
            palette.syntax[role],
            requiredContrast(role)
        );
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

export function assertValidPalette(
    value: unknown
): asserts value is Palette {
    const result = validateCustomPalette(value);

    if (!result.valid) {
        throw new Error(
            result.errors
                .map(
                    error =>
                        `${error.field}: ${error.message}`
                )
                .join("\n")
        );
    }
}

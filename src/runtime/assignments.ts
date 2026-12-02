import { isVariant } from "../custom/schema";

import type {
    CustomAssignment,
    CustomAssignments
} from "./assignment-types";

function isRecord(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function isLanguageId(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        /^[a-zA-Z0-9][a-zA-Z0-9_+.-]{0,99}$/.test(value) &&
        !["constructor", "prototype", "__proto__"].includes(value)
    );
}

export function isCustomAssignment(
    value: unknown
): value is CustomAssignment {
    if (!isRecord(value)) {
        return false;
    }

    if (
        typeof value.themeId !== "string" ||
        value.themeId.length > 128 ||
        !/^custom-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.themeId)
    ) {
        return false;
    }

    return (
        value.variant === undefined ||
        isVariant(value.variant)
    );
}

export function normalizeAssignments(
    value: unknown
): CustomAssignments {
    const result: CustomAssignments =
        Object.create(null);

    if (!isRecord(value)) {
        return result;
    }

    for (
        const [language, assignment]
        of Object.entries(value)
    ) {
        if (
            !isLanguageId(language) ||
            !isCustomAssignment(assignment)
        ) {
            continue;
        }

        result[language] = {
            themeId: assignment.themeId
        };

        if (assignment.variant !== undefined) {
            result[language].variant =
                assignment.variant;
        }
    }

    return result;
}

export function getAssignment(
    assignments: CustomAssignments,
    language: string
): CustomAssignment | undefined {
    if (!Object.hasOwn(assignments, language)) {
        return undefined;
    }

    return assignments[language];
}
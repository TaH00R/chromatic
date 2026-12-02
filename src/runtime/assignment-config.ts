import * as vscode from "vscode";

import type {
    CustomAssignment,
    CustomAssignments
} from "./assignment-types";

import {
    isLanguageId,
    isCustomAssignment,
    normalizeAssignments
} from "./assignments";

const SETTING = "customAssignments";

let queue: Promise<void> =
    Promise.resolve();

function enqueue<T>(
    operation: () => Promise<T>
): Promise<T> {
    const result = queue.then(operation);

    queue = result.then(
        () => undefined,
        () => undefined
    );

    return result;
}

export function readCustomAssignments():
    CustomAssignments {
    return normalizeAssignments(
        vscode.workspace
            .getConfiguration("chromatic")
            .get<unknown>(SETTING)
    );
}

function readGlobalAssignments():
    Record<string, unknown> {
    const existing =
        vscode.workspace
            .getConfiguration("chromatic")
            .inspect<unknown>(SETTING)
            ?.globalValue;

    if (existing === undefined) {
        return {};
    }

    if (
        typeof existing !== "object" ||
        existing === null ||
        Array.isArray(existing)
    ) {
        throw new Error(
            "Invalid custom assignment configuration"
        );
    }

    return structuredClone(existing) as
        Record<string, unknown>;
}

export function setCustomAssignment(
    language: string,
    assignment: CustomAssignment
): Promise<void> {
    if (!isLanguageId(language)) {
        return Promise.reject(
            new Error("Invalid language ID")
        );
    }

    if (!isCustomAssignment(assignment)) {
        return Promise.reject(
            new Error("Invalid custom assignment")
        );
    }

    const input = structuredClone(assignment);

    return enqueue(async () => {
        const assignments =
            readGlobalAssignments();

        assignments[language] = input;

        await vscode.workspace
            .getConfiguration("chromatic")
            .update(
                SETTING,
                assignments,
                vscode.ConfigurationTarget.Global
            );
    });
}

export function removeCustomAssignment(
    language: string
): Promise<boolean> {
    if (!isLanguageId(language)) {
        return Promise.reject(
            new Error("Invalid language ID")
        );
    }

    return enqueue(async () => {
        const assignments =
            readGlobalAssignments();

        if (!Object.hasOwn(assignments, language)) {
            return false;
        }

        delete assignments[language];

        await vscode.workspace
            .getConfiguration("chromatic")
            .update(
                SETTING,
                assignments,
                vscode.ConfigurationTarget.Global
            );

        return true;
    });
}
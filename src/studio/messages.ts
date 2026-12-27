import type {
    Palette,
    Variant
} from "../types";

import type {
    PaletteOptions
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

import { isCollectionQuery, isAutomationKey } from "./workspace";
import type { CollectionQuery, CollectionPage, ComparisonTarget, ComparisonEntry, AutomationKey, AutomationSection } from "./workspace";

import { isAdaptiveRequest } from "./adaptive-messages";
import type { AdaptiveRequest, AdaptiveResponse } from "./adaptive-messages";
import { isBundledId } from "./catalog";
import type { CatalogPage } from "./catalog";

export type StudioRequest =
    | AdaptiveRequest
    | ({ type: "collection"; requestId: number } & CollectionQuery)
    | { type: "compare"; requestId: number; slot: 0 | 1; target: ComparisonTarget }
    | { type: "editDraft"; options: PaletteOptions; variant: Variant }
    | { type: "removeAutomation" | "editAutomation"; key: AutomationKey; index: number; identity: string }
    | { type: "moveAutomation"; key: "fileRules"; index: number; identity: string; direction: -1 | 1 }
    | { type: "excludeLanguage" | "openSettings" }
    | { type: "catalog"; requestId: number; query: string; variant: Variant; page: number }
    | { type: "catalogApply" | "catalogCustomize"; id: string; variant: Variant }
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
        type: "restore" | "openAdvanced" | "customizeBundled" | "importTheme" | "assignLanguageGroup" | "togglePin" | "addFileRule" | "excludeFile";
    }
    | { type: "edit" | "exportTheme"; id: string }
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
    | AdaptiveResponse
    | { type: "collection"; requestId: number; result: CollectionPage; previews: Record<string, Palette> }
    | { type: "collectionError"; requestId: number; message: string }
    | { type: "comparison"; requestId: number; slot: 0 | 1; entry: ComparisonEntry }
    | { type: "comparisonError"; requestId: number; slot: 0 | 1; message: string }
    | { type: "workspace"; active: string; pinned: boolean; automatic: boolean; adaptive: boolean; reason?: string; activeTheme?: { name: string; preview: Palette }; count: number; sections: AutomationSection[] }
    | { type: "catalog"; requestId: number; result: CatalogPage }
    | { type: "catalogError"; requestId: number; message: string }
    | {
        type: "preview";
        requestId: number;
        preview: StudioPreview;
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
        case "collection":
            return typeof value.requestId === "number" && Number.isSafeInteger(value.requestId) && value.requestId >= 0 && isCollectionQuery(value);
        case "compare": {
            const target = value.target;
            return typeof value.requestId === "number" && Number.isSafeInteger(value.requestId) && value.requestId >= 0 && (value.slot === 0 || value.slot === 1) && isRecord(target) && isVariant(target.variant) && ((target.source === "bundled" && isBundledId(target.id)) || (target.source === "saved" && isThemeId(target.id)));
        }
        case "editDraft":
            return isPaletteOptions(value.options) && isVariant(value.variant);
        case "moveAutomation":
        case "editAutomation":
        case "removeAutomation":
            return isAutomationKey(value.key) && typeof value.index === "number" && Number.isSafeInteger(value.index) && value.index >= 0 && typeof value.identity === "string" && value.identity.length <= 4096 && (value.type !== "moveAutomation" || (value.key === "fileRules" && (value.direction === -1 || value.direction === 1)));
        case "excludeLanguage":
        case "openSettings":
            return true;
        case "catalog":
            return typeof value.requestId === "number" && Number.isSafeInteger(value.requestId) && value.requestId >= 0 && typeof value.query === "string" && value.query.length <= 200 && isVariant(value.variant) && typeof value.page === "number" && Number.isSafeInteger(value.page) && value.page >= 0;
        case "catalogApply":
        case "catalogCustomize":
            return isBundledId(value.id) && isVariant(value.variant);

        case "ready":
        case "list":
        case "restore":
        case "customizeBundled":
        case "importTheme":
        case "assignLanguageGroup":
        case "togglePin":
        case "addFileRule":
        case "excludeFile":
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
        case "exportTheme":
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
            return isAdaptiveRequest(value);
    }
}
import type {
    HexColor,
    Palette,
    SyntaxPalette,
    Variant
} from "../types";

import type {
    PaletteOptions
} from "../custom/types";

import type {
    ContrastEntry
} from "./messages";

export type ColorRole =
    | "background"
    | "foreground"
    | "accent"
    | keyof SyntaxPalette;

export interface EditorState {
    palette: Palette;
    baseline: Palette;
    options: PaletteOptions;
    locks: ColorRole[];
    variant: Variant;
}

export interface EditorPreview {
    palette: Palette;
    contrast: ContrastEntry[];
    valid: boolean;
}

export interface EditorView {
    state: EditorState;
    preview: EditorPreview;
    baseContrast: ContrastEntry[];
    valid: boolean;
    dirty: boolean;
    canUndo: boolean;
    canRedo: boolean;
    editingId?: string;
    revision?: number;
}

export interface CorrectionResult {
    state: EditorState;
    corrected: ColorRole[];
    unresolved: ColorRole[];
}

export type ColorMap =
    Record<ColorRole, HexColor>;

export const colorRoles = [
    "background",
    "foreground",
    "accent",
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
] as const satisfies readonly ColorRole[];
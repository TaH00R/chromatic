import { canCopyPalette, canCopyPaletteOptions, copyKnownPalette, copyKnownPaletteOptions, isDenseStringArray } from "../custom/clone";
import type { EditorState } from "./editor-types";

function canCopyEditorState(value: EditorState): boolean {
    return !!value && Object.getPrototypeOf(value) === Object.prototype && Object.keys(value).length === 5 && Object.getOwnPropertySymbols(value).length === 0 && canCopyPalette(value.palette) && canCopyPalette(value.baseline) && canCopyPaletteOptions(value.options) && isDenseStringArray(value.locks) && typeof value.variant === "string" && value.palette !== value.baseline && value.palette.syntax !== value.baseline.syntax && value.palette.languages !== value.baseline.languages && value.options.languages !== value.palette.languages && value.options.languages !== value.baseline.languages && !Object.is(value.locks, value.palette.languages) && !Object.is(value.locks, value.baseline.languages) && !Object.is(value.locks, value.options.languages) && !Object.is(value.options, value.palette.syntax) && !Object.is(value.options, value.baseline.syntax);
}

function copyKnownEditorState(value: EditorState): EditorState {
    return {
        palette: copyKnownPalette(value.palette),
        baseline: copyKnownPalette(value.baseline),
        options: copyKnownPaletteOptions(value.options),
        locks: value.locks.slice(),
        variant: value.variant
    };
}

export function copyEditorState(value: EditorState): EditorState {
    return canCopyEditorState(value) ? copyKnownEditorState(value) : structuredClone(value);
}

export function copyEditorStateForPaletteEdit(value: EditorState): EditorState {
    return canCopyEditorState(value) ? copyKnownEditorState(value) : { ...structuredClone(value), palette: structuredClone(value.palette) };
}


import type { Palette, Variant } from "../types";

import type { generateWorkbench } from "./workbench";
import type { generateTextMate } from "./textmate";
import type { generateSemantic } from "./semantic";

export type WorkbenchColors =
    ReturnType<typeof generateWorkbench>;

export type TextMateRules =
    ReturnType<typeof generateTextMate>;

export type SemanticTokenRules =
    ReturnType<typeof generateSemantic>;

export interface CompiledTheme {
    $schema: string;
    name: string;
    type: "dark";
    semanticHighlighting: boolean;
    colors: WorkbenchColors;
    tokenColors: TextMateRules;
    semanticTokenColors: SemanticTokenRules;
}

export interface CompiledVariant {
    variant: Variant;
    palette: Palette;
    theme: CompiledTheme;
}

export interface RuntimeCustomizations {
    "workbench.colorCustomizations": Record<
        string,
        WorkbenchColors
    >;

    "editor.tokenColorCustomizations": Record<
        string,
        {
            textMateRules: TextMateRules;
        }
    >;

    "editor.semanticTokenColorCustomizations": Record<
        string,
        {
            enabled: boolean;
            rules: SemanticTokenRules;
        }
    >;
}

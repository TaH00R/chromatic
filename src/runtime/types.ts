import type { Variant } from "../types";

export interface ChromaticConfiguration {
    enabled: boolean;
    defaultVariant: Variant;
    switchDelay: number;
    enabledLanguages: string[];
    languageThemes: Record<string, string>;
    languageVariants: Record<string, Variant>;
    ignoreLanguages: string[];
    showStatusBar: boolean;
}

export interface ResolvedTheme {
    language: string;
    family: string;
    variant: Variant;
    label: string;
}
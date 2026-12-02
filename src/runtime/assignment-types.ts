import type { Variant } from "../types";
import type { SavedTheme } from "../custom/types";

export interface CustomAssignment {
    themeId: string;
    variant?: Variant;
}

export type CustomAssignments =
    Record<string, CustomAssignment>;

export interface NativeThemeSelection {
    kind: "native";
    language: string;
    label: string;
    variant: Variant;
}

export interface CustomThemeSelection {
    kind: "custom";
    language: string;
    theme: SavedTheme;
    variant: Variant;
}

export type ThemeSelection =
    | NativeThemeSelection
    | CustomThemeSelection;

export interface ThemeLookup {
    get(id: string): Promise<SavedTheme | undefined>;
}

export interface LanguageAssignmentRow {
    language: string;
    name: string;
    themeId?: string;
    themeName: string;
    variant?: Variant;
    kind: "native" | "custom" | "missing";
    enabled: boolean;
}
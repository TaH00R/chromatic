
import type { Variant } from "../types";
import type { SettingsScope } from "./settings";

export const customizationKeys = [
    "workbench.colorCustomizations",
    "editor.tokenColorCustomizations",
    "editor.semanticTokenColorCustomizations"
] as const;

export type CustomizationKey =
    typeof customizationKeys[number];

export interface AppliedTheme {
    id: string;
    name: string;
    revision: number;
    variant: Variant;
    scope: SettingsScope;
}

export interface ApplicationResult {
    theme: AppliedTheme;
    writes: number;
    skipped: number;
    duration: number;
}

export interface ScopeBackup {
    key: CustomizationKey;
    existed: boolean;
    containerExisted?: boolean;
    value?: unknown;
}

export interface ApplicationSession {
    scope: SettingsScope;
    previousTheme?: string;
    previousThemeValue?: string;
    backups: ScopeBackup[];
}

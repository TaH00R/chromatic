import * as vscode from "vscode";

import type { Variant } from "../types";
import type { ChromaticConfiguration } from "./types";

import { palettes } from "../palettes";

export const supportedLanguages = [
    ...new Set(
        palettes.flatMap(palette => palette.languages)
    )
];

export function getConfiguration(): ChromaticConfiguration {
    const config = vscode.workspace.getConfiguration("chromatic");

    const defaultVariant = config.get<Variant>(
        "defaultVariant",
        "Dusk"
    );

    const switchDelay = config.get<number>(
        "switchDelay",
        40
    );

    return {
        enabled: config.get<boolean>("enabled", false),

        defaultVariant:
            ["Mist", "Dusk", "Deep"].includes(defaultVariant)
                ? defaultVariant
                : "Dusk",

        switchDelay: Math.max(
            0,
            Math.min(2000, Number.isFinite(switchDelay) ? switchDelay : 40)
        ),

        enabledLanguages: config.get<string[]>(
            "enabledLanguages",
            supportedLanguages
        ),

        languageThemes: config.get<Record<string, string>>(
            "languageThemes",
            {}
        ),

        languageVariants: config.get<Record<string, Variant>>(
            "languageVariants",
            {}
        ),

        ignoreLanguages: config.get<string[]>(
            "ignoreLanguages",
            [
                "json",
                "jsonc",
                "markdown",
                "plaintext",
                "yaml",
                "toml"
            ]
        ),

        showStatusBar: config.get<boolean>(
            "showStatusBar",
            true
        )
    };
}
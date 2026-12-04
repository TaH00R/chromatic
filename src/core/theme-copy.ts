import type { WorkbenchColors, TextMateRules, SemanticTokenRules, RuntimeCustomizations } from "./theme-types";
import { isFlatRecord, isDenseStringArray } from "../custom/clone";

function copyKnownTextMateRules(rules: TextMateRules): TextMateRules {
    return rules.map((rule): typeof rule => ({
        ...rule,
        scope: rule.scope.slice(),
        settings: { ...rule.settings }
    } as typeof rule));
}

function copyKnownSemanticRules(rules: SemanticTokenRules): SemanticTokenRules {
    const result = { ...rules };
    const record: Record<string, unknown> = result;
    for (const key of Object.keys(record)) {
        const rule = record[key];
        if (rule !== null && typeof rule === "object") record[key] = { ...rule };
    }
    return result;
}

export function copyWorkbenchColors(colors: WorkbenchColors): WorkbenchColors {
    return isFlatRecord(colors) ? { ...colors } : structuredClone(colors);
}

export function copyTextMateRules(rules: TextMateRules): TextMateRules {
    if (!Array.isArray(rules) || Object.keys(rules).length !== rules.length || !rules.every(rule => isFlatRecord(rule, "scope", "settings") && isDenseStringArray(rule.scope) && isFlatRecord(rule.settings))) return structuredClone(rules);
    return copyKnownTextMateRules(rules);
}

export function copySemanticRules(rules: SemanticTokenRules): SemanticTokenRules {
    if (!rules || Object.getPrototypeOf(rules) !== Object.prototype || Object.getOwnPropertySymbols(rules).length !== 0 || !Object.values(rules).every(rule => typeof rule === "string" || isFlatRecord(rule))) return structuredClone(rules);
    return copyKnownSemanticRules(rules);
}

export function copyRuntimeCustomizations(value: RuntimeCustomizations): RuntimeCustomizations {
    const workbench = value["workbench.colorCustomizations"];
    const tokens = value["editor.tokenColorCustomizations"];
    const semantic = value["editor.semanticTokenColorCustomizations"];
    return {
        "workbench.colorCustomizations": Object.fromEntries(Object.entries(workbench).map(([key, colors]) => [key, { ...colors }])),
        "editor.tokenColorCustomizations": Object.fromEntries(Object.entries(tokens).map(([key, entry]) => [key, { textMateRules: copyKnownTextMateRules(entry.textMateRules) }])),
        "editor.semanticTokenColorCustomizations": Object.fromEntries(Object.entries(semantic).map(([key, entry]) => [key, { enabled: entry.enabled, rules: copyKnownSemanticRules(entry.rules) }]))
    };
}

import * as vscode from "vscode";

import assert from "node:assert/strict";

import { setTimeout as sleep } from "node:timers/promises";

import { name, publisher } from "../../package.json";

export const extensionId = `${publisher}.${name}`;

export function getTheme(): string {
    return vscode.workspace
        .getConfiguration("workbench")
        .get<string>("colorTheme", "");
}

export function getSetting<T>(
    key: string,
    fallback: T
): T {
    return vscode.workspace
        .getConfiguration("chromatic")
        .get<T>(key, fallback);
}

export async function setSetting(
    key: string,
    value: unknown
): Promise<void> {
    await vscode.workspace
        .getConfiguration("chromatic")
        .update(
            key,
            value,
            vscode.ConfigurationTarget.Global
        );
}

export async function openLanguage(
    language: string,
    content = ""
): Promise<vscode.TextEditor> {
    const document = await vscode.workspace.openTextDocument({
        language,
        content
    });

    return vscode.window.showTextDocument(document, {
        preview: false,
        preserveFocus: false
    });
}

export async function waitFor(
    condition: () => boolean,
    timeout = 5000,
    interval = 20
): Promise<void> {
    const start = performance.now();

    while (!condition()) {
        if (performance.now() - start >= timeout) {
            throw new Error(
                `Condition not satisfied within ${timeout}ms`
            );
        }

        await sleep(interval);
    }
}

export async function expectTheme(
    expected: string,
    timeout = 5000
): Promise<void> {
    try {
        await waitFor(
            () => getTheme() === expected,
            timeout
        );
    } catch {
        assert.fail(
            `Expected theme: ${expected}\nActual theme: ${getTheme()}`
        );
    }
}

export async function expectStableTheme(
    expected: string,
    duration = 400
): Promise<void> {
    const start = performance.now();

    while (performance.now() - start < duration) {
        assert.equal(getTheme(), expected);

        await sleep(20);
    }

    assert.equal(getTheme(), expected);
}

export async function activateExtension(): Promise<void> {
    const extension = vscode.extensions.getExtension(
        extensionId
    );

    assert.ok(extension, "CHROMATIC extension not found");

    await extension.activate();

    assert.ok(extension.isActive);
}

export async function resetConfiguration(): Promise<void> {
    await setSetting("enabled", false);

    await vscode.commands.executeCommand(
        "workbench.action.closeAllEditors"
    );

    await vscode.workspace
        .getConfiguration("window")
        .update(
            "autoDetectColorScheme",
            false,
            vscode.ConfigurationTarget.Global
        );

    await setSetting("defaultVariant", "Dusk");
    await setSetting("switchDelay", 80);
    await setSetting("languageVariants", {});
    await setSetting("languageThemes", {});
    await setSetting("customAssignments", {});

    await setSetting("enabledLanguages", [
        "go",
        "rust",
        "c",
        "cpp",
        "javascript",
        "javascriptreact",
        "typescript",
        "typescriptreact",
        "dart",
        "java",
        "python",
        "html",
        "css"
    ]);

    await setSetting("ignoreLanguages", [
        "json",
        "jsonc",
        "markdown",
        "plaintext",
        "yaml",
        "toml"
    ]);

    await setSetting("enabled", true);
}

export async function measureSwitch(
    language: string,
    expected: string
): Promise<number> {
    const start = performance.now();

    await openLanguage(language);
    await expectTheme(expected);

    return performance.now() - start;
}

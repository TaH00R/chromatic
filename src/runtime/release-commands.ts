import * as vscode from "vscode";
import { palettes } from "../palettes";
import { encodeTheme, decodeTheme } from "../custom/transfer";
import { compileVariant, serializeTheme } from "../core/theme-compiler";
import type { ThemeLibrary } from "../custom/library";
import type { ThemeController } from "./controller";
import type { SavedTheme } from "../custom/types";
import { setCustomAssignment } from "./assignment-config";
import { isLanguageId } from "./assignments";
import { isVariant } from "../custom/schema";

export function registerReleaseCommands(
  context: vscode.ExtensionContext,
  library: ThemeLibrary,
  controller: ThemeController,
  refresh: () => void,
): void {
  const config = () => vscode.workspace.getConfiguration("chromatic");

  const update = (key: string, value: unknown) =>
    config().update(key, value, vscode.ConfigurationTarget.Global);

  function register(
    name: string,
    handler: (arg?: unknown) => Promise<void>,
  ) {
    context.subscriptions.push(
      vscode.commands.registerCommand(
        `chromatic.${name}`,
        async (arg?: unknown) => {
          try {
            await handler(arg);
            refresh();
          } catch (error) {
            void vscode.window.showErrorMessage(
              `CHROMATIC: ${String(error)}`,
            );
          }
        },
      ),
    );
  }

  async function choose(
    arg?: unknown,
  ): Promise<SavedTheme | undefined> {
    if (typeof arg === "string") return library.get(arg);

    return (
      await vscode.window.showQuickPick(
        (await library.list()).map((theme) => ({
          label: theme.palette.name,
          description: theme.preferredVariant,
          theme,
        })),
      )
    )?.theme;
  }

  register("customizeBundled", async () => {
    const selected = await vscode.window.showQuickPick(
      palettes.map((palette) => ({
        label: palette.name,
        description: palette.languages.join(", "),
        palette,
      })),
      {
        placeHolder: "Select a bundled theme family to customize",
      },
    );

    if (!selected) return;

    const name = await vscode.window.showInputBox({
      value: `${selected.palette.name} Custom`,
      validateInput: (value) =>
        value.trim() && value.length <= 100
          ? undefined
          : "Enter a name (1–100 characters)",
    });

    if (!name) return;

    const variant = await vscode.window.showQuickPick(
      ["Mist", "Dusk", "Deep"],
      {
        placeHolder: "Preferred variant",
      },
    );

    if (
      variant !== "Mist" &&
      variant !== "Dusk" &&
      variant !== "Deep"
    ) {
      return;
    }

    const saved = await library.create({
      palette: {
        ...structuredClone(selected.palette),
        name: name.trim(),
      },
      preferredVariant: variant,
    });

    await vscode.commands.executeCommand(
      "chromatic.editSavedTheme",
      saved.id,
    );
  });

  register("importTheme", async () => {
    const files = await vscode.window.showOpenDialog({
      canSelectMany: false,
      filters: {
        Themes: ["json"],
      },
    });

    if (!files?.length) return;

    if ((await vscode.workspace.fs.stat(files[0])).size > 2_000_000) {
      throw new Error("Theme exceeds size limit");
    }

    const saved = await library.create(
      decodeTheme(
        Buffer.from(
          await vscode.workspace.fs.readFile(files[0]),
        ).toString("utf8"),
      ),
    );

    void vscode.window.showInformationMessage(
      `Imported ${saved.palette.name}`,
    );
  });

  register("exportTheme", async (arg) => {
    const theme = await choose(arg);

    if (!theme) return;

    const format = await vscode.window.showQuickPick(
      ["CHROMATIC", "VS Code"],
      {
        placeHolder: "Export format",
      },
    );

    if (!format) return;

    const filename =
      theme.palette.name.replace(/[^a-zA-Z0-9_-]+/g, "-") +
      (format === "CHROMATIC"
        ? ".chromatic.json"
        : "-color-theme.json");

    const uri = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.joinPath(
        vscode.workspace.workspaceFolders?.[0]?.uri ??
          context.globalStorageUri,
        filename,
      ),
      filters: {
        JSON: ["json"],
      },
    });

    if (!uri) return;

    const text =
      format === "CHROMATIC"
        ? encodeTheme(theme)
        : serializeTheme(
            compileVariant(
              theme.palette,
              theme.preferredVariant,
            ).theme,
          );

    await vscode.workspace.fs.writeFile(
      uri,
      Buffer.from(text + "\n"),
    );
  });

  register("assignLanguageGroup", async () => {
    const theme = await choose();

    if (!theme) return;

    const selected = await vscode.window.showQuickPick(
      [
        ...new Set([
          ...palettes.flatMap((p) => p.languages),
          ...(await vscode.languages.getLanguages()),
        ]),
      ]
        .filter(isLanguageId)
        .sort(),
      {
        canPickMany: true,
        placeHolder: "Select languages for this theme",
      },
    );

    if (!selected?.length) return;

    for (const language of selected) {
      await setCustomAssignment(language, {
        themeId: theme.id,
      });
    }

    await update("enabledLanguages", [
      ...new Set([
        ...config().get<string[]>("enabledLanguages", []),
        ...selected,
      ]),
    ]);

    controller.schedule(true);
  });

  register("togglePin", async () => {
    controller.setPinned(!controller.isPinned);

    void vscode.window.showInformationMessage(
      controller.isPinned
        ? "CHROMATIC: Theme pinned"
        : "CHROMATIC: Theme unpinned",
    );
  });

  register("addFileRule", async () => {
    const theme = await choose();

    if (!theme) return;

    const kind = await vscode.window.showQuickPick([
      "filename",
      "glob",
      "extension",
    ]);

    if (!kind) return;

    const pattern = await vscode.window.showInputBox({
      prompt: "Case-sensitive pattern; globs use *, ** and ?",
      validateInput: (s) =>
        s.trim() && s.length <= 512
          ? undefined
          : "Enter a pattern (1–512 characters)",
    });

    if (!pattern) return;

    const variant = await vscode.window.showQuickPick(["Preferred variant", "Mist", "Dusk", "Deep"], { placeHolder: "Choose variant override" });
    if (!variant) return;
    const rules = config().inspect<unknown[]>("fileRules")?.globalValue ?? [];
    if (!Array.isArray(rules)) throw new Error("Invalid user file rules");

    await update("fileRules", [
      ...rules,
      {
        kind,
        pattern: pattern.trim(),
        themeId: theme.id,
        ...(isVariant(variant) ? { variant } : {}),
      },
    ]);
    controller.schedule(true);
  });

  register("excludeFile", async () => {
    const pattern = await vscode.window.showInputBox({
      prompt: "Workspace-relative glob to exclude from automatic switching",
      validateInput: (s) =>
        s.trim() && s.length <= 512
          ? undefined
          : "Enter a pattern (1–512 characters)",
    });

    if (pattern) {
      const values = config().inspect<string[]>("excludeFiles")?.globalValue ?? [];
      if (!Array.isArray(values)) throw new Error("Invalid user file exclusions");
      await update("excludeFiles", [...new Set([...values, pattern.trim()])]);
      controller.schedule(true);
    }
  });
}
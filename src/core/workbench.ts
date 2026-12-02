import type { Palette } from "../types";
import { adjustLightness } from "./colors";

export function generateWorkbench(palette: Palette) {
    const { background, foreground, accent, syntax } = palette;
    const s = syntax;

    const surface = {
        editor: background,
        sidebar: adjustLightness(background, -0.015),
        activity: adjustLightness(background, -0.025),
        title: adjustLightness(background, -0.03),
        panel: adjustLightness(background, -0.01),
        hover: adjustLightness(background, 0.025),
        active: adjustLightness(background, 0.04),
        selection: adjustLightness(background, 0.065),
        border: adjustLightness(background, 0.05)
    };

    return {
        "foreground": foreground,
        "descriptionForeground": syntax.comment,

        "editor.background": surface.editor,
        "editor.foreground": foreground,
        "editor.lineHighlightBackground": surface.hover,
        "editor.selectionBackground": surface.selection,
        "editor.inactiveSelectionBackground": surface.active,
        "editorCursor.foreground": accent,

        "editorLineNumber.foreground": syntax.comment,
        "editorLineNumber.activeForeground": foreground,

        "sideBar.background": surface.sidebar,
        "sideBar.foreground": foreground,
        "sideBarTitle.foreground": accent,

        "activityBar.background": surface.activity,
        "activityBar.foreground": accent,
        "activityBar.inactiveForeground": syntax.comment,

        "titleBar.activeBackground": surface.title,
        "titleBar.activeForeground": foreground,
        "titleBar.inactiveBackground": surface.title,

        "statusBar.background": surface.title,
        "statusBar.foreground": foreground,

        "panel.background": surface.panel,
        "panel.border": surface.border,

        "terminal.background": surface.panel,
        "terminal.foreground": foreground,

        "editorGroupHeader.tabsBackground": surface.sidebar,
        "tab.activeBackground": surface.editor,
        "tab.inactiveBackground": surface.sidebar,
        "tab.activeForeground": foreground,
        "tab.inactiveForeground": syntax.comment,
        "tab.activeBorderTop": accent,

        "list.hoverBackground": surface.hover,
        "list.activeSelectionBackground": surface.active,
        "list.activeSelectionForeground": foreground,
        "list.inactiveSelectionBackground": surface.hover,

        "input.background": surface.sidebar,
        "input.foreground": foreground,
        "input.border": surface.border,

        "button.background": accent,
        "button.foreground": background,

        "focusBorder": accent,
        "minimap.background": surface.editor,
        "editorWidget.background": surface.panel,
        "editorWidget.border": surface.border,
        "statusBar.noFolderBackground": surface.title,
"statusBar.noFolderForeground": foreground,
"statusBar.debuggingBackground": surface.active,
"statusBar.debuggingForeground": foreground,
"statusBar.border": surface.border,
"statusBarItem.hoverBackground": surface.hover,
"statusBarItem.activeBackground": surface.active,
"statusBarItem.remoteBackground": surface.active,
"statusBarItem.remoteForeground": accent,
"terminal.ansiBlack": surface.title,
"terminal.ansiRed": "#E29595",
"terminal.ansiGreen": s.string,
"terminal.ansiYellow": s.function,
"terminal.ansiBlue": s.namespace,
"terminal.ansiMagenta": s.parameter,
"terminal.ansiCyan": s.type,
"terminal.ansiWhite": foreground,

"terminal.ansiBrightBlack": s.comment,
"terminal.ansiBrightRed": "#F0AAAA",
"terminal.ansiBrightGreen": adjustLightness(s.string, 0.04),
"terminal.ansiBrightYellow": adjustLightness(s.function, 0.04),
"terminal.ansiBrightBlue": adjustLightness(s.namespace, 0.04),
"terminal.ansiBrightMagenta": adjustLightness(s.parameter, 0.04),
"terminal.ansiBrightCyan": adjustLightness(s.type, 0.04),
"terminal.ansiBrightWhite": adjustLightness(foreground, 0.04),
"editorError.foreground": "#E29595",
"editorWarning.foreground": "#E6BF83",
"editorInfo.foreground": s.type,
"editorHint.foreground": s.comment,

"gitDecoration.addedResourceForeground": s.string,
"gitDecoration.modifiedResourceForeground": s.function,
"gitDecoration.deletedResourceForeground": "#E29595",
"gitDecoration.untrackedResourceForeground": s.string,
"gitDecoration.ignoredResourceForeground": s.comment,
"gitDecoration.conflictingResourceForeground": s.keyword,

"editorIndentGuide.background1": surface.border,
"editorIndentGuide.activeBackground1": s.comment,

"scrollbarSlider.background": `${s.comment}25`,
"scrollbarSlider.hoverBackground": `${s.comment}40`,
"scrollbarSlider.activeBackground": `${s.comment}55`,
    };
}
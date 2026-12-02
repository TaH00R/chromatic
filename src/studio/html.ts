import * as vscode from "vscode";
import { randomBytes } from "node:crypto";

export function createStudioHTML(
    webview: vscode.Webview,
    extensionUri: vscode.Uri
): string {
    const nonce =
        randomBytes(24).toString("base64");

    const script = webview.asWebviewUri(
        vscode.Uri.joinPath(
            extensionUri,
            "media",
            "studio",
            "studio.js"
        )
    );

    const stylesheet = webview.asWebviewUri(
        vscode.Uri.joinPath(
            extensionUri,
            "media",
            "studio",
            "studio.css"
        )
    );

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1.0">

    <meta http-equiv="Content-Security-Policy"
          content="default-src 'none';
                   style-src ${webview.cspSource} 'nonce-${nonce}';
                   script-src 'nonce-${nonce}';
                   img-src ${webview.cspSource};
                   font-src ${webview.cspSource};">

    <title>CHROMATIC Studio</title>

    <link rel="stylesheet" href="${stylesheet}">
    <style id="previewStyles" nonce="${nonce}"></style>
</head>

<body>
    <main class="studio">

        <header class="header">
            <div class="brand">
                <div class="brand-mark">
                    <span></span>
                    <span></span>
                    <span></span>
                    <span></span>
                </div>

                <div>
                    <h1>CHROMATIC</h1>
                    <p class="eyebrow">
                        STUDIO / THE THEME IS YOURS
                    </p>
                </div>
            </div>

            <button id="restoreTheme"
                    class="button secondary">
                Restore Theme
            </button>
        </header>

        <nav class="navigation"
             aria-label="Studio navigation">

            <button class="nav-button active"
                    data-tab="create"
                    aria-pressed="true">
                Create
            </button>

            <button class="nav-button"
                    data-tab="library"
                    aria-pressed="false">
                My Themes
                <span id="libraryCount">0</span>
            </button>

            <button class="nav-button"
                    data-tab="assignments"
                    aria-pressed="false">
                Assignments
            </button>

        </nav>

        <div id="notification"
             class="notification"
             role="status"
             aria-live="polite"
             hidden>
        </div>

        <section id="createView">

            <div class="section-heading">
                <div>
                    <p class="eyebrow">01 / DESIGN</p>
                    <h2>Create your own theme</h2>
                    <p class="muted">
                        Make your editor feel like yours.
                    </p>
                </div>
            </div>

            <div class="designer-grid">

                <section class="surface controls">

                    <h3>Theme preferences</h3>

                    <div class="field">
                        <label for="themeName">
                            Theme name
                        </label>

                        <input id="themeName"
                               type="text"
                               maxlength="100"
                               value="Lavender Night"
                               autocomplete="off">
                    </div>

                    <div class="field">
                        <label for="seedColor">
                            Seed colour
                        </label>

                        <div class="color-input">
                            <input type="color"
                                   id="seedPicker"
                                   value="#A78BFA"
                                   aria-label="Choose seed colour">

                            <input type="text"
                                   id="seedColor"
                                   value="#A78BFA"
                                   maxlength="7"
                                   autocomplete="off">
                        </div>

                        <div class="presets">
                            <button class="swatch preset-purple"
                                    data-seed="#A78BFA"
                                    aria-label="Lavender"></button>

                            <button class="swatch preset-blue"
                                    data-seed="#79C9D5"
                                    aria-label="Glacier"></button>

                            <button class="swatch preset-orange"
                                    data-seed="#EBA987"
                                    aria-label="Copper"></button>

                            <button class="swatch preset-green"
                                    data-seed="#A8C99C"
                                    aria-label="Forest"></button>

                            <button class="swatch preset-gold"
                                    data-seed="#E6C677"
                                    aria-label="Gold"></button>

                            <button class="swatch preset-pink"
                                    data-seed="#D5B3E8"
                                    aria-label="Wisteria"></button>
                        </div>

                        <button id="randomSeed"
                                class="button secondary">
                            Randomize colour
                        </button>
                    </div>

                    <div class="field">
                        <label for="harmony">
                            Colour harmony
                        </label>

                        <select id="harmony">
                            <option value="analogous">
                                Analogous
                            </option>
                            <option value="monochromatic">
                                Monochromatic
                            </option>
                            <option value="complementary">
                                Complementary
                            </option>
                            <option value="split-complementary">
                                Split Complementary
                            </option>
                            <option value="triadic">
                                Triadic
                            </option>
                            <option value="tetradic">
                                Tetradic
                            </option>
                        </select>

                        <p id="harmonyDescription"
                           class="muted small"></p>
                    </div>

                    <div class="field">
                        <div class="field-heading">
                            <label for="darkness">
                                Darkness
                            </label>
                            <output id="darknessValue">
                                70%
                            </output>
                        </div>

                        <input type="range"
                               id="darkness"
                               min="0"
                               max="100"
                               value="70">
                    </div>

                    <div class="field">
                        <div class="field-heading">
                            <label for="saturation">
                                Saturation
                            </label>
                            <output id="saturationValue">
                                60%
                            </output>
                        </div>

                        <input type="range"
                               id="saturation"
                               min="0"
                               max="100"
                               value="60">
                    </div>

                    <div class="field">
                        <label>Theme variant</label>

                        <div class="segments"
                             role="group"
                             aria-label="Theme variant">

                            <button data-variant="Mist"
                                    aria-pressed="false">
                                Mist
                            </button>

                            <button data-variant="Dusk"
                                    class="active"
                                    aria-pressed="true">
                                Dusk
                            </button>

                            <button data-variant="Deep"
                                    aria-pressed="false">
                                Deep
                            </button>
                        </div>
                    </div>

                    <div class="actions">
                        <button id="saveTheme"
                                class="button secondary"
                                disabled>
                            Save Theme
                        </button>

                        <button id="saveApply"
                                class="button primary"
                                disabled>
                            Save &amp; Apply
                        </button>
                    </div>

                    <button id="openAdvanced" class="button secondary">Advanced Editor</button>

                    <p class="muted small">
                        Save &amp; Apply pins your theme.
                        Use Assignments for automatic language switching.
                    </p>

                </section>

                <div class="preview-column">

                    <section class="editor-preview">

                        <div class="editor-header">
                            <div class="window-controls">
                                <span></span>
                                <span></span>
                                <span></span>
                            </div>

                            <select id="previewLanguage"
                                    aria-label="Preview language">
                                <option value="go">Go</option>
                                <option value="rust">Rust</option>
                                <option value="typescript">TypeScript</option>
                                <option value="python">Python</option>
                                <option value="cpp">C++</option>
                            </select>

                            <span class="live-indicator">
                                LIVE
                            </span>
                        </div>

                        <div class="editor-tabs">
                            <span id="previewFilename">
                                main.go
                            </span>
                        </div>

                        <div id="codePreview"
                             class="code-preview"
                             aria-label="Syntax highlighting preview">
                        </div>

                        <div class="editor-status">
                            <span id="previewThemeName">
                                Lavender Night
                            </span>
                            <span id="previewVariant">
                                Dusk
                            </span>
                        </div>
                    </section>

                    <section class="surface">
                        <div class="field-heading">
                            <h3>Generated palette</h3>
                            <span class="muted small">
                                Click to copy
                            </span>
                        </div>

                        <div id="paletteGrid"
                             class="palette-grid">
                        </div>
                    </section>

                    <section class="surface">
                        <div class="field-heading">
                            <h3>Contrast validation</h3>
                            <span id="contrastSummary"
                                  class="contrast-summary">
                                Checking
                            </span>
                        </div>

                        <div id="contrastList"
                             class="contrast-list">
                        </div>
                    </section>

                </div>
            </div>
        </section>

        <section id="libraryView" hidden>

            <div class="section-heading">
                <div>
                    <p class="eyebrow">
                        02 / COLLECTION
                    </p>

                    <h2>Your personal themes</h2>

                    <p class="muted">
                        Your saved creations, all in one place.
                    </p>
                </div>

                <button id="newTheme"
                        class="button primary">
                    New Theme
                </button>
            </div>

            <div class="library-toolbar">
                <input id="librarySearch"
                       type="search"
                       placeholder="Search your themes..."
                       aria-label="Search saved themes">

                <label class="favorite-filter">
                    <input type="checkbox"
                           id="favoriteFilter">
                    Favorites only
                </label>
            </div>

            <div id="themeLibrary"
                 class="theme-library">
            </div>

        </section>

        <section id="assignmentsView" hidden>

            <div class="section-heading">
                <div>
                    <p class="eyebrow">
                        03 / PERSONALIZE
                    </p>

                    <h2>Your coding environment</h2>

                    <p class="muted">
                        Choose a personal theme for each programming language.
                    </p>
                </div>
            </div>

            <div class="surface assignment-notice">
                <div class="field-heading">
                    <div>
                        <h3>Automatic switching</h3>

                        <p class="muted small">
                            Use your language assignments automatically.
                        </p>
                    </div>

                    <label class="switch">
                        <input type="checkbox"
                               id="automaticSwitch"
                               aria-label="Automatic theme switching">
                        <span class="switch-track"></span>
                    </label>
                </div>

                <p id="automaticStatus"
                   class="automatic-status">
                    Checking switching status
                </p>
            </div>

            <div id="assignmentList"
                 class="assignment-list">
            </div>

        </section>

        <footer class="footer">
            <span>CHROMATIC STUDIO</span>
            <span>Local. Personal. Yours.</span>
        </footer>

    </main>

    <script nonce="${nonce}"
            src="${script}">
    </script>
</body>
</html>`;
}
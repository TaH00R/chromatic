import * as vscode from "vscode";

import {
    randomBytes
} from "node:crypto";

export function createAdvancedHTML(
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
            "advanced.js"
        )
    );

    const stylesheet = webview.asWebviewUri(
        vscode.Uri.joinPath(
            extensionUri,
            "media",
            "studio",
            "advanced.css"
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
                   script-src 'nonce-${nonce}';
                   style-src ${webview.cspSource} 'nonce-${nonce}';">
    <link rel="stylesheet" href="${stylesheet}">
    <style id="dynamicStyles" nonce="${nonce}"></style>
    <title>CHROMATIC Advanced Editor</title>
</head>
<body>
    <main class="editor">
        <header class="header">
            <div>
                <p class="eyebrow">CHROMATIC STUDIO</p>
                <h1>Advanced Editor</h1>
                <p class="muted">Every colour is yours.</p>
            </div>
            <button id="openStudio">Open Studio</button>
        </header>

        <div id="notification"
             role="status"
             aria-live="polite"
             hidden></div>

        <section class="surface toolbar">
            <div class="name-field">
                <label for="themeName">Theme name</label>
                <input id="themeName"
                       type="text"
                       maxlength="100">
            </div>
            <span id="dirtyStatus" class="muted"></span>
            <div class="history-actions">
                <button id="undo">Undo</button>
                <button id="redo">Redo</button>
                <button id="discard">Discard changes</button>
            </div>
        </section>

        <div class="editor-grid">
            <section class="surface">
                <div class="heading">
                    <h2>Base palette</h2>
                    <span id="lockCount" class="muted"></span>
                </div>

                <p class="muted">
                    Locked colours are preserved during regeneration
                    and automatic contrast correction.
                </p>

                <div id="colorList" class="color-list"></div>

                <div class="button-row">
                    <button id="correct">Correct contrast</button>
                    <button id="resetColors">Reset unlocked</button>
                </div>
            </section>

            <div class="right-column">
                <section class="preview">
                    <div class="preview-header">
                        <span>main.go</span>
                        <span id="previewName"></span>
                    </div>

                    <pre id="codePreview"
                         aria-label="Syntax preview"></pre>

                    <div class="preview-footer">
                        <span id="previewVariant">Dusk</span>
                        <span>Generated variant</span>
                    </div>
                </section>

                <section class="surface">
                    <div class="heading">
                        <h2>Contrast validation</h2>
                        <span id="contrastStatus"></span>
                    </div>

                    <p class="muted">
                        Base palette and all variants must pass
                        before saving.
                    </p>

                    <div id="contrastList"
                         class="contrast-list"></div>
                </section>

                <section class="surface">
                    <h2>Regeneration</h2>

                    <div class="field">
                        <label for="seedText">Seed colour</label>
                        <div class="seed-row">
                            <input id="seedPicker"
                                   type="color"
                                   aria-label="Choose seed">
                            <input id="seedText"
                                   type="text"
                                   maxlength="7">
                        </div>
                    </div>

                    <div class="field">
                        <label for="harmony">Harmony</label>
                        <select id="harmony">
                            <option value="analogous">Analogous</option>
                            <option value="monochromatic">Monochromatic</option>
                            <option value="complementary">Complementary</option>
                            <option value="split-complementary">Split complementary</option>
                            <option value="triadic">Triadic</option>
                            <option value="tetradic">Tetradic</option>
                        </select>
                    </div>

                    <div class="field">
                        <div class="heading">
                            <label for="darkness">Darkness</label>
                            <output id="darknessValue"></output>
                        </div>
                        <input id="darkness"
                               type="range"
                               min="0"
                               max="100">
                    </div>

                    <div class="field">
                        <div class="heading">
                            <label for="saturation">Saturation</label>
                            <output id="saturationValue"></output>
                        </div>
                        <input id="saturation"
                               type="range"
                               min="0"
                               max="100">
                    </div>

                    <div class="button-row">
                        <button id="regenerate">Regenerate</button>
                        <button id="randomize">Randomize</button>
                    </div>
                </section>
            </div>
        </div>

        <section class="surface save-bar">
            <div class="field">
                <label>Preferred variant</label>

                <div class="segments">
                    <button data-variant="Mist"
                            aria-pressed="false">Mist</button>
                    <button data-variant="Dusk"
                            aria-pressed="true">Dusk</button>
                    <button data-variant="Deep"
                            aria-pressed="false">Deep</button>
                </div>
            </div>

            <div class="button-row">
                <button id="save" disabled>Save Theme</button>
                <button id="saveApply"
                        class="primary"
                        disabled>Save &amp; Apply</button>
            </div>
        </section>

        <footer class="muted">
            CHROMATIC / CREATE. CUSTOMIZE. ADAPT.
        </footer>
    </main>

    <script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
}
import * as vscode from "vscode";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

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

    const media = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "media", "studio", name));

    // Static markup, read only when Studio opens to keep it out of the activation bundle.
    const adaptViews = readFileSync(vscode.Uri.joinPath(extensionUri, "media", "studio", "adapt.html").fsPath, "utf8");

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
    <link rel="stylesheet" href="${media("adapt.css")}">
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

            <button class="nav-button" data-tab="overview" aria-pressed="false">Overview</button>
            <button class="nav-button" data-tab="catalog" aria-pressed="false">Explore</button>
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

            <button class="nav-button" data-tab="compare" aria-pressed="false">Compare</button>
            <button class="nav-button" data-tab="automation" aria-pressed="false">File rules &amp; exclusions</button>
            <button class="nav-button" data-tab="profiles" aria-pressed="false">Adaptive Profiles</button>
            <button class="nav-button" data-tab="motion" aria-pressed="false">Motion</button>
        </nav>

        <div id="notification"
             class="notification"
             role="status"
             aria-live="polite"
             hidden>
        </div>

        <section id="overviewView" hidden>
            <div class="section-heading"><div><p class="eyebrow">WORKSPACE / OVERVIEW</p><h2>Make your editor yours.</h2><p class="muted">Your themes, your code, your workflow.</p></div></div>
            <div class="overview-grid">
                <article class="surface overview-stat"><span class="muted">Active theme</span><h3 id="overviewActive">Loading…</h3><p id="overviewMode" class="muted">Checking automatic switching</p><div id="overviewStage" class="stage stage-mini" aria-hidden="true" hidden></div></article>
                <article class="surface overview-stat"><span class="muted">Bundled families</span><strong>42</strong><p class="muted">126 variants to explore</p></article>
                <article class="surface overview-stat"><span class="muted">Personal collection</span><strong id="overviewCount">—</strong><p class="muted">Saved custom themes</p></article>
            </div>
            <div class="quick-grid">
                <button class="surface quick-link" data-go="catalog"><strong>Explore bundled themes</strong><span class="muted">Browse palettes and compare variants</span></button>
                <button class="surface quick-link" data-go="create"><strong>Create a theme</strong><span class="muted">Generate a palette and refine every colour</span></button>
                <button class="surface quick-link" data-go="library"><strong>My collection</strong><span class="muted">Organize, import and export saved themes</span></button>
                <button class="surface quick-link" data-go="profiles"><strong>Adaptive profiles</strong><span class="muted">Choose themes by project, branch, time and activity</span></button>
                <button class="surface quick-link" data-go="motion"><strong>Motion</strong><span class="muted">Pick and preview a theme transition</span></button>
                <button class="surface quick-link" data-go="assignments"><strong>Language automation</strong><span class="muted">Configure switching for your languages</span></button>
            </div>
        </section>
        <section id="createView" hidden>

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

                    <button id="openAdvanced" class="button secondary mutation-button">Resume advanced editor</button>
                    <button id="editDraft" class="button secondary" disabled>Refine this draft in advanced editor</button>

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

        <section id="catalogView" hidden>
            <div class="section-heading">
                <div>
                    <p class="eyebrow">DISCOVER / BUNDLED</p>
                    <h2>Explore themes</h2>
                    <p class="muted">42 palette families. Three variants each. Make them yours.</p>
                </div>
            </div>
            <div class="catalog-toolbar">
                <input id="catalogSearch" type="search" maxlength="200" placeholder="Search themes or languages…" aria-label="Search bundled themes">
                <label for="catalogVariant">Variant</label>
                <select id="catalogVariant"><option>Mist</option><option selected>Dusk</option><option>Deep</option></select>
            </div>
            <p class="muted small">Apply pauses automatic switching. Re-enable it in Assignments. Customize saves an independent copy.</p>
            <div id="catalogStatus" class="muted" role="status" aria-live="polite"></div>
            <div id="catalogGrid" class="catalog-grid"></div>
            <div class="catalog-pagination">
                <button id="catalogPrevious" class="button secondary" disabled>Previous</button>
                <span id="catalogPageLabel"></span>
                <button id="catalogNext" class="button secondary" disabled>Next</button>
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
                <button id="customizeBundled" class="button secondary">Customize bundled</button>
                <button id="importTheme" class="button secondary">Import theme</button>
                <button id="assignLanguageGroup" class="button secondary">Assign group</button>
                <button id="togglePin" class="button secondary">Toggle pin</button>
                <button id="addFileRule" class="button secondary">File rule</button>
                <button id="excludeFile" class="button secondary">Exclude file</button>
            </div>
            <div class="library-toolbar">
                <input maxlength="200" id="librarySearch"
                       type="search"
                       placeholder="Search your themes..."
                       aria-label="Search saved themes">

                <label for="librarySort">Sort</label><select id="librarySort"><option value="updated:desc">Recently updated</option><option value="created:desc">Recently created</option><option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option></select>
                <label class="favorite-filter">
                    <input type="checkbox"
                           id="favoriteFilter">
                    Favorites only
                </label>
            </div>

            <p id="libraryStatus" class="muted" role="status" aria-live="polite"></p>
            <div id="themeLibrary"
                 class="theme-library">
            </div>

            <div class="catalog-pagination"><button id="libraryPrevious" class="button secondary" disabled>Previous</button><span id="libraryPageLabel">1 / 1</span><button id="libraryNext" class="button secondary" disabled>Next</button></div>
        </section>
        <section id="compareView" hidden>
            <div class="section-heading"><div><p class="eyebrow">WORKSPACE / COMPARE</p><h2>Compare themes</h2><p class="muted">Select themes from Explore or My Themes. Compare the same code, syntax colours and contrast.</p></div><button id="compareClear" class="button secondary">Clear</button></div>
            <div class="library-toolbar"><label for="compareLanguage">Code sample</label><select id="compareLanguage"><option value="typescript">TypeScript</option><option value="go">Go</option><option value="rust">Rust</option><option value="python">Python</option></select><button class="button secondary" data-go="catalog">Explore</button><button class="button secondary" data-go="library">My Themes</button></div>
            <div id="comparisonGrid" class="comparison-grid"></div>
            <section class="surface" id="comparisonDetails" hidden><h3>Palette and contrast</h3><div id="comparisonTable" class="comparison-table"></div></section>
        </section>
        <section id="automationView" hidden>
            <div class="section-heading"><div><p class="eyebrow">AUTOMATION / RULES</p><h2>Rules &amp; exclusions</h2><p class="muted">Filename rules take priority over glob rules, then extensions. Exclusions preserve the current theme.</p></div></div>
            <div class="library-toolbar"><button id="ruleAdd" class="button primary mutation-button">Add file rule</button><button id="fileExcludeAdd" class="button secondary mutation-button">Exclude file</button><button id="languageExcludeAdd" class="button secondary mutation-button">Exclude language</button><button id="openSettings" class="button secondary mutation-button">Open settings</button></div>
            <p class="muted small">This view edits user-level settings. Workspace or folder overrides, if present, may take precedence. Open Settings to manage other scopes.</p>
            <div id="automationSections" class="automation-sections"></div>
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

            <div class="library-toolbar"><input id="assignmentSearch" type="search" maxlength="200" placeholder="Search languages or themes" aria-label="Search language assignments"><button id="assignmentGroup" class="button secondary mutation-button">Assign group</button><button id="assignmentPin" class="button secondary mutation-button">Toggle pin</button><button class="button secondary" data-go="automation">Rules &amp; exclusions</button></div>
            <div id="assignmentList"
                 class="assignment-list">
            </div>

        </section>

        ${adaptViews}
        <footer class="footer">
            <span>CHROMATIC STUDIO</span>
            <span>Local. Personal. Yours.</span>
        </footer>

    </main>

    <script nonce="${nonce}"
            src="${script}">
    </script>
    <script nonce="${nonce}" src="${media("motion.js")}"></script>
    <script nonce="${nonce}" src="${media("adaptive.js")}"></script>
</body>
</html>`;
}
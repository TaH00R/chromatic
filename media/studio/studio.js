(() => {
    const vscode = acquireVsCodeApi();

    const $ = id =>
        document.getElementById(id);

    const state = {
        variant: "Dusk",
        catalogRequest: 0,
        catalogPage: 0,
        catalogPages: 1,
        catalogTimer: undefined,
        tab: "overview",
        libraryRequest: 0,
        libraryPage: 0,
        libraryPages: 1,
        libraryTotal: 0,
        libraryCount: 0,
        libraryTimer: undefined,
        libraryReady: false,
        libraryPreviews: Object.create(null),
        comparison: [null, null],
        comparisonTargets: [null, null],
        comparisonRequests: [0, 0],
        comparisonErrors: ["", ""],
        nextCompareSlot: 0,
        themes: [],
        assignments: [],
        automaticEnabled: false,
        assignmentsLoaded: false,
        preview: null,
        requestId: 0,
        timer: undefined,
        busy: false,
        notificationTimer: undefined
    };

    const descriptions = {
        analogous:
            "Neighbouring hues for a cohesive, balanced palette.",
        monochromatic:
            "A single hue with subtle variations in intensity.",
        complementary:
            "Opposing hues for stronger visual separation.",
        "split-complementary":
            "Contrasting hues with a softer balance.",
        triadic:
            "Three evenly spaced hues for colourful syntax.",
        tetradic:
            "Four coordinated hues with richer variation."
    };

    const samples = {
        go: {
            filename: "main.go",
            lines: [
                [["package", "keyword"], [" main"]],
                [],
                [["import ", "keyword"], ['"fmt"', "string"]],
                [],
                [["type ", "keyword"], ["Theme", "type"], [" struct ", "keyword"], ["{"]],
                [["    Name ", "property"], ["string", "type"]],
                [["    Seed ", "property"], ["string", "type"]],
                [["}"]],
                [],
                [["func ", "keyword"], ["NewTheme", "function"], ["(name ", "parameter"], ["string", "type"], [") "], ["Theme", "type"], [" {"]],
                [["    return ", "keyword"], ["Theme", "type"], ["{"]],
                [["        Name: ", "property"], ["name", "variable"], [","]],
                [["        Seed: ", "property"], ['"#A78BFA"', "string"], [","]],
                [["    }"]],
                [["}"]],
                [],
                [["func ", "keyword"], ["main", "function"], ["() {"]],
                [["    theme ", "variable"], [":= ", "operator"], ["NewTheme", "function"], ["("], ['"Chromatic"', "string"], [")"]],
                [["    fmt.", "namespace"], ["Println", "function"], ["(theme)"]],
                [["}"]]
            ]
        },

        rust: {
            filename: "main.rs",
            lines: [
                [["struct ", "keyword"], ["Theme", "type"], [" {"]],
                [["    name: ", "property"], ["String", "type"], [","]],
                [["    darkness: ", "property"], ["f32", "type"], [","]],
                [["}"]],
                [],
                [["impl ", "keyword"], ["Theme", "type"], [" {"]],
                [["    fn ", "keyword"], ["new", "function"], ["() -> "], ["Self", "type"], [" {"]],
                [["        Self ", "type"], ["{"]],
                [["            name: ", "property"], ['"Chromatic"', "string"], [".into(),"]],
                [["            darkness: ", "property"], ["0.7", "number"], [","]],
                [["        }"]],
                [["    }"]],
                [["}"]],
                [],
                [["fn ", "keyword"], ["main", "function"], ["() {"]],
                [["    let ", "keyword"], ["theme ", "variable"], ["= ", "operator"], ["Theme", "type"], ["::"], ["new", "function"], ["();"]],
                [["    println!", "function"], ["("], ['"{}"', "string"], [", theme.name);"]],
                [["}"]]
            ]
        },

        typescript: {
            filename: "theme.ts",
            lines: [
                [["interface ", "keyword"], ["Theme", "type"], [" {"]],
                [["    name: ", "property"], ["string", "type"], [";"]],
                [["    seed: ", "property"], ["string", "type"], [";"]],
                [["    contrast: ", "property"], ["number", "type"], [";"]],
                [["}"]],
                [],
                [["function ", "keyword"], ["createTheme", "function"], ["("]],
                [["    name: ", "parameter"], ["string", "type"]],
                [["): "], ["Theme", "type"], [" {"]],
                [["    return ", "keyword"], ["{"]],
                [["        name,"]],
                [["        seed: ", "property"], ['"#A78BFA"', "string"], [","]],
                [["        contrast: ", "property"], ["7.0", "number"]],
                [["    };"]],
                [["}"]],
                [],
                [["const ", "keyword"], ["theme ", "variable"], ["= ", "operator"], ["createTheme", "function"], ["("], ['"Chromatic"', "string"], [");"]],
                [["console.", "namespace"], ["log", "function"], ["(theme);"]]
            ]
        },

        python: {
            filename: "theme.py",
            lines: [
                [["from ", "keyword"], ["dataclasses ", "namespace"], ["import ", "keyword"], ["dataclass", "function"]],
                [],
                [["@dataclass", "constant"]],
                [["class ", "keyword"], ["Theme", "type"], [":"]],
                [["    name: ", "property"], ["str", "type"]],
                [["    seed: ", "property"], ["str", "type"]],
                [["    contrast: ", "property"], ["float", "type"]],
                [],
                [["def ", "keyword"], ["create_theme", "function"], ["(name: ", "parameter"], ["str", "type"], ["):"]],
                [["    return ", "keyword"], ["Theme", "type"], ["("]],
                [["        name=name,"]],
                [["        seed="], ['"#A78BFA"', "string"], [","]],
                [["        contrast="], ["7.0", "number"]],
                [["    )"]],
                [],
                [["theme ", "variable"], ["= ", "operator"], ["create_theme", "function"], ["("], ['"Chromatic"', "string"], [")"]],
                [["print", "function"], ["(theme)"]]
            ]
        },

        cpp: {
            filename: "main.cpp",
            lines: [
                [["#include ", "keyword"], ["<iostream>", "string"]],
                [["#include ", "keyword"], ["<string>", "string"]],
                [],
                [["struct ", "keyword"], ["Theme", "type"], [" {"]],
                [["    std::", "namespace"], ["string ", "type"], ["name", "property"], [";"]],
                [["    double ", "type"], ["contrast", "property"], [";"]],
                [["};"]],
                [],
                [["Theme ", "type"], ["createTheme", "function"], ["() {"]],
                [["    return ", "keyword"], ["{"]],
                [["        "], ['"Chromatic"', "string"], [","]],
                [["        "], ["7.0", "number"]],
                [["    };"]],
                [["}"]],
                [],
                [["int ", "type"], ["main", "function"], ["() {"]],
                [["    auto ", "keyword"], ["theme ", "variable"], ["= ", "operator"], ["createTheme", "function"], ["();"]],
                [["    std::", "namespace"], ["cout "], ["<< ", "operator"], ["theme.name;"]],
                [["    return ", "keyword"], ["0", "number"], [";"]],
                [["}"]]
            ]
        }
    };

    function element(tag, className, text) {
        const node =
            document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (text !== undefined) {
            node.textContent = text;
        }

        return node;
    }

    function send(message) {
        vscode.postMessage(message);
    }

    function isHex(value) {
        return (
            typeof value === "string" &&
            /^#[0-9a-f]{6}$/i.test(value)
        );
    }

    function getOptions() {
        return {
            name: $("themeName").value.trim(),
            seed: $("seedColor").value.trim(),
            harmony: $("harmony").value,
            darkness:
                Number($("darkness").value) / 100,
            saturation:
                Number($("saturation").value) / 100
        };
    }

    function validOptions(options) {
        return (
            options &&
            typeof options.name === "string" &&
            options.name.trim().length > 0 &&
            options.name.length <= 100 &&
            isHex(options.seed) &&
            Object.hasOwn(
                descriptions,
                options.harmony
            ) &&
            Number.isFinite(options.darkness) &&
            options.darkness >= 0 &&
            options.darkness <= 1 &&
            Number.isFinite(options.saturation) &&
            options.saturation >= 0 &&
            options.saturation <= 1
        );
    }

    function refreshButtons() {
        const enabled =
            !state.busy &&
            state.preview?.valid &&
            validOptions(getOptions());

        $("saveTheme").disabled =
            !enabled;

        $("editDraft").disabled = !enabled;

        $("saveApply").disabled =
            !enabled;

        $("restoreTheme").disabled =
            state.busy;

        $("automaticSwitch").disabled =
            state.busy ||
            !state.assignmentsLoaded;

        document.querySelectorAll(
            ".mutation-button"
        ).forEach(button => {
            button.disabled = state.busy;
        });
    }

    function setBusy(value) {
        state.busy = value;
        refreshButtons();
    }

    function notify(message, error = false) {
        const notification =
            $("notification");

        notification.textContent = message;

        notification.classList.toggle(
            "error",
            error
        );

        notification.hidden = false;

        clearTimeout(
            state.notificationTimer
        );

        state.notificationTimer =
            setTimeout(() => {
                notification.hidden = true;
            }, 6000);
    }

    function persistState() {
        vscode.setState({
            options: getOptions(),
            variant: state.variant,
            tab: state.tab,
            previewLanguage: $("previewLanguage").value,
            library: { query: $("librarySearch").value, sort: $("librarySort").value, favorites: $("favoriteFilter").checked, page: state.libraryPage },
            catalog: { query: $("catalogSearch").value, variant: $("catalogVariant").value, page: state.catalogPage },
            comparison: state.comparisonTargets,
            compareLanguage: $("compareLanguage").value
        });
    }

    function selectVariant(variant) {
        state.variant = variant;

        document.querySelectorAll(
            "[data-variant]"
        ).forEach(button => {
            const selected =
                button.dataset.variant === variant;

            button.classList.toggle(
                "active",
                selected
            );

            button.setAttribute(
                "aria-pressed",
                String(selected)
            );
        });
    }

    function selectTab(tab) {
        state.tab = tab;

        $("overviewView").hidden = tab !== "overview";
        $("compareView").hidden = tab !== "compare";
        $("automationView").hidden = tab !== "automation";
        $("profilesView").hidden = tab !== "profiles";
        $("motionView").hidden = tab !== "motion";
        $("catalogView").hidden = tab !== "catalog";
        if (tab === "catalog") requestCatalog();

        $("createView").hidden =
            tab !== "create";

        $("libraryView").hidden =
            tab !== "library";

        $("assignmentsView").hidden =
            tab !== "assignments";

        document.querySelectorAll(
            "[data-tab]"
        ).forEach(button => {
            const selected =
                button.dataset.tab === tab;

            button.classList.toggle(
                "active",
                selected
            );

            button.setAttribute(
                "aria-pressed",
                String(selected)
            );
        });

        if (
            tab === "library" ||
            tab === "assignments" || tab === "overview" || tab === "automation"
        ) {
            if (tab === "library") requestLibrary();
            else send({ type: "list" });
        }

        if (tab === "compare") renderComparison();
        persistState();
        document.dispatchEvent(new CustomEvent("chromatic:tab", { detail: tab }));
    }

    function updateControls() {
        $("darknessValue").textContent =
            `${$("darkness").value}%`;

        $("saturationValue").textContent =
            `${$("saturation").value}%`;

        $("harmonyDescription").textContent =
            descriptions[$("harmony").value] || "";

        const validSeed =
            isHex($("seedColor").value);

        $("seedColor").setAttribute(
            "aria-invalid",
            String(!validSeed)
        );

        if (validSeed) {
            $("seedPicker").value =
                $("seedColor").value;
        }
    }

    function requestPreview(immediate = false) {
        clearTimeout(state.timer);

        state.preview = null;

        const requestId =
            ++state.requestId;

        const variant =
            state.variant;

        refreshButtons();
        updateControls();
        persistState();

        const options =
            getOptions();

        if (!validOptions(options)) {
            $("contrastSummary").textContent =
                "Invalid input";

            return;
        }

        $("contrastSummary").textContent =
            "Checking";

        const request = () => {
            send({
                type: "preview",
                requestId,
                options,
                variant
            });
        };

        if (immediate) {
            request();
        } else {
            state.timer =
                setTimeout(request, 40);
        }
    }

    function renderCode() {
        const language =
            $("previewLanguage").value;

        const sample =
            samples[language] ||
            samples.go;

        $("previewFilename").textContent =
            sample.filename;

        const container =
            $("codePreview");

        const fragment =
            document.createDocumentFragment();

        sample.lines.forEach(
            (tokens, index) => {
                const line =
                    element(
                        "div",
                        "code-line"
                    );

                const number =
                    element(
                        "span",
                        "line-number",
                        String(index + 1)
                    );

                const content =
                    element(
                        "span",
                        "line-content"
                    );

                for (
                    const [text, role]
                    of tokens
                ) {
                    content.append(
                        element(
                            "span",
                            role
                                ? `token-${role}`
                                : "",
                            text
                        )
                    );
                }

                line.append(
                    number,
                    content
                );

                fragment.append(line);
            }
        );

        container.replaceChildren(
            fragment
        );
    }

    function paletteEntries(palette) {
        return [
            [
                "background",
                palette.background
            ],
            [
                "foreground",
                palette.foreground
            ],
            [
                "accent",
                palette.accent
            ],
            ...Object.entries(
                palette.syntax
            )
        ].filter(
            ([, color]) => isHex(color)
        );
    }

    function renderPalette(preview) {
        const palette =
            preview.palette;

        const rules =
            paletteEntries(palette)
                .filter(([role]) =>
                    /^[a-z]+$/.test(role)
                )
                .map(([role, color]) =>
                    `--preview-${role}:${color};`
                )
                .join("");

        $("previewStyles").textContent =
            `.editor-preview{${rules}}`;

        $("previewThemeName").textContent =
            palette.name;

        $("previewVariant").textContent =
            preview.variant;

        const fragment =
            document.createDocumentFragment();

        for (
            const [role, color]
            of paletteEntries(palette)
        ) {
            const item =
                element(
                    "button",
                    "palette-item"
                );

            const swatch =
                element(
                    "div",
                    "palette-color"
                );

            swatch.style.backgroundColor =
                color;

            const label =
                element(
                    "span",
                    "palette-label",
                    role
                );

            const hex =
                element(
                    "span",
                    "palette-hex",
                    color.toUpperCase()
                );

            item.title =
                `Copy ${role}: ${color}`;

            item.append(
                swatch,
                label,
                hex
            );

            item.addEventListener(
                "click",
                async () => {
                    try {
                        await navigator.clipboard.writeText(
                            color
                        );

                        notify(`Copied ${color}`);
                    } catch {
                        notify(
                            `Colour: ${color}. Clipboard unavailable.`,
                            true
                        );
                    }
                }
            );

            fragment.append(item);
        }

        $("paletteGrid").replaceChildren(
            fragment
        );
    }

    function renderContrast(preview) {
        const passed =
            preview.contrast.filter(
                entry => entry.passed
            ).length;

        const summary =
            $("contrastSummary");

        summary.textContent =
            `${passed}/${preview.contrast.length} passed`;

        summary.classList.toggle(
            "failed",
            !preview.valid
        );

        const fragment =
            document.createDocumentFragment();

        for (
            const entry
            of preview.contrast
        ) {
            const row =
                element(
                    "div",
                    "contrast-row"
                );

            const role =
                element(
                    "span",
                    "contrast-role",
                    entry.role
                );

            const track =
                element(
                    "div",
                    "contrast-track"
                );

            const fill =
                element(
                    "div",
                    "contrast-fill"
                );

            fill.style.width =
                `${Math.min(100, entry.ratio / 21 * 100)}%`;

            if (isHex(entry.color)) {
                fill.style.backgroundColor =
                    entry.color;
            }

            const value =
                element(
                    "span",
                    `contrast-value ${entry.passed ? "passed" : "failed"}`,
                    `${entry.ratio.toFixed(2)}:1`
                );

            value.title =
                `Required contrast: ${entry.required}:1`;

            track.append(fill);

            row.append(
                role,
                track,
                value
            );

            fragment.append(row);
        }

        $("contrastList").replaceChildren(
            fragment
        );
    }

    function mutate(message) {
        if (state.busy) {
            return;
        }

        setBusy(true);
        send(message);
    }

    function saveTheme(apply) {
        const options =
            getOptions();

        if (
            state.busy ||
            !state.preview?.valid ||
            !validOptions(options)
        ) {
            return;
        }

        mutate({
            type: "save",
            options,
            variant: state.variant,
            apply
        });
    }

    function makeButton(
        label,
        action,
        primary = false
    ) {
        const button =
            element(
                "button",
                `button mutation-button ${primary ? "primary" : "secondary"}`,
                label
            );

        button.addEventListener(
            "click",
            action
        );

        button.disabled =
            state.busy;

        return button;
    }

    function createThemeCard(theme) {
        const palette = theme.palette;
        const previewPalette = state.libraryPreviews[theme.id] ?? palette;

        const card =
            element(
                "article",
                "theme-card"
            );

        const preview =
            element(
                "div",
                "theme-card-preview"
            );

        if (isHex(previewPalette.background)) {
            preview.style.backgroundColor =
                previewPalette.background;
        }

        const colors = [
            previewPalette.syntax.keyword,
            previewPalette.syntax.function,
            previewPalette.syntax.string,
            previewPalette.syntax.type,
            previewPalette.syntax.number,
            previewPalette.syntax.variable
        ];

        for (
            let index = 0;
            index < 6;
            index++
        ) {
            const line =
                element(
                    "div",
                    "theme-card-line"
                );

            for (
                let part = 0;
                part < 3;
                part++
            ) {
                const token =
                    element(
                        "span",
                        "theme-card-token"
                    );

                const color =
                    colors[
                        (index + part) %
                        colors.length
                    ];

                if (isHex(color)) {
                    token.style.backgroundColor =
                        color;
                }

                token.style.width =
                    `${12 + ((index + part * 3) % 4) * 8}%`;

                line.append(token);
            }

            preview.append(line);
        }

        const info =
            element(
                "div",
                "theme-card-info"
            );

        const heading =
            element(
                "div",
                "theme-card-title"
            );

        const name =
            element(
                "h3",
                "",
                palette.name
            );

        const favorite =
            element(
                "button",
                `favorite-button mutation-button ${theme.favorite ? "selected" : ""}`,
                theme.favorite
                    ? "★"
                    : "☆"
            );

        favorite.setAttribute(
            "aria-label",
            theme.favorite
                ? "Remove favorite"
                : "Add favorite"
        );

        favorite.disabled =
            state.busy;

        favorite.addEventListener(
            "click",
            () => {
                mutate({
                    type: "favorite",
                    id: theme.id,
                    value: !theme.favorite
                });
            }
        );

        heading.append(
            name,
            favorite
        );

        const metadata =
            element(
                "p",
                "muted small",
                `${state.libraryPreviews[theme.id] ? theme.preferredVariant : "Base palette"} · Revision ${theme.revision}`
            );

        const assignedLanguages =
            state.assignments
                .filter(row =>
                    row.themeId === theme.id
                )
                .map(row => row.name);

        const languages =
            element(
                "p",
                "muted small",
                assignedLanguages.length
                    ? assignedLanguages.join(" · ")
                    : "Unassigned"
            );

        const actions =
            element(
                "div",
                "theme-card-actions"
            );

        const deleteButton =
            makeButton(
                "Delete",
                () => mutate({
                    type: "delete",
                    id: theme.id
                })
            );

        deleteButton.classList.add(
            "delete-button"
        );

        actions.append(
            makeButton(
                "Apply",
                () => mutate({
                    type: "apply",
                    id: theme.id
                }),
                true
            ),

            makeButton(
                "Assign",
                () => mutate({
                    type: "assign",
                    id: theme.id
                })
            ),

            makeButton("Edit", () => mutate({ type: "edit", id: theme.id })),
            makeButton("Compare", () => addComparison({ source: "saved", id: theme.id, variant: theme.preferredVariant })),

            makeButton(
                "Rename",
                () => mutate({
                    type: "rename",
                    id: theme.id,
                    name: palette.name
                })
            ),

            makeButton(
                "Duplicate",
                () => mutate({
                    type: "duplicate",
                    id: theme.id
                })
            ),

            makeButton("Export", () => mutate({ type: "exportTheme", id: theme.id })),
            deleteButton
        );

        info.append(
            heading,
            metadata,
            languages,
            actions
        );

        card.append(
            preview,
            info
        );

        return card;
    }

    function requestLibrary(reset = false) {
        clearTimeout(state.libraryTimer);
        if (reset) state.libraryPage = 0;
        const [sort, direction] = $("librarySort").value.split(":");
        state.libraryReady = false;
        $("themeLibrary").replaceChildren();
        $("libraryStatus").textContent = "Loading themes…";
        $("libraryPrevious").disabled = true;
        $("libraryNext").disabled = true;
        send({ type: "collection", requestId: ++state.libraryRequest, query: $("librarySearch").value, favorites: $("favoriteFilter").checked, sort, descending: direction === "desc", page: state.libraryPage });
        persistState();
    }

    function renderLibrary() {
        if (!state.libraryReady) return;
        $("libraryCount").textContent = String(state.libraryCount);
        $("libraryStatus").textContent = `${state.libraryTotal} matching themes · ${state.libraryCount} saved`;
        $("libraryPageLabel").textContent = `${state.libraryPage + 1} / ${state.libraryPages}`;
        $("libraryPrevious").disabled = state.libraryPage === 0;
        $("libraryNext").disabled = state.libraryPage + 1 >= state.libraryPages;
        const fragment = document.createDocumentFragment();
        if (state.themes.length === 0) {
            const empty = element("div", "empty-state");
            empty.append(element("h3", "", state.libraryCount === 0 ? "Your collection starts here" : "No matching themes"), element("p", "", state.libraryCount === 0 ? "Create or import your first personal theme." : "Try changing your search or filters."));
            fragment.append(empty);
        }
        for (const theme of state.themes) fragment.append(createThemeCard(theme));
        $("themeLibrary").replaceChildren(fragment);
    }

    function requestComparison(slot, target) {
        state.comparisonTargets[slot] = target;
        state.comparison[slot] = null;
        state.comparisonErrors[slot] = "";
        send({ type: "compare", requestId: ++state.comparisonRequests[slot], slot, target });
        renderComparison();
        persistState();
    }

    function addComparison(target) {
        const same = state.comparisonTargets.findIndex(item => item && item.id === target.id && item.source === target.source && item.variant === target.variant);
        const empty = state.comparisonTargets.findIndex(item => item === null);
        const slot = same >= 0 ? same : empty >= 0 ? empty : state.nextCompareSlot;
        state.nextCompareSlot = (slot + 1) % 2;
        requestComparison(slot, target);
        selectTab("compare");
        renderComparison();
    }

    function clearComparisonSlot(slot) {
        ++state.comparisonRequests[slot];
        state.comparisonTargets[slot] = null;
        state.comparison[slot] = null;
        state.comparisonErrors[slot] = "";
        persistState();
    }

    function renderComparison() {
        const grid = $("comparisonGrid");
        const nodes = [];
        for (let slot = 0; slot < 2; slot++) {
            const target = state.comparisonTargets[slot];
            const entry = state.comparison[slot];
            const card = element("article", "surface comparison-card");
            const header = element("div", "field-heading");
            header.append(element("h3", "", entry ? `${entry.name} · ${entry.source === "saved" ? "Saved" : "Bundled"}` : `Theme ${slot + 1}`));
            if (target) {
                const remove = element("button", "button secondary", "Remove");
                remove.addEventListener("click", () => { clearComparisonSlot(slot); renderComparison(); });
                header.append(remove);
            }
            card.append(header);
            if (!target) {
                card.append(element("p", "muted", "Choose Compare on a bundled or saved theme."));
            } else {
                const select = element("select", "");
                select.setAttribute("aria-label", `Variant for theme ${slot + 1}`);
                for (const variant of ["Mist", "Dusk", "Deep"]) {
                    const option = element("option", "", variant);
                    option.value = variant;
                    select.append(option);
                }
                select.value = target.variant;
                select.addEventListener("change", () => requestComparison(slot, { ...target, variant: select.value }));
                card.append(select);
                if (!entry) card.append(element("p", "muted", state.comparisonErrors[slot] || "Loading preview…"));
                else {
                    const code = element("div", "comparison-code");
                    const palette = entry.preview;
                    if (isHex(palette.background)) code.style.backgroundColor = palette.background;
                    if (isHex(palette.foreground)) code.style.color = palette.foreground;
                    const sample = samples[$("compareLanguage").value] || samples.typescript;
                    for (const tokens of sample.lines) {
                        const line = element("div", "comparison-line");
                        for (const [text, role] of tokens) {
                            const token = element("span", "", text);
                            const color = role && palette.syntax[role];
                            if (isHex(color)) token.style.color = color;
                            line.append(token);
                        }
                        code.append(line);
                    }
                    card.append(code, element("p", "muted small", `${entry.contrast.filter(item => item.passed).length}/${entry.contrast.length} contrast checks passed`));
                }
            }
            nodes.push(card);
        }
        grid.replaceChildren(...nodes);
        const available = state.comparison.filter(Boolean);
        $("comparisonDetails").hidden = available.length === 0;
        const table = element("table", "palette-table");
        const head = element("tr", "");
        for (const label of ["Role", "Theme 1", "Theme 2"]) { const th = element("th", "", label); th.scope = "col"; head.append(th); }
        const thead = element("thead", ""); thead.append(head); table.append(thead);
        const body = element("tbody", "");
        for (const role of ["background", "foreground", "accent", ...Object.keys(available[0]?.preview.syntax ?? {})]) {
            const row = element("tr", ""); const heading = element("th", "", role); heading.scope = "row"; row.append(heading);
            for (const entry of state.comparison) {
                const cell = element("td", "");
                if (entry) {
                    const color = entry.preview[role] ?? entry.preview.syntax[role];
                    const swatch = element("span", "comparison-swatch");
                    if (isHex(color)) swatch.style.backgroundColor = color;
                    const check = entry.contrast.find(item => item.role === role);
                    cell.append(swatch, element("span", "", color || "—"));
                    if (check) cell.append(element("span", `small ${check.passed ? "check-pass" : "check-fail"}`, ` ${check.ratio.toFixed(2)} / ${check.required} ${check.passed ? "Pass" : "Fail"}`));
                } else cell.textContent = "—";
                row.append(cell);
            }
            body.append(row);
        }
        table.append(body); $("comparisonTable").replaceChildren(table);
    }

    function renderWorkspace(message) {
        $("overviewActive").textContent = message.active;
        $("overviewMode").textContent = `${message.automatic ? "Automatic switching on" : "Automatic switching off"}${message.adaptive ? " · Adaptive" : ""}${message.pinned ? " · Pinned" : ""}${message.reason ? ` · ${message.reason}` : ""}`;
        $("overviewCount").textContent = String(message.count);
        const titles = { fileRules: "File rules", excludeFiles: "File exclusions", ignoreLanguages: "Language exclusions" };
        const sections = message.sections.map(section => {
            const card = element("section", "surface automation-section");
            card.append(element("h3", "", titles[section.key] || section.key));
            if (section.overridden) card.append(element("p", "muted small", "A workspace or folder override exists."));
            if (!section.rows.length) card.append(element("p", "muted", "No user-level entries."));
            for (const row of section.rows) {
                const item = element("div", "automation-row");
                const info = element("div", "automation-info");
                info.append(element("strong", "", row.label), element("p", "muted small", row.detail));
                const actions = element("div", "automation-actions");
                const payload = { key: section.key, index: row.index, identity: row.identity };
                if (section.key === "fileRules") {
                    const up = makeButton("Move up", () => mutate({ type: "moveAutomation", ...payload, direction: -1 }));
                    const down = makeButton("Move down", () => mutate({ type: "moveAutomation", ...payload, direction: 1 }));
                    up.setAttribute("aria-label", `Move ${row.label} up`);
                    down.setAttribute("aria-label", `Move ${row.label} down`);
                    actions.append(up, down);
                }
                const edit = makeButton("Edit", () => mutate({ type: "editAutomation", ...payload }));
                const remove = makeButton("Remove", () => mutate({ type: "removeAutomation", ...payload }));
                edit.setAttribute("aria-label", `Edit ${row.label}`);
                remove.setAttribute("aria-label", `Remove ${row.label}`);
                actions.append(edit, remove);
                item.append(info, actions);
                card.append(item);
            }
            return card;
        });
        $("automationSections").replaceChildren(...sections);
        refreshButtons();
    }

    function renderAssignments() {
        $("automaticSwitch").checked =
            state.automaticEnabled;

        const status =
            $("automaticStatus");

        status.textContent =
            state.automaticEnabled
                ? "Automatic language switching is active."
                : "Automatic switching is off. Your current theme remains pinned.";

        status.classList.toggle(
            "enabled",
            state.automaticEnabled
        );

        const fragment =
            document.createDocumentFragment();

        const query = $("assignmentSearch").value.trim().toLowerCase();
        for (const row of state.assignments) {
            if (![row.name, row.language, row.themeName].join(" ").toLowerCase().includes(query)) continue;
            const card =
                element(
                    "article",
                    "assignment-card"
                );

            const info =
                element(
                    "div",
                    "assignment-info"
                );

            const name =
                element(
                    "h3",
                    "",
                    row.name
                );

            const metadata =
                element(
                    "p",
                    "muted small",
                    row.variant
                        ? `${row.themeName} · ${row.variant}`
                        : row.themeName
                );

            let description =
                row.kind === "custom"
                    ? "Custom theme"
                    : row.kind === "missing"
                        ? "Missing custom theme — fallback"
                        : "Built-in theme";

            if (!row.enabled) {
                description +=
                    " · Language disabled";
            }

            const kind =
                element(
                    "span",
                    `assignment-kind ${row.kind}`,
                    description
                );

            const edit =
                makeButton(
                    "Edit",
                    () => mutate({
                        type: "manageAssignment",
                        language: row.language
                    })
                );

            edit.classList.add(
                "assignment-edit"
            );

            info.append(
                name,
                metadata,
                kind
            );

            card.append(
                info,
                edit
            );

            fragment.append(card);
        }

        $("assignmentList").replaceChildren(
            fragment
        );
    }

    function restoreState() {
        const saved =
            vscode.getState();

        if (!saved) {
            selectTab("overview");
            return;
        }

        const options =
            saved.options;

        if (
            options &&
            validOptions(options)
        ) {
            $("themeName").value =
                options.name;

            $("seedColor").value =
                options.seed;

            $("harmony").value =
                options.harmony;

            $("darkness").value =
                String(options.darkness * 100);

            $("saturation").value =
                String(options.saturation * 100);
        }

        if (
            ["Mist", "Dusk", "Deep"]
                .includes(saved.variant)
        ) {
            selectVariant(saved.variant);
        }

        if (
            Object.hasOwn(
                samples,
                saved.previewLanguage
            )
        ) {
            $("previewLanguage").value =
                saved.previewLanguage;
        }

        if (saved.library && typeof saved.library === "object") {
            const library = saved.library;
            if (typeof library.query === "string") $("librarySearch").value = library.query.slice(0, 200);
            if (["updated:desc", "created:desc", "name:asc", "name:desc"].includes(library.sort)) $("librarySort").value = library.sort;
            $("favoriteFilter").checked = library.favorites === true;
            if (Number.isSafeInteger(library.page) && library.page >= 0) state.libraryPage = library.page;
        }
        if (saved.catalog && typeof saved.catalog === "object") {
            if (typeof saved.catalog.query === "string") $("catalogSearch").value = saved.catalog.query.slice(0, 200);
            if (["Mist", "Dusk", "Deep"].includes(saved.catalog.variant)) $("catalogVariant").value = saved.catalog.variant;
            if (Number.isSafeInteger(saved.catalog.page) && saved.catalog.page >= 0) state.catalogPage = saved.catalog.page;
        }
        if (["typescript", "go", "rust", "python"].includes(saved.compareLanguage)) $("compareLanguage").value = saved.compareLanguage;
        if (Array.isArray(saved.comparison)) {
            for (let slot = 0; slot < 2; slot++) {
                const target = saved.comparison[slot];
                if (target && ["saved", "bundled"].includes(target.source) && typeof target.id === "string" && /^[a-z0-9-]{1,128}$/.test(target.id) && ["Mist", "Dusk", "Deep"].includes(target.variant)) requestComparison(slot, { source: target.source, id: target.id, variant: target.variant });
            }
        }
        selectTab(
            ["overview", "create", "library", "assignments", "catalog", "compare", "automation", "profiles", "motion"]
                .includes(saved.tab)
                ? saved.tab
                : "overview"
        );
    }

    for (
        const id of [
            "themeName",
            "seedColor",
            "harmony",
            "darkness",
            "saturation"
        ]
    ) {
        $(id).addEventListener(
            "input",
            () => requestPreview()
        );
    }

    $("seedPicker").addEventListener(
        "input",
        event => {
            $("seedColor").value =
                event.target.value.toUpperCase();

            requestPreview();
        }
    );

    document.querySelectorAll(
        "[data-seed]"
    ).forEach(button => {
        button.addEventListener(
            "click",
            () => {
                $("seedColor").value =
                    button.dataset.seed;

                requestPreview(true);
            }
        );
    });

    document.querySelectorAll(
        "[data-variant]"
    ).forEach(button => {
        button.addEventListener(
            "click",
            () => {
                selectVariant(
                    button.dataset.variant
                );

                requestPreview(true);
            }
        );
    });

    document.querySelectorAll(
        "[data-tab]"
    ).forEach(button => {
        button.addEventListener(
            "click",
            () => {
                selectTab(
                    button.dataset.tab
                );
            }
        );
    });

    $("randomSeed").addEventListener(
        "click",
        () => {
            const random =
                crypto.getRandomValues(
                    new Uint8Array(3)
                );

            $("seedColor").value =
                "#" +
                Array.from(random)
                    .map(value =>
                        value
                            .toString(16)
                            .padStart(2, "0")
                    )
                    .join("")
                    .toUpperCase();

            requestPreview(true);
        }
    );

    $("previewLanguage").addEventListener(
        "change",
        () => {
            renderCode();
            persistState();
        }
    );

    $("saveTheme").addEventListener(
        "click",
        () => saveTheme(false)
    );

    $("saveApply").addEventListener(
        "click",
        () => saveTheme(true)
    );

    $("restoreTheme").addEventListener(
        "click",
        () => mutate({
            type: "restore"
        })
    );

    $("customizeBundled").addEventListener("click", () => selectTab("catalog"));
    for (const type of ["importTheme", "assignLanguageGroup", "togglePin", "addFileRule", "excludeFile"]) $(type).addEventListener("click", () => mutate({ type }));

    $("openAdvanced").addEventListener("click", () => mutate({ type: "openAdvanced" }));

    $("newTheme").addEventListener(
        "click",
        () => selectTab("create")
    );

    $("librarySearch").addEventListener("input", () => {
        clearTimeout(state.libraryTimer);
        ++state.libraryRequest;
        state.libraryReady = false;
        $("themeLibrary").replaceChildren();
        $("libraryStatus").textContent = "Searching…";
        $("libraryPrevious").disabled = true; $("libraryNext").disabled = true;
        state.libraryTimer = setTimeout(() => requestLibrary(true), 120);
    });
    $("favoriteFilter").addEventListener("change", () => requestLibrary(true));
    $("librarySort").addEventListener("change", () => requestLibrary(true));
    $("libraryPrevious").addEventListener("click", () => { state.libraryPage = Math.max(0, state.libraryPage - 1); requestLibrary(); });
    $("libraryNext").addEventListener("click", () => { state.libraryPage = Math.min(state.libraryPages - 1, state.libraryPage + 1); requestLibrary(); });
    $("assignmentSearch").addEventListener("input", renderAssignments);
    $("editDraft").addEventListener("click", () => { const options = getOptions(); if (validOptions(options) && state.preview?.valid) mutate({ type: "editDraft", options, variant: state.variant }); });
    for (const [id, type] of [["ruleAdd", "addFileRule"], ["fileExcludeAdd", "excludeFile"], ["languageExcludeAdd", "excludeLanguage"], ["openSettings", "openSettings"], ["assignmentGroup", "assignLanguageGroup"], ["assignmentPin", "togglePin"]]) $(id).addEventListener("click", () => mutate({ type }));
    for (const button of document.querySelectorAll("[data-go]")) button.addEventListener("click", () => selectTab(button.dataset.go));
    $("compareLanguage").addEventListener("change", () => { renderComparison(); persistState(); });
    $("compareClear").addEventListener("click", () => { clearComparisonSlot(0); clearComparisonSlot(1); renderComparison(); });

    $("automaticSwitch").addEventListener(
        "change",
        event => {
            if (state.busy) {
                event.target.checked =
                    state.automaticEnabled;

                return;
            }

            mutate({
                type: "setAutomatic",
                enabled:
                    event.target.checked
            });
        }
    );

    function requestCatalog() {
        clearTimeout(state.catalogTimer);
        $("catalogStatus").textContent = "Loading themes…";
        $("catalogGrid").replaceChildren();
        $("catalogPrevious").disabled = true;
        $("catalogNext").disabled = true;
        send({ type: "catalog", requestId: ++state.catalogRequest, query: $("catalogSearch").value, variant: $("catalogVariant").value, page: state.catalogPage });
        persistState();
    }

    function catalogCard(entry) {
        const card = element("article", "catalog-card");
        const preview = element("div", "catalog-code");
        const palette = entry.preview;
        if (isHex(palette.background)) preview.style.backgroundColor = palette.background;
        if (isHex(palette.foreground)) preview.style.color = palette.foreground;
        const lines = [
            [["import ", "keyword"], ["{ createTheme } ", "function"], ["from ", "keyword"], ['"chromatic"', "string"], [";"]],
            [["const ", "keyword"], ["theme", "variable"], [" = ", "operator"], ["createTheme", "function"], ["({"]],
            [["  name", "property"], [": "], [JSON.stringify(entry.name), "string"], [","]],
            [["  contrast", "property"], [": "], ["4.5", "number"]],
            [["});"]]
        ];
        for (const line of lines) {
            const row = element("div", "catalog-code-line");
            for (const [value, role] of line) {
                const span = element("span", "", value);
                const color = role && palette.syntax[role];
                if (isHex(color)) span.style.color = color;
                row.append(span);
            }
            preview.append(row);
        }
        const details = element("div", "catalog-details");
        details.append(element("h3", "", `${entry.name} ${entry.variant}`), element("p", "muted small", palette.languages.join(" · ")));
        const swatches = element("div", "catalog-swatches");
        for (const color of [palette.background, palette.foreground, palette.accent, palette.syntax.keyword, palette.syntax.function, palette.syntax.string]) {
            const swatch = element("span", "catalog-swatch");
            if (isHex(color)) swatch.style.backgroundColor = color;
            swatch.title = color;
            swatches.append(swatch);
        }
        details.append(swatches);
        const actions = element("div", "catalog-actions");
        const addButton = (label, handler, mutation = false) => {
            const button = element("button", `button secondary${mutation ? " mutation-button" : ""}`, label);
            button.disabled = mutation && state.busy;
            button.addEventListener("click", handler);
            actions.append(button);
        };
        addButton("Apply", () => mutate({ type: "catalogApply", id: entry.id, variant: entry.variant }), true);
        addButton("Customize", () => mutate({ type: "catalogCustomize", id: entry.id, variant: entry.variant }), true);
        addButton("Compare", () => addComparison({ source: "bundled", id: entry.id, variant: entry.variant }));
        details.append(actions);
        card.append(preview, details);
        return card;
    }

    function renderCatalog(result) {
        state.catalogPage = result.page;
        state.catalogPages = result.pages;
        $("catalogStatus").textContent = `${result.total} matching families`;
        $("catalogGrid").replaceChildren(...result.entries.map(entry => catalogCard(entry)));
        if (!result.entries.length) $("catalogGrid").append(element("p", "muted", "No matching themes. Try another search."));
        $("catalogPageLabel").textContent = `${result.page + 1} / ${result.pages}`;
        $("catalogPrevious").disabled = result.page === 0;
        $("catalogNext").disabled = result.page + 1 >= result.pages;
    }

    $("catalogSearch").addEventListener("input", () => {
        state.catalogPage = 0;
        state.catalogRequest++;
        $("catalogGrid").replaceChildren();
        $("catalogStatus").textContent = "Searching…";
        $("catalogPrevious").disabled = true;
        $("catalogNext").disabled = true;
        clearTimeout(state.catalogTimer);
        state.catalogTimer = setTimeout(requestCatalog, 120);
    });
    $("catalogVariant").addEventListener("change", () => { state.catalogPage = 0; requestCatalog(); });
    $("catalogPrevious").addEventListener("click", () => { state.catalogPage = Math.max(0, state.catalogPage - 1); requestCatalog(); });
    $("catalogNext").addEventListener("click", () => { state.catalogPage = Math.min(state.catalogPages - 1, state.catalogPage + 1); requestCatalog(); });

    window.addEventListener(
        "message",
        event => {
            const message =
                event.data;

            switch (message.type) {
                case "collection":
                    if (message.requestId !== state.libraryRequest) break;
                    state.themes = message.result.themes;
                    state.libraryPreviews = message.previews ?? Object.create(null);
                    state.libraryCount = message.result.count;
                    state.libraryTotal = message.result.total;
                    state.libraryPage = message.result.page;
                    state.libraryPages = message.result.pages;
                    state.libraryReady = true;
                    renderLibrary(); refreshButtons(); persistState(); break;
                case "collectionError":
                    if (message.requestId === state.libraryRequest) $("libraryStatus").textContent = message.message;
                    break;
                case "workspace": renderWorkspace(message); break;
                case "comparison":
                    if (state.comparisonRequests[message.slot] === message.requestId) { state.comparison[message.slot] = message.entry; renderComparison(); }
                    break;
                case "comparisonError":
                    if (state.comparisonRequests[message.slot] === message.requestId) { state.comparisonErrors[message.slot] = message.message; renderComparison(); }
                    break;
                case "catalog":
                    if (message.requestId === state.catalogRequest) renderCatalog(message.result);
                    break;
                case "catalogError":
                    if (message.requestId === state.catalogRequest) $("catalogStatus").textContent = message.message;
                    break;
                case "preview":
                    if (
                        message.requestId !==
                        state.requestId
                    ) {
                        return;
                    }

                    state.preview =
                        message.preview;

                    renderPalette(
                        message.preview
                    );

                    renderContrast(
                        message.preview
                    );

                    refreshButtons();
                    break;

                case "assignments":
                    state.assignments =
                        message.rows;

                    state.automaticEnabled =
                        Boolean(
                            message.automaticEnabled
                        );

                    state.assignmentsLoaded =
                        true;

                    renderAssignments();
                    renderLibrary();
                    refreshButtons();
                    break;

                case "success":
                    setBusy(false);
                    notify(message.message);
                    break;

                case "error":
                    if (
                        message.requestId !== undefined &&
                        message.requestId !==
                            state.requestId
                    ) {
                        return;
                    }

                    if (
                        message.requestId === undefined
                    ) {
                        setBusy(false);

                        $("automaticSwitch").checked =
                            state.automaticEnabled;
                    } else {
                        $("contrastSummary").textContent =
                            "Preview failed";
                    }

                    notify(
                        message.message,
                        true
                    );

                    break;
            }
        }
    );

    // Shared with motion.js and adaptive.js, which load after this file.
    window.chromaticStudio = { $, element, send, mutate, makeButton, isHex, samples, notify, selectTab, currentTab: () => state.tab };

    send({ type: "ready" });
    restoreState();
    renderComparison();
    updateControls();
    renderCode();
    refreshButtons();

    requestPreview(true);
})();
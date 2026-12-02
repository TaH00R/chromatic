(() => {
    const vscode = acquireVsCodeApi();

    const $ = id =>
        document.getElementById(id);

    const state = {
        variant: "Dusk",
        tab: "create",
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
            previewLanguage:
                $("previewLanguage").value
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
            tab === "assignments"
        ) {
            send({ type: "list" });
        }

        persistState();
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
        const palette =
            theme.palette;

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

        if (isHex(palette.background)) {
            preview.style.backgroundColor =
                palette.background;
        }

        const colors = [
            palette.syntax.keyword,
            palette.syntax.function,
            palette.syntax.string,
            palette.syntax.type,
            palette.syntax.number,
            palette.syntax.variable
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
                `${theme.preferredVariant} · Revision ${theme.revision}`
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

    function renderLibrary() {
        const query =
            $("librarySearch").value
                .trim()
                .toLowerCase();

        const favoriteOnly =
            $("favoriteFilter").checked;

        const filtered =
            state.themes.filter(theme => {
                if (
                    favoriteOnly &&
                    !theme.favorite
                ) {
                    return false;
                }

                const languages =
                    state.assignments
                        .filter(row =>
                            row.themeId === theme.id
                        )
                        .map(row => row.name);

                return [
                    theme.palette.name,
                    ...languages
                ]
                    .join(" ")
                    .toLowerCase()
                    .includes(query);
            });

        $("libraryCount").textContent =
            String(state.themes.length);

        const fragment =
            document.createDocumentFragment();

        if (filtered.length === 0) {
            const empty =
                element(
                    "div",
                    "empty-state"
                );

            empty.append(
                element(
                    "h3",
                    "",
                    state.themes.length === 0
                        ? "Your collection starts here"
                        : "No matching themes"
                ),

                element(
                    "p",
                    "",
                    state.themes.length === 0
                        ? "Create and save your first personal theme."
                        : "Try changing your search or filters."
                )
            );

            fragment.append(empty);
        }

        for (const theme of filtered) {
            fragment.append(
                createThemeCard(theme)
            );
        }

        $("themeLibrary").replaceChildren(
            fragment
        );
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

        for (const row of state.assignments) {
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

        selectTab(
            ["create", "library", "assignments"]
                .includes(saved.tab)
                ? saved.tab
                : "create"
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

    $("openAdvanced").addEventListener("click", () => mutate({ type: "openAdvanced" }));

    $("newTheme").addEventListener(
        "click",
        () => selectTab("create")
    );

    $("librarySearch").addEventListener(
        "input",
        renderLibrary
    );

    $("favoriteFilter").addEventListener(
        "change",
        renderLibrary
    );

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

    window.addEventListener(
        "message",
        event => {
            const message =
                event.data;

            switch (message.type) {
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

                case "library":
                    state.themes =
                        message.themes;

                    renderLibrary();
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

    restoreState();
    updateControls();
    renderCode();
    refreshButtons();

    send({
        type: "ready"
    });

    requestPreview(true);
})();
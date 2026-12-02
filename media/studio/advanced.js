(() => {
    const vscode = acquireVsCodeApi();

    const $ = id =>
        document.getElementById(id);

    const roles = [
        "background",
        "foreground",
        "accent",
        "keyword",
        "function",
        "type",
        "string",
        "number",
        "variable",
        "parameter",
        "property",
        "constant",
        "comment",
        "operator",
        "namespace"
    ];

    const sample = [
        [["package ", "keyword"], ["main"]],
        [],
        [["import ", "keyword"], ['"fmt"', "string"]],
        [],
        [["const ", "keyword"], ["Version", "constant"], [" = ", "operator"], ["1", "number"]],
        [],
        [["type ", "keyword"], ["Theme", "type"], [" struct ", "keyword"], ["{"]],
        [["    Name ", "property"], ["string", "type"]],
        [["    Seed ", "property"], ["string", "type"]],
        [["}"]],
        [],
        [["func ", "keyword"], ["NewTheme", "function"], ["("], ["name", "parameter"], [" "], ["string", "type"], [") "], ["Theme", "type"], [" {"]],
        [["    return ", "keyword"], ["Theme", "type"], ["{"]],
        [["        Name: ", "property"], ["name", "variable"], [","]],
        [["        Seed: ", "property"], ['"#A78BFA"', "string"], [","]],
        [["    }"]],
        [["}"]],
        [],
        [["func ", "keyword"], ["main", "function"], ["() {"]],
        [["    theme ", "variable"], [":= ", "operator"], ["NewTheme", "function"], ["("], ['"Chromatic"', "string"], [")"]],
        [["    fmt.", "namespace"], ["Println", "function"], ["(theme.Name, Version)"]],
        [["}"]]
    ];

    let view = null;
    let busy = true;
    let notificationTimer;
    let regenerationDirty = false;
    let renderedOptions = null;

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

    function isHex(value) {
        return (
            typeof value === "string" &&
            /^#[0-9a-f]{6}$/i.test(value)
        );
    }

    function colorOf(palette, role) {
        return (
            role === "background" ||
            role === "foreground" ||
            role === "accent"
        )
            ? palette[role]
            : palette.syntax[role];
    }

    function notify(message, error = false) {
        const node = $("notification");

        node.textContent = message;

        node.classList.toggle(
            "error",
            error
        );

        node.hidden = false;

        clearTimeout(notificationTimer);

        notificationTimer =
            setTimeout(() => {
                node.hidden = true;
            }, 6500);
    }

    function send(message) {
        vscode.postMessage(message);
    }

    function mutate(message) {
        if (busy || !view) {
            return false;
        }

        busy = true;

        refreshButtons();

        send(message);

        return true;
    }

    function makeButton(
        label,
        action,
        className = ""
    ) {
        const button =
            element(
                "button",
                className,
                label
            );

        button.type = "button";
        button.disabled = busy;

        button.addEventListener(
            "click",
            action
        );

        return button;
    }

    function getRegenerationOptions() {
        return {
            seed:
                $("seedText").value.trim(),
            harmony:
                $("harmony").value,
            darkness:
                Number($("darkness").value) / 100,
            saturation:
                Number($("saturation").value) / 100
        };
    }

    function refreshButtons() {
        const ready = Boolean(view);
        const unavailable = busy || !ready;

        for (
            const id of [
                "themeName",
                "seedText",
                "seedPicker",
                "harmony",
                "darkness",
                "saturation",
                "correct",
                "resetColors",
                "randomize",
                "openStudio"
            ]
        ) {
            $(id).disabled =
                unavailable;
        }

        $("undo").disabled =
            unavailable ||
            !view?.canUndo;

        $("redo").disabled =
            unavailable ||
            !view?.canRedo;

        $("discard").disabled =
            unavailable ||
            !view?.dirty;

        $("save").disabled =
            unavailable ||
            !view?.valid ||
            regenerationDirty;

        $("saveApply").disabled =
            unavailable ||
            !view?.valid ||
            regenerationDirty;

        $("regenerate").disabled =
            unavailable ||
            !isHex(
                $("seedText").value.trim()
            );

        document.querySelectorAll(
            "[data-variant]"
        ).forEach(button => {
            button.disabled =
                unavailable;
        });

        document.querySelectorAll(
            ".color-row"
        ).forEach(row => {
            const role =
                row.dataset.role;

            const locked =
                view?.state.locks.includes(role);

            row.querySelectorAll(
                "input, button"
            ).forEach(control => {
                control.disabled =
                    unavailable ||
                    (
                        locked &&
                        !control.classList.contains(
                            "lock-button"
                        )
                    );
            });
        });
    }

    function renderCode() {
        const fragment =
            document.createDocumentFragment();

        sample.forEach(
            (tokens, index) => {
                const line =
                    element(
                        "span",
                        "code-line"
                    );

                line.append(
                    element(
                        "span",
                        "line-number",
                        String(index + 1)
                    )
                );

                for (
                    const [text, role]
                    of tokens
                ) {
                    line.append(
                        element(
                            "span",
                            role
                                ? `token-${role}`
                                : "",
                            text
                        )
                    );
                }

                fragment.append(line);
            }
        );

        $("codePreview").replaceChildren(
            fragment
        );
    }

    function renderPreview() {
        const palette =
            view.preview.palette;

        const declarations =
            roles
                .map(role => [
                    role,
                    colorOf(palette, role)
                ])
                .filter(
                    ([, color]) => isHex(color)
                )
                .map(
                    ([role, color]) =>
                        `--preview-${role}:${color};`
                )
                .join("");

        $("dynamicStyles").textContent =
            `.preview{${declarations}}`;

        $("previewName").textContent =
            view.state.palette.name;

        $("previewVariant").textContent =
            view.state.variant;
    }

    function renderColors() {
        const palette =
            view.state.palette;

        const locks =
            view.state.locks;

        const contrast = new Map(
            view.baseContrast.map(entry => [
                entry.role,
                entry
            ])
        );

        const fragment =
            document.createDocumentFragment();

        for (const role of roles) {
            const color =
                colorOf(palette, role);

            const locked =
                locks.includes(role);

            const row =
                element(
                    "div",
                    "color-row"
                );

            row.dataset.role = role;

            row.classList.toggle(
                "failed",
                contrast.get(role)?.passed === false
            );

            const label =
                element(
                    "label",
                    "color-name",
                    role
                );

            label.htmlFor =
                `color-${role}`;

            const picker =
                element("input");

            picker.type = "color";
            picker.value = color;

            picker.setAttribute(
                "aria-label",
                `Choose ${role} colour`
            );

            const hex =
                element("input");

            hex.type = "text";
            hex.id = `color-${role}`;
            hex.maxLength = 7;
            hex.value = color.toUpperCase();

            picker.addEventListener(
                "input",
                () => {
                    hex.value =
                        picker.value.toUpperCase();
                }
            );

            picker.addEventListener(
                "change",
                () => {
                    mutate({
                        type: "setColor",
                        role,
                        color: picker.value
                    });
                }
            );

            hex.addEventListener(
                "input",
                () => {
                    const valid =
                        isHex(hex.value.trim());

                    hex.setAttribute(
                        "aria-invalid",
                        String(!valid)
                    );

                    if (valid) {
                        picker.value =
                            hex.value.trim();
                    }
                }
            );

            function commitHex() {
                const value =
                    hex.value.trim();

                if (!isHex(value)) {
                    notify(
                        "Enter a six-digit hexadecimal colour",
                        true
                    );

                    hex.value =
                        color.toUpperCase();

                    picker.value = color;

                    hex.removeAttribute(
                        "aria-invalid"
                    );

                    return;
                }

                if (
                    value.toLowerCase() !==
                    color.toLowerCase()
                ) {
                    mutate({
                        type: "setColor",
                        role,
                        color: value
                    });
                }
            }

            hex.addEventListener(
                "change",
                commitHex
            );

            hex.addEventListener(
                "keydown",
                event => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        hex.blur();
                    }
                }
            );

            const lock =
                makeButton(
                    locked ? "Locked" : "Lock",
                    () => mutate({
                        type: "toggleLock",
                        role
                    }),
                    `lock-button ${locked ? "locked" : ""}`
                );

            lock.setAttribute(
                "aria-pressed",
                String(locked)
            );

            lock.setAttribute(
                "aria-label",
                `${locked ? "Unlock" : "Lock"} ${role}`
            );

            const reset =
                makeButton(
                    "Reset",
                    () => mutate({
                        type: "resetColor",
                        role
                    })
                );

            reset.setAttribute(
                "aria-label",
                `Reset ${role} colour`
            );

            row.append(
                label,
                picker,
                hex,
                lock,
                reset
            );

            fragment.append(row);
        }

        $("colorList").replaceChildren(
            fragment
        );

        $("lockCount").textContent =
            `${locks.length}/${roles.length} locked`;
    }

    function renderContrast() {
        const fragment =
            document.createDocumentFragment();

        const passed =
            view.baseContrast.filter(
                entry => entry.passed
            ).length;

        const summary =
            $("contrastStatus");

        summary.textContent =
            view.valid
                ? "All variants valid"
                : `${passed}/14 base checks passed`;

        summary.className =
            view.valid
                ? "passed"
                : "failed";

        for (
            const entry
            of view.baseContrast
        ) {
            const row =
                element(
                    "div",
                    "contrast-row"
                );

            const name =
                element(
                    "span",
                    "",
                    entry.role
                );

            const required =
                element(
                    "span",
                    "muted",
                    `Min ${entry.required}:1`
                );

            const actual =
                element(
                    "span",
                    entry.passed
                        ? "passed"
                        : "failed",
                    `${entry.ratio.toFixed(2)}:1`
                );

            row.append(
                name,
                required,
                actual
            );

            fragment.append(row);
        }

        $("contrastList").replaceChildren(
            fragment
        );
    }

    function updateGenerationLabels() {
        $("darknessValue").textContent =
            `${$("darkness").value}%`;

        $("saturationValue").textContent =
            `${$("saturation").value}%`;
    }

    function renderGeneration() {
        const options =
            view.state.options;

        const next = {
            seed: options.seed,
            harmony:
                options.harmony ??
                "analogous",
            darkness:
                options.darkness ??
                0.5,
            saturation:
                options.saturation ??
                0.5
        };

        if (
            renderedOptions !== null &&
            JSON.stringify(next) ===
                JSON.stringify(renderedOptions) &&
            regenerationDirty
        ) {
            return;
        }

        renderedOptions = next;

        $("seedPicker").value =
            next.seed;

        $("seedText").value =
            next.seed.toUpperCase();

        $("harmony").value =
            next.harmony;

        $("darkness").value =
            String(
                Math.round(
                    next.darkness * 100
                )
            );

        $("saturation").value =
            String(
                Math.round(
                    next.saturation * 100
                )
            );

        regenerationDirty = false;

        updateGenerationLabels();
    }

    function renderMetadata() {
        $("themeName").value =
            view.state.palette.name;

        const status =
            $("dirtyStatus");

        status.textContent =
            view.dirty || regenerationDirty
                ? "Unsaved changes"
                : view.editingId
                    ? `Saved · Revision ${view.revision}`
                    : "New theme";

        document.querySelectorAll(
            "[data-variant]"
        ).forEach(button => {
            const active =
                button.dataset.variant ===
                view.state.variant;

            button.classList.toggle(
                "active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });
    }

    function render() {
        renderGeneration();
        renderMetadata();
        renderColors();
        renderPreview();
        renderContrast();
        refreshButtons();
    }

    function markGenerationDirty() {
        regenerationDirty = true;

        updateGenerationLabels();

        $("dirtyStatus").textContent =
            "Regeneration controls changed";

        refreshButtons();
    }

    $("themeName").addEventListener(
        "change",
        () => {
            const name =
                $("themeName").value.trim();

            if (!name) {
                $("themeName").value =
                    view.state.palette.name;

                notify(
                    "Theme name cannot be empty",
                    true
                );

                return;
            }

            mutate({
                type: "rename",
                name
            });
        }
    );

    $("themeName").addEventListener(
        "keydown",
        event => {
            if (event.key === "Enter") {
                event.preventDefault();

                $("themeName").blur();
            }
        }
    );

    $("seedPicker").addEventListener(
        "input",
        () => {
            $("seedText").value =
                $("seedPicker").value.toUpperCase();

            markGenerationDirty();
        }
    );

    $("seedText").addEventListener(
        "input",
        () => {
            const valid =
                isHex(
                    $("seedText").value.trim()
                );

            $("seedText").setAttribute(
                "aria-invalid",
                String(!valid)
            );

            if (valid) {
                $("seedPicker").value =
                    $("seedText").value.trim();
            }

            markGenerationDirty();
        }
    );

    for (
        const id of [
            "harmony",
            "darkness",
            "saturation"
        ]
    ) {
        $(id).addEventListener(
            "input",
            markGenerationDirty
        );
    }

    $("regenerate").addEventListener(
        "click",
        () => {
            const options =
                getRegenerationOptions();

            if (!isHex(options.seed)) {
                return;
            }

            if (
                mutate({
                    type: "regenerate",
                    options
                })
            ) {
                regenerationDirty = false;
            }
        }
    );

    $("randomize").addEventListener(
        "click",
        () => {
            if (
                mutate({
                    type: "randomize"
                })
            ) {
                regenerationDirty = false;
            }
        }
    );

    for (
        const id of [
            "undo",
            "redo",
            "correct",
            "resetColors",
            "discard",
            "openStudio"
        ]
    ) {
        $(id).addEventListener(
            "click",
            () => {
                if (
                    id === "undo" ||
                    id === "redo" ||
                    id === "discard"
                ) {
                    if (
                        mutate({
                            type: id
                        })
                    ) {
                        regenerationDirty = false;
                    }

                    return;
                }

                mutate({
                    type: id
                });
            }
        );
    }

    document.querySelectorAll(
        "[data-variant]"
    ).forEach(button => {
        button.addEventListener(
            "click",
            () => mutate({
                type: "variant",
                variant:
                    button.dataset.variant
            })
        );
    });

    $("save").addEventListener(
        "click",
        () => mutate({
            type: "save",
            apply: false
        })
    );

    $("saveApply").addEventListener(
        "click",
        () => mutate({
            type: "save",
            apply: true
        })
    );

    window.addEventListener(
        "keydown",
        event => {
            if (
                !event.ctrlKey &&
                !event.metaKey
            ) {
                return;
            }

            if (
                event.target instanceof
                    HTMLInputElement ||
                event.target instanceof
                    HTMLSelectElement
            ) {
                return;
            }

            const key =
                event.key.toLowerCase();

            if (
                key === "z" &&
                !event.shiftKey
            ) {
                event.preventDefault();

                mutate({
                    type: "undo"
                });
            } else if (
                key === "y" ||
                (
                    key === "z" &&
                    event.shiftKey
                )
            ) {
                event.preventDefault();

                mutate({
                    type: "redo"
                });
            } else if (
                key === "s" &&
                view?.valid &&
                !regenerationDirty
            ) {
                event.preventDefault();

                mutate({
                    type: "save",
                    apply: false
                });
            }
        }
    );

    window.addEventListener(
        "message",
        event => {
            const message =
                event.data;

            switch (message.type) {
                case "state":
                    view = message.view;
                    busy = false;
                    render();
                    break;

                case "success":
                    notify(
                        message.message
                    );
                    break;

                case "error":
                    busy = false;

                    notify(
                        message.message,
                        true
                    );

                    refreshButtons();
                    break;
            }
        }
    );

    renderCode();

    refreshButtons();

    send({
        type: "ready"
    });
})();
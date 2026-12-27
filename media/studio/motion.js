(() => {
    const { $, element, send, mutate, isHex, samples, currentTab } = window.chromaticStudio;
    const EASE = "cubic-bezier(0.3, 0, 0.3, 1)";
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = { settings: null, presets: [], request: 0, palettes: null, replay: false, options: "" };
    const running = new Map();

    function motionReduced() {
        const { classList } = document.body;
        return reducedQuery.matches || state.settings?.reduceMotion === "always"
            || classList.contains("vscode-reduce-motion") || classList.contains("vscode-high-contrast");
    }

    /** Ends every effect on a stage and leaves the final palette in place. */
    function stop(stage) {
        const current = running.get(stage);
        if (!current) return;
        running.delete(stage);
        for (const animation of current.animations) animation.cancel();
        for (const node of current.nodes) node.remove();
    }

    function stopAll() { for (const stage of [...running.keys()]) stop(stage); }

    function layer(palette, lines) {
        const node = element("div", "stage-layer");
        const surface = element("div", "stage-surface");
        if (isHex(palette.background)) surface.style.backgroundColor = palette.background;
        node.append(surface);
        for (const tokens of lines) {
            const row = element("div", "stage-line");
            if (isHex(palette.foreground)) row.style.color = palette.foreground;
            for (const [text, role] of tokens) {
                const token = element("span", "", text);
                const color = role && palette.syntax[role];
                if (isHex(color)) token.style.color = color;
                row.append(token);
            }
            node.append(row);
        }
        return node;
    }

    function show(stage, palette) {
        stop(stage);
        const lines = samples.typescript.lines.slice(0, stage.classList.contains("stage-mini") ? 5 : 16);
        const node = layer(palette, lines);
        stage.replaceChildren(node);
        return node;
    }

    /** Animates from one palette to another inside a stage. Never touches the real theme. */
    function play(stage, before, after, options) {
        const old = before && layer(before, samples.typescript.lines.slice(0, stage.classList.contains("stage-mini") ? 5 : 16));
        const next = show(stage, after);
        if (motionReduced() || document.hidden || stage.closest("[hidden]")) return false;
        const { preset, duration, intensity, surface } = options;
        const animations = [];
        const nodes = [];
        const run = (node, frames, extra = {}) => animations.push(node.animate(frames, { duration, easing: EASE, fill: "both", ...extra }));
        const overlay = (className, background) => {
            const node = element("div", className);
            if (background) node.style.background = background;
            stage.append(node);
            nodes.push(node);
            return node;
        };
        const accents = [after.accent, after.syntax.function, after.syntax.string].map(color => isHex(color) ? color : "#888888");
        const peak = intensity === "subtle" ? 0.2 : 0.34;

        if (surface === "editor" && intensity === "full" && old) editorReveal(preset, old, stage, run, nodes);
        else if (surface === "editor") editorEffect(preset, next, accents, intensity, run, nodes);
        else {
            if (old) {
                stage.prepend(old);
                nodes.push(old);
            }
            const clip = (from, to) => run(next, [{ clipPath: from }, { clipPath: to }]);
            const shown = "inset(0 0 0 0)";
            switch (preset) {
                case "fade": run(next, [{ opacity: 0 }, { opacity: 1 }]); break;
                case "dissolve": {
                    run(next, [{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.6 });
                    const mosaic = overlay("stage-mosaic");
                    for (let index = 0; index < 60; index++) {
                        const tile = element("span", "");
                        tile.style.background = accents[0];
                        mosaic.append(tile);
                        const order = ((index * 37) % 60) / 60;
                        run(tile, [{ opacity: peak / 2 }, { opacity: 0 }], { duration: duration * 0.4, delay: order * duration * 0.6 });
                    }
                    break;
                }
                case "sweep": clip("inset(0 0 100% 0)", shown); break;
                case "reverse-sweep": clip("inset(100% 0 0 0)", shown); break;
                case "center-out": clip("inset(50% 0 50% 0)", shown); break;
                case "converge":
                    if (old) {
                        stage.append(old);
                        run(old, [{ clipPath: shown }, { clipPath: "inset(50% 0 50% 0)" }]);
                    }
                    break;
                case "cascade": {
                    run(next.firstChild, [{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.7 });
                    if (old) run(old, [{ opacity: 1 }, { opacity: 0 }], { duration: duration * 0.5 });
                    const rows = [...next.querySelectorAll(".stage-line")];
                    rows.forEach((row, index) => run(row, [{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.4, delay: index / rows.length * duration * 0.6 }));
                    break;
                }
                case "ripple": clip("circle(0% at 50% 50%)", "circle(75% at 50% 50%)"); break;
                case "prism":
                    clip("inset(0 0 100% 0)", shown);
                    accents.forEach((color, index) => {
                        const bar = overlay("stage-bar", `linear-gradient(transparent, ${color}, transparent)`);
                        run(bar, [{ transform: "translateY(-100%)", opacity: peak }, { transform: "translateY(400%)", opacity: peak }], { duration: duration * 0.8, delay: index * duration * 0.1 });
                    });
                    break;
                case "aurora": {
                    run(next, [{ opacity: 0 }, { opacity: 1 }]);
                    const glow = overlay("stage-glow", `linear-gradient(160deg, transparent, ${accents[0]}, ${accents[1]}, transparent)`);
                    run(glow, [{ opacity: 0, transform: "translateY(-12%)" }, { opacity: peak }, { opacity: 0, transform: "translateY(12%)" }]);
                    break;
                }
            }
        }
        const entry = { animations, nodes };
        running.set(stage, entry);
        void Promise.allSettled(animations.map(animation => animation.finished)).then(() => { if (running.get(stage) === entry) stop(stage); });
        return true;
    }

    /** Approximates the editor's full reveal: whole lines of the previous theme uncover in turn. */
    function editorReveal(preset, old, stage, run, nodes) {
        const surface = old.querySelector(".stage-surface");
        const rows = [...old.querySelectorAll(".stage-line")];
        const last = rows.length - 1;
        const middle = last / 2;
        const spread = index => Math.abs(index - middle) / middle;
        const order = {
            fade: () => 0, dissolve: index => ((Math.floor(index / 2) * 37) % 11) / 11,
            "reverse-sweep": index => 1 - index / last, "center-out": spread, ripple: spread, converge: index => 1 - spread(index),
            cascade: index => Math.floor(index / 3) * 3 / last
        }[preset] ?? (index => index / last);
        const share = { fade: 1, aurora: 0.4 }[preset] ?? 0.15;
        for (const row of rows) row.style.backgroundColor = surface.style.backgroundColor;
        surface.remove();
        stage.append(old);
        nodes.push(old);
        rows.forEach((row, index) => {
            const start = order(index) * (1 - share);
            run(row, [{ opacity: 1, offset: 0 }, { opacity: 1, offset: start }, { opacity: 0, offset: start + share }, { opacity: 0, offset: 1 }], { easing: "linear" });
        });
    }

    /** Approximates the editor renderer: line tints only, with the theme already changed. */
    function editorEffect(preset, next, accents, intensity, run, nodes) {
        const rows = [...next.querySelectorAll(".stage-line")];
        const alpha = intensity === "subtle" ? 0.12 : 0.2;
        const last = rows.length - 1;
        const middle = last / 2;
        const position = {
            sweep: index => index / last, "reverse-sweep": index => 1 - index / last,
            "center-out": index => Math.abs(index - middle) / middle, converge: index => 1 - Math.abs(index - middle) / middle,
            cascade: index => Math.floor(index / 3) * 3 / last, ripple: index => Math.abs(index - middle) / middle,
            prism: index => index / last, aurora: index => index / last
        }[preset];
        rows.forEach((row, index) => {
            const colors = preset === "prism" ? accents : [preset === "aurora" && index > middle ? accents[1] : accents[0]];
            colors.forEach((color, order) => {
                const tint = element("span", "stage-tint");
                tint.style.background = color;
                row.prepend(tint);
                nodes.push(tint);
                if (preset === "fade") run(tint, [{ opacity: alpha }, { opacity: 0 }], { easing: "linear" });
                else if (preset === "dissolve") {
                    const end = 0.25 + 0.75 * (((Math.floor(index / 2) * 37) % 11) / 11);
                    run(tint, [{ opacity: alpha * 0.8, offset: 0 }, { opacity: alpha * 0.4, offset: end * 0.99 }, { opacity: 0, offset: end }, { opacity: 0, offset: 1 }], { easing: "linear" });
                } else if (preset === "aurora") run(tint, [{ opacity: 0 }, { opacity: alpha * (1 - Math.abs(position(index) - 0.5)) }, { opacity: 0 }]);
                else {
                    const centre = 0.15 + 0.55 * position(index) + order * 0.15;
                    run(tint, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: Math.max(0, centre - 0.15) }, { opacity: alpha, offset: centre }, { opacity: 0, offset: Math.min(1, centre + 0.15) }, { opacity: 0, offset: 1 }], { easing: "linear" });
                }
            });
        });
    }

    const nominal = id => state.presets.find(preset => preset.id === id)?.duration ?? 240;
    const effective = (id, requested, intensity) => {
        const scale = intensity === "full" ? 2 : 1;
        return Math.max(120, Math.min(600, Math.round(nominal(id) * scale * requested / 240)));
    };

    function previewPreset() {
        const { preset } = state.settings;
        if (preset !== "random") return preset;
        const choices = state.presets.filter(item => item.id !== state.lastRandom);
        state.lastRandom = choices[Math.floor(Math.random() * choices.length)].id;
        return state.lastRandom;
    }

    function replay() {
        if (!state.settings || !state.palettes) {
            state.replay = true;
            return;
        }
        state.replay = false;
        const preset = previewPreset();
        const duration = effective(preset, Number($("motionDuration").value), $("motionIntensity").value);
        const played = play($("motionStage"), state.palettes[0].preview, state.palettes[1].preview, { preset, duration, intensity: $("motionIntensity").value, surface: $("motionSurface").value });
        const name = state.presets.find(item => item.id === preset).name;
        $("motionNote").textContent = played ? `${name} · ${duration} ms` : "Reduced motion is active, so the new theme appears without an effect.";
    }

    function parseTarget(id) {
        const [source, value] = $(id).value.split("/");
        return { source, id: value, variant: $(`${id}Variant`).value };
    }

    function requestPalettes() {
        send({ type: "motionPreview", requestId: ++state.request, targets: [parseTarget("motionBefore"), parseTarget("motionAfter")] });
    }

    function themeOptions(select, themes, fallback) {
        const previous = select.value;
        const groups = [["Your themes", "saved", themes.custom], ["Bundled", "bundled", themes.bundled]].filter(group => group[2].length).map(([label, source, items]) => {
            const group = element("optgroup", "");
            group.label = label;
            for (const item of items) {
                const option = element("option", "", item.name);
                option.value = `${source}/${item.id}`;
                group.append(option);
            }
            return group;
        });
        select.replaceChildren(...groups);
        select.value = previous;
        if (!select.value) select.value = fallback;
    }

    const blockedText = {
        "reduced-motion": "Reduced motion is active, so themes change without an effect.",
        "high-contrast": "Transitions are off while a high-contrast theme is active.",
        "preference-unknown": "Studio previews animate. Text editor transitions wait for your permission below."
    };

    function render(message) {
        const { settings } = message;
        state.settings = settings;
        state.presets = message.presets;
        $("motionSwitch").checked = settings.enabled;
        const status = $("motionStatus");
        status.textContent = !settings.enabled ? "Motion is off. Previews still work." : blockedText[message.blocked] ?? "Transitions are active in the text editor.";
        status.classList.toggle("enabled", settings.enabled && !message.blocked);
        $("motionUnknown").checked = settings.allowUnknownPreference;
        $("motionDuration").value = String(settings.duration);
        showDuration();
        $("motionIntensity").value = settings.intensity;
        $("motionInterval").value = String(settings.minimumInterval);
        $("motionAutomatic").checked = settings.triggers.includes("automatic");
        $("motionManual").checked = settings.triggers.includes("manual");
        $("motionReduce").checked = settings.reduceMotion === "always";
        const focused = document.activeElement?.dataset?.preset;
        const cards = [...message.presets, { id: "random", name: "Random", description: "A different transition each time." }].map((preset, index) => {
            const selected = preset.id === settings.preset;
            const card = element("button", `motion-card${selected ? " selected" : ""}`);
            card.type = "button";
            card.dataset.preset = preset.id;
            card.setAttribute("role", "radio");
            card.setAttribute("aria-checked", String(selected));
            card.tabIndex = selected ? 0 : -1;
            const swatch = element("span", `motion-swatch motion-swatch-${preset.id}`);
            swatch.setAttribute("aria-hidden", "true");
            card.append(swatch, element("strong", "", preset.name), element("span", "muted small", preset.description), element("span", "small motion-meta", `${preset.duration ? `${effective(preset.id, settings.duration, settings.intensity)} ms` : "Varies"}${selected ? " · Selected" : ""}`));
            card.addEventListener("click", () => choose(preset.id));
            card.addEventListener("keydown", event => {
                const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
                if (!step) return;
                event.preventDefault();
                const all = [...$("motionPresets").children];
                all[(index + step + all.length) % all.length].focus();
            });
            return card;
        });
        $("motionPresets").replaceChildren(...cards);
        if (focused) $("motionPresets").querySelector(`[data-preset="${focused}"]`)?.focus();
        const options = JSON.stringify(message.themes);
        if (options !== state.options) {
            state.options = options;
            themeOptions($("motionBefore"), message.themes, "bundled/glacier");
            themeOptions($("motionAfter"), message.themes, "bundled/ember");
            requestPalettes();
        } else if (state.replay) replay();
    }

    function choose(id) {
        if (!state.settings) return;
        state.settings = { ...state.settings, preset: id };
        state.replay = true;
        mutate({ type: "setMotion", key: "preset", value: id });
    }

    function showDuration() { $("motionDurationValue").textContent = `${$("motionDuration").value} ms`; }

    const set = (key, value) => mutate({ type: "setMotion", key, value });
    $("motionSwitch").addEventListener("change", event => set("enabled", event.target.checked));
    $("motionUnknown").addEventListener("change", event => set("allowUnknownPreference", event.target.checked));
    $("motionReduce").addEventListener("change", event => { stopAll(); set("reduceMotion", event.target.checked ? "always" : "auto"); });
    $("motionDuration").addEventListener("input", showDuration);
    $("motionDuration").addEventListener("change", event => { state.replay = true; set("duration", Number(event.target.value)); });
    $("motionIntensity").addEventListener("change", event => { state.replay = true; set("intensity", event.target.value); });
    $("motionInterval").addEventListener("change", event => {
        const value = Math.max(0, Math.min(10000, Math.round(Number(event.target.value) || 0)));
        event.target.value = String(value);
        set("minimumInterval", value);
    });
    for (const id of ["motionAutomatic", "motionManual"]) $(id).addEventListener("change", () => set("triggers", [["motionAutomatic", "automatic"], ["motionManual", "manual"]].filter(([box]) => $(box).checked).map(item => item[1])));
    $("motionReset").addEventListener("click", () => mutate({ type: "resetMotion" }));
    $("motionReplay").addEventListener("click", replay);
    $("motionSurface").addEventListener("change", replay);
    for (const id of ["motionBefore", "motionBeforeVariant", "motionAfter", "motionAfterVariant"]) $(id).addEventListener("change", requestPalettes);

    const report = () => {
        if (motionReduced()) stopAll();
        send({ type: "motionPreference", reduced: reducedQuery.matches });
    };
    reducedQuery.addEventListener("change", report);
    document.addEventListener("visibilitychange", () => { if (document.hidden) stopAll(); });
    document.addEventListener("chromatic:tab", event => {
        stopAll();
        if (event.detail === "motion") send({ type: "motionState" });
    });

    window.addEventListener("message", ({ data: message }) => {
        switch (message.type) {
            case "motion": render(message); break;
            case "motionPalettes":
                if (message.requestId !== state.request) break;
                if (message.error) {
                    $("motionNote").textContent = message.error;
                    break;
                }
                state.palettes = message.palettes;
                show($("motionStage"), message.palettes[1].preview);
                $("motionPreviewTitle").textContent = `${message.palettes[0].name} → ${message.palettes[1].name}`;
                if (state.replay) replay();
                break;
            case "committed":
                $("overviewStage").hidden = false;
                play($("overviewStage"), message.previous?.preview, message.next.preview, { preset: message.preset, duration: message.duration, intensity: message.intensity, surface: "studio" });
                state.shown = message.next.name;
                break;
            case "workspace":
                $("overviewStage").hidden = !message.activeTheme;
                if (message.activeTheme && message.activeTheme.name !== state.shown) show($("overviewStage"), message.activeTheme.preview);
                state.shown = message.activeTheme?.name;
                if (currentTab() === "motion") send({ type: "motionState" });
                break;
            case "error":
                // Shows the stored settings again when a change could not be saved.
                if (message.requestId === undefined && currentTab() === "motion") send({ type: "motionState" });
                break;
            case "navigate":
                window.chromaticStudio.selectTab(message.tab);
                if (message.replay) state.replay = true;
                break;
        }
    });

    report();
    if (currentTab() === "motion") send({ type: "motionState" });
})();

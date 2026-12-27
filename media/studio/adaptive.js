(() => {
    const { $, element, send, mutate, makeButton, currentTab } = window.chromaticStudio;
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekOrder = [1, 2, 3, 4, 5, 6, 0];
    const state = { data: null, editing: null, closeOnSave: false, simulation: 0, seeded: false };

    const time = minute => `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
    const minutes = value => {
        const match = /^(\d{2}):(\d{2})/.exec(value);
        return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
    };
    const list = value => [...new Set(value.split(",").map(item => item.trim()).filter(Boolean))];

    function option(value, label) {
        const node = element("option", "", label);
        node.value = value;
        return node;
    }

    function projectName(value) {
        const known = state.data.projects.find(project => project.value === value);
        if (known) return known.name;
        if (value.startsWith("label:")) return `${value.slice(6)} (label)`;
        try { return decodeURIComponent(value.split("/").filter(Boolean).pop() ?? value); } catch { return value; }
    }

    function themeName(action) {
        if (action.type === "variant") return `${action.variant} variant of the usual theme`;
        const { theme } = action;
        const found = theme.kind === "bundled" ? state.data.themes.bundled.find(item => item.id === theme.familyId) : state.data.themes.custom.find(item => item.id === theme.themeId);
        return `${found?.name ?? "Missing theme"}${action.variant ? ` ${action.variant}` : ""}`;
    }

    function describe(profile) {
        if (profile.matchAll) return "Every file";
        const { languages, projects, branches, schedules, activity, hostAppearance } = profile.conditions;
        return [
            languages && languages.join(" or "),
            projects && `in ${projects.map(projectName).join(" or ")}`,
            branches && `on ${branches.join(" or ")}`,
            schedules && schedules.map(item => `${item.days.length === 7 ? "daily" : weekOrder.filter(day => item.days.includes(day)).map(day => days[day]).join(" ")} ${time(item.startMinute)}–${time(item.endMinute)}`).join(" or "),
            activity && (activity === "inactive" ? "while inactive" : "while active"),
            hostAppearance && `${hostAppearance === "highContrast" ? "high-contrast" : hostAppearance} host theme`
        ].filter(Boolean).join(" · ");
    }

    function renderList() {
        const { rows, scope } = state.data;
        $("profileScope").textContent = scope === "workspace" ? "These profiles come from this workspace's settings and replace your user profiles." : "Profiles are saved in your user settings. Highest priority first.";
        const cards = rows.map((row, position) => {
            const card = element("article", "surface automation-row profile-card");
            const info = element("div", "automation-info");
            info.append(element("strong", "", `${position + 1}. ${row.name}`));
            const warn = text => info.append(element("p", "small profile-warning", text));
            if (row.profile) {
                info.append(element("p", "small", themeName(row.profile.action)), element("p", "muted small", describe(row.profile)));
                if (!row.profile.enabled) info.append(element("p", "muted small", "Disabled"));
                if (row.missingTheme) warn("Its theme no longer exists, so this profile is skipped.");
                if (row.shadowedBy) warn(`May never apply: “${row.shadowedBy}” has higher priority and matches the same files.`);
            } else warn(`Ignored: ${row.error}`);
            const actions = element("div", "automation-actions");
            const entry = { index: row.index, identity: row.identity };
            const add = (label, action) => {
                const button = makeButton(label, action);
                button.setAttribute("aria-label", `${label} ${row.name}`);
                actions.append(button);
                return button;
            };
            if (position > 0) add("Move up", () => mutate({ type: "moveProfile", ...entry, direction: -1 }));
            if (position < rows.length - 1) add("Move down", () => mutate({ type: "moveProfile", ...entry, direction: 1 }));
            if (row.profile) {
                add(row.profile.enabled ? "Disable" : "Enable", () => mutate({ type: "toggleProfile", ...entry }));
                add("Edit", () => openEditor(row.profile, entry));
                add("Duplicate", () => mutate({ type: "duplicateProfile", ...entry }));
            }
            add("Delete", () => mutate({ type: "deleteProfile", ...entry }));
            card.append(info, actions);
            return card;
        });
        if (!cards.length) {
            const empty = element("div", "empty-state");
            empty.append(element("h3", "", "No profiles yet"), element("p", "", "Try a Deep variant after 22:00, or a dedicated theme for one project."));
            cards.push(empty);
        }
        $("profileList").replaceChildren(...cards);
    }

    function renderTrace(container, explanation, note) {
        const nodes = [];
        if (note) nodes.push(element("p", "muted small", note));
        if (explanation) {
            const outcome = { used: "Used", "no-match": "No match", unavailable: "Unavailable", skipped: "Skipped" };
            nodes.push(element("p", "trace-target", explanation.target ?? "Keeps the current theme"), element("p", "muted small", explanation.reason));
            const items = element("ol", "trace-steps");
            for (const step of explanation.trace.steps) {
                const item = element("li", `trace-${step.outcome}`);
                item.append(element("strong", "", `${outcome[step.outcome]}: ${step.label}`), element("span", "muted small", step.detail));
                items.append(item);
            }
            nodes.push(items);
            if (explanation.trace.omitted) nodes.push(element("p", "muted small", `${explanation.trace.omitted} more rules not shown.`));
        }
        container.replaceChildren(...nodes);
    }

    function render(message) {
        state.data = message;
        $("adaptiveSwitch").checked = message.enabled;
        const status = $("adaptiveStatus");
        status.textContent = message.problem ?? (!message.enabled ? "Adaptive switching is off. Themes follow your file rules and languages."
            : !message.automatic ? "Waiting for automatic switching, which is currently off."
                : message.pinned ? "Paused while the theme is pinned." : "Adaptive switching is active.");
        status.classList.toggle("enabled", message.enabled && message.automatic && !message.pinned && !message.problem);
        $("adaptiveAutomatic").hidden = !message.enabled || message.automatic;
        if (document.activeElement !== $("idleMinutes")) $("idleMinutes").value = String(message.idleMinutes);
        renderList();
        const rows = message.context.flatMap(item => [element("dt", "", item.label), element("dd", "", item.value)]);
        $("contextList").replaceChildren(...(rows.length ? rows : [element("dd", "muted", "Open a file to see its context.")]));
        renderTrace($("explanation"), message.explanation, message.pinned ? "The theme is pinned, so these rules are not being applied."
            : !message.automatic ? "Automatic switching is off, so these rules are not being applied." : message.explanation ? undefined : "Open a file to see which theme applies.");
        $("languageOptions").replaceChildren(...message.languages.map(language => option(language, language)));
        const project = $("simProject").value;
        const saved = message.rows.flatMap(row => row.profile?.conditions.projects ?? []);
        const projects = [...new Set([...message.projects.map(item => item.value), ...saved])];
        $("simProject").replaceChildren(option("", "None or unknown"), ...projects.map(value => option(value, projectName(value))));
        $("simProject").value = project;
        if (!state.seeded && message.current) {
            state.seeded = true;
            $("simLanguage").value = message.current.language;
            $("simPath").value = message.current.path;
            $("simProject").value = message.current.project ?? "";
            $("simBranch").value = message.current.branch ?? "";
        }
        if (state.closeOnSave) closeEditor();
    }

    function addSchedule(schedule = { days: [1, 2, 3, 4, 5], startMinute: 1320, endMinute: 360 }) {
        const row = element("div", "schedule-row");
        const dayGroup = element("div", "schedule-days");
        dayGroup.setAttribute("role", "group");
        dayGroup.setAttribute("aria-label", "Days the window starts on");
        for (const day of weekOrder) {
            const label = element("label", "check");
            const box = element("input", "");
            box.type = "checkbox";
            box.value = String(day);
            box.checked = schedule.days.includes(day);
            label.append(box, document.createTextNode(days[day]));
            dayGroup.append(label);
        }
        const input = (label, value) => {
            const node = element("input", "");
            node.type = "time";
            node.value = time(value);
            node.setAttribute("aria-label", label);
            return node;
        };
        const remove = element("button", "button secondary", "Remove");
        remove.type = "button";
        remove.setAttribute("aria-label", "Remove time window");
        remove.addEventListener("click", () => { row.remove(); $("scheduleAdd").focus(); });
        row.append(dayGroup, input("Start time", schedule.startMinute), element("span", "muted", "to"), input("End time", schedule.endMinute), remove);
        $("profileSchedules").append(row);
    }

    function syncVariants(selected) {
        const variantOnly = $("profileTheme").value === "variant";
        const custom = $("profileTheme").value.startsWith("custom/");
        const value = selected ?? $("profileVariant").value;
        $("profileVariant").replaceChildren(...(variantOnly ? [] : [option("", custom ? "The theme's preferred variant" : "The usual variant")]), option("Mist", "Mist"), option("Dusk", "Dusk"), option("Deep", "Deep"));
        $("profileVariant").value = value;
        if ($("profileVariant").selectedIndex < 0) $("profileVariant").value = variantOnly ? "Deep" : "";
    }

    function openEditor(profile, entry) {
        if (!state.data) return;
        state.editing = entry ?? {};
        state.closeOnSave = false;
        const conditions = profile?.conditions ?? {};
        $("profileEditorTitle").textContent = profile ? `Edit ${profile.name}` : "New profile";
        $("profileName").value = profile?.name ?? "";
        state.enabled = profile?.enabled ?? true;
        $("profileMatchAll").checked = profile?.matchAll === true;
        $("profileConditions").disabled = $("profileMatchAll").checked;
        $("profileLanguages").value = (conditions.languages ?? []).join(", ");
        $("profileBranches").value = (conditions.branches ?? []).join(", ");
        $("profileActivity").value = conditions.activity ?? "";
        $("profileAppearance").value = conditions.hostAppearance ?? "";
        const projects = [...new Set([...state.data.projects.map(item => item.value), ...(conditions.projects ?? [])])];
        $("profileProjects").replaceChildren(...projects.map(value => {
            const label = element("label", "check");
            const box = element("input", "");
            box.type = "checkbox";
            box.value = value;
            box.checked = (conditions.projects ?? []).includes(value);
            label.append(box, document.createTextNode(projectName(value)));
            return label;
        }), ...(projects.length ? [] : [element("p", "muted small", "Open a folder to match a project.")]));
        $("profileSchedules").replaceChildren();
        for (const schedule of conditions.schedules ?? []) addSchedule(schedule);
        const { custom, bundled } = state.data.themes;
        const group = (label, prefix, items) => {
            const node = element("optgroup", "");
            node.label = label;
            node.append(...items.map(item => option(`${prefix}/${item.id}`, item.name)));
            return node;
        };
        const action = profile?.action;
        const current = !action || action.type === "variant" ? "variant" : action.theme.kind === "custom" ? `custom/${action.theme.themeId}` : `bundled/${action.theme.familyId}`;
        $("profileTheme").replaceChildren(option("variant", "The usual theme, in another variant"), ...(custom.length ? [group("Your themes", "custom", custom)] : []), group("Bundled", "bundled", bundled));
        if (![...$("profileTheme").options].some(item => item.value === current)) $("profileTheme").prepend(option(current, "Missing theme"));
        $("profileTheme").value = current;
        syncVariants(action?.variant ?? "");
        showError("");
        $("profileEditor").hidden = false;
        $("profileName").focus();
    }

    function closeEditor() {
        state.editing = null;
        state.closeOnSave = false;
        $("profileEditor").hidden = true;
        $("profileNew").focus();
    }

    function showError(message) {
        $("profileError").textContent = message;
        $("profileError").hidden = !message;
    }

    function readProfile() {
        const name = $("profileName").value.trim();
        if (!name) throw new Error("Enter a name.");
        const conditions = {};
        const matchAll = $("profileMatchAll").checked;
        if (!matchAll) {
            const languages = list($("profileLanguages").value);
            const invalid = languages.find(language => !/^[a-zA-Z0-9][a-zA-Z0-9_+.-]{0,99}$/.test(language));
            if (invalid) throw new Error(`“${invalid}” is not a language ID.`);
            const branches = list($("profileBranches").value);
            if (languages.length > 100 || branches.length > 100) throw new Error("Use at most 100 values per condition.");
            const projects = [...$("profileProjects").querySelectorAll("input:checked")].map(box => box.value);
            const schedules = [...$("profileSchedules").children].map(row => {
                const chosen = [...row.querySelectorAll("input[type=checkbox]:checked")].map(box => Number(box.value));
                const [start, end] = [...row.querySelectorAll("input[type=time]")].map(input => minutes(input.value));
                if (!chosen.length) throw new Error("Choose at least one day for each time window.");
                if (Number.isNaN(start) || Number.isNaN(end)) throw new Error("Enter a start and end time.");
                if (start === end && start !== 0) throw new Error("A time window needs different start and end times.");
                return { days: chosen, startMinute: start, endMinute: start === end ? 1440 : end };
            });
            if (languages.length) conditions.languages = languages;
            if (projects.length) conditions.projects = projects;
            if (branches.length) conditions.branches = branches;
            if (schedules.length) conditions.schedules = schedules;
            if ($("profileActivity").value) conditions.activity = $("profileActivity").value;
            if ($("profileAppearance").value) conditions.hostAppearance = $("profileAppearance").value;
            if (!Object.keys(conditions).length) throw new Error("Add at least one condition, or choose to match every file.");
        }
        const [kind, id] = $("profileTheme").value.split("/");
        const variant = $("profileVariant").value;
        const action = kind === "variant" ? { type: "variant", variant }
            : { type: "theme", theme: kind === "custom" ? { kind, themeId: id } : { kind, familyId: id }, ...(variant ? { variant } : {}) };
        return { name, enabled: state.enabled, conditions, ...(matchAll ? { matchAll } : {}), action };
    }

    $("profileNew").addEventListener("click", () => openEditor());
    $("profileCancel").addEventListener("click", closeEditor);
    $("scheduleAdd").addEventListener("click", () => addSchedule());
    $("profileTheme").addEventListener("change", () => syncVariants());
    $("profileMatchAll").addEventListener("change", event => { $("profileConditions").disabled = event.target.checked; });
    $("profileEditor").addEventListener("submit", event => {
        event.preventDefault();
        try {
            const profile = readProfile();
            showError("");
            state.closeOnSave = true;
            mutate(state.editing.identity === undefined ? { type: "createProfile", profile } : { type: "updateProfile", profile, ...state.editing });
        } catch (error) {
            showError(error.message);
        }
    });
    $("adaptiveSwitch").addEventListener("change", event => mutate({ type: "setAdaptive", enabled: event.target.checked }));
    $("adaptiveAutomatic").addEventListener("click", () => mutate({ type: "setAutomatic", enabled: true }));
    $("idleMinutes").addEventListener("change", event => {
        const value = Math.max(1, Math.min(240, Math.round(Number(event.target.value) || 15)));
        event.target.value = String(value);
        mutate({ type: "setIdleMinutes", minutes: value });
    });
    $("contextRefresh").addEventListener("click", () => send({ type: "adaptiveState" }));
    $("simulator").addEventListener("submit", event => {
        event.preventDefault();
        const minute = minutes($("simTime").value);
        const language = $("simLanguage").value.trim();
        if (!/^[a-zA-Z0-9][a-zA-Z0-9_+.-]{0,99}$/.test(language) || Number.isNaN(minute)) {
            renderTrace($("simulation"), undefined, "Enter a language ID and a time.");
            return;
        }
        const optional = (key, id) => $(id).value.trim() ? { [key]: $(id).value.trim() } : {};
        send({ type: "simulate", requestId: ++state.simulation, context: {
            language, path: $("simPath").value.trim(), weekday: Number($("simDay").value), minute,
            ...optional("project", "simProject"), ...optional("branch", "simBranch"), ...optional("activity", "simActivity"), ...optional("appearance", "simAppearance")
        } });
    });

    const refresh = () => { if (currentTab() === "profiles") send({ type: "adaptiveState" }); };
    document.addEventListener("chromatic:tab", refresh);
    window.addEventListener("message", ({ data: message }) => {
        if (message.type === "adaptive") render(message);
        else if (message.type === "workspace") refresh();
        else if (message.type === "error" && message.requestId === undefined) {
            state.closeOnSave = false;
            refresh();
        } else if (message.type === "simulation" && message.requestId === state.simulation) {
            renderTrace($("simulation"), message.explanation, message.error ?? (state.data?.enabled ? undefined : "Adaptive switching is off; this is what would happen with it on."));
        }
    });
    refresh();
})();

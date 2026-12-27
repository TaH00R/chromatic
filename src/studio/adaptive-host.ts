import { randomUUID } from "node:crypto";
import * as vscode from "vscode";
import { ProfileIndex, normalizeProject } from "../core/adaptive/profile-index";
import type { AdaptiveProfile } from "../core/adaptive/types";
import { MAX_PROFILES, findShadowed, isProfile, parseProfiles } from "../core/adaptive/validate";
import { motionDefaults, motionPresets } from "../core/motion/catalog";
import type { MotionSettings } from "../core/motion/catalog";
import { generateVariant, variants } from "../core/variants";
import type { ThemeLibrary } from "../custom/library";
import { palettes } from "../palettes";
import { updateSetting } from "../runtime/adaptive-commands";
import { isLanguageId } from "../runtime/assignments";
import { projectsFor, readAdaptiveConfiguration } from "../runtime/context/coordinator";
import type { AdaptiveCoordinator } from "../runtime/context/coordinator";
import type { ThemeController } from "../runtime/controller";
import { readMotionSettings } from "../runtime/motion/coordinator";
import type { MotionCoordinator, PlannedMotion } from "../runtime/motion/coordinator";
import type { CommittedThemeSwitch, ThemeIdentity } from "../runtime/switch-events";
import type { AdaptiveRequest, AdaptiveResponse, PreviewPalette, ProfileRow, SimulatedContext, ThemeOptions } from "./adaptive-messages";
import { getBundledPalette } from "./catalog";
import { assertAutomationEntry, moveAutomationEntry, removeAutomationEntry, replaceAutomationEntry } from "./workspace";
import type { ComparisonTarget } from "./workspace";

const bundledOptions = palettes.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));

export function previewOf(identity: ThemeIdentity | undefined): PreviewPalette | undefined {
    const definition = identity && variants.find(item => item.name === identity.variant);
    return identity?.palette && definition ? { name: identity.name, preview: generateVariant(identity.palette, definition) } : undefined;
}

export function committedMessage(event: CommittedThemeSwitch, motion: PlannedMotion): AdaptiveResponse | undefined {
    const next = previewOf(event.next);
    if (!next || motion.settings.reduceMotion === "always") return undefined;
    return { type: "committed", preset: motion.preset, duration: motion.duration, intensity: motion.settings.intensity, previous: previewOf(event.previous), next };
}

/** Handles the Adaptive Profiles and Motion views of Studio. */
export class AdaptiveStudio {
    public constructor(
        private readonly library: ThemeLibrary,
        private readonly controller: ThemeController,
        private readonly coordinator: AdaptiveCoordinator,
        private readonly motion: MotionCoordinator
    ) {}

    /** The scope whose list is in effect, so an edit always changes what the user sees applied. */
    private store() {
        const inspected = vscode.workspace.getConfiguration("chromatic").inspect<unknown>("adapt.profiles");
        const workspace = inspected?.workspaceValue !== undefined;
        const raw = (workspace ? inspected?.workspaceValue : inspected?.globalValue) ?? [];
        return {
            workspace, raw,
            values: (): unknown[] => {
                if (!Array.isArray(raw)) throw new Error("chromatic.adapt.profiles is not a list. Fix it in settings first.");
                return raw;
            },
            save: (values: unknown[]) => vscode.workspace.getConfiguration("chromatic").update(
                "adapt.profiles", values, workspace ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global
            )
        };
    }

    private async themes(): Promise<ThemeOptions> {
        const custom = (await this.library.list()).map(theme => ({ id: theme.id, name: theme.palette.name }));
        return { bundled: bundledOptions, custom: custom.sort((a, b) => a.name.localeCompare(b.name)) };
    }

    /**
     * Returns the messages to post. `done` marks a completed change and becomes the
     * confirmation shown to the user.
     */
    public async handle(message: AdaptiveRequest): Promise<{ responses: AdaptiveResponse[]; done?: string }> {
        switch (message.type) {
            case "adaptiveState": return { responses: [await this.adaptiveState()] };
            case "motionState": return { responses: [await this.motionState()] };
            case "motionPreference":
                this.motion.setSystemReduced(message.reduced);
                return { responses: [] };
            case "simulate": return { responses: [await this.simulate(message.requestId, message.context)] };
            case "motionPreview": return { responses: [await this.previewPalettes(message.requestId, message.targets)] };
            case "setMotion":
                await updateSetting(`motion.${message.key}`, message.value);
                return { responses: [await this.motionState()], done: "Motion settings updated" };
            case "resetMotion":
                for (const key of Object.keys(motionDefaults) as (keyof MotionSettings)[]) await updateSetting(`motion.${key}`, undefined);
                return { responses: [await this.motionState()], done: "Motion settings restored to defaults" };
            case "setAdaptive":
                await updateSetting("adapt.enabled", message.enabled);
                return this.changed(message.enabled ? "Adaptive switching enabled" : "Adaptive switching disabled");
            case "setIdleMinutes":
                await updateSetting("adapt.idleMinutes", message.minutes);
                return this.changed("Inactivity time updated");
            case "createProfile": {
                const store = this.store();
                const values = store.values();
                if (values.length >= MAX_PROFILES) throw new Error(`At most ${MAX_PROFILES} profiles are supported`);
                await store.save([...values, { id: newId(), ...message.profile }]);
                return this.changed(`Created ${message.profile.name}`);
            }
            case "updateProfile": {
                const store = this.store();
                assertAutomationEntry(store.values(), message.index, message.identity);
                const previous = store.values()[message.index];
                const id = isProfile(previous) ? previous.id : newId();
                await store.save(replaceAutomationEntry(store.values(), message.index, message.identity, { id, ...message.profile }));
                return this.changed(`Saved ${message.profile.name}`);
            }
            case "toggleProfile": {
                const store = this.store();
                assertAutomationEntry(store.values(), message.index, message.identity);
                const profile = store.values()[message.index];
                if (!isProfile(profile)) throw new Error("This profile is invalid. Edit or delete it first.");
                await store.save(replaceAutomationEntry(store.values(), message.index, message.identity, { ...profile, enabled: !profile.enabled }));
                return this.changed(`${profile.name} ${profile.enabled ? "disabled" : "enabled"}`);
            }
            case "duplicateProfile": {
                const store = this.store();
                assertAutomationEntry(store.values(), message.index, message.identity);
                const profile = store.values()[message.index];
                if (!isProfile(profile)) throw new Error("This profile is invalid. Edit or delete it first.");
                if (store.values().length >= MAX_PROFILES) throw new Error(`At most ${MAX_PROFILES} profiles are supported`);
                const copy: AdaptiveProfile = { ...structuredClone(profile), id: newId(), name: `${profile.name.slice(0, 95)} copy` };
                const values = [...store.values()];
                values.splice(message.index + 1, 0, copy);
                await store.save(values);
                return this.changed(`Created ${copy.name}`);
            }
            case "moveProfile": {
                const store = this.store();
                await store.save(moveAutomationEntry(store.values(), message.index, message.identity, message.direction));
                return this.changed("Profile priority updated");
            }
            case "deleteProfile": {
                assertAutomationEntry(this.store().values(), message.index, message.identity);
                const profile = this.store().values()[message.index];
                const name = isProfile(profile) ? profile.name : "this invalid profile";
                const answer = await vscode.window.showWarningMessage(`Delete ${name}?`, { modal: true }, "Delete");
                if (answer !== "Delete") return { responses: [], done: "Deletion canceled" };
                // Settings may have changed while the dialog was open; the identity is checked again.
                const store = this.store();
                await store.save(removeAutomationEntry(store.values(), message.index, message.identity));
                return this.changed(`Deleted ${name}`);
            }
        }
    }

    private async changed(done: string) {
        this.controller.schedule(true);
        return { responses: [await this.adaptiveState()], done };
    }

    private async adaptiveState(): Promise<AdaptiveResponse> {
        const config = readAdaptiveConfiguration();
        const { raw, workspace } = this.store();
        const themes = await this.themes();
        const customIds = new Set(themes.custom.map(theme => theme.id));
        const values = Array.isArray(raw) ? raw : [];
        const parsed = parseProfiles(raw);
        const valid = new Map(parsed.profiles.map(item => [item.index, item.profile]));
        const errors = new Map(parsed.diagnostics.map(item => [item.index, item.message]));
        const shadowed = findShadowed(parsed.profiles.map(item => item.profile));
        const rows: ProfileRow[] = values.map((value, index) => {
            const profile = valid.get(index);
            const identity = JSON.stringify(value) ?? "";
            if (!profile) {
                const name = value && typeof value === "object" && typeof value.name === "string" ? value.name.slice(0, 100) : `Entry ${index + 1}`;
                return { index, identity, name, error: errors.get(index) ?? "Invalid profile" };
            }
            const { action } = profile;
            return {
                index, identity, name: profile.name, profile, shadowedBy: shadowed.get(profile.id),
                missingTheme: action.type === "theme" && action.theme.kind === "custom" && !customIds.has(action.theme.themeId)
            };
        });

        const document = this.controller.contextDocument;
        const path = document ? vscode.workspace.asRelativePath(document.uri, false).replace(/\\/g, "/") : "";
        const folder = document && vscode.workspace.getWorkspaceFolder(document.uri);
        const snapshot = document && this.coordinator.snapshot(document);
        const unused = config.enabled ? "Not used by an enabled profile" : "Not tracked while adaptive switching is off";
        const context = document && snapshot ? [
            { label: "File", value: path },
            { label: "Language", value: snapshot.language },
            { label: "Project", value: folder?.name ?? "No workspace folder" },
            { label: "Git branch", value: snapshot.branch ?? { unused, loading: "Waiting for Git", unavailable: "Git is unavailable", available: "Unknown (no repository or detached HEAD)" }[this.coordinator.gitStatus] },
            { label: "Local time", value: `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][snapshot.weekday]} ${String(Math.floor(snapshot.minute / 60)).padStart(2, "0")}:${String(snapshot.minute % 60).padStart(2, "0")}` },
            { label: "Activity", value: snapshot.activity === "inactive" ? "Inactive" : snapshot.activity === "focused" ? "Active" : unused },
            { label: "Host appearance", value: snapshot.appearance ? { light: "Light", dark: "Dark", highContrast: "High contrast" }[snapshot.appearance] : this.usesAppearance(config.enabled, parsed.profiles.map(item => item.profile)) ? "Unknown until a non-CHROMATIC theme is active" : unused }
        ] : [];

        return {
            type: "adaptive", enabled: config.enabled,
            automatic: vscode.workspace.getConfiguration("chromatic").get<boolean>("enabled", false) && !this.controller.isSuspended,
            pinned: this.controller.isPinned, idleMinutes: config.idleMinutes,
            scope: workspace ? "workspace" : "user", problem: errors.get(-1), rows, themes,
            projects: (vscode.workspace.workspaceFolders ?? []).flatMap(item => projectsFor(item.uri).map(value => ({
                value, name: value.startsWith("label:") ? `${value.slice(6)} (label)` : item.name
            }))),
            languages: (await vscode.languages.getLanguages()).filter(isLanguageId).sort(),
            context,
            current: document && snapshot && { language: snapshot.language, path, project: snapshot.projects[0], branch: snapshot.branch },
            explanation: await this.controller.explain()
        };
    }

    private usesAppearance(enabled: boolean, profiles: AdaptiveProfile[]): boolean {
        return enabled && profiles.some(profile => profile.enabled && profile.conditions.hostAppearance);
    }

    private async simulate(requestId: number, context: SimulatedContext): Promise<AdaptiveResponse> {
        try {
            const index = new ProfileIndex(readAdaptiveConfiguration().parsed.profiles.map(item => item.profile));
            const explanation = await this.controller.explain({
                language: context.language,
                path: context.path,
                adaptive: {
                    index,
                    highContrast: context.appearance === "highContrast",
                    context: {
                        language: context.language, projects: context.project ? [normalizeProject(context.project)] : [],
                        branch: context.branch || undefined, weekday: context.weekday, minute: context.minute,
                        activity: context.activity, appearance: context.appearance
                    }
                }
            });
            return { type: "simulation", requestId, explanation };
        } catch (error) {
            return { type: "simulation", requestId, error: String(error) };
        }
    }

    private async motionState(): Promise<AdaptiveResponse> {
        const settings = readMotionSettings();
        return { type: "motion", settings, presets: motionPresets, blocked: this.motion.blocked, themes: await this.themes() };
    }

    private async previewPalettes(requestId: number, targets: [ComparisonTarget, ComparisonTarget]): Promise<AdaptiveResponse> {
        try {
            const load = async (target: ComparisonTarget): Promise<PreviewPalette> => {
                const palette = target.source === "bundled" ? getBundledPalette(target.id) : (await this.library.get(target.id))?.palette;
                if (!palette) throw new Error("This theme no longer exists");
                return previewOf({ key: target.id, name: `${palette.name} ${target.variant}`, palette, variant: target.variant })!;
            };
            return { type: "motionPalettes", requestId, palettes: [await load(targets[0]), await load(targets[1])] };
        } catch (error) {
            return { type: "motionPalettes", requestId, error: error instanceof Error ? error.message : String(error) };
        }
    }
}

function newId(): string { return `profile-${randomUUID().slice(0, 8)}`; }

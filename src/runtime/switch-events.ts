import type * as vscode from "vscode";
import type { SavedTheme } from "../custom/types";
import { palettes } from "../palettes";
import type { Palette, Variant } from "../types";

export type SwitchSource = "automatic" | "manual";

export interface ThemeIdentity {
    /** Changes with the palette revision, so two custom themes sharing the host differ. */
    key: string;
    name: string;
    /** Base palette, absent for themes CHROMATIC does not own. */
    palette?: Palette;
    variant?: Variant;
}

export interface PendingThemeSwitch {
    previous?: ThemeIdentity;
    next: ThemeIdentity;
    source: SwitchSource;
    /** The editor an automatic switch was resolved for. */
    editor?: vscode.TextEditor;
}

export interface CommittedThemeSwitch extends PendingThemeSwitch {
    generation: number;
}

const families = new Map(palettes.map(palette => [palette.name, palette]));

export function nativeIdentity(label: string): ThemeIdentity {
    const match = /^CHROMATIC (.+) (Mist|Dusk|Deep)$/.exec(label);
    const palette = match ? families.get(match[1]) : undefined;
    return palette ? { key: label, name: label, palette, variant: match![2] as Variant } : { key: label, name: label };
}

export function customIdentity(theme: SavedTheme, variant: Variant): ThemeIdentity {
    return { key: `${theme.id}@${theme.revision}:${variant}`, name: `${theme.palette.name} ${variant}`, palette: theme.palette, variant };
}

/** Announces theme changes after they succeed. Listeners cannot delay or fail a switch. */
export class SwitchEvents {
    private generation = 0;
    private current: ThemeIdentity | undefined;
    private readonly commits = new Set<(event: CommittedThemeSwitch) => void>();
    private readonly announcements = new Set<(event: PendingThemeSwitch) => void>();
    private readonly interrupts = new Set<() => void>();
    private pending: object | undefined;

    public onDidCommit(listener: (event: CommittedThemeSwitch) => void): { dispose(): void } {
        this.commits.add(listener);
        return { dispose: () => { this.commits.delete(listener); } };
    }

    /** Fires just before a theme is applied. The change does not wait for listeners. */
    public onWillCommit(listener: (event: PendingThemeSwitch) => void): { dispose(): void } {
        this.announcements.add(listener);
        return { dispose: () => { this.announcements.delete(listener); } };
    }

    /** Fires when effects from an earlier commit must stop: pin, suspension, recovery. */
    public onDidInterrupt(listener: () => void): { dispose(): void } {
        this.interrupts.add(listener);
        return { dispose: () => { this.interrupts.delete(listener); } };
    }

    /** Records a change that should not be announced, such as one made in the native picker. */
    public observe(identity: ThemeIdentity): void {
        this.release();
        this.current = identity;
    }

    /**
     * Announces an attempt. Follow it with commit(), or call the returned function when nothing
     * changed. That function affects only this attempt, and does nothing after a commit.
     */
    public prepare(next: ThemeIdentity, source: SwitchSource, editor?: vscode.TextEditor): () => void {
        if (this.current?.key === next.key) return () => {};
        const attempt = this.pending = {};
        for (const listener of this.announcements) {
            try { listener({ previous: this.current, next, source, editor }); } catch (error) { console.error("CHROMATIC switch listener:", error); }
        }
        return () => { if (this.pending === attempt) this.release(); };
    }

    private release(): void {
        if (!this.pending) return;
        this.pending = undefined;
        this.interrupt();
    }

    public commit(next: ThemeIdentity, source: SwitchSource, editor?: vscode.TextEditor): void {
        this.pending = undefined;
        const event: CommittedThemeSwitch = { generation: ++this.generation, previous: this.current, next, source, editor };
        this.current = next;
        for (const listener of this.commits) {
            try { listener(event); } catch (error) { console.error("CHROMATIC switch listener:", error); }
        }
    }

    public interrupt(): void {
        for (const listener of this.interrupts) {
            try { listener(); } catch (error) { console.error("CHROMATIC switch listener:", error); }
        }
    }

    public dispose(): void {
        this.interrupt();
        this.commits.clear();
        this.announcements.clear();
        this.interrupts.clear();
    }
}

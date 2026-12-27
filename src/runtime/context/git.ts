import * as vscode from "vscode";

// The subset of the built-in Git extension's public API (version 1) used here.
interface GitRepository {
    readonly rootUri: vscode.Uri;
    readonly state: { readonly HEAD?: { readonly name?: string }; readonly onDidChange: vscode.Event<void> };
}
interface GitAPI {
    readonly repositories: GitRepository[];
    getRepository(uri: vscode.Uri): GitRepository | null;
    readonly onDidOpenRepository: vscode.Event<GitRepository>;
    readonly onDidCloseRepository: vscode.Event<GitRepository>;
}
interface GitExtension {
    readonly enabled: boolean;
    readonly onDidChangeEnablement: vscode.Event<boolean>;
    getAPI(version: 1): GitAPI;
}

export type GitStatus = "available" | "unavailable" | "loading";

/** Follows branch names through the built-in Git extension. Never runs Git itself. */
export class GitContext implements vscode.Disposable {
    private api: GitAPI | undefined;
    private readonly subscriptions: vscode.Disposable[] = [];
    private apiSubscriptions: vscode.Disposable[] = [];
    private readonly repositories = new Map<GitRepository, { branch?: string; subscription: vscode.Disposable }>();
    private disposed = false;
    public status: GitStatus = "loading";

    public constructor(private readonly changed: () => void) {
        void this.connect();
    }

    private async connect(): Promise<void> {
        try {
            const extension = vscode.extensions.getExtension<GitExtension>("vscode.git");
            const git = extension && (extension.isActive ? extension.exports : await extension.activate());
            if (this.disposed) return;
            if (!git) {
                this.status = "unavailable";
                return;
            }
            this.subscriptions.push(git.onDidChangeEnablement(() => this.attach(git)));
            this.attach(git);
        } catch (error) {
            this.status = "unavailable";
            console.warn("CHROMATIC: Git context unavailable", error);
        }
    }

    private attach(git: GitExtension): void {
        this.detach();
        if (this.disposed) return;
        if (git.enabled) {
            const api = this.api = git.getAPI(1);
            this.status = "available";
            this.apiSubscriptions.push(
                api.onDidOpenRepository(repository => { this.track(repository); this.changed(); }),
                api.onDidCloseRepository(repository => { this.untrack(repository); this.changed(); })
            );
            for (const repository of api.repositories) this.track(repository);
        } else this.status = "unavailable";
        this.changed();
    }

    private track(repository: GitRepository): void {
        if (this.repositories.has(repository)) return;
        const entry = {
            branch: repository.state.HEAD?.name,
            subscription: repository.state.onDidChange(() => {
                // Fires for every status refresh; only a branch change matters.
                const branch = repository.state.HEAD?.name;
                if (branch === entry.branch) return;
                entry.branch = branch;
                this.changed();
            })
        };
        this.repositories.set(repository, entry);
    }

    private untrack(repository: GitRepository): void {
        this.repositories.get(repository)?.subscription.dispose();
        this.repositories.delete(repository);
    }

    /** Undefined for a detached HEAD, a file outside any repository, or when Git is unavailable. */
    public branch(uri: vscode.Uri): string | undefined {
        if (uri.scheme !== "file") return undefined;
        return this.api?.getRepository(uri)?.state.HEAD?.name;
    }

    private detach(): void {
        for (const repository of [...this.repositories.keys()]) this.untrack(repository);
        for (const subscription of this.apiSubscriptions) subscription.dispose();
        this.apiSubscriptions = [];
        this.api = undefined;
    }

    public dispose(): void {
        this.disposed = true;
        this.detach();
        for (const subscription of this.subscriptions) subscription.dispose();
    }
}

import { downloadAndUnzipVSCode, runTests } from "@vscode/test-electron";
import { execFileSync } from "node:child_process";
import { resolve, join } from "node:path";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { getGroup, groups } from "./groups";
import type { GroupName } from "./groups";

/** Two folders, each its own Git repository on a different branch. */
async function createWorkspace(directory: string): Promise<string> {
    for (const [name, branch] of [["alpha", "main"], ["beta", "feature/login"]]) {
        const folder = join(directory, name);
        await mkdir(join(folder, "src"), { recursive: true });
        for (const file of ["main.py", "main.rs", "main.go", "src/special.py"]) await writeFile(join(folder, file), `line\n`.repeat(200));
        const git = (...args: string[]) => execFileSync("git", [
            "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args
        ], { cwd: folder, stdio: "ignore" });
        git("init");
        git("checkout", "-b", branch);
        git("add", ".");
        git("commit", "-m", "Initial");
    }
    const file = join(directory, "test.code-workspace");
    await writeFile(file, JSON.stringify({ folders: [{ path: "alpha" }, { path: "beta" }], settings: {} }));
    return file;
}

async function runGroup(name: GroupName, vscodeExecutablePath: string): Promise<void> {
    const root = process.cwd();

    const temporaryDirectory = await mkdtemp(
        join(tmpdir(), "chromatic-test-")
    );

    try {
        const workspace = getGroup(name).workspace ? [await createWorkspace(temporaryDirectory)] : [];

        await runTests({
            vscodeExecutablePath,

            extensionDevelopmentPath: root,

            extensionTestsPath: resolve(
                root,
                "dist/test/suite.js"
            ),

            extensionTestsEnv: { CHROMATIC_GROUP: name, CHROMATIC_MOCHA: process.env.CHROMATIC_MOCHA },

            launchArgs: [
                ...workspace,
                "--disable-extensions",
                "--disable-workspace-trust",
                "--skip-welcome",
                "--skip-release-notes",

                "--user-data-dir",
                join(temporaryDirectory, "user"),

                "--extensions-dir",
                join(temporaryDirectory, "extensions")
            ]
        });
    } finally {
        await rm(temporaryDirectory, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 200
        }).catch(console.error);
    }
}

/**
 * CHROMATIC_VSCODE_VERSION selects a VS Code release (default: latest stable).
 * CHROMATIC_MOCHA is the path of an alternative Mocha entry point. Mocha 12 needs a newer Node
 * than VS Code 1.85 contains, so that version is tested with a separately installed Mocha 11.
 * CHROMATIC_GROUPS limits the run to a comma-separated list of groups.
 */
async function main(): Promise<void> {
    const executable = await downloadAndUnzipVSCode(process.env.CHROMATIC_VSCODE_VERSION || "stable");
    const all = Object.keys(groups) as GroupName[];
    const selected = process.env.CHROMATIC_GROUPS?.split(",") ?? all;
    const unknown = selected.filter(name => !all.includes(name as GroupName));
    if (unknown.length) throw new Error(`Unknown test groups: ${unknown.join(", ")}`);

    const chosen = all.filter(name => selected.includes(name));
    const parallel = chosen.filter(name => !getGroup(name).exclusive);
    const results = await Promise.allSettled(parallel.map(name => runGroup(name, executable)));
    const failures = results.flatMap((result, index) => result.status === "rejected" ? [`${parallel[index]}: ${String(result.reason)}`] : []);
    // Latency is only meaningful without other windows competing for the machine.
    for (const name of chosen.filter(name => getGroup(name).exclusive)) {
        await runGroup(name, executable).catch(error => failures.push(`${name}: ${String(error)}`));
    }
    if (failures.length) throw new Error(failures.join("; "));
    console.log(`Integration groups passed: ${chosen.join(", ")}`);
}

main().catch(error => {
    console.error("CHROMATIC integration tests failed:", error);
    process.exitCode = 1;
});

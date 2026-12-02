import { runTests } from "@vscode/test-electron";
import { resolve, join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";

async function main(): Promise<void> {
    const root = process.cwd();

    const temporaryDirectory = await mkdtemp(
        join(tmpdir(), "chromatic-test-")
    );

    try {
        await runTests({
            extensionDevelopmentPath: root,

            extensionTestsPath: resolve(
                root,
                "dist/test/suite.js"
            ),

            launchArgs: [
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

main().catch(error => {
    console.error("CHROMATIC integration tests failed:", error);
    process.exitCode = 1;
});
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function main() {
    const root = join(process.cwd(), "node_modules", "culori");
    let license: string | undefined;
    for (const filename of ["LICENSE", "LICENSE.md", "LICENSE.txt", "license"]) {
        try { license = await readFile(join(root, filename), "utf8"); break; }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    }
    if (!license) throw new Error("Culori license not found; do not package without its notice");
    const metadata = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as { version: string };
    await writeFile("THIRD_PARTY_NOTICES.txt", `Culori ${metadata.version}\nhttps://github.com/Evercoder/culori\n\n${license}\n`, "utf8");
}

main().catch(error => { console.error(error); process.exitCode = 1; });

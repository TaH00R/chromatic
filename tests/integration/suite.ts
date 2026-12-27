import { readdirSync } from "node:fs";
import { join } from "node:path";
import { getGroup, groups } from "./groups";

export async function run(): Promise<void> {
    // Not a literal, so the build's "mocha" alias does not apply here.
    const specifier: string = process.env.CHROMATIC_MOCHA || "mocha";
    const { default: Mocha } = await import(specifier) as { default: typeof import("mocha") };

    const mocha = new Mocha({
        ui: "bdd",
        color: true,
        timeout: 15000,
        reporter: "spec",
        forbidOnly: true,
        forbidPending: true
    });

    // A compiled suite that no group runs would silently never execute.
    const registered = new Set(Object.values(groups).flatMap(group => group.suites.map(suite => suite.file)));
    const orphans = readdirSync(__dirname).filter(file => file.endsWith(".test.js") && !registered.has(file));
    if (orphans.length) throw new Error(`Suites not registered in groups.ts: ${orphans.join(", ")}`);

    const { suites } = getGroup(process.env.CHROMATIC_GROUP ?? "");
    for (const suite of suites) mocha.addFile(join(__dirname, suite.file));

    await mocha.loadFilesAsync();

    for (const { title, minimum } of suites) {
        const suite = mocha.suite.suites.find(s => s.title === title);
        const count = suite?.total() ?? 0;

        if (count < minimum) {
            throw new Error(`${title}: discovered ${count}, expected at least ${minimum}`);
        }

        console.log(`${title}: ${count} tests discovered`);
    }

    const discovered = mocha.suite.total();

    await new Promise<void>((resolve, reject) => {
        const runner = mocha.run(failures => {
            const passed = runner.stats?.passes ?? 0;
            if (failures > 0 || passed !== discovered) {
                reject(new Error(`Integration tests: ${passed}/${discovered} passed, ${failures} failures`));
            } else {
                resolve();
            }
        });
    });
}

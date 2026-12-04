import Mocha from "mocha";

export async function run(): Promise<void> {
    const mocha = new Mocha({
        ui: "bdd",
        color: true,
        timeout: 15000,
        reporter: "spec",
        forbidOnly: true,
        forbidPending: true
    });

    mocha.addFile(require.resolve("./switching.test.js"));
    mocha.addFile(require.resolve("./performance.test.js"));
    mocha.addFile(require.resolve("./custom-switching.test.js"));
    mocha.addFile(require.resolve("./release.test.js"));

    await mocha.loadFilesAsync();

    const expected = [
        ["CHROMATIC runtime", 30],
        ["CHROMATIC runtime performance", 1],
        ["CHROMATIC custom switching", 5],
        ["CHROMATIC v1.1.0 runtime", 26]
    ] as const;

    for (const [title, minimum] of expected) {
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

import Mocha from "mocha";

export async function run(): Promise<void> {
    const mocha = new Mocha({
        ui: "bdd",
        color: true,
        timeout: 15000,
        reporter: "spec"
    });

    mocha.addFile(
        require.resolve("./switching.test.js")
    );

    mocha.addFile(
        require.resolve("./performance.test.js")
    );

    mocha.addFile(
        require.resolve("./custom-switching.test.js")
    );

    mocha.addFile(
        require.resolve("./release.test.js")
    );

    await new Promise<void>((resolve, reject) => {
        mocha.run(failures => {
            if (failures > 0) {
                reject(
                    new Error(
                        `${failures} integration tests failed`
                    )
                );
            } else {
                resolve();
            }
        });
    });
}
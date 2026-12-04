import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { RuntimeOwnership } from "../src/runtime/ownership";

function waitForPort(
    child: ChildProcess,
    timeout = 10000
): Promise<number> {
    return new Promise((resolve, reject) => {
        let stderr = "";

        const timer = setTimeout(() => {
            cleanup();

            reject(
                new Error(
                    `Child ownership initialization timed out: ${stderr}`
                )
            );
        }, timeout);

        function onStderr(data: Buffer) {
            stderr = (stderr + data.toString()).slice(-4096);
        }

        function cleanup() {
            clearTimeout(timer);

            child.removeListener("message", onMessage);
            child.removeListener("error", onError);
            child.removeListener("exit", onExit);
            child.stderr?.removeListener("data", onStderr);
        }

        function onMessage(message: unknown) {
            if (
                !message ||
                typeof message !== "object" ||
                !("port" in message)
            ) {
                return;
            }

            const port = message.port;

            cleanup();

            if (
                typeof port !== "number" ||
                !Number.isInteger(port) ||
                port <= 0 ||
                port > 65535
            ) {
                reject(
                    new Error(
                        `Invalid ownership port: ${String(port)}`
                    )
                );

                return;
            }

            resolve(port);
        }

        function onError(error: Error) {
            cleanup();
            reject(error);
        }

        function onExit(
            code: number | null,
            signal: NodeJS.Signals | null
        ) {
            cleanup();

            reject(
                new Error(
                    `Ownership child exited before initialization: ` +
                    `code=${code}, signal=${signal}, stderr=${stderr}`
                )
            );
        }

        child.on("message", onMessage);
        child.once("error", onError);
        child.once("exit", onExit);
        child.stderr?.on("data", onStderr);
    });
}

test(
    "exclusive runtime owner prevents a second writer",
    async () => {
        const first = await RuntimeOwnership.acquire(0);

        try {
            await assert.rejects(
                RuntimeOwnership.acquire(first.port),
                { code: "EADDRINUSE" }
            );
        } finally {
            await first.release();
        }
    }
);

test(
    "ownership can transfer after release",
    async () => {
        const first = await RuntimeOwnership.acquire(0);
        const port = first.port;

        await first.release();

        const second = await RuntimeOwnership.acquire(port);

        try {
            assert.equal(second.port, port);
        } finally {
            await second.release();
        }
    }
);

test(
    "OS ownership is released after a separate process terminates",
    { timeout: 15000 },
    async () => {
        const script = `
            const { createServer } = require("node:net");

            const server = createServer(
                socket => socket.destroy()
            );

            server.listen(
                {
                    host: "127.0.0.1",
                    port: 0,
                    exclusive: true
                },
                () => {
                    process.send({
                        port: server.address().port
                    });
                }
            );
        `;

        const env = { ...process.env };

        delete env.NODE_OPTIONS;
        delete env.NODE_TEST_CONTEXT;

        const child = spawn(
            process.execPath,
            ["-e", script],
            {
                env,
                stdio: [
                    "ignore",
                    "ignore",
                    "pipe",
                    "ipc"
                ],
                windowsHide: true
            }
        );

        const exit = once(child, "exit");

        void exit.catch(() => undefined);

        try {
            const port = await waitForPort(child);

            assert.ok(
                Number.isInteger(port) &&
                port > 0 &&
                port <= 65535
            );

            await assert.rejects(
                RuntimeOwnership.acquire(port),
                { code: "EADDRINUSE" }
            );

            child.kill();

            await exit;

            const next =
                await RuntimeOwnership.acquire(port);

            try {
                assert.equal(next.port, port);
            } finally {
                await next.release();
            }
        } finally {
            if (
                child.exitCode === null &&
                child.signalCode === null &&
                child.pid !== undefined
            ) {
                child.kill();
                await exit.catch(() => undefined);
            }
        }
    }
);
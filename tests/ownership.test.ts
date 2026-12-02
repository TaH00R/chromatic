import { test } from "node:test";
import assert from "node:assert/strict";
import { RuntimeOwnership } from "../src/runtime/ownership";

test("exclusive runtime owner prevents a second writer", async () => {
    const first = await RuntimeOwnership.acquire(0);
    try {
        await assert.rejects(RuntimeOwnership.acquire(first.port), { code: "EADDRINUSE" });
    } finally { await first.release(); }
});

test("ownership can transfer after release", async () => {
    const first = await RuntimeOwnership.acquire(0);
    const port = first.port;
    await first.release();
    const second = await RuntimeOwnership.acquire(port);
    try { assert.equal(second.port, port); } finally { await second.release(); }
});

test("OS ownership is released after a separate process terminates", async () => {
    const { spawn } = await import("node:child_process");
    const { once } = await import("node:events");
    const child = spawn(process.execPath, ["-e", "const s=require('node:net').createServer(c=>c.destroy());s.listen(0,'127.0.0.1',()=>console.log(s.address().port));"], { stdio: ["ignore", "pipe", "pipe"] });
    const exit = once(child, "exit");
    try {
        const [data] = await once(child.stdout!, "data");
        const port = Number(String(data).trim());
        assert.ok(Number.isInteger(port) && port > 0);
        await assert.rejects(RuntimeOwnership.acquire(port), { code: "EADDRINUSE" });
        child.kill();
        await exit;
        const next = await RuntimeOwnership.acquire(port);
        await next.release();
    } finally {
        if (child.exitCode === null && child.signalCode === null) child.kill();
    }
});

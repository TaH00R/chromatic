import { createServer } from "node:net";
import type { Server } from "node:net";

export const OWNERSHIP_PORT = 47483;

export class RuntimeOwnership {
    private constructor(private readonly server: Server) {}

    public static acquire(port = OWNERSHIP_PORT): Promise<RuntimeOwnership> {
        return new Promise((resolve, reject) => {
            const server = createServer(socket => socket.destroy());
            server.once("error", reject);
            server.listen({ host: "127.0.0.1", port, exclusive: true }, () => {
                server.removeListener("error", reject);
                server.on("error", error => console.error("CHROMATIC ownership:", error));
                server.unref();
                resolve(new RuntimeOwnership(server));
            });
        });
    }

    public get port(): number {
        const address = this.server.address();
        if (!address || typeof address === "string") throw new Error("Ownership is not active");
        return address.port;
    }

    public release(): Promise<void> {
        if (!this.server.listening) return Promise.resolve();
        return new Promise((resolve, reject) => {
            this.server.close(error => error ? reject(error) : resolve());
        });
    }
}

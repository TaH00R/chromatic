// Mocha 12 is an ES module, which the oldest supported VS Code cannot require(). The build
// aliases "mocha" to this file, and suite.ts loads the real package with import().
export const { describe, it, before, after, beforeEach, afterEach } = globalThis as unknown as typeof import("mocha");

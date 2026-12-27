interface Group {
    /** Compiled suite files with the title and minimum number of tests each must contain. */
    suites: { file: string; title: string; minimum: number }[];
    /** Opens a multi-root workspace of two Git repositories. */
    workspace?: boolean;
    /** Runs with no other group active. */
    exclusive?: boolean;
}

export const groups = {
    core: {
        suites: [
            { file: "switching.test.js", title: "CHROMATIC runtime", minimum: 30 },
            { file: "custom-switching.test.js", title: "CHROMATIC custom switching", minimum: 5 },
            { file: "release.test.js", title: "CHROMATIC v1.1.0 runtime", minimum: 26 }
        ]
    },
    adaptive: {
        workspace: true,
        suites: [
            { file: "adaptive-switching.test.js", title: "CHROMATIC adaptive switching", minimum: 19 }
        ]
    },
    motion: {
        suites: [
            { file: "motion.test.js", title: "CHROMATIC motion", minimum: 20 }
        ]
    },
    performance: {
        exclusive: true,
        suites: [
            { file: "performance.test.js", title: "CHROMATIC runtime performance", minimum: 1 },
            { file: "motion-performance.test.js", title: "CHROMATIC motion performance", minimum: 2 }
        ]
    }
} satisfies Record<string, Group>;

export type GroupName = keyof typeof groups;

export function getGroup(name: string): Group {
    if (!Object.hasOwn(groups, name)) throw new Error(`Unknown test group: ${name}`);
    return groups[name as GroupName];
}

import { test } from "node:test";
import assert from "node:assert/strict";

import {
    globMatches,
    resolveFileRule
} from "../src/runtime/file-rules";

import type { Variant } from "../src/types";

function rule(
    kind: string,
    pattern: string,
    themeId = "custom-example",
    variant?: Variant
) {
    return {
        kind,
        pattern,
        themeId,
        variant
    };
}

const matchingCases = [
    ["README.md", "README.md"],
    ["*.md", "README.md"],
    ["*.json", "package.json"],
    ["**/*.md", "README.md"],
    ["**/*.md", "docs/README.md"],
    ["**/*.md", "docs/api/index.md"],
    ["src/*.ts", "src/main.ts"],
    ["src/**/*.ts", "src/main.ts"],
    ["src/**/*.ts", "src/runtime/main.ts"],
    ["src/**", "src/main.ts"],
    ["src/**", "src/runtime/main.ts"],
    ["file?.ts", "file1.ts"],
    ["file?.ts", "fileA.ts"],
    ["**/package.json", "package.json"],
    ["**/package.json", "apps/web/package.json"],
    ["**/*.json", "src\\config\\settings.json"],
    ["src\\**\\*.ts", "src/runtime/main.ts"],
    ["*", "README"],
    ["**", "src/runtime/main.ts"],
    ["**/.env", ".env"],
    ["**/.env", "apps/web/.env"],
    ["*.test.ts", "resolver.test.ts"],
    ["**/*.test.ts", "tests/runtime/resolver.test.ts"],
    ["docs/**/README.md", "docs/README.md"],
    ["docs/**/README.md", "docs/api/README.md"],
    ["file[1].ts", "file[1].ts"],
    ["file+.ts", "file+.ts"],
    ["a.b.ts", "a.b.ts"]
] as const;

for (const [pattern, path] of matchingCases) {
    test(`${pattern} matches ${path}`, () => {
        assert.equal(
            globMatches(pattern, path),
            true
        );
    });
}

const nonMatchingCases = [
    ["README.md", "readme.md"],
    ["*.md", "docs/README.md"],
    ["*.json", "package.yaml"],
    ["src/*.ts", "src/runtime/main.ts"],
    ["src/**/*.ts", "tests/main.ts"],
    ["file?.ts", "file12.ts"],
    ["file?.ts", "file.ts"],
    ["file?.ts", "file/.ts"],
    ["**/*.md", "README.txt"],
    ["src/**", "tests/main.ts"],
    ["**/package.json", "package.json.bak"],
    ["*.test.ts", "resolver.ts"],
    ["docs/**/README.md", "src/README.md"],
    ["a.b.ts", "axb.ts"],
    ["file+.ts", "filee.ts"],
    ["file[1].ts", "file1.ts"]
] as const;

for (const [pattern, path] of nonMatchingCases) {
    test(`${pattern} does not match ${path}`, () => {
        assert.equal(
            globMatches(pattern, path),
            false
        );
    });
}

test("empty patterns do not match", () => {
    assert.equal(globMatches("", "README.md"), false);
});

test("empty patterns do not match empty paths", () => {
    assert.equal(globMatches("", ""), false);
});

test("single star matches an empty segment", () => {
    assert.equal(globMatches("*", ""), true);
});

test("double star matches an empty path", () => {
    assert.equal(globMatches("**", ""), true);
});

test("rejects oversized glob patterns", () => {
    assert.equal(
        globMatches("a".repeat(513), "file.ts"),
        false
    );
});

test("rejects oversized paths", () => {
    assert.equal(
        globMatches("**", "a".repeat(4097)),
        false
    );
});

test("accepts a pattern at the maximum supported length", () => {
    const pattern = "a".repeat(512);

    assert.equal(
        globMatches(pattern, pattern),
        true
    );
});

test("accepts a path at the maximum supported length", () => {
    assert.equal(
        globMatches("**", "a".repeat(4096)),
        true
    );
});

test("matches exact filenames in nested directories", () => {
    const result = resolveFileRule(
        [rule("filename", "README.md")],
        "docs/api/README.md"
    );

    assert.equal(result?.themeId, "custom-example");
});

test("matches filename rules on Windows paths", () => {
    const result = resolveFileRule(
        [rule("filename", "package.json")],
        "apps\\web\\package.json"
    );

    assert.equal(result?.themeId, "custom-example");
});

test("matches extension rules without a leading dot", () => {
    const result = resolveFileRule(
        [rule("extension", "json")],
        "config/settings.json"
    );

    assert.equal(result?.themeId, "custom-example");
});

test("matches extension rules with a leading dot", () => {
    const result = resolveFileRule(
        [rule("extension", ".json")],
        "config/settings.json"
    );

    assert.equal(result?.themeId, "custom-example");
});

test("matches compound extensions", () => {
    const result = resolveFileRule(
        [rule("extension", ".test.ts")],
        "tests/resolver.test.ts"
    );

    assert.equal(result?.themeId, "custom-example");
});

test("matches glob rules", () => {
    const result = resolveFileRule(
        [rule("glob", "docs/**/*.md")],
        "docs/api/index.md"
    );

    assert.equal(result?.themeId, "custom-example");
});

test("preserves explicit variant overrides", () => {
    const result = resolveFileRule(
        [rule("extension", ".md", "custom-docs", "Deep")],
        "README.md"
    );

    assert.deepEqual(result, {
        themeId: "custom-docs",
        variant: "Deep"
    });
});

test("filename rules take precedence over glob rules", () => {
    const rules = [
        rule("glob", "**/*.md", "custom-glob"),
        rule("filename", "README.md", "custom-readme")
    ];

    const result = resolveFileRule(
        rules,
        "docs/README.md"
    );

    assert.equal(result?.themeId, "custom-readme");
});

test("filename rules take precedence over extension rules", () => {
    const rules = [
        rule("extension", ".json", "custom-json"),
        rule("filename", "package.json", "custom-package")
    ];

    const result = resolveFileRule(
        rules,
        "package.json"
    );

    assert.equal(result?.themeId, "custom-package");
});

test("glob rules take precedence over extension rules", () => {
    const rules = [
        rule("extension", ".md", "custom-markdown"),
        rule("glob", "docs/**/*.md", "custom-docs")
    ];

    const result = resolveFileRule(
        rules,
        "docs/api.md"
    );

    assert.equal(result?.themeId, "custom-docs");
});

test("first matching rule wins within the same rule type", () => {
    const rules = [
        rule("glob", "**/*.md", "custom-first"),
        rule("glob", "docs/**/*.md", "custom-second")
    ];

    const result = resolveFileRule(
        rules,
        "docs/index.md"
    );

    assert.equal(result?.themeId, "custom-first");
});

test("falls back when higher priority rules do not match", () => {
    const rules = [
        rule("filename", "README.md", "custom-readme"),
        rule("glob", "docs/**/*.md", "custom-docs"),
        rule("extension", ".md", "custom-markdown")
    ];

    const result = resolveFileRule(
        rules,
        "CHANGELOG.md"
    );

    assert.equal(result?.themeId, "custom-markdown");
});

test("returns undefined when no rule matches", () => {
    const result = resolveFileRule(
        [rule("extension", ".json")],
        "README.md"
    );

    assert.equal(result, undefined);
});

test("returns undefined for an empty rule collection", () => {
    assert.equal(
        resolveFileRule([], "README.md"),
        undefined
    );
});

for (const value of [null, undefined, {}, 42, "invalid"]) {
    test(`rejects invalid rule collection: ${String(value)}`, () => {
        assert.equal(
            resolveFileRule(value, "README.md"),
            undefined
        );
    });
}

test("ignores malformed rules", () => {
    const rules = [
        null,
        undefined,
        42,
        {},
        "invalid",
        {
            kind: "unknown",
            pattern: "*.md",
            themeId: "custom-invalid"
        }
    ];

    assert.equal(
        resolveFileRule(rules, "README.md"),
        undefined
    );
});

test("ignores rules with invalid theme identifiers", () => {
    const rules = [
        rule("extension", ".md", "../invalid"),
        rule("extension", ".md", "custom-valid")
    ];

    const result = resolveFileRule(rules, "README.md");

    assert.equal(result?.themeId, "custom-valid");
});

test("ignores rules with invalid variant values", () => {
    const rules = [
        {
            ...rule("extension", ".md"),
            variant: "Invalid"
        },
        rule("extension", ".md", "custom-valid")
    ];

    const result = resolveFileRule(rules, "README.md");

    assert.equal(result?.themeId, "custom-valid");
});

test("ignores invalid pattern types", () => {
    const rules = [
        {
            kind: "glob",
            pattern: 42,
            themeId: "custom-invalid"
        },
        rule("extension", ".md", "custom-valid")
    ];

    const result = resolveFileRule(rules, "README.md");

    assert.equal(result?.themeId, "custom-valid");
});

test("filename matching is case sensitive", () => {
    assert.equal(
        resolveFileRule(
            [rule("filename", "README.md")],
            "readme.md"
        ),
        undefined
    );
});

test("extension matching is case sensitive", () => {
    assert.equal(
        resolveFileRule(
            [rule("extension", ".json")],
            "PACKAGE.JSON"
        ),
        undefined
    );
});

test("extension matching requires a dot boundary", () => {
    assert.equal(
        resolveFileRule(
            [rule("extension", "json")],
            "notjson"
        ),
        undefined
    );
});

test("file resolution does not mutate rules", () => {
    const rules = [
        rule("extension", ".md"),
        rule("glob", "docs/**/*.md")
    ];

    const original = structuredClone(rules);

    resolveFileRule(rules, "docs/index.md");

    assert.deepEqual(rules, original);
});

test("resolved assignments are independent objects", () => {
    const rules = [
        rule("extension", ".md")
    ];

    const resolved = resolveFileRule(rules, "README.md");

    assert.ok(resolved);

    resolved.themeId = "custom-modified";

    assert.equal(
        rules[0].themeId,
        "custom-example"
    );
});

test("resolves a matching rule in a large collection", () => {
    const rules = Array.from(
        { length: 1000 },
        (_, index) => rule(
            "filename",
            `file-${index}.ts`,
            `custom-theme-${index}`
        )
    );

    const resolved = resolveFileRule(
        rules,
        "src/file-999.ts"
    );

    assert.equal(
        resolved?.themeId,
        "custom-theme-999"
    );
});

test("handles repeated wildcard patterns", () => {
    const pattern = "*a".repeat(100) + "b";
    const path = "a".repeat(200) + "c";

    assert.equal(
        globMatches(pattern, path),
        false
    );
});

test("handles repeated nested directory wildcards", () => {
    const pattern = "**/".repeat(100) + "target.ts";
    const path = "directory/".repeat(100) + "target.ts";

    assert.equal(
        globMatches(pattern, path),
        true
    );
});
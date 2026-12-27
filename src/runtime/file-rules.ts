import type { CustomAssignment } from "./assignment-types";
import { isCustomAssignment } from "./assignments";

function matchNormalized(p: string, s: string): boolean {
  if (!p || p.length > 512 || s.length > 4096) return false;
  if (!p.includes("*") && !p.includes("?")) return p === s;
  let previous = new Uint8Array(s.length + 1);
  let next = new Uint8Array(s.length + 1);
  previous[0] = 1;
  for (let i = 0; i < p.length; i++) {
    const token = p[i];
    next.fill(0);
    if (token === "*") {
      const deep = p[i + 1] === "*";
      if (deep) i++;
      const directory = deep && p[i + 1] === "/";
      if (directory) {
        i++;
        let reachable = false;
        for (let j = 0; j <= s.length; j++) {
          if (previous[j]) {
            reachable = true;
            next[j] = 1;
          }
          if (j > 0 && reachable && s[j - 1] === "/") next[j] = 1;
        }
      } else {
        next[0] = previous[0];
        for (let j = 1; j <= s.length; j++)
          next[j] =
            previous[j] || ((deep || s[j - 1] !== "/") && next[j - 1]) ? 1 : 0;
      }
    } else {
      for (let j = 1; j <= s.length; j++)
        next[j] =
          previous[j - 1] &&
          (token === s[j - 1] || (token === "?" && s[j - 1] !== "/"))
            ? 1
            : 0;
    }
    const swap = previous;
    previous = next;
    next = swap;
  }
  return previous[s.length] === 1;
}

function normalize(path: string): string {
  return path.includes("\\") ? path.replace(/\\/g, "/") : path;
}

export type CompiledGlob = { pattern: string; literals: string[] };

export function compileGlob(pattern: string): CompiledGlob {
  const normalized = normalize(pattern);
  return {
    pattern: normalized,
    literals: normalized
      .split(/[*?]+/)
      .map((part) => part.replace(/^\/+|\/+$/g, ""))
      .filter(Boolean),
  };
}

export function matches(glob: CompiledGlob, path: string): boolean {
  if (!glob.pattern || glob.pattern.length > 512 || path.length > 4096)
    return false;
  for (const literal of glob.literals)
    if (!path.includes(literal)) return false;
  return matchNormalized(glob.pattern, path);
}

export function globMatches(pattern: string, path: string): boolean {
  if (!pattern || pattern.length > 512 || path.length > 4096) return false;
  return matchNormalized(normalize(pattern), normalize(path));
}

type Entry = { assignment: CustomAssignment; order: number };

export class FileRuleIndex {
  private readonly filenames = new Map<string, Entry>();
  private readonly extensions = new Map<string, Entry>();
  private readonly globs: Array<Entry & CompiledGlob> = [];
  private readonly exclusions: CompiledGlob[] = [];

  constructor(rules: unknown, exclusions: unknown = []) {
    if (Array.isArray(exclusions)) {
      for (const pattern of exclusions) {
        if (
          typeof pattern === "string" &&
          pattern.length > 0 &&
          pattern.length <= 512
        )
          this.exclusions.push(compileGlob(pattern));
      }
    }
    if (!Array.isArray(rules)) return;
    for (let order = 0; order < rules.length; order++) {
      const raw: unknown = rules[order];
      if (!raw || typeof raw !== "object" || !isCustomAssignment(raw)) continue;
      const rule = raw as CustomAssignment & {
        kind?: unknown;
        pattern?: unknown;
      };
      if (typeof rule.pattern !== "string") continue;
      const pattern = rule.pattern;
      const entry: Entry = {
        assignment: { themeId: rule.themeId, variant: rule.variant },
        order,
      };
      if (rule.kind === "filename") {
        if (!this.filenames.has(pattern)) this.filenames.set(pattern, entry);
      } else if (rule.kind === "extension") {
        const suffix = pattern.startsWith(".") ? pattern : `.${pattern}`;
        if (!this.extensions.has(suffix)) this.extensions.set(suffix, entry);
      } else if (
        rule.kind === "glob" &&
        pattern.length > 0 &&
        pattern.length <= 512
      ) {
        this.globs.push({ ...entry, ...compileGlob(pattern) });
      }
    }
  }

  isExcluded(path: string): boolean {
    const normalized = normalize(path);
    return this.exclusions.some((glob) => matches(glob, normalized));
  }

  resolve(path: string): CustomAssignment | undefined {
    const normalized = normalize(path);
    const filename = normalized.slice(normalized.lastIndexOf("/") + 1);
    const exact = this.filenames.get(filename);
    if (exact) return { ...exact.assignment };
    for (const glob of this.globs) {
      if (matches(glob, normalized)) return { ...glob.assignment };
    }
    let best: Entry | undefined;
    for (
      let dot = filename.indexOf(".");
      dot !== -1;
      dot = filename.indexOf(".", dot + 1)
    ) {
      const candidate = this.extensions.get(filename.slice(dot));
      if (candidate && (!best || candidate.order < best.order))
        best = candidate;
    }
    return best ? { ...best.assignment } : undefined;
  }
}

export function resolveFileRule(
  rules: unknown,
  path: string,
): CustomAssignment | undefined {
  if (!Array.isArray(rules)) return undefined;
  const filename = path.replace(/\\/g, "/").split("/").pop() ?? path;
  for (const kind of ["filename", "glob", "extension"]) {
    for (const rule of rules) {
      if (
        !rule ||
        typeof rule !== "object" ||
        rule.kind !== kind ||
        typeof rule.pattern !== "string"
      )
        continue;
      const pattern: string = rule.pattern;
      if (!isCustomAssignment(rule)) continue;
      const matches =
        kind === "filename"
          ? filename === pattern
          : kind === "extension"
            ? filename.endsWith(
                pattern.startsWith(".") ? pattern : `.${pattern}`,
              )
            : globMatches(pattern, path);
      if (matches) return { themeId: rule.themeId, variant: rule.variant };
    }
  }
  return undefined;
}

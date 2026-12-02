
export type SettingsScope =
    | "global"
    | "workspace";

export interface SettingsBackend {
    read<T>(
        key: string,
        scope: SettingsScope
    ): T | undefined;

    effective<T>(
        key: string
    ): T | undefined;

    write(
        key: string,
        value: unknown,
        scope: SettingsScope
    ): Promise<void>;
}

export type SettingsObject =
    Record<string, unknown>;

export function isSettingsObject(
    value: unknown
): value is SettingsObject {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

export function mergeThemeScope(
    existing: unknown,
    scope: string,
    value: unknown
): SettingsObject {
    if (
        existing !== undefined &&
        !isSettingsObject(existing)
    ) {
        throw new Error(
            "Invalid existing customization settings"
        );
    }

    return {
        ...structuredClone(existing ?? {}),
        [scope]: structuredClone(value)
    };
}

export function removeThemeScope(
    existing: unknown,
    scope: string
): SettingsObject | undefined {
    if (existing === undefined) {
        return undefined;
    }

    if (!isSettingsObject(existing)) {
        throw new Error(
            "Invalid existing customization settings"
        );
    }

    const result = structuredClone(existing);

    delete result[scope];

    return Object.keys(result).length > 0
        ? result
        : undefined;
}

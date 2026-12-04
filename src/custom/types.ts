
import type {
    HexColor,
    Palette,
    Variant
} from "../types";

export type Harmony =
    | "monochromatic"
    | "analogous"
    | "complementary"
    | "split-complementary"
    | "triadic"
    | "tetradic";

export interface PaletteOptions {
    id?: string;
    name: string;
    seed: HexColor;
    harmony?: Harmony;
    darkness?: number;
    saturation?: number;
    languages?: string[];
}

export type GenerationPreferences = Omit<
    PaletteOptions,
    "id" | "name" | "languages"
>;

export interface SavedTheme {
    id: string;
    palette: Palette;
    generation?: GenerationPreferences;
    preferredVariant: Variant;
    favorite: boolean;
    createdAt: string;
    updatedAt: string;
    revision: number;
}

export interface ThemeLibrarySnapshot {
    version: 1;
    themes: SavedTheme[];
}

export interface CreateThemeOptions {
    palette: Palette;
    generation?: GenerationPreferences;
    preferredVariant?: Variant;
    favorite?: boolean;
}

export interface UpdateThemeOptions {
    name?: string;
    palette?: Palette;
    generation?: GenerationPreferences | null;
    preferredVariant?: Variant;
    favorite?: boolean;
    expectedRevision?: number;
}

export interface ThemeQuery {
    offset?: number;
    limit?: number;
    search?: string;
    language?: string;
    favoritesOnly?: boolean;
    sortBy?: "name" | "created" | "updated";
    descending?: boolean;
}
